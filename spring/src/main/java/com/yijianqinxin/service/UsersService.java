package com.yijianqinxin.service;

import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.UserDtos;
import com.yijianqinxin.entity.Studio;
import com.yijianqinxin.entity.User;
import com.yijianqinxin.entity.UserFollow;
import com.yijianqinxin.repository.FeedItemRepository;
import com.yijianqinxin.repository.FeedLikeRepository;
import com.yijianqinxin.repository.StudioRepository;
import com.yijianqinxin.repository.UserFollowRepository;
import com.yijianqinxin.repository.UserRepository;
import com.yijianqinxin.repository.WardrobeItemRepository;
import com.yijianqinxin.security.PasswordService;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * 用户服务 —— 对齐 Node 版 users.service.ts 的登录/注册/验证码/资料逻辑。
 */
@Service
public class UsersService {

    private final UserRepository userRepository;
    private final StringRedisTemplate redis;
    private final PasswordService passwordService;
    private final UserFollowRepository followRepo;
    private final StudioRepository studioRepo;
    private final WardrobeItemRepository wardrobeRepo;
    private final FeedItemRepository feedRepo;
    private final FeedLikeRepository likeRepo;
    private final NotificationService notification;
    private final SettingsService settingsService;

    public UsersService(UserRepository userRepository, StringRedisTemplate redis,
                        PasswordService passwordService, UserFollowRepository followRepo,
                        StudioRepository studioRepo, WardrobeItemRepository wardrobeRepo,
                        FeedItemRepository feedRepo, FeedLikeRepository likeRepo,
                        NotificationService notification, SettingsService settingsService) {
        this.userRepository = userRepository;
        this.redis = redis;
        this.passwordService = passwordService;
        this.followRepo = followRepo;
        this.studioRepo = studioRepo;
        this.wardrobeRepo = wardrobeRepo;
        this.feedRepo = feedRepo;
        this.likeRepo = likeRepo;
        this.notification = notification;
        this.settingsService = settingsService;
    }

    /* ── 验证码 ─────────────────────────────────── */

    public void verifyCode(String phone, String type, String inputCode) {
        String errorCountKey = "otp_errors:" + type + ":" + phone;
        String errorCount = redis.opsForValue().get(errorCountKey);
        if (errorCount != null && Integer.parseInt(errorCount) >= 5) {
            throw new BusinessException("尝试次数过多，请重新发送验证码", 429);
        }
        String cacheKey = "otp_verify:" + type + ":" + phone;
        String savedCode = redis.opsForValue().get(cacheKey);
        if (savedCode == null) {
            throw new BusinessException("验证码已过期或未获取", 400);
        }
        if (!savedCode.equals(inputCode)) {
            redis.opsForValue().increment(errorCountKey);
            redis.expire(errorCountKey, Duration.ofSeconds(300));
            throw new BusinessException("验证码错误", 400);
        }
        redis.delete(java.util.List.of(cacheKey, errorCountKey));
    }

    /** 存储前端生成的虚拟验证码（不发送真实短信），支持 login / reset 两种场景 */
    public void storeVirtualCode(String phone, String code) {
        storeVirtualCode(phone, code, "login");
    }

    public void storeVirtualCode(String phone, String code, String type) {
        String scene = (type != null && !type.isBlank()) ? type : "login";
        if ("reset".equals(scene) && userRepository.findByPhone(phone).isEmpty()) {
            throw new BusinessException("该手机号尚未注册或未绑定任何账号", 404);
        }
        redis.opsForValue().set("otp_verify:" + scene + ":" + phone, code, Duration.ofSeconds(300));
        redis.delete("otp_errors:" + scene + ":" + phone);
    }

    /* ── 登录 / 注册 ────────────────────────────── */

    public record LoginResult(String uid, boolean isNew, String role) {}

