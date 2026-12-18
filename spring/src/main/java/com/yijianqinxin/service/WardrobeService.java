package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.yijianqinxin.ai.AiClient;
import com.yijianqinxin.ai.AiClient.AiUpstreamError;
import com.yijianqinxin.ai.AiClient.ChatCompletion;
import com.yijianqinxin.ai.AiPrompts;
import com.yijianqinxin.ai.AiPrompts.BodyProfile;
import com.yijianqinxin.ai.AiPrompts.CritiqueItem;
import com.yijianqinxin.ai.AiPrompts.OutfitContext;
import com.yijianqinxin.ai.AiPrompts.OutfitWardrobeItem;
import com.yijianqinxin.ai.AiPrompts.Vector;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.WardrobeDtos.AddItemRequest;
import com.yijianqinxin.dto.WardrobeDtos.PatchItemRequest;
import com.yijianqinxin.entity.Outfit;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.entity.WardrobeItem;
import com.yijianqinxin.repository.OutfitRepository;
import com.yijianqinxin.repository.UserRepository;
import com.yijianqinxin.repository.WardrobeItemRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.*;

/**
 * 衣橱服务 —— 对齐 Node 版 src/services/wardrobe.service.ts 的全部业务逻辑：
 * 单品 CRUD、AI 识图、今日 AI 搭配（Redis 缓存 + 兜底）、穿搭点评（结构性封顶）、搭配收藏。
 */
@Service
public class WardrobeService {

    private static final Logger log = LoggerFactory.getLogger(WardrobeService.class);
    private static final ZoneId SHANGHAI = ZoneId.of("Asia/Shanghai");

    /** 当日 AI 搭配缓存键（按 Asia/Shanghai 本地日期计算，避免凌晨 0-8 点 UTC 跨天串用） */
    public static String dailyOutfitCacheKey(UUID userId) {
        return "wardrobe:outfit:" + userId + ":" + LocalDate.now(SHANGHAI);
    }

    /** 点评兜底标签（按索引），对齐 Node 版 enrichOutfits */
    private static final String[] ENRICH_LABELS = {"外套", "上衣", "裤装", "鞋子", "配饰"};
    /** aiOutfit 兜底标签（只有 3 个 + 配饰），对齐 Node 版 aiOutfit */
    private static final String[] OUTFIT_FALLBACK_LABELS = {"外套", "上衣", "裤装"};

    private final WardrobeItemRepository itemRepo;
    private final OutfitRepository outfitRepo;
    private final UserRepository userRepo;
    private final AiClient aiClient;
    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;

    public WardrobeService(WardrobeItemRepository itemRepo, OutfitRepository outfitRepo,
                           UserRepository userRepo, AiClient aiClient,
                           StringRedisTemplate redis, ObjectMapper mapper) {
        this.itemRepo = itemRepo;
        this.outfitRepo = outfitRepo;
        this.userRepo = userRepo;
        this.aiClient = aiClient;
        this.redis = redis;
        this.mapper = mapper;
    }

    /* ── 单品 CRUD ─────────────────────────────── */

    public List<Map<String, Object>> getItems(UUID userId, String category) {
        String cat = category != null && !category.isBlank() && !"all".equals(category) ? category : null;
        List<WardrobeItem> items = itemRepo.findByUser(userId, cat);
        List<Map<String, Object>> result = new ArrayList<>(items.size());
        for (WardrobeItem i : items) result.add(itemDto(i));
        return result;
    }

    @Transactional
    public Map<String, Object> addItem(UUID userId, AddItemRequest body) {
        WardrobeItem item = new WardrobeItem();
        item.setUserId(userId);
        item.setImage(body.image());
        item.setTitle(body.title());
        item.setDesc(body.desc());
        item.setCategory(body.category());
        item.setColor(body.color());
        item.setBrand(body.brand());
        item.setPurchasedAt(body.purchasedAt());
        item.setTags(body.tags() != null ? toJson(body.tags()) : "[]");
        item.setVector(body.vector() != null ? toJson(body.vector()) : null);
        item.setAiGenerated(body.aiGenerated() != null ? body.aiGenerated() : false);
        item.setAiAnalysis(body.aiAnalysis() != null ? toJson(body.aiAnalysis()) : null);
        Map<String, Object> saved = itemDto(itemRepo.saveAndFlush(item));
        invalidateTodayOutfitCache(userId);
        return saved;
    }

