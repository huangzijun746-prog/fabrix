package com.yijianqinxin.ai;

import java.util.ArrayList;
import java.util.List;

/**
 * 衣橱模块提示词 —— 对齐 Node 版 src/lib/ai-prompts.ts 的 wardrobe 相关段落。
 * 文案与温度/maxTokens 逐字对齐，保证迁移后 AI 行为不变。
 */
public final class AiPrompts {

    private AiPrompts() {}

    /** 衣物分类码 → 中文 */
    public static String categoryCn(String category) {
        switch (category) {
            case "tops": return "上装";
            case "bottoms": return "下装";
            case "outerwear": return "外套";
            case "dresses": return "连衣裙";
            case "shoes": return "鞋子";
            case "accessories": return "配饰";
            default: return category;
        }
    }

    /* ── AI 识图 ───────────────────────────────── */

    private static final String WARDROBE_RECOGNIZE_SYSTEM = """
            你是一个专业时尚分析师，具有深厚的服装设计和搭配知识。请分析用户上传的服装图片，提供详细的服装信息。

            你需要识别并返回以下信息：
            1. title: 简洁的服装名称（如"黑色修身西装外套"）
            2. category: 分类，必须是以下之一: tops, bottoms, outerwear, dresses, shoes, accessories
            3. color: 主色调（如"黑色"、"深蓝"、"米白"）
            4. tags: 标签数组（3-6个，如["商务","正式","修身","羊毛"]）
            5. vector: 风格向量，每个维度 0-100 的整数：
               - formal: 正式程度（0=休闲 100=正式）
               - minimal: 极简程度（0=繁复 100=极简）
               - street: 街头程度（0=优雅 100=街头）
               - classic: 经典程度（0=前卫 100=经典）
               - cool: 色调冷暖（0=暖色 100=冷色）
            6. analysis: 详细分析对象：
               - style_identity: 风格定位（50字以内，如"都市商务精英风"）
               - visual_elements: 视觉元素描述（80字以内，描述颜色、图案、材质质感）
               - structure_details: 结构细节（80字以内，描述版型、剪裁、工艺特点）
               - fashion_analysis: 时尚解读（100字以内，当前潮流分析）
               - matching_advice: 搭配建议（100字以内，推荐搭配方案）

            请严格按照以下 JSON 格式返回，不要添加任何其他文字：
            {
              "title": "...",
              "category": "...",
              "color": "...",
              "tags": ["...", "..."],
              "vector": { "formal": 0, "minimal": 0, "street": 0, "classic": 0, "cool": 0 },
              "analysis": {
                "style_identity": "...",
                "visual_elements": "...",
                "structure_details": "...",
                "fashion_analysis": "...",
                "matching_advice": "..."
              }
            }""";

    public static AiClient.ChatCompletion buildWardrobeRecognizeMessages(String imageUrl) {
        List<AiClient.ContentPart> content = List.of(
                AiClient.ContentPart.text("请分析这张服装图片，返回结构化的服装数据。"),
                AiClient.ContentPart.image(imageUrl)
        );
        return new AiClient.ChatCompletion(
                List.of(
                        AiClient.ChatMessage.text("system", WARDROBE_RECOGNIZE_SYSTEM),
                        AiClient.ChatMessage.parts("user", content)
                ),
                0.3, 1024
        );
    }

    /* ── 穿搭点评（自己搭 / 今日实拍共用） ─────── */

    private static final String CRITIQUE_RUBRIC = """
            评分标准（0-100 整数）：
            - 90-100：配色、比例、层次、场合适配俱佳，可作范例
            - 75-89：整体协调，有一两处可优化
            - 60-74：基本得体，但存在明显可改进点
            - 40-59：协调性不足，建议调整
            - 0-39：搭配失衡，需要重新组合

            务必拉开区分度：好就是好，有问题就如实扣分，不要都落在 75-85 之间。

            返回 JSON：
            {
              "score": 0-100 的整数,
              "close": "你给这个分数时参照的标准（如「整体协调，一两处可优化」）",
              "verdict": "一句话总体评价（20字内）",
              "highlights": ["亮点（25字内）", "亮点"],
              "issues": ["可改进处（25字内）", "可改进处"],
              "occasion": "最适合的场合（10字内）",
              "advice": "一句具体可执行的建议（40字内）"
            }
            只返回 JSON，不要任何其他文字。""";