    @Transactional
    public LoginResult loginByPhone(String phone) {
        User existing = userRepository.findByPhone(phone).orElse(null);
        if (existing != null) {
            assertLoginAllowed(existing);
            return new LoginResult(existing.getId().toString(), false, role(existing));
        }
        // 手机号首次登录等同于注册，同样受「开放注册」开关约束
        assertRegistrationAllowed();
        User user = new User();
        user.setPhone(phone);
        user.setNickname("用户" + phone.substring(phone.length() - 4));
        user = userRepository.save(user);
        return new LoginResult(user.getId().toString(), true, role(user));
    }

    @Transactional
    public LoginResult registerByPassword(String account, String password, String nickname) {
        return registerByPassword(account, password, nickname, null);
    }

    @Transactional
    public LoginResult registerByPassword(String account, String password, String nickname, String phone) {
        assertRegistrationAllowed();
        if (userRepository.findByAccount(account).isPresent()) {
            throw new BusinessException("该账号已被注册", 409);
        }
        String normalizedPhone = (phone != null && !phone.isBlank()) ? phone.trim() : null;
        if (normalizedPhone != null && userRepository.findByPhone(normalizedPhone).isPresent()) {
            throw new BusinessException("该手机号已被其他账号绑定", 409);
        }
        User user = new User();
        user.setAccount(account);
        if (normalizedPhone != null) {
            user.setPhone(normalizedPhone);
        }
        user.setPasswordHash(passwordService.hash(password));
        user.setNickname(nickname != null && !nickname.isEmpty() ? nickname : account);
        user = userRepository.save(user);
        return new LoginResult(user.getId().toString(), true, role(user));
    }

    public LoginResult loginByPassword(String account, String password) {
        User user = userRepository.findByAccount(account).orElse(null);
        if (user == null && account != null && account.matches("^1[3-9]\\d{9}$")) {
            user = userRepository.findByPhone(account).orElse(null);
        }
        if (user == null || user.getPasswordHash() == null || user.getPasswordHash().isEmpty()
                || !passwordService.verify(password, user.getPasswordHash())) {
            throw new BusinessException("账号或密码错误", 401);
        }
        assertLoginAllowed(user);
        return new LoginResult(user.getId().toString(), false, role(user));
    }

