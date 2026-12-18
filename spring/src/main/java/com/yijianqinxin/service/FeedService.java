package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.FeedDtos.CreateFeedItemRequest;
import com.yijianqinxin.entity.*;
import com.yijianqinxin.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ThreadPoolExecutor;

/**
 * 风格流服务 —— 对齐 Node 版 src/services/feed.service.ts 的全部业务逻辑：
 * 分页列表（作者解析 user/studio 双写）、详情（可见性/互动状态）、点赞收藏 toggle、
 * 浏览量去重计数（Redis set + cache，miss 回填）、高德天气（adcode 定位 + 2h 缓存）、
 * 发布（新帖通知粉丝）、我的作品、删除/隐藏。
 */
@Service
public class FeedService {

    private static final Logger log = LoggerFactory.getLogger(FeedService.class);

    private static String viewersKey(UUID itemId) { return "feed:viewers:" + itemId; }
    private static String viewsCacheKey(UUID itemId) { return "feed:views:" + itemId; }

    private final FeedItemRepository itemRepo;
    private final FeedLikeRepository likeRepo;
    private final FeedCollectRepository collectRepo;
    private final UserFollowRepository followRepo;
    private final StudioRepository studioRepo;
    private final UserRepository userRepo;
    private final StringRedisTemplate redis;
    private final NotificationService notification;
    private final UsersService usersService;
    private final ObjectMapper mapper;

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    /** 高德 Key：.env 通过 spring.config.import 注入（不是环境变量，须 @Value 读） */
    @org.springframework.beans.factory.annotation.Value("${AMAP_KEY:}")
    private String amapKey;

    /** fire-and-forget 通知线程池（对齐 Node 版 Promise.resolve().then()） */
    private final ThreadPoolExecutor notifyPool = new ThreadPoolExecutor(
            1, 2, 60, java.util.concurrent.TimeUnit.SECONDS,
            new java.util.concurrent.LinkedBlockingQueue<>(200),
            r -> { Thread t = new Thread(r, "feed-notify"); t.setDaemon(true); return t; }
    );

    public FeedService(FeedItemRepository itemRepo, FeedLikeRepository likeRepo,
                       FeedCollectRepository collectRepo, UserFollowRepository followRepo,
                       StudioRepository studioRepo, UserRepository userRepo,
                       StringRedisTemplate redis, NotificationService notification,
                       UsersService usersService, ObjectMapper mapper) {
        this.itemRepo = itemRepo;
        this.likeRepo = likeRepo;
        this.collectRepo = collectRepo;
        this.followRepo = followRepo;
        this.studioRepo = studioRepo;
        this.userRepo = userRepo;
        this.redis = redis;
        this.notification = notification;
        this.usersService = usersService;
        this.mapper = mapper;
    }

    /* ── 风格流列表 ─────────────────────────────── */

    /** 频道 Tab → 匹配标题/描述/话题标签的正则（空串代表全部「推荐」） */
    private static String resolveTabPattern(String tab) {
        if (tab == null || tab.isBlank()) return "";
        return switch (tab.trim().toLowerCase(Locale.ROOT)) {
            case "1", "trend" -> "潮流|潮牌|先锋|时尚|复古|撞色|设计感|辣妹|千禧|y2k|trend";
            case "2", "minimal" -> "极简|简约|黑白|素色|冷淡|基础款|松弛|胶囊|cleanfit|clean|minimal";
            case "3", "street" -> "街头|工装|卫衣|滑板|运动|机能|潮酷|球鞋|廓形|oversize|hiphop|street";
            case "4", "office" -> "通勤|职场|西装|衬衫|上班|商务|正式|面试|知性|轻熟|风衣|大衣|office";
            default -> "";
        };
    }

    public Map<String, Object> getFeedItems(int page, int pageSize, UUID userId) {
        return getFeedItems(page, pageSize, userId, null, null);
    }