    private static final String CRITIQUE_COMMON = """
            点评要求：
            1. 只依据你看到的信息判断，不要臆造照片里没有的单品或颜色。
            2. 亮点和改进处各给 2-3 条，具体到单品，不要说「整体不错」这类空话。
            3. 改进建议要可执行，例如「换一条浅色下装」而不是「注意配色」。
            4. 语气像一位专业但不刻薄的造型师。""";

    /**
     * 「自己搭」：用户从衣橱里挑了几件凑成一套，请 AI 点评这个组合。
     * 点评对象是用户的组合判断，不是 AI 自己的推荐，因此不存在自评自夸。
     */
    private static final String OUTFIT_CRITIQUE_SYSTEM = "你是 衣见倾心 的 AI 穿搭顾问。用户从自己的衣橱里挑选了几件单品组成一套穿搭，请你点评这套组合搭配得怎么样。\n\n"
            + CRITIQUE_COMMON + "\n"
            + "5. 重点是这几件单品凑在一起的效果：配色是否协调、风格是否统一、层次与比例是否合理、适合什么场合。\n"
            + "6. 先看这套是否「成套」：缺鞋、缺下装，或者全是同一类单品，本身就是明显缺陷，要如实扣分。\n\n"
            + CRITIQUE_RUBRIC;

    /**
     * 「今日实拍」：用户上传今天实际穿着的全身照，点评真实上身效果。
     */
    private static final String WORN_LOOK_CRITIQUE_SYSTEM = "你是 衣见倾心 的 AI 穿搭顾问。用户上传了一张自己今天实际穿着的全身照，请你点评这身真实上身的穿搭。\n\n"
            + CRITIQUE_COMMON + "\n"
            + "5. 重点看真实上身后的效果：配色协调度、版型是否合身、身材比例、层次感、场合适配度。\n"
            + "6. 先确认照片是不是「一个人穿在身上的完整搭配」。如果只是单件衣物平铺、只有局部、或者根本看不清搭配关系，就直接给 20-35 分，并在 verdict 里写明「照片看不出完整穿搭」，不要凭想象补全出一套衣服来评。\n\n"
            + CRITIQUE_RUBRIC;

    /** 「自己搭」点评：带单品实物照 + 品类/颜色/标签元数据 + 用户身材画像 */
    public static AiClient.ChatCompletion buildOutfitCritiqueMessages(List<CritiqueItem> items) {
        return buildOutfitCritiqueMessages(items, null);
    }

    public static AiClient.ChatCompletion buildOutfitCritiqueMessages(List<CritiqueItem> items, BodyProfile body) {
        StringBuilder list = new StringBuilder();
        for (int idx = 0; idx < items.size(); idx++) {
            CritiqueItem i = items.get(idx);
            List<String> meta = new ArrayList<>();
            meta.add(categoryCn(i.category));
            if (i.color != null && !i.color.isEmpty()) meta.add(i.color);
            if (i.tags != null) for (String t : i.tags) {
                if (t != null && !t.isEmpty()) meta.add(t);
            }
            list.append(idx + 1).append(". ").append(i.title).append("（").append(String.join("、", meta)).append("）\n");
        }

        StringBuilder text = new StringBuilder();
        String bodyDesc = describeBodyProfile(body);
        if (!bodyDesc.isEmpty()) {
            text.append("用户身材画像：").append(bodyDesc).append("\n");
        }
        text.append("用户挑选的这套穿搭共 ").append(items.size()).append(" 件：\n")
            .append(list).append("\n下面是这几件单品的实物照片，请结合照片与用户身材特点点评这套组合。");

        List<AiClient.ContentPart> content = new ArrayList<>();
        content.add(AiClient.ContentPart.text(text.toString()));
        // 最多 4 张照片，对齐 Node 版 slice(0, 4)
        items.stream().limit(4).forEach(i -> content.add(AiClient.ContentPart.image(i.image)));

        return new AiClient.ChatCompletion(
                List.of(
                        AiClient.ChatMessage.text("system", OUTFIT_CRITIQUE_SYSTEM),
                        AiClient.ChatMessage.parts("user", content)
                ),
                0.4, 700
        );
    }