    /** 忘记密码重置：校验手机号验证码 → 设置新密码 → 递增 refresh 版本使旧会话失效 */
    @Transactional
    public void resetPasswordByPhone(String phone, String code, String newPassword) {
        verifyCode(phone, "reset", code);
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new BusinessException("该手机号尚未注册或未绑定任何账号", 404));
        assertLoginAllowed(user);
        user.setPasswordHash(passwordService.hash(newPassword));
        user.setUpdatedAt(java.time.OffsetDateTime.now());
        userRepository.save(user);
        try {
            String key = "user:refresh_version:" + user.getId();
            redis.opsForValue().increment(key);
            redis.expire(key, Duration.ofDays(365));
        } catch (Exception ignored) {
        }
    }

    /** 修改密码：校验原密码 → 重新加盐哈希 → 递增 refresh 版本使其他会话失效。
     *  只对已设置密码的账号开放；手机号验证码账号需要先通过「邀请/注册」路径绑定密码。 */
    @Transactional
    public void changePassword(String uid, String oldPassword, String newPassword) {
        User user = findOrThrow(uid);
        if (user.getPasswordHash() == null || user.getPasswordHash().isEmpty()) {
            throw new BusinessException("该账号尚未设置密码，暂不支持在此修改", 400);
        }
        if (!passwordService.verify(oldPassword, user.getPasswordHash())) {
            throw new BusinessException("原密码不正确", 400);
        }
        if (passwordService.verify(newPassword, user.getPasswordHash())) {
            throw new BusinessException("新密码不能与原密码相同", 400);
        }
        user.setPasswordHash(passwordService.hash(newPassword));
        user.setUpdatedAt(java.time.OffsetDateTime.now());
        userRepository.save(user);
        // 密码变更后旧 refresh token 立即失效，避免被盗用的旧会话继续续签
        try {
            String key = "user:refresh_version:" + user.getId();
            redis.opsForValue().increment(key);
            redis.expire(key, Duration.ofDays(365));
        } catch (Exception ignored) {
            // Redis 不可用时仅影响强制下线，不影响密码本身
        }
    }

    /** 封禁校验：管理员账号豁免，避免误封后无人能进后台 */
    private void assertLoginAllowed(User user) {
        String userRole = role(user);
        if (!"admin".equals(userRole) && Boolean.FALSE.equals(user.getIsActive())) {
            throw new BusinessException("账号已被冻结，请联系管理员", 403);
        }
    }

    /** 注册开关：system_settings.registration_enabled，缺省视为开放 */
    private void assertRegistrationAllowed() {
        if (!settingsService.isRegistrationEnabled()) {
            throw new BusinessException("当前暂未开放注册", 403);
        }
    }

    public void updateIp(String uid, String ip) {
        try {
            User user = userRepository.findById(UUID.fromString(uid)).orElse(null);
            if (user != null) {
                user.setLastIp(ip);
                userRepository.save(user);
            }
        } catch (Exception ignored) {
            // fire-and-forget，对齐 Node 版 catch(() => {})
        }
    }

    /** 带 adcode 的版本（feed 天气定位回写，对齐 Node updateIp(uid, ip, adcode)） */
    @Transactional
    public void updateIpAdcode(UUID uid, String ip, String adcode) {
        try {
            User user = userRepository.findById(uid).orElse(null);
            if (user != null) {
                user.setLastIp(ip);
                if (adcode != null) user.setLastAdcode(adcode);
                user.setUpdatedAt(java.time.OffsetDateTime.now());
                userRepository.save(user);
            }
        } catch (Exception ignored) {
        }
    }

    /* ── 资料 ───────────────────────────────────── */

    public Map<String, Object> getUser(String uid) {
        User user = findOrThrow(uid);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", user.getId().toString());
        m.put("phone", user.getPhone());
        m.put("nickname", user.getNickname());
        m.put("avatar", user.getAvatar());
        m.put("role", user.getRole());
        m.put("height", user.getHeight());
        m.put("weight", user.getWeight());
        m.put("bust", user.getBust());
        m.put("waist", user.getWaist());
        m.put("hip", user.getHip());
        m.put("createdAt", user.getCreatedAt() != null ? user.getCreatedAt().toString() : null);
        return m;
    }

    @Transactional
    public Map<String, Object> updateUser(String uid, UserDtos.UpdateUserRequest patch) {
        User user = findOrThrow(uid);
        if (patch.nickname() != null) user.setNickname(patch.nickname());
        if (patch.avatar() != null) user.setAvatar(patch.avatar());
        if (patch.bio() != null) user.setBio(patch.bio());
        boolean bodyChanged = patch.height() != null || patch.weight() != null
                || patch.bust() != null || patch.waist() != null || patch.hip() != null;
        if (patch.height() != null) user.setHeight(patch.height());
        if (patch.weight() != null) user.setWeight(patch.weight());
        if (patch.bust() != null) user.setBust(patch.bust());
        if (patch.waist() != null) user.setWaist(patch.waist());
        if (patch.hip() != null) user.setHip(patch.hip());
        user.setUpdatedAt(java.time.OffsetDateTime.now());
        userRepository.save(user);

        // 身材数据变更后立即清除当日 AI 搭配缓存，避免沿用旧体型结果
        if (bodyChanged) {
            try {
                String shanghaiDate = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Shanghai")).toString();
                String utcDate = java.time.LocalDate.now(java.time.ZoneOffset.UTC).toString();
                redis.delete(List.of(
                        "wardrobe:outfit:" + user.getId() + ":" + shanghaiDate,
                        "wardrobe:outfit:" + user.getId() + ":" + utcDate
                ));
            } catch (Exception ignored) {
            }
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", user.getId().toString());
        m.put("phone", user.getPhone());
        m.put("nickname", user.getNickname());
        m.put("avatar", user.getAvatar());
        m.put("height", user.getHeight());
        m.put("weight", user.getWeight());
        m.put("bust", user.getBust());
        m.put("waist", user.getWaist());
        m.put("hip", user.getHip());
        return m;
    }

    private User findOrThrow(String uid) {
        try {
            return userRepository.findById(UUID.fromString(uid))
                    .orElseThrow(() -> new BusinessException("用户不存在", 404));
        } catch (IllegalArgumentException e) {
            throw new BusinessException("用户不存在", 404);
        }
    }

    /** 用户主页（对齐 Node getUserProfile：user + posts 双结构） */
    public Map<String, Object> getUserProfile(UUID targetId, UUID currentUserId) {
        User user = userRepository.findById(targetId)
                .orElseThrow(() -> new BusinessException("用户不存在", 404));

        Studio studioRow = studioRepo.findByUserId(targetId).orElse(null);

        long followerCount = followRepo.countByFollowingId(targetId);
        long followingCount = followRepo.countByFollowerId(targetId);
        UUID studioId = studioRow != null ? studioRow.getId() : targetId;
        long totalLikes = feedRepo.sumLikesByAuthor(targetId, studioId);

        boolean followed = false;
        if (currentUserId != null) {
            followed = followRepo.findByFollowerIdAndFollowingId(currentUserId, targetId).isPresent();
        }

        // 主页帖子：仅 user 本人发的（对齐 Node 版只查 authorId = targetId）
        List<com.yijianqinxin.entity.FeedItem> posts =
                feedRepo.findByAuthorIdAndHiddenFalseAndIsDeletedFalseOrderByPublishedAtDesc(targetId);

        Set<UUID> likedSet = new java.util.HashSet<>();
        if (currentUserId != null && !posts.isEmpty()) {
            List<UUID> ids = posts.stream().map(com.yijianqinxin.entity.FeedItem::getId).toList();
            for (com.yijianqinxin.entity.FeedLike l : likeRepo.findByUserIdAndFeedItemIdIn(currentUserId, ids)) {
                likedSet.add(l.getFeedItemId());
            }
        }

        Map<String, Object> userDto = new LinkedHashMap<>();
        userDto.put("id", user.getId().toString());
        userDto.put("nickname", user.getNickname());
        userDto.put("avatar", user.getAvatar());
        userDto.put("bio", user.getBio());
        userDto.put("createdAt", user.getCreatedAt() != null ? user.getCreatedAt().toString() : null);
        userDto.put("followerCount", followerCount);
        userDto.put("followingCount", followingCount);
        userDto.put("totalLikes", totalLikes);
        userDto.put("followed", followed);
        userDto.put("studioInfo", studioRow != null ? studioInfoDto(studioRow) : null);

        List<Map<String, Object>> postDtos = new ArrayList<>(posts.size());
        for (com.yijianqinxin.entity.FeedItem p : posts) {
            boolean isStudioPost = studioRow != null && p.getAuthorId().equals(studioRow.getId());
            Map<String, Object> pd = new LinkedHashMap<>();
            pd.put("id", p.getId().toString());
            pd.put("image", p.getImage());
            pd.put("images", parseArray(p.getImages()));
            pd.put("tag", p.getTag());
            pd.put("title", p.getTitle());
            pd.put("desc", p.getDesc());
            pd.put("topics", parseArray(p.getTopics()));
            pd.put("likes", p.getLikes() != null ? p.getLikes() : 0);
            pd.put("comments", p.getComments() != null ? p.getComments() : 0);
            pd.put("collects", p.getCollects() != null ? p.getCollects() : 0);
            pd.put("views", p.getViews() != null ? p.getViews() : 0);
            pd.put("publishedAt", p.getPublishedAt() != null ? p.getPublishedAt().toString() : null);
            pd.put("liked", likedSet.contains(p.getId()));
            Map<String, Object> author = new LinkedHashMap<>();
            author.put("id", p.getAuthorId().toString());
            author.put("name", isStudioPost
                    ? (studioRow.getName() != null ? studioRow.getName() : "匿名")
                    : (user.getNickname() != null ? user.getNickname() : "匿名"));
            author.put("avatar", isStudioPost
                    ? (studioRow.getAvatar() != null ? studioRow.getAvatar() : "")
                    : (user.getAvatar() != null ? user.getAvatar() : ""));
            author.put("isStudio", isStudioPost);
            pd.put("author", author);
            postDtos.add(pd);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("user", userDto);
        result.put("posts", postDtos);
        return result;
    }

    private Map<String, Object> studioInfoDto(Studio s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId().toString());
        m.put("name", s.getName());
        m.put("avatar", s.getAvatar());
        return m;
    }

    private List<String> parseArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            com.fasterxml.jackson.databind.ObjectMapper m = new com.fasterxml.jackson.databind.ObjectMapper();
            List<String> result = new ArrayList<>();
            for (var n : m.readTree(json)) result.add(n.asText(""));
            return result;
        } catch (Exception e) {
            return List.of();
        }
    }

    private String role(User user) {
        return user.getRole() != null ? user.getRole() : "user";
    }

    /* ── 关注 / 主页 / 统计（对齐 Node users.service.ts 后半段） ── */

    /** 返回裸数组（对齐 Node 版 rows） */
    public List<Map<String, Object>> getFollowingList(UUID userId) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (UserFollow f : followRepo.findByFollowerIdOrderByCreatedAtDesc(userId)) {
            result.add(followUserDto(userRepository.findById(f.getFollowingId()).orElse(null)));
        }
        return result;
    }

    public List<Map<String, Object>> getFollowerList(UUID userId) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (UserFollow f : followRepo.findByFollowingId(userId)) {
            result.add(followUserDto(userRepository.findById(f.getFollowerId()).orElse(null)));
        }
        return result;
    }

    private Map<String, Object> followUserDto(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        if (u == null) {
            m.put("id", null);
            m.put("nickname", null);
            m.put("avatar", null);
            m.put("bio", null);
            return m;
        }
        m.put("id", u.getId().toString());
        m.put("nickname", u.getNickname());
        m.put("avatar", u.getAvatar());
        m.put("bio", u.getBio());
        return m;
    }

    @Transactional
    public Map<String, Object> toggleFollow(UUID followerId, UUID followingId) {
        if (followerId.equals(followingId)) {
            throw new BusinessException("不能关注自己", 400);
        }
        User user = userRepository.findById(followingId)
                .orElseThrow(() -> new BusinessException("用户不存在", 404));

        Optional<UserFollow> existing = followRepo.findByFollowerIdAndFollowingId(followerId, followingId);
        boolean followed;
        if (existing.isPresent()) {
            followRepo.delete(existing.get());
            followed = false;
        } else {
            UserFollow f = new UserFollow();
            f.setFollowerId(followerId);
            f.setFollowingId(followingId);
            followRepo.save(f);
            followed = true;

            // fire-and-forget 关注通知
            User follower = userRepository.findById(followerId).orElse(null);
            if (follower != null) {
                notification.notify("follow", followingId, new NotificationService.NotifyData(
                        follower.getNickname() != null ? follower.getNickname() : "某用户",
                        follower.getAvatar(), null,
                        followerId.toString(), "user", null));
            }
        }
        return Map.of("followed", followed);
    }

    public Map<String, Object> getMyStats(UUID userId) {
        Studio studio = studioRepo.findByUserId(userId).orElse(null);
        UUID studioId = studio != null ? studio.getId() : userId;

        long wardrobeCount = wardrobeRepo.countByUserId(userId);
        long followerCount = followRepo.countByFollowingId(userId);
        long followingCount = followRepo.countByFollowerId(userId);
        long totalLikes = feedRepo.sumLikesByAuthor(userId, studioId);
        long postCount = feedRepo.countByAuthorIdOrAuthorId(userId, studioId);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("wardrobeCount", wardrobeCount);
        result.put("followerCount", followerCount);
        result.put("followingCount", followingCount);
        result.put("totalLikes", totalLikes);
        result.put("postCount", postCount);
        return result;
    }
}
