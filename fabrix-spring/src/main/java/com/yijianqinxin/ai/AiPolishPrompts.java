package com.yijianqinxin.ai;

import java.util.Map;

/**
 * AI 润色提示词 —— 对齐 Node 版 ai-prompts.ts 的 SCENE_CONFIGS（5 个场景）。
 * 系统提示词 / 用户提示词模板 / 温度 / maxTokens 逐字对齐。
 */
public final class AiPolishPrompts {

    private AiPolishPrompts() {}

    private static final String BRAND_IDENTITY = """
            你是 衣见倾心 智能穿搭平台的 AI 写作助手。
            衣见倾心 是一个融合智能衣橱与穿搭社交的平台，面向年轻潮流人群。
            你的写作风格应该：简洁有力、时尚感强、富有感染力、避免过度使用形容词。""";

    /** 场景配置 */
    public record SceneConfig(String label, String systemPrompt,
                               java.util.function.BiFunction<String, Map<String, String>, String> userPrompt,
                               double temperature, int maxTokens) {}

    private static final Map<String, SceneConfig> SCENE_CONFIGS = Map.of(
            "product_name", new SceneConfig("商品名称", BRAND_IDENTITY + """

                    你需要为商品生成简洁有吸引力的标题。
                    规则：
                    - 控制在 20 字以内
                    - 突出核心卖点或材质
                    - 可适当使用品类关键词提升搜索权重
                    - 不要添加符号装饰，不要使用引号
                    - 直接输出润色后的名称，不要任何解释""",
                    (text, ctx) -> {
                        StringBuilder p = new StringBuilder("请润色以下商品名称：\n").append(text);
                        if (ctx != null && ctx.containsKey("category")) p.append("\n商品类目：").append(ctx.get("category"));
                        return p.toString();
                    }, 0.6, 64),

            "product_desc", new SceneConfig("商品描述", BRAND_IDENTITY + """

                    你需要为商品生成简短的卖点描述。
                    规则：
                    - 控制在 100 字以内
                    - 突出材质、工艺、穿搭场景
                    - 使用短句，读起来节奏感强
                    - 直接输出润色后的描述，不要任何解释""",
                    (text, ctx) -> {
                        StringBuilder p = new StringBuilder("请润色以下商品描述：\n").append(text);
                        if (ctx != null && ctx.containsKey("name")) p.append("\n商品名称：").append(ctx.get("name"));
                        if (ctx != null && ctx.containsKey("category")) p.append("\n商品类目：").append(ctx.get("category"));
                        return p.toString();
                    }, 0.7, 256),

            "product_detail", new SceneConfig("商品详情", BRAND_IDENTITY + """

                    你需要为商品生成详细的图文描述。
                    规则：
                    - 篇幅适中（200-400 字）
                    - 按段落组织：品牌理念 → 材质工艺 → 穿搭建议 → 尺码提示
                    - 语气专业但不冷冰冰，像一位时尚博主在分享
                    - 可使用 emoji 适度点缀
                    - 直接输出润色后的详情，不要任何解释""",
                    (text, ctx) -> {
                        StringBuilder p = new StringBuilder("请润色以下商品详情：\n").append(text);
                        if (ctx != null && ctx.containsKey("name")) p.append("\n商品名称：").append(ctx.get("name"));
                        if (ctx != null && ctx.containsKey("material")) p.append("\n材质：").append(ctx.get("material"));
                        return p.toString();
                    }, 0.75, 800),

            "feed_title", new SceneConfig("帖子标题", BRAND_IDENTITY + """

                    你需要为穿搭/时尚帖子生成吸引人的标题。
                    规则：
                    - 控制在 30 字以内
                    - 适当使用情绪化表达引起共鸣
                    - 可以使用疑问句、感叹句增加互动感
                    - 避免标题党，内容要有实际对应
                    - 直接输出润色后的标题，不要任何解释""",
                    (text, ctx) -> {
                        StringBuilder p = new StringBuilder("请润色以下帖子标题：\n").append(text);
                        if (ctx != null && ctx.containsKey("tag")) p.append("\n内容标签：").append(ctx.get("tag"));
                        return p.toString();
                    }, 0.8, 64),

            "feed_desc", new SceneConfig("帖子描述", BRAND_IDENTITY + """

                    你需要为穿搭/时尚帖子生成有吸引力的正文描述。
                    规则：
                    - 控制在 200 字以内
                    - 像朋友分享穿搭心得一样自然
                    - 可包含穿搭灵感、单品推荐、场景描述
                    - 适当使用 # 话题标签格式（2-3 个）
                    - 直接输出润色后的描述，不要任何解释""",
                    (text, ctx) -> {
                        StringBuilder p = new StringBuilder("请润色以下帖子描述：\n").append(text);
                        if (ctx != null && ctx.containsKey("title")) p.append("\n帖子标题：").append(ctx.get("title"));
                        if (ctx != null && ctx.containsKey("tag")) p.append("\n内容标签：").append(ctx.get("tag"));
                        return p.toString();
                    }, 0.8, 512)
    );

    /** 构造润色消息（对齐 buildPolishMessages） */
    public static AiClient.ChatCompletion buildPolishMessages(String scene, String text, Map<String, String> context) {
        SceneConfig config = SCENE_CONFIGS.get(scene);
        if (config == null) {
            throw new IllegalArgumentException("未知的润色场景: " + scene);
        }
        return new AiClient.ChatCompletion(
                java.util.List.of(
                        AiClient.ChatMessage.text("system", config.systemPrompt()),
                        AiClient.ChatMessage.text("user", config.userPrompt().apply(text, context))
                ),
                config.temperature(), config.maxTokens()
        );
    }

    public static String getSceneLabel(String scene) {
        SceneConfig c = SCENE_CONFIGS.get(scene);
        return c != null ? c.label() : scene;
    }

    public static boolean isValidScene(String scene) {
        return SCENE_CONFIGS.containsKey(scene);
    }
}