    /** 「今日实拍」点评：带一张全身照 + 用户身材画像 */
    public static AiClient.ChatCompletion buildWornLookCritiqueMessages(String photoUrl) {
        return buildWornLookCritiqueMessages(photoUrl, null);
    }

    public static AiClient.ChatCompletion buildWornLookCritiqueMessages(String photoUrl, BodyProfile body) {
        String bodyDesc = describeBodyProfile(body);
        String promptText = bodyDesc.isEmpty()
                ? "请点评我今天这身穿搭。"
                : "用户身材画像：" + bodyDesc + "\n请结合我的身材比例与版型合身度，点评我今天这身穿搭。";
        return new AiClient.ChatCompletion(
                List.of(
                        AiClient.ChatMessage.text("system", WORN_LOOK_CRITIQUE_SYSTEM),
                        AiClient.ChatMessage.parts("user", List.of(
                                AiClient.ContentPart.text(promptText),
                                AiClient.ContentPart.image(photoUrl)
                        ))
                ),
                0.4, 700
        );
    }

    /** 点评消息的单品入参 */
    public record CritiqueItem(String title, String category, String color, List<String> tags, String image) {}

    /* ── 今日 AI 搭配 ─────────────────────────── */

    private static final String BRAND_IDENTITY = """
            你是 衣见倾心 智能穿搭平台的 AI 写作助手。
            衣见倾心 是一个融合智能衣橱与穿搭社交的平台，面向年轻潮流人群。
            你的写作风格应该：简洁有力、时尚感强、富有感染力、避免过度使用形容词。""";

    /** 衣橱单品（搭配上下文用） */
    public record OutfitWardrobeItem(String id, String title, String category, String color,
                                     List<String> tags, Vector vector) {}

    /** 风格向量（搭配上下文用） */
    public record Vector(int formal, int minimal, int street, int classic, int cool) {}

    /** 用户身材数据（身高/体重/胸围/腰围/臀围） */
    public record BodyProfile(Double height, Double weight, Double bust, Double waist, Double hip) {}

    /** 搭配请求上下文 */
    public record OutfitContext(String weather, List<String> scheduleLabels,
                                List<OutfitWardrobeItem> wardrobeItems,
                                BodyProfile body) {}

    public static AiClient.ChatCompletion buildOutfitMessages(OutfitContext ctx) {
        String systemPrompt = BRAND_IDENTITY + """

                你是 衣见倾心 的 AI 穿搭师。根据用户的衣橱单品、天气、日程安排以及身材体型数据，为用户搭配一套今日穿搭方案。

                ## 规则
                - 必须凑齐一套完整穿搭：优先「上衣 + 下装 + 鞋子」三件都选上；天气冷时加外套，配饰可选
                - 严格按天气温度选衣物：低温（≤20°C）不选短裤短裙等清凉单品；高温（>28°C）不选外套
                - 每件单品的穿搭角色必须与它的实际品类一致（鞋就是鞋子，不能当上衣）
                - 结合用户的身高体重、三围与体型特征，优先挑选版型合身、扬长避短且能优化身材比例的单品组合
                - 给出一句简洁的搭配理由（60 字以内），说明为什么这样搭
                - 考虑日程场景匹配、单品颜色和风格协调
                - 返回 JSON，不要任何其他文字

                ## 返回格式
                {
                  "reason": "搭配理由",
                  "picks": [
                    { "id": "衣橱单品ID", "label": "穿搭角色" }
                  ]
                }""";

        StringBuilder userPrompt = new StringBuilder();
        if (ctx.weather() != null && !ctx.weather().isEmpty()) {
            userPrompt.append("今日天气：").append(ctx.weather()).append('\n');
        }
        if (ctx.scheduleLabels() != null && !ctx.scheduleLabels().isEmpty()) {
            userPrompt.append("今日日程：").append(String.join("、", ctx.scheduleLabels())).append('\n');
        }
        String bodyDesc = describeBodyProfile(ctx.body());
        if (!bodyDesc.isEmpty()) {
            userPrompt.append("用户身材画像：").append(bodyDesc).append('\n');
        }
        userPrompt.append("\n衣橱单品：\n");
        for (OutfitWardrobeItem item : ctx.wardrobeItems()) {
            Vector v = item.vector() != null ? item.vector()
                    : new Vector(50, 50, 50, 50, 50);
            String color = item.color() != null ? item.color() : "未知色";
            String tags = item.tags() != null ? String.join(",", item.tags()) : "";
            userPrompt.append("- [ID:").append(item.id()).append("] ").append(item.title())
                    .append(" / ").append(item.category())
                    .append(" / ").append(color)
                    .append(" / 标签:").append(tags)
                    .append(" / 正式").append(v.formal())
                    .append(" 极简").append(v.minimal())
                    .append(" 街头").append(v.street())
                    .append('\n');
        }
        userPrompt.append("\n请从上面的衣橱单品中挑选 2-4 件组成今日穿搭。");

        return new AiClient.ChatCompletion(
                List.of(
                        AiClient.ChatMessage.text("system", systemPrompt),
                        AiClient.ChatMessage.text("user", userPrompt.toString())
                ),
                0.7, 512
        );
    }

