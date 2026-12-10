-- 系统设置默认值（可选；后台「系统设置」页保存时也会自动写入）
INSERT INTO system_settings (key, value, description, updated_at)
VALUES ('site_name', '"衣见倾心"'::jsonb, '站点名称', now())
ON CONFLICT (key) DO NOTHING;

INSERT INTO system_settings (key, value, description, updated_at)
VALUES ('site_description', '"AI 驱动的智能衣橱与穿搭推荐平台"'::jsonb, '站点简介', now())
ON CONFLICT (key) DO NOTHING;