    @Transactional
    public Map<String, Object> updateItem(UUID userId, String id, PatchItemRequest patch) {
        WardrobeItem item = findItem(userId, id);
        if (patch.image() != null && !patch.image().isBlank()) item.setImage(patch.image());
        if (patch.title() != null) item.setTitle(patch.title());
        if (patch.desc() != null) item.setDesc(patch.desc());
        if (patch.tags() != null) item.setTags(toJson(patch.tags()));
        if (patch.vector() != null) item.setVector(toJson(patch.vector()));
        Map<String, Object> saved = itemDto(itemRepo.saveAndFlush(item));
        invalidateTodayOutfitCache(userId);
        return saved;
    }

    @Transactional
    public void deleteItem(UUID userId, String id) {
        WardrobeItem item = findItem(userId, id);
        itemRepo.delete(item);
        invalidateTodayOutfitCache(userId);
    }

    /** 清除当前用户当日搭配缓存（衣橱/日程/身材变更时调用） */
    public void invalidateTodayOutfitCache(UUID userId) {
        try {
            redis.delete(dailyOutfitCacheKey(userId));
        } catch (Exception ignored) {
        }
    }

    /* ── AI 识图 ───────────────────────────────── */

    public Map<String, Object> aiRecognize(String imageUrl) {
        ChatCompletion completion = AiPrompts.buildWardrobeRecognizeMessages(imageUrl);

        String raw;
        try {
            raw = aiClient.chatCompletion(completion);
        } catch (AiUpstreamError e) {
            throw new BusinessException(e.friendly(), 503);
        }

        JsonNode parsed = parseJsonOrThrow(raw, "AI 识图结果解析失败，请重试");

        List<String> validCategories = List.of("tops", "bottoms", "outerwear", "dresses", "shoes", "accessories");
        String category = validCategories.contains(parsed.path("category").asText(""))
                ? parsed.path("category").asText() : "tops";

        JsonNode vec = parsed.path("vector");
        ObjectNode vector = mapper.createObjectNode();
        vector.put("formal", clamp(vec.path("formal").asDouble(0)));
        vector.put("minimal", clamp(vec.path("minimal").asDouble(0)));
        vector.put("street", clamp(vec.path("street").asDouble(0)));
        vector.put("classic", clamp(vec.path("classic").asDouble(0)));
        vector.put("cool", clamp(vec.path("cool").asDouble(0)));

        JsonNode analysis = parsed.path("analysis");
        ObjectNode analysisOut = mapper.createObjectNode();
        analysisOut.put("style_identity", clip(analysis.path("style_identity").asText(""), 500));
        analysisOut.put("visual_elements", clip(analysis.path("visual_elements").asText(""), 500));
        analysisOut.put("structure_details", clip(analysis.path("structure_details").asText(""), 500));
        analysisOut.put("fashion_analysis", clip(analysis.path("fashion_analysis").asText(""), 500));
        analysisOut.put("matching_advice", clip(analysis.path("matching_advice").asText(""), 500));

        ArrayNode tags = mapper.createArrayNode();
        if (parsed.path("tags").isArray()) {
            for (JsonNode t : parsed.path("tags")) {
                if (tags.size() < 10) tags.add(t.asText(""));
            }
        }

        ObjectNode result = mapper.createObjectNode();
        result.put("title", clip(parsed.path("title").asText("AI 识别服装"), 200));
        result.put("desc", clip(analysis.path("style_identity").asText(""), 500));
        result.put("category", category);
        result.put("color", clip(parsed.path("color").asText(""), 50));
        result.set("tags", tags);
        result.set("vector", vector);
        result.set("analysis", analysisOut);
        return jsonToMap(result);
    }

    /* ── 今日 AI 搭配 ─────────────────────────── */