    /** 将身高/体重/胸腰臀三围转换为可供大模型直接利用的身材画像与体型版型提示 */
    public static String describeBodyProfile(BodyProfile body) {
        if (body == null) return "";
        List<String> parts = new ArrayList<>();
        if (body.height() != null) parts.add("身高" + stripZero(body.height()) + "cm");
        if (body.weight() != null) parts.add("体重" + stripZero(body.weight()) + "kg");
        if (body.bust() != null) parts.add("胸围" + stripZero(body.bust()) + "cm");
        if (body.waist() != null) parts.add("腰围" + stripZero(body.waist()) + "cm");
        if (body.hip() != null) parts.add("臀围" + stripZero(body.hip()) + "cm");
        if (parts.isEmpty()) return "";

        StringBuilder sb = new StringBuilder(String.join("，", parts));

        if (body.height() != null && body.weight() != null && body.height() > 0) {
            double h = body.height() / 100.0;
            double bmi = body.weight() / (h * h);
            String bmiHint = bmi < 18.5 ? "偏纤瘦（可适当叠穿增加层次感）"
                    : bmi < 24.0 ? "身材匀称"
                    : "偏丰满（优选垂坠利落、纵向拉长比例的版型）";
            sb.append("；体型参考：").append(bmiHint);
        }

        if (body.bust() != null && body.waist() != null && body.hip() != null
                && body.bust() > 0 && body.hip() > 0) {
            double bust = body.bust();
            double waist = body.waist();
            double hip = body.hip();
            double waistToHip = waist / hip;
            double waistToBust = waist / bust;

            String shape;
            String tip;
            if (Math.abs(bust - hip) <= 5.0 && waistToHip <= 0.76 && waistToBust <= 0.76) {
                shape = "沙漏型";
                tip = "腰臀曲线明显，适合收腰或高腰线单品凸显比例";
            } else if (hip - bust >= 5.0) {
                shape = "梨型";
                tip = "下半身量感偏重，适合上浅下深、上身增加视觉焦点，下装优选高腰A字或直筒阔腿修饰臀胯";
            } else if (bust - hip >= 5.0) {
                shape = "倒三角型";
                tip = "肩胸偏宽，适合简洁V领或垂坠感上装弱化上身量感，下装可用阔腿/微喇平衡比例";
            } else if (waistToHip >= 0.85 && waistToBust >= 0.85) {
                shape = "苹果型";
                tip = "腰腹较圆润，适合微宽松H型/V领与顺色纵向延伸线条，避免紧勒腰部";
            } else {
                shape = "直筒H型";
                tip = "上下围度均衡，适合通过叠穿、高腰线或材质对比塑造层次与腰线";
            }
            sb.append("；三围特征：").append(shape).append("（").append(tip).append("）");
        }
        return sb.toString();
    }

    /** 165.0 → "165"（对齐 JS 模板字符串的数字隐式转换） */
    private static String stripZero(double d) {
        if (d == Math.floor(d)) return String.valueOf((long) d);
        return String.valueOf(d);
    }
}