    public Map<String, Object> getFeedItems(int page, int pageSize, UUID userId, String tab, String keyword) {
        int p = Math.max(1, page);
        int size = Math.min(50, Math.max(1, pageSize));
        int offset = (p - 1) * size;

        String pattern = resolveTabPattern(tab);
        String kw = keyword != null ? keyword.trim().replaceFirst("^#+", "") : "";

        List<FeedItem> rows;
        long total;
        if (pattern.isEmpty() && kw.isEmpty()) {
            rows = itemRepo.findVisible(PageRequest.of(p - 1, size));
            total = itemRepo.countByIsDeletedFalseAndHiddenFalse();
        } else {
            rows = itemRepo.findVisibleFiltered(pattern, kw, size, offset);
            total = itemRepo.countVisibleFiltered(pattern, kw);
        }

        Set<UUID> likedSet = new HashSet<>();
        Set<UUID> collectedSet = new HashSet<>();
        if (userId != null && !rows.isEmpty()) {
            List<UUID> ids = rows.stream().map(FeedItem::getId).toList();
            for (FeedLike l : likeRepo.findByUserIdAndFeedItemIdIn(userId, ids)) {
                likedSet.add(l.getFeedItemId());
            }
            for (FeedCollect c : collectRepo.findByUserIdAndFeedItemIdIn(userId, ids)) {
                collectedSet.add(c.getFeedItemId());
            }
        }

        Map<UUID, Integer> viewCounts = getViewCounts(rows.stream().map(FeedItem::getId).toList());

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedItem r : rows) {
            items.add(cardDto(r, likedSet.contains(r.getId()), collectedSet.contains(r.getId()),
                    viewCounts.getOrDefault(r.getId(), r.getViews() != null ? r.getViews() : 0)));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) offset + rows.size() < total);
        return result;
    }

    /* ── 详情 ───────────────────────────────────── */

    public Map<String, Object> getFeedDetail(String id, UUID userId) {
        UUID itemId = parseId(id, "内容不存在");
        FeedItem row = itemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException("内容不存在", 404));

        Studio studio = studioRepo.findById(row.getAuthorId()).orElse(null);
        User user = userRepo.findById(row.getAuthorId()).orElse(null);

        boolean isAuthor = Objects.equals(row.getAuthorId(), userId)
                || (studio != null && Objects.equals(studio.getUserId(), userId));
        boolean hidden = Boolean.TRUE.equals(row.getHidden());
        boolean deleted = Boolean.TRUE.equals(row.getIsDeleted());
        if ((hidden || deleted) && !isAuthor) {
            throw new BusinessException("内容不存在", 404);
        }

        int views = getViewCount(row.getId());

        boolean liked = false, collected = false, followed = false;
        if (userId != null) {
            liked = likeRepo.findByUserIdAndFeedItemId(userId, itemId).isPresent();
            collected = collectRepo.findByUserIdAndFeedItemId(userId, itemId).isPresent();
            if (user != null) {
                followed = followRepo.findByFollowerIdAndFollowingId(userId, user.getId()).isPresent();
            }
        }

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", row.getId().toString());
        dto.put("image", row.getImage());
        dto.put("images", parseStringArray(row.getImages()));
        dto.put("tag", row.getTag());
        dto.put("title", row.getTitle());
        dto.put("desc", row.getDesc());
        dto.put("topics", parseStringArray(row.getTopics()));
        dto.put("likes", nvl(row.getLikes()));
        dto.put("comments", nvl(row.getComments()));
        dto.put("collects", nvl(row.getCollects()));
        dto.put("views", views);
        dto.put("publishedAt", iso(row.getPublishedAt()));
        dto.put("liked", liked);
        dto.put("collected", collected);
        Map<String, Object> author = new LinkedHashMap<>();
        author.put("id", row.getAuthorId().toString());
        author.put("name", displayName(user, studio));
        author.put("avatar", displayAvatar(user, studio));
        author.put("isStudio", studio != null);
        author.put("followed", followed);
        dto.put("author", author);
        return dto;
    }

    /* ── 点赞 / 收藏 ───────────────────────────── */

    @Transactional
    public Map<String, Object> toggleLikeFeedItem(UUID userId, String feedItemId) {
        UUID itemId = parseId(feedItemId, "帖子不存在");
        Optional<FeedLike> existing = likeRepo.findByUserIdAndFeedItemId(userId, itemId);
        boolean liked;
        if (existing.isPresent()) {
            likeRepo.delete(existing.get());
            itemRepo.decrementLikes(itemId);
            liked = false;
        } else {
            FeedLike like = new FeedLike();
            like.setUserId(userId);
            like.setFeedItemId(itemId);
            likeRepo.save(like);
            itemRepo.incrementLikes(itemId);
            liked = true;

            notifyPool.execute(() -> {
                try {
                    User liker = userRepo.findById(userId).orElse(null);
                    FeedItem post = itemRepo.findById(itemId).orElse(null);
                    if (liker != null && post != null && !post.getAuthorId().equals(userId)) {
                        notification.notify("like", post.getAuthorId(), new NotificationService.NotifyData(
                                liker.getNickname() != null ? liker.getNickname() : "某用户",
                                liker.getAvatar(), post.getTitle(),
                                itemId.toString(), "feed", null
                        ));
                    }
                } catch (Exception e) {
                    log.error("[Feed] 点赞通知发送失败: {}", e.getMessage());
                }
            });
        }

        int likes = itemRepo.findById(itemId).map(i -> nvl(i.getLikes())).orElse(0);
        redis.delete("feed:item:" + itemId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("liked", liked);
        result.put("likes", likes);
        return result;
    }

    @Transactional
    public Map<String, Object> toggleCollectFeedItem(UUID userId, String feedItemId) {
        UUID itemId = parseId(feedItemId, "帖子不存在");
        Optional<FeedCollect> existing = collectRepo.findByUserIdAndFeedItemId(userId, itemId);
        boolean collected;
        if (existing.isPresent()) {
            collectRepo.delete(existing.get());
            itemRepo.decrementCollects(itemId);
            collected = false;
        } else {
            FeedCollect collect = new FeedCollect();
            collect.setUserId(userId);
            collect.setFeedItemId(itemId);
            collectRepo.save(collect);
            itemRepo.incrementCollects(itemId);
            collected = true;
        }

        int collects = itemRepo.findById(itemId).map(i -> nvl(i.getCollects())).orElse(0);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("collected", collected);
        result.put("collects", collects);
        return result;
    }

    /* ── 收藏列表 ───────────────────────────────── */

    public List<Map<String, Object>> getCollectedPosts(UUID userId) {
        List<Object[]> rows = collectRepo.findCollectedPosts(userId);
        List<FeedItem> items = new ArrayList<>();
        for (Object[] r : rows) items.add((FeedItem) r[0]);

        Map<UUID, Integer> viewCounts = getViewCounts(items.stream().map(FeedItem::getId).toList());

        List<Map<String, Object>> result = new ArrayList<>(items.size());
        for (FeedItem r : items) {
            User author = userRepo.findById(r.getAuthorId()).orElse(null);
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", r.getId().toString());
            dto.put("image", r.getImage());
            dto.put("images", parseStringArray(r.getImages()));
            dto.put("tag", r.getTag());
            dto.put("title", r.getTitle());
            dto.put("desc", r.getDesc());
            dto.put("topics", parseStringArray(r.getTopics()));
            dto.put("likes", nvl(r.getLikes()));
            dto.put("comments", nvl(r.getComments()));
            dto.put("collects", nvl(r.getCollects()));
            dto.put("views", viewCounts.getOrDefault(r.getId(), nvl(r.getViews())));
            dto.put("publishedAt", iso(r.getPublishedAt()));
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("id", r.getAuthorId().toString());
            a.put("name", author != null && author.getNickname() != null ? author.getNickname() : "匿名");
            a.put("avatar", author != null && author.getAvatar() != null ? author.getAvatar() : "");
            dto.put("author", a);
            result.add(dto);
        }
        return result;
    }

    /* ── 浏览量 ─────────────────────────────────── */

    public void incrementViews(String feedItemId, UUID viewerId, String clientIp) {
        UUID itemId;
        try {
            itemId = UUID.fromString(feedItemId);
        } catch (IllegalArgumentException e) {
            return;
        }

        String viewer;
        if (viewerId != null) {
            viewer = viewerId.toString();
        } else if (clientIp != null && !clientIp.isBlank()) {
            try {
                viewer = HexFormat.of().formatHex(
                        MessageDigest.getInstance("SHA-256")
                                .digest(clientIp.getBytes(java.nio.charset.StandardCharsets.UTF_8)))
                        .substring(0, 16);
            } catch (Exception e) {
                return;
            }
        } else {
            return;
        }

        try {
            Boolean alreadyViewed = redis.opsForSet().isMember(viewersKey(itemId), viewer);
            if (Boolean.TRUE.equals(alreadyViewed)) return;

            redis.opsForSet().add(viewersKey(itemId), viewer);
            redis.opsForValue().increment(viewsCacheKey(itemId));
        } catch (Exception ignored) {
            // Redis 挂了不阻断，对齐 Node 版空 catch
        }

        // fire-and-forget 回写 DB
        try {
            itemRepo.incrementViews(itemId);
        } catch (Exception ignored) {
        }
    }

    /** 批量读浏览量：Redis pipeline，miss 的回填 DB 并写缓存（7 天） */
    public Map<UUID, Integer> getViewCounts(List<UUID> itemIds) {
        Map<UUID, Integer> result = new HashMap<>();
        if (itemIds.isEmpty()) return result;

        try {
            List<UUID> missIds = new ArrayList<>();
            for (UUID id : itemIds) {
                String val = redis.opsForValue().get(viewsCacheKey(id));
                if (val != null) {
                    result.put(id, Integer.parseInt(val));
                } else {
                    missIds.add(id);
                }
            }
            if (!missIds.isEmpty()) {
                for (UUID id : missIds) {
                    int count = itemRepo.findById(id).map(i -> nvl(i.getViews())).orElse(0);
                    result.put(id, count);
                    try {
                        redis.opsForValue().set(viewsCacheKey(id), String.valueOf(count), Duration.ofDays(7));
                    } catch (Exception ignored) {
                    }
                }
            }
        } catch (Exception e) {
            // Redis 整体不可用：直接读 DB（对齐 Node 版 catch 分支）
            for (UUID id : itemIds) {
                result.put(id, itemRepo.findById(id).map(i -> nvl(i.getViews())).orElse(0));
            }
        }
        return result;
    }

    public int getViewCount(UUID itemId) {
        return getViewCounts(List.of(itemId)).getOrDefault(itemId, 0);
    }

    /* ── 天气（高德） ───────────────────────────── */


    public Map<String, Object> getWeather(String clientIp, UUID userId, Double lat, Double lng) {
        String key = amapKey;
        if (key == null || key.isEmpty()) {
            return weatherDto("--", "未配置天气服务", "--", "--", "--");
        }

        String adcode = null;
        String locMethod = "default";
        if (lat != null && lng != null && Double.isFinite(lat) && Double.isFinite(lng)) {
                adcode = getAdcodeByLatLng(lat, lng, key);
            if (adcode != null) locMethod = "gps";
        }
        if (adcode == null && clientIp != null && !clientIp.isBlank()) {
            adcode = getAdcodeByIp(clientIp, key);
            if (adcode != null) locMethod = "ip";
        }
        if (adcode == null) adcode = "310000";

        log.info("[weather] method={} adcode={} lat={} lng={} ip={}", locMethod, adcode, lat, lng, clientIp);

        if (userId != null && clientIp != null && !clientIp.isBlank()) {
            UUID finalUid = userId;
            String finalAdcode = adcode;
            String finalIp = clientIp;
            notifyPool.execute(() -> {
                try {
                    usersService.updateIpAdcode(finalUid, finalIp,
                            !"310000".equals(finalAdcode) ? finalAdcode : null);
                } catch (Exception ignored) {
                }
            });
        }

        String weatherCacheKey = "feed:weather:" + adcode;
        try {
            String cached = redis.opsForValue().get(weatherCacheKey);
            if (cached != null) return mapper.readValue(cached, Map.class);
        } catch (Exception ignored) {
        }

        try {
            String url = "https://restapi.amap.com/v3/weather/weatherInfo?key=" + key
                    + "&city=" + adcode + "&extensions=base&output=JSON";
            HttpResponse<String> res = http.send(
                    HttpRequest.newBuilder().uri(URI.create(url)).timeout(Duration.ofSeconds(10)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            JsonNode json = mapper.readTree(res.body());
            JsonNode lives = json.path("lives");
            if (!"1".equals(json.path("status").asText()) || !lives.isArray() || lives.isEmpty()) {
                return weatherDto("--", "获取失败", "--", "--", "--");
            }
            JsonNode live = lives.get(0);
            Map<String, Object> data = weatherDto(
                    live.path("temperature").asText() + "°C",
                    live.path("weather").asText(),
                    live.path("city").asText(),
                    live.path("humidity").asText() + "%",
                    live.path("winddirection").asText() + "风 " + live.path("windpower").asText() + " 级"
            );
            try {
                redis.opsForValue().set(weatherCacheKey, mapper.writeValueAsString(data), Duration.ofHours(2));
            } catch (Exception ignored) {
            }
            return data;
        } catch (Exception e) {
            return weatherDto("--", "网络错误", "--", "--", "--");
        }
    }

    private String getAdcodeByIp(String ip, String key) {
        try {
            String ipCacheKey = "feed:ip2adcode:" + ip;
            String cached = redis.opsForValue().get(ipCacheKey);
            if (cached != null) return cached;

            // 用 v3/ip（老版 IP 定位，随 Web 服务默认开通）；
            // v5/ip/location 需要单独付费开通，多数 key 无权限（报 INSUFFICIENT_PRIVILEGES）
            String url = "https://restapi.amap.com/v3/ip?key=" + key + "&ip=" + ip;
            HttpResponse<String> res = http.send(
                    HttpRequest.newBuilder().uri(URI.create(url)).timeout(Duration.ofSeconds(10)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            JsonNode json = mapper.readTree(res.body());
            if (!"1".equals(json.path("status").asText())) return null;
            String adcode = json.path("adcode").asText("");
            // v3/ip 在无法定位时返回空数组 []，asText 会得到 "[]"，需排除
            if (adcode.isBlank() || "[]".equals(adcode)) return null;
            try {
                redis.opsForValue().set(ipCacheKey, adcode, Duration.ofHours(24));
            } catch (Exception ignored) {
            }
            return adcode;
        } catch (Exception ignored) {
        }
        return null;
    }

    private String getAdcodeByLatLng(double lat, double lng, String key) {
        try {
            String cacheKey = "feed:latlng2adcode:" + String.format(Locale.ROOT, "%.2f_%.2f", lat, lng);
            String cached = redis.opsForValue().get(cacheKey);
            if (cached != null) return cached;

            String url = "https://restapi.amap.com/v3/geocode/regeo?key=" + key
                    + "&location=" + String.format(Locale.ROOT, "%.6f", lng) + "," + String.format(Locale.ROOT, "%.6f", lat)
                    + "&extensions=base&output=JSON";
            HttpResponse<String> res = http.send(
                    HttpRequest.newBuilder().uri(URI.create(url)).timeout(Duration.ofSeconds(10)).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            JsonNode json = mapper.readTree(res.body());
            String adcode = json.path("regeocode").path("addressComponent").path("adcode").asText(null);
            if ("1".equals(json.path("status").asText()) && adcode != null) {
                try {
                    redis.opsForValue().set(cacheKey, adcode, Duration.ofDays(7));
                } catch (Exception ignored) {
                }
                return adcode;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private static Map<String, Object> weatherDto(String temp, String condition, String city,
                                                  String humidity, String wind) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("temp", temp);
        m.put("condition", condition);
        m.put("city", city);
        m.put("humidity", humidity);
        m.put("wind", wind);
        return m;
    }

    /* ── 发布 / 我的作品 / 删除 / 隐藏 ─────────── */

    @Transactional
    public Map<String, Object> createFeedItem(UUID userId, CreateFeedItemRequest body) {
        FeedItem entity = new FeedItem();
        entity.setAuthorId(userId);
        entity.setImage(body.images().get(0));
        entity.setImages(toJson(body.images()));
        entity.setTitle(body.title());
        entity.setDesc(body.desc());
        entity.setTopics(body.topics() != null ? toJson(body.topics()) : "[]");
        entity.setTag(body.tag() != null ? body.tag() : "社区穿搭");
        entity.setPublishedAt(java.time.OffsetDateTime.now());
        entity.setLikes(0);
        entity.setComments(0);
        entity.setCollects(0);
        entity.setViews(0);
        entity.setHidden(false);
        entity.setIsDeleted(false);
        entity.setProductIds("[]");
        final FeedItem item = itemRepo.saveAndFlush(entity);
        final UUID finalItemTitleId = item.getId();
        final String itemTitle = item.getTitle();
        notifyPool.execute(() -> {
            try {
                User author = userRepo.findById(userId).orElse(null);
                if (author == null) return;
                for (UserFollow f : followRepo.findByFollowingId(userId)) {
                    if (f.getFollowerId().equals(userId)) continue;
                    notification.notify("new_post", f.getFollowerId(), new NotificationService.NotifyData(
                            author.getNickname() != null ? author.getNickname() : "某用户",
                            author.getAvatar(), itemTitle,
                            finalItemTitleId.toString(), "feed", null
                    ));
                }
            } catch (Exception e) {
                log.error("[Feed] 新帖通知发送失败: {}", e.getMessage());
            }
        });

        return itemDto(item);
    }

    public Map<String, Object> getMyFeedItems(UUID userId) {
        Studio studio = studioRepo.findByUserId(userId).orElse(null);
        UUID studioId = studio != null ? studio.getId() : null;

        List<FeedItem> rows = studioId != null
                ? itemRepo.findMyPosts(userId, studioId)
                : itemRepo.findMyPosts(userId, userId);

        long totalLikes = 0;
        long totalViews = 0;
        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (FeedItem r : rows) {
            totalLikes += nvl(r.getLikes());
            totalViews += nvl(r.getViews());
            items.add(itemDto(r));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("totalLikes", totalLikes);
        result.put("totalViews", totalViews);
        return result;
    }

    @Transactional
    public void deleteFeedItem(String feedItemId, UUID userId) {
        UUID itemId = parseId(feedItemId, "帖子不存在");
        FeedItem item = itemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException("帖子不存在", 404));
        if (!isAuthorOrStudioOwner(item.getAuthorId(), userId)) {
            throw new BusinessException("无权操作", 403);
        }
        item.setIsDeleted(true);
        itemRepo.save(item);
    }

    @Transactional
    public Map<String, Object> toggleHideFeedItem(String feedItemId, UUID userId) {
        UUID itemId = parseId(feedItemId, "帖子不存在");
        FeedItem item = itemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException("帖子不存在", 404));
        if (!isAuthorOrStudioOwner(item.getAuthorId(), userId)) {
            throw new BusinessException("无权操作", 403);
        }
        boolean newHidden = !Boolean.TRUE.equals(item.getHidden());
        item.setHidden(newHidden);
        itemRepo.save(item);
        return Map.of("hidden", newHidden);
    }

    private boolean isAuthorOrStudioOwner(UUID authorId, UUID userId) {
        if (authorId.equals(userId)) return true;
        return studioRepo.findById(authorId)
                .map(s -> s.getUserId().equals(userId))
                .orElse(false);
    }

    /* ── DTO 组装 ───────────────────────────────── */

    /** 列表卡片（含 author user/studio 双解析） */
    private Map<String, Object> cardDto(FeedItem r, boolean liked, boolean collected, int views) {
        User user = userRepo.findById(r.getAuthorId()).orElse(null);
        Studio studio = studioRepo.findById(r.getAuthorId()).orElse(null);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", r.getId().toString());
        dto.put("image", r.getImage());
        dto.put("images", parseStringArray(r.getImages()));
        dto.put("tag", r.getTag());
        dto.put("title", r.getTitle());
        dto.put("desc", r.getDesc());
        dto.put("topics", parseStringArray(r.getTopics()));
        dto.put("likes", nvl(r.getLikes()));
        dto.put("comments", nvl(r.getComments()));
        dto.put("collects", nvl(r.getCollects()));
        dto.put("views", views);
        dto.put("publishedAt", iso(r.getPublishedAt()));
        dto.put("liked", liked);
        dto.put("collected", collected);
        Map<String, Object> author = new LinkedHashMap<>();
        author.put("id", r.getAuthorId().toString());
        author.put("name", displayName(user, studio));
        author.put("avatar", displayAvatar(user, studio));
        author.put("isStudio", studio != null);
        dto.put("author", author);
        return dto;
    }

    /** 裸行 DTO（create/my-posts 返回用，对齐 Node 版 returning()） */
    private Map<String, Object> itemDto(FeedItem r) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", r.getId().toString());
        dto.put("authorId", r.getAuthorId().toString());
        dto.put("image", r.getImage());
        dto.put("images", parseStringArray(r.getImages()));
        dto.put("tag", r.getTag());
        dto.put("title", r.getTitle());
        dto.put("desc", r.getDesc());
        dto.put("topics", parseStringArray(r.getTopics()));
        dto.put("likes", nvl(r.getLikes()));
        dto.put("comments", nvl(r.getComments()));
        dto.put("collects", nvl(r.getCollects()));
        dto.put("views", nvl(r.getViews()));
        dto.put("productIds", parseStringArray(r.getProductIds()));
        dto.put("publishedAt", iso(r.getPublishedAt()));
        dto.put("hidden", Boolean.TRUE.equals(r.getHidden()));
        dto.put("isDeleted", Boolean.TRUE.equals(r.getIsDeleted()));
        dto.put("createdAt", iso(r.getCreatedAt()));
        return dto;
    }

    private static String displayName(User user, Studio studio) {
        if (studio != null && studio.getName() != null) return studio.getName();
        if (user != null && user.getNickname() != null) return user.getNickname();
        return "匿名";
    }

    private static String displayAvatar(User user, Studio studio) {
        if (studio != null && studio.getAvatar() != null) return studio.getAvatar();
        if (user != null && user.getAvatar() != null) return user.getAvatar();
        return "";
    }

    /* ── 工具 ───────────────────────────────────── */

    private static UUID parseId(String id, String notFoundMessage) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException(notFoundMessage, 404);
        }
    }

    private static int nvl(Integer v) { return v != null ? v : 0; }

    private static String iso(java.time.OffsetDateTime t) {
        return t != null ? t.toString() : null;
    }

    private List<String> parseStringArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            List<String> result = new ArrayList<>();
            for (JsonNode n : mapper.readTree(json)) result.add(n.asText(""));
            return result;
        } catch (Exception e) {
            return List.of();
        }
    }

    private String toJson(Object o) {
        try {
            return mapper.writeValueAsString(o);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** 本地日期（Asia/Shanghai，对齐 Node 版避免 UTC 跨天偏移） */
    static LocalDate localDate() {
        return LocalDate.now(java.time.ZoneId.of("Asia/Shanghai"));
    }
}