    public Map<String, Object> aiOutfit(UUID userId, String weather, List<String> schedule, boolean force) {
        List<WardrobeItem> items = itemRepo.findByUser(userId, null);
        if (items.isEmpty()) {
            // 注意：Node 版这里用 200 状态码（业务约定：前端按 message 提示）
            throw new BusinessException("衣橱为空，无法生成搭配", 200);
        }

        String cacheKey = dailyOutfitCacheKey(userId);
        if (!force) {
            try {
                String cached = redis.opsForValue().get(cacheKey);
                if (cached != null) {
                    return jsonToMap(mapper.readTree(cached));
                }
            } catch (Exception ignored) {
                // Redis 挂了不阻断主流程，对齐 Node 版 .catch(() => null)
            }
        }

        User user = userRepo.findById(userId).orElse(null);

        List<OutfitWardrobeItem> wardrobeCtx = new ArrayList<>(items.size());
        for (WardrobeItem item : items) {
            Vector vector = parseVector(item.getVector());
            wardrobeCtx.add(new OutfitWardrobeItem(
                    item.getId().toString(), item.getTitle(), item.getCategory(),
                    item.getColor() != null ? item.getColor() : null,
                    parseTags(item.getTags()),
                    vector
            ));
        }

        ChatCompletion completion = AiPrompts.buildOutfitMessages(new OutfitContext(
                weather,
                schedule != null ? schedule : null,
                wardrobeCtx,
                toBodyProfile(user)
        ));

        try {
            String raw = aiClient.chatCompletion(completion);
            // 对齐 Node 版：先剥掉 ```json 围栏再 parse
            String cleaned = raw.replace("```json\n", "").replace("```json", "")
                    .replace("```", "").trim();
            JsonNode parsed = mapper.readTree(cleaned);

            Set<String> pickedIds = new LinkedHashSet<>();
            for (JsonNode p : parsed.path("picks")) {
                String id = p.path("id").asText();
                if (!id.isEmpty()) pickedIds.add(id);
            }

            // label 不信任模型输出：免费档文本模型会把「鞋」标成「上衣」，
            // 模型给的 label 与单品实际品类经常对不上。模型只负责挑 id，
            // 穿搭角色由后端按单品真实品类确定性生成。
            List<WardrobeItem> picked = new ArrayList<>();
            for (WardrobeItem item : items) {
                if (pickedIds.contains(item.getId().toString())) {
                    picked.add(item);
                }
            }

            // 完整性兜底：模型经常只挑 2 件、漏鞋漏下装、或低温天挑短裤。
            // 缺什么从衣橱里确定性补什么；低温时把短裤换成裤子（有裤子可换时）。
            picked = completeOutfit(picked, items, weather);

            List<Map<String, Object>> pickedItems = new ArrayList<>();
            for (WardrobeItem item : picked) {
                pickedItems.add(outfitItemDto(item, categoryLabel(item.getCategory())));
            }

            List<Map<String, Object>> finalItems = !pickedItems.isEmpty() ? pickedItems
                    : fallbackItems(items, 3, OUTFIT_FALLBACK_LABELS);

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("reason", !parsed.path("reason").asText("").isEmpty()
                    ? parsed.path("reason").asText()
                    : "根据今日天气与日程，AI 为你搭配了这套 Look。");
            result.put("items", finalItems);
            result.put("generatedAt", OffsetDateTime.now().toString());

            try {
                redis.opsForValue().set(cacheKey, mapper.writeValueAsString(result), Duration.ofHours(26));
            } catch (Exception ignored) {
            }
            return result;
        } catch (AiUpstreamError | IllegalStateException e) {
            // 上游失败 / JSON 解析失败：静默降级为兜底搭配，对齐 Node 版 catch
            log.warn("[Wardrobe] AI outfit 失败，使用兜底: {}", String.valueOf(e));
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("reason", "根据今日天气与日程，AI 从你的衣橱中搭配了这套 Look。");
            result.put("items", fallbackItems(items, 3, OUTFIT_FALLBACK_LABELS));
            result.put("generatedAt", OffsetDateTime.now().toString());
            return result;
        } catch (Exception e) {
            log.warn("[Wardrobe] AI outfit 失败，使用兜底: {}", String.valueOf(e));
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("reason", "根据今日天气与日程，AI 从你的衣橱中搭配了这套 Look。");
            result.put("items", fallbackItems(items, 3, OUTFIT_FALLBACK_LABELS));
            result.put("generatedAt", OffsetDateTime.now().toString());
            return result;
        }
    }

    /* ── 穿搭点评 ─────────────────────────────── */

