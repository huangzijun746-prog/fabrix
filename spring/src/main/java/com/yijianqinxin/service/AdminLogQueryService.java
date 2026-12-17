package com.yijianqinxin.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.yijianqinxin.repository.AdminLogRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 后台审计日志查询 —— 供「操作日志」页使用。
 * 直接走原生 SQL，避免为只读列表再造实体映射。
 */
@Service
public class AdminLogQueryService {

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public AdminLogQueryService(JdbcTemplate jdbc, AdminLogRepository logRepo, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    /** 前端展示用的中文动作名；检索时中英文都要能命中 */
    private static final Map<String, String> ACTION_LABEL = Map.ofEntries(
            Map.entry("ban_user", "冻结用户"),
            Map.entry("unban_user", "解冻用户"),
            Map.entry("update_role", "修改角色"),
            Map.entry("grant_super_admin", "授予超管"),
            Map.entry("revoke_super_admin", "撤销超管"),
            Map.entry("create_admin_invite", "生成邀请码"),
            Map.entry("revoke_admin_invite", "作废邀请码"),
            Map.entry("redeem_admin_invite", "兑换邀请码"),
            Map.entry("handle_report", "处理举报"),
            Map.entry("hide_feed_item", "下架帖子"),
            Map.entry("restore_feed_item", "恢复帖子"),
            Map.entry("delete_feed_item", "删除帖子"),
            Map.entry("update_feed_item", "修改帖子"),
            Map.entry("delete_comment", "删除评论"),
            Map.entry("restore_comment", "恢复评论"),
            Map.entry("update_setting", "修改设置"));

    public Map<String, Object> list(String keyword, int page, int pageSize) {
        int p = Math.max(1, page);
        int size = Math.min(100, Math.max(1, pageSize));
        String kw = keyword == null ? "" : keyword.trim();

        // 列表里展示的是中文动作名，但库里存的是英文 action 代码：
        // 搜「举报」时必须能命中 handle_report，否则用户按界面文字搜不到任何记录。
        java.util.List<String> actionCodes = new java.util.ArrayList<>();
        if (!kw.isEmpty()) {
            for (Map.Entry<String, String> e : ACTION_LABEL.entrySet()) {
                if (e.getValue().contains(kw)) actionCodes.add(e.getKey());
            }
        }
        String actionClause = actionCodes.isEmpty() ? "false"
                : "l.action in (" + String.join(",", actionCodes.stream().map(x -> "'" + x + "'").toList()) + ")";

        String where = " where (cast(? as text) = '' "
                + " or lower(l.action) like lower('%' || cast(? as text) || '%') "
                + " or " + actionClause
                + " or lower(coalesce(u.nickname, '')) like lower('%' || cast(? as text) || '%') "
                + " or lower(coalesce(u.account, '')) like lower('%' || cast(? as text) || '%') "
                + " or coalesce(l.target_id, '') like '%' || cast(? as text) || '%') ";

        // count 与 list 的 where 占位符数量必须一致：这里统一传 5 个 kw
        Long total = jdbc.queryForObject(
                "select count(*) from admin_logs l left join users u on u.id = l.admin_id" + where,
                Long.class, kw, kw, kw, kw, kw);

        List<Map<String, Object>> rows = jdbc.queryForList(
                "select l.id, l.admin_id, l.action, l.target_type, l.target_id, "
                        + "l.old_value, l.new_value, l.ip, l.user_agent, l.created_at, "
                        + "u.nickname as admin_name, u.account as admin_account "
                        + "from admin_logs l left join users u on u.id = l.admin_id"
                        + where
                        + " order by l.created_at desc limit ? offset ?",
                kw, kw, kw, kw, kw, size, (p - 1) * size);

        List<Map<String, Object>> items = new ArrayList<>(rows.size());
        for (Map<String, Object> r : rows) items.add(dto(r));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total != null ? total : 0);
        result.put("page", p);
        result.put("pageSize", size);
        result.put("hasMore", (long) (p - 1) * size + rows.size() < (total != null ? total : 0));
        return result;
    }

    private Map<String, Object> dto(Map<String, Object> r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.get("id").toString());
        m.put("adminId", r.get("admin_id").toString());
        m.put("adminName", r.get("admin_name"));
        m.put("adminAccount", r.get("admin_account"));
        m.put("action", r.get("action"));
        m.put("targetType", r.get("target_type"));
        m.put("targetId", r.get("target_id"));
        m.put("oldValue", toJson(r.get("old_value")));
        m.put("newValue", toJson(r.get("new_value")));
        m.put("ip", r.get("ip"));
        m.put("userAgent", r.get("user_agent"));
        Object created = r.get("created_at");
        m.put("createdAt", created instanceof Timestamp ts ? ts.toLocalDateTime().toString()
                : created != null ? created.toString() : null);
        return m;
    }

    /** jsonb 列由 JDBC 取出可能是字符串或 PGobject，统一转成 JSON 字符串 */
    private Object toJson(Object raw) {
        if (raw == null) return null;
        String text = raw.toString();
        try {
            return mapper.readTree(text);
        } catch (Exception e) {
            return text;
        }
    }
}