    /**
     * 「自己搭」：点评用户从衣橱里挑出的这套组合。
     * 点评对象是用户的搭配判断（不是 AI 自己的推荐），所以不存在自评自夸。
     */
    public Map<String, Object> critiqueOutfit(UUID userId, List<String> itemIds) {
        if (itemIds.size() < 2) {
            throw new BusinessException("至少选择 2 件单品才能点评搭配", 400);
        }

        List<UUID> ids = new ArrayList<>();
        for (String s : itemIds) ids.add(UUID.fromString(s));
        List<WardrobeItem> items = itemRepo.findByIdInAndUserId(ids, userId);

        if (items.isEmpty()) {
            throw new BusinessException("所选单品不存在", 404);
        }

        List<CritiqueItem> critiqueItems = new ArrayList<>(items.size());
        for (WardrobeItem i : items) {
            critiqueItems.add(new CritiqueItem(
                    i.getTitle(), i.getCategory(), i.getColor(), parseTags(i.getTags()), i.getImage()));
        }

        User user = userRepo.findById(userId).orElse(null);
        Map<String, Object> critique = parseCritique(
                callCritique(AiPrompts.buildOutfitCritiqueMessages(critiqueItems, toBodyProfile(user))));

        List<String> categories = new ArrayList<>(items.size());
        for (WardrobeItem i : items) categories.add(i.getCategory());
        return applyStructuralCap(critique, categories);
    }

    /**
     * 「今日实拍」：点评用户上传的全身照（结合用户身材与三围数据）。
     */
    public Map<String, Object> critiqueWornLook(String photoUrl) {
        return critiqueWornLook(null, photoUrl);
    }

    public Map<String, Object> critiqueWornLook(UUID userId, String photoUrl) {
        User user = userId != null ? userRepo.findById(userId).orElse(null) : null;
        return parseCritique(callCritique(AiPrompts.buildWornLookCritiqueMessages(photoUrl, toBodyProfile(user))));
    }

    private static BodyProfile toBodyProfile(User user) {
        if (user == null) return null;
        return new BodyProfile(
                user.getHeight(),
                user.getWeight(),
                user.getBust(),
                user.getWaist(),
                user.getHip()
        );
    }

    /** 调视觉模型，把上游错误翻译成可读提示 */
    private String callCritique(ChatCompletion completion) {
        try {
            return aiClient.chatCompletion(completion);
        } catch (AiUpstreamError e) {
            throw new BusinessException(e.friendly(), 503);
        }
    }

    /**
     * 「成不成套」是能从数据直接算出来的，不该交给模型判断。
     *
     * 视觉模型（免费档 glm-4v-flash）对这类硬伤不敏感：实测「4 双鞋」和
     * 「西装 + 白T + 白裤 + 白鞋」能拿到相近的分，模型只是笼统地给了个中间值。
     * 所以这里把结构性缺陷做成确定性的分数上限，模型只负责配色、层次这些它真能判断的部分。
     */
    private Map<String, Object> applyStructuralCap(Map<String, Object> critique, List<String> categories) {
        Set<String> kinds = new LinkedHashSet<>(categories);
        int cap;
        String reason = null;
        if (kinds.size() == 1) {
            cap = 30;
            reason = "全是同一类单品，凑不成一套搭配";
        } else if (!kinds.contains("bottoms") && !kinds.contains("dresses")) {
            cap = 60;
            reason = "缺少下装，这套还不完整";
        } else if (!kinds.contains("shoes")) {
            cap = 72;
            reason = "缺少鞋子，这套还不完整";
        } else {
            return critique;
        }

        int score = ((Number) critique.get("score")).intValue();
        if (score <= cap) return critique;

        critique.put("score", cap);
        @SuppressWarnings("unchecked")
        List<String> issues = (List<String>) critique.get("issues");
        List<String> newIssues = new ArrayList<>();
        newIssues.add(reason);
        newIssues.addAll(issues);
        critique.put("issues", newIssues.subList(0, Math.min(3, newIssues.size())));
        return critique;
    }

    /** 解析点评 JSON，字段缺失或越界时兜底，避免前端拿到半截数据 */
    private Map<String, Object> parseCritique(String raw) {
        JsonNode parsed = parseJsonOrThrow(raw, "AI 点评结果解析失败，请重试");

        int score = clamp(parsed.path("score").asDouble(0));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("score", score);
        String verdict = clip(parsed.path("verdict").asText(""), 40);
        result.put("verdict", verdict.isEmpty() ? "已完成点评" : verdict);
        result.put("highlights", toStringList(parsed.path("highlights"), 3));
        result.put("issues", toStringList(parsed.path("issues"), 3));
        result.put("occasion", clip(parsed.path("occasion").asText(""), 20));
        result.put("advice", clip(parsed.path("advice").asText(""), 80));
        // 模型用来校准分数的那条标尺，前端不展示，只用于排查评分总是同一个值的问题
        String close = parsed.path("close").asText("");
        if (!close.isEmpty()) {
            result.put("close", clip(close, 40));
        }
        return result;
    }

    /* ── 搭配收藏 ─────────────────────────────── */

    /** 收藏的搭配列表（含单品缩略图） */
    public List<Map<String, Object>> listOutfits(UUID userId) {
        return enrichOutfits(userId, outfitRepo.findByUserIdOrderByCreatedAtDesc(userId));
    }

    /** 保存一套搭配 */
    @Transactional
    public Map<String, Object> saveOutfit(UUID userId, String reason, List<String> itemIds, String imageUrl) {
        Outfit outfit = new Outfit();
        outfit.setUserId(userId);
        outfit.setReason(reason);
        outfit.setItemIds(itemIds != null ? toJson(itemIds) : "[]");
        outfit.setImageUrl(imageUrl);
        outfit = outfitRepo.saveAndFlush(outfit);
        return enrichOutfits(userId, List.of(outfit)).get(0);
    }

    /** 删除收藏的搭配 */
    @Transactional
    public void deleteOutfit(UUID userId, String id) {
        UUID outfitId = UUID.fromString(id);
        if (outfitRepo.findByIdAndUserId(outfitId, userId).isEmpty()) {
            throw new BusinessException("搭配不存在", 404);
        }
        outfitRepo.deleteById(outfitId);
    }

    /** 把 outfits 行组装成含单品缩略图的 DTO（列表与保存共用，保证返回结构一致） */
    private List<Map<String, Object>> enrichOutfits(UUID userId, List<Outfit> rows) {
        if (rows.isEmpty()) return List.of();

        // 批量取出所有涉及的单品，组装缩略图
        Set<UUID> allIds = new LinkedHashSet<>();
        for (Outfit r : rows) {
            for (String id : parseTags(r.getItemIds())) {
                try {
                    allIds.add(UUID.fromString(id));
                } catch (IllegalArgumentException ignored) {
                }
            }
        }
        Map<UUID, WardrobeItem> itemMap = new HashMap<>();
        if (!allIds.isEmpty()) {
            for (WardrobeItem i : itemRepo.findByIdInAndUserId(new ArrayList<>(allIds), userId)) {
                itemMap.put(i.getId(), i);
            }
        }

        List<Map<String, Object>> result = new ArrayList<>(rows.size());
        for (Outfit r : rows) {
            List<String> itemIds = parseTags(r.getItemIds());
            List<Map<String, Object>> thumbnails = new ArrayList<>();
            for (String id : itemIds) {
                WardrobeItem i;
                try {
                    i = itemMap.get(UUID.fromString(id));
                } catch (IllegalArgumentException e) {
                    i = null;
                }
                if (i == null) continue;
                Map<String, Object> t = outfitItemDto(i, labelByIndex(thumbnails.size()));
                thumbnails.add(t);
            }
            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", r.getId().toString());
            dto.put("reason", r.getReason());
            dto.put("imageUrl", r.getImageUrl() != null ? r.getImageUrl() : null);
            dto.put("itemIds", itemIds);
            dto.put("items", thumbnails);
            dto.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
            result.add(dto);
        }
        return result;
    }

    /* ── 工具方法 ─────────────────────────────── */

    private WardrobeItem findItem(UUID userId, String id) {
        UUID uuid;
        try {
            uuid = UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new BusinessException("衣物不存在", 404);
        }
        return itemRepo.findByIdAndUserId(uuid, userId)
                .orElseThrow(() -> new BusinessException("衣物不存在", 404));
    }

    /** 单品行 → API DTO（jsonb 字符串原样透传给前端，结构由 Node 版保证） */
    private Map<String, Object> itemDto(WardrobeItem i) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", i.getId().toString());
        m.put("userId", i.getUserId().toString());
        m.put("image", i.getImage());
        m.put("title", i.getTitle());
        m.put("desc", i.getDesc());
        m.put("category", i.getCategory());
        m.put("color", i.getColor());
        m.put("brand", i.getBrand());
        m.put("purchasedAt", i.getPurchasedAt());
        m.put("tags", parseTags(i.getTags()));
        m.put("vector", parseJson(i.getVector()));
        m.put("aiGenerated", i.getAiGenerated() != null ? i.getAiGenerated() : false);
        m.put("aiAnalysis", parseJson(i.getAiAnalysis()));
        m.put("createdAt", i.getCreatedAt() != null ? i.getCreatedAt().toString() : null);
        return m;
    }

    /** 搭配方案里的单品 DTO（price 固定 0，对齐 Node 版） */
    private Map<String, Object> outfitItemDto(WardrobeItem i, String label) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", i.getId().toString());
        m.put("name", i.getTitle());
        m.put("desc", i.getDesc() != null ? i.getDesc() : "");
        m.put("price", 0);
        m.put("image", i.getImage());
        m.put("category", i.getCategory());
        m.put("label", label);
        m.put("color", i.getColor());
        m.put("tags", parseTags(i.getTags()));
        return m;
    }

    private List<Map<String, Object>> fallbackItems(List<WardrobeItem> items, int limit, String[] labels) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (int i = 0; i < Math.min(limit, items.size()); i++) {
            WardrobeItem item = items.get(i);
            String label = i < labels.length ? labels[i] : "配饰";
            result.add(outfitItemDto(item, label));
        }
        return result;
    }

    private static String labelByIndex(int idx) {
        return idx < ENRICH_LABELS.length ? ENRICH_LABELS[idx] : "单品";
    }

    /** 品类 → 穿搭角色（模型 label 不可信，按单品真实品类确定性生成） */
    private static String categoryLabel(String category) {
        switch (category == null ? "" : category) {
            case "tops": return "上衣";
            case "bottoms": return "裤装";
            case "outerwear": return "外套";
            case "dresses": return "连衣裙";
            case "shoes": return "鞋子";
            case "accessories": return "配饰";
            default: return "单品";
        }
    }

    /**
     * 完整性兜底（确定性规则，不依赖模型自觉）：
     * 1. 有连衣裙时视作已含上下装；否则缺上衣补上衣、缺下装补下装、缺鞋补鞋
     * 2. 低温（≤20°C）时把短裤/短裙换成裤子（衣橱里有裤子可换时）
     * 3. 单一品类（如全是鞋）时推倒重来，按「上衣+下装+鞋」选
     */
    private List<WardrobeItem> completeOutfit(List<WardrobeItem> picked, List<WardrobeItem> wardrobe, String weather) {
        List<WardrobeItem> result = new ArrayList<>(picked);

        // 每个品类最多一件（去重）：模型会挑两双鞋/两件上衣，
        // 保留首件，同品类多余的剔除（配饰除外，只留一件）
        Map<String, WardrobeItem> byKind = new LinkedHashMap<>();
        for (WardrobeItem i : result) {
            byKind.putIfAbsent(i.getCategory(), i);
        }
        result = new ArrayList<>(byKind.values());

        // 全是同一品类且不是连衣裙（模型抽风）→ 推倒重选
        if (result.size() == 1 && !"dresses".equals(result.get(0).getCategory())) {
            result = new ArrayList<>();
        }

        boolean hasDress = result.stream().anyMatch(i -> "dresses".equals(i.getCategory()));
        if (!hasDress) {
            if (result.stream().noneMatch(i -> "tops".equals(i.getCategory()))) {
                pickFirst(wardrobe, "tops", result).ifPresent(result::add);
            }
            if (result.stream().noneMatch(i -> "bottoms".equals(i.getCategory()) || "dresses".equals(i.getCategory()))) {
                pickFirst(wardrobe, "bottoms", result).ifPresent(result::add);
            }
        }
        if (result.stream().noneMatch(i -> "shoes".equals(i.getCategory()))) {
            pickFirst(wardrobe, "shoes", result).ifPresent(result::add);
        }

        // 低温换短裤：从天气串里抠温度（如「雾 18°C」），失败按不冷处理
        Double temp = parseTemperature(weather);
        if (temp != null && temp <= 20) {
            for (int i = 0; i < result.size(); i++) {
                WardrobeItem item = result.get(i);
                if ("bottoms".equals(item.getCategory()) && isShortItem(item)) {
                    WardrobeItem replacement = findLongBottom(wardrobe, result);
                    if (replacement != null) {
                        result.set(i, replacement);
                    }
                }
            }
        }
        return result;
    }

    /** 从衣橱里选一件指定品类、未在搭配里的单品 */
    private static java.util.Optional<WardrobeItem> pickFirst(List<WardrobeItem> wardrobe, String category, List<WardrobeItem> already) {
        return wardrobe.stream()
                .filter(i -> category.equals(i.getCategory()) && !already.contains(i))
                .findFirst();
    }

    /** 标题含短裤/短裙关键词判定为清凉下装 */
    private static boolean isShortItem(WardrobeItem item) {
        String t = item.getTitle() == null ? "" : item.getTitle();
        return t.contains("短裤") || t.contains("短裙") || t.contains("裙");
    }

    /** 从衣橱里找一条非短裤的裤子（未在搭配里），找不到返回 null */
    private static WardrobeItem findLongBottom(List<WardrobeItem> wardrobe, List<WardrobeItem> already) {
        for (WardrobeItem c : wardrobe) {
            if ("bottoms".equals(c.getCategory()) && !isShortItem(c) && !already.contains(c)) {
                return c;
            }
        }
        return null;
    }

    /** 从天气文本抠温度数字（「雾 18°C」「多云 25度」等），无温度返回 null */
    private static Double parseTemperature(String weather) {
        if (weather == null) return null;
        var m = java.util.regex.Pattern.compile("(-?\\d+(?:\\.\\d+)?)\\s*[°度℃]").matcher(weather);
        return m.find() ? Double.parseDouble(m.group(1)) : null;
    }

    /** 对齐 Node 版 JSON 提取：先找 ```json 围栏，再回退到第一个 { ... } */
    private JsonNode parseJsonOrThrow(String raw, String errorMessage) {
        try {
            String jsonStr = extractJson(raw);
            JsonNode node = mapper.readTree(jsonStr);
            if (node == null || node.isMissingNode() || node.isNull()) {
                throw new BusinessException(errorMessage, 500);
            }
            return node;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            throw new BusinessException(errorMessage, 500);
        }
    }

    private String extractJson(String raw) {
        var fence = java.util.regex.Pattern
                .compile("```json\\s*([\\s\\S]*?)```").matcher(raw);
        if (fence.find()) return fence.group(1).trim();
        var brace = java.util.regex.Pattern.compile("\\{[\\s\\S]*\\}").matcher(raw);
        if (brace.find()) return brace.group();
        return raw.trim();
    }

    private List<String> parseTags(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            List<String> result = new ArrayList<>();
            for (JsonNode t : mapper.readTree(json)) {
                result.add(t.asText(""));
            }
            return result;
        } catch (Exception e) {
            return List.of();
        }
    }

    private Vector parseVector(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            JsonNode v = mapper.readTree(json);
            return new Vector(
                    v.path("formal").asInt(50),
                    v.path("minimal").asInt(50),
                    v.path("street").asInt(50),
                    v.path("classic").asInt(50),
                    v.path("cool").asInt(50)
            );
        } catch (Exception e) {
            return null;
        }
    }

    /** jsonb 字符串 → Map/List 结构（失败返回 null，让前端拿到原样的 null） */
    private Object parseJson(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return mapper.readValue(json, Object.class);
        } catch (Exception e) {
            return null;
        }
    }

    private Map<String, Object> jsonToMap(JsonNode node) {
        return mapper.convertValue(node, new com.fasterxml.jackson.core.type.TypeReference<Map<String, Object>>() {});
    }

    /** 0-100 取整钳制（对齐 Node 版 clamp） */
    private static int clamp(double v) {
        return Math.max(0, Math.min(100, (int) Math.round(v)));
    }

    /** 截断字符串（对齐 Node 版 slice(0, n)） */
    private static String clip(String s, int maxLength) {
        return s.length() > maxLength ? s.substring(0, maxLength) : s;
    }

    private List<String> toStringList(JsonNode node, int limit) {
        if (!node.isArray()) return List.of();
        List<String> result = new ArrayList<>();
        for (JsonNode n : node) {
            String s = n.asText("");
            if (!s.isEmpty() && result.size() < limit) result.add(s);
        }
        return result;
    }

    private String toJson(Object o) {
        try {
            return mapper.writeValueAsString(o);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
