/**
 * AI 润色提示词模板
 */

import type { ChatMessage, ContentPart, ImageContentPart } from './ai-client.js';

export type PolishScene =
    | 'product_name'
    | 'product_desc'
    | 'product_detail'
    | 'feed_title'
    | 'feed_desc';

interface SceneConfig {
    label: string;
    systemPrompt: string;
    userPromptTemplate: (text: string, context?: Record<string, string>) => string;
    temperature: number;
    maxTokens: number;
}

const BRAND_IDENTITY = `你是 衣见倾心 智能穿搭平台的 AI 写作助手。
衣见倾心 是一个融合智能衣橱与穿搭社交的平台，面向年轻潮流人群。
你的写作风格应该：简洁有力、时尚感强、富有感染力、避免过度使用形容词。`;

const SCENE_CONFIGS: Record<PolishScene, SceneConfig> = {
    product_name: {
        label: '商品名称',
        systemPrompt: `${BRAND_IDENTITY}
你需要为商品生成简洁有吸引力的标题。
规则：
- 控制在 20 字以内
- 突出核心卖点或材质
- 可适当使用品类关键词提升搜索权重
- 不要添加符号装饰，不要使用引号
- 直接输出润色后的名称，不要任何解释`,
        userPromptTemplate: (text, context) => {
            let prompt = `请润色以下商品名称：\n${text}`;
            if (context?.category) prompt += `\n商品类目：${context.category}`;
            return prompt;
        },
        temperature: 0.6,
        maxTokens: 64,
    },

    product_desc: {
        label: '商品描述',
        systemPrompt: `${BRAND_IDENTITY}
你需要为商品生成简短的卖点描述。
规则：
- 控制在 100 字以内
- 突出材质、工艺、穿搭场景
- 使用短句，读起来节奏感强
- 直接输出润色后的描述，不要任何解释`,
        userPromptTemplate: (text, context) => {
            let prompt = `请润色以下商品描述：\n${text}`;
            if (context?.name) prompt += `\n商品名称：${context.name}`;
            if (context?.category) prompt += `\n商品类目：${context.category}`;
            return prompt;
        },
        temperature: 0.7,
        maxTokens: 256,
    },

    product_detail: {
        label: '商品详情',
        systemPrompt: `${BRAND_IDENTITY}
你需要为商品生成详细的图文描述。
规则：
- 篇幅适中（200-400 字）
- 按段落组织：品牌理念 → 材质工艺 → 穿搭建议 → 尺码提示
- 语气专业但不冷冰冰，像一位时尚博主在分享
- 可使用 emoji 适度点缀
- 直接输出润色后的详情，不要任何解释`,
        userPromptTemplate: (text, context) => {
            let prompt = `请润色以下商品详情：\n${text}`;
            if (context?.name) prompt += `\n商品名称：${context.name}`;
            if (context?.material) prompt += `\n材质：${context.material}`;
            return prompt;
        },
        temperature: 0.75,
        maxTokens: 800,
    },

    feed_title: {
        label: '帖子标题',
        systemPrompt: `${BRAND_IDENTITY}
你需要为穿搭/时尚帖子生成吸引人的标题。
规则：
- 控制在 30 字以内
- 适当使用情绪化表达引起共鸣
- 可以使用疑问句、感叹句增加互动感
- 避免标题党，内容要有实际对应
- 直接输出润色后的标题，不要任何解释`,
        userPromptTemplate: (text, context) => {
            let prompt = `请润色以下帖子标题：\n${text}`;
            if (context?.tag) prompt += `\n内容标签：${context.tag}`;
            return prompt;
        },
        temperature: 0.8,
        maxTokens: 64,
    },

    feed_desc: {
        label: '帖子描述',
        systemPrompt: `${BRAND_IDENTITY}
你需要为穿搭/时尚帖子生成有吸引力的正文描述。
规则：
- 控制在 200 字以内
- 像朋友分享穿搭心得一样自然
- 可包含穿搭灵感、单品推荐、场景描述
- 适当使用 # 话题标签格式（2-3 个）
- 直接输出润色后的描述，不要任何解释`,
        userPromptTemplate: (text, context) => {
            let prompt = `请润色以下帖子描述：\n${text}`;
            if (context?.title) prompt += `\n帖子标题：${context.title}`;
            if (context?.tag) prompt += `\n内容标签：${context.tag}`;
            return prompt;
        },
        temperature: 0.8,
        maxTokens: 512,
    },
};

export function buildPolishMessages(
    scene: PolishScene,
    text: string,
    context?: Record<string, string>,
): { messages: ChatMessage[]; temperature: number; maxTokens: number } {
    const config = SCENE_CONFIGS[scene];
    if (!config) {
        throw new Error(`未知的润色场景: ${scene}`);
    }

    return {
        messages: [
            { role: 'system', content: config.systemPrompt },
            { role: 'user', content: config.userPromptTemplate(text, context) },
        ],
        temperature: config.temperature,
        maxTokens: config.maxTokens,
    };
}

export function getSceneLabel(scene: PolishScene): string {
    return SCENE_CONFIGS[scene]?.label ?? scene;
}

const WARDROBE_RECOGNIZE_SYSTEM = `你是一个专业时尚分析师，具有深厚的服装设计和搭配知识。请分析用户上传的服装图片，提供详细的服装信息。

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
}`;

export function buildWardrobeRecognizeMessages(imageUrl: string): {
    messages: ChatMessage[];
    temperature: number;
    maxTokens: number;
} {
    const content: ContentPart[] = [
        { type: 'text', text: '请分析这张服装图片，返回结构化的服装数据。' },
        { type: 'image_url', image_url: { url: imageUrl, detail: 'high' } },
    ];

    return {
        messages: [
            { role: 'system', content: WARDROBE_RECOGNIZE_SYSTEM },
            { role: 'user', content },
        ],
        temperature: 0.3,
        maxTokens: 1024,
    };
}

/**
 * 用视觉模型「读」用户真实的衣物照片，把画面转写成一整句生图提示词。
 * 上游生图接口不支持参考图，只能靠这一步把真实单品的信息带进提示词，
 * 让生成结果尽量贴近用户衣橱里的实物。
 */
const GARMENT_DESCRIBE_SYSTEM = `你是一位资深时尚摄影师。用户会给你若干张真实衣物的照片，请你把它们转写成一段用于 AI 生图的中文提示词。

要求：
1. 逐件如实描述：品类、颜色、版型轮廓、面料质感、图案与可见细节（如领型、纽扣、口袋、鞋型）。
2. 只描述照片里看得到的东西，不要臆造品牌、logo 或照片里没有的颜色。
3. 输出为一整段连贯的中文句子，把这几件单品组织成一套完整的穿搭描述，而不是逐条罗列。
4. 不要出现「照片中」「图片里」「如图」这类字眼，也不要写任何解释、标题或编号。
5. 只输出这段提示词本身，不要有引号包裹。`;

export function buildGarmentDescribeMessages(imageUrls: string[]): {
    messages: ChatMessage[];
    temperature: number;
    maxTokens: number;
} {
    const content: ContentPart[] = [
        { type: 'text', text: '请把这几张真实衣物照片转写成一段生图提示词。' },
        ...imageUrls.map((url): ImageContentPart => ({
            type: 'image_url',
            image_url: { url, detail: 'high' },
        })),
    ];

    return {
        messages: [
            { role: 'system', content: GARMENT_DESCRIBE_SYSTEM },
            { role: 'user', content },
        ],
        temperature: 0.2,
        maxTokens: 600,
    };
}

/**
 * 穿搭点评的评分标准与输出格式。
 * 「自己搭」和「今日实拍」两个入口共用同一份口径，
 * 否则同一套衣服在两个入口会拿到不同分数，用户会觉得评分是随口给的。
 *
 * 注意：不要把「分数区间」换成「带具体分数的参考穿搭」。试过，
 * 视觉模型会把所有输入都匹配到中间那条锚点（例如「灰T+灰运动裤=66」），
 * 不同穿搭反而更集中。区间法至少还能靠文字描述区分开。
 */
const CRITIQUE_RUBRIC = `评分标准（0-100 整数）：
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
只返回 JSON，不要任何其他文字。`;

const CRITIQUE_COMMON = `点评要求：
1. 只依据你看到的信息判断，不要臆造照片里没有的单品或颜色。
2. 亮点和改进处各给 2-3 条，具体到单品，不要说「整体不错」这类空话。
3. 改进建议要可执行，例如「换一条浅色下装」而不是「注意配色」。
4. 语气像一位专业但不刻薄的造型师。`;

/**
 * 「自己搭」：用户从衣橱里挑了几件凑成一套，请 AI 点评这个组合。
 * 点评对象是用户的组合判断，不是 AI 自己的推荐，因此不存在自评自夸。
 */
const OUTFIT_CRITIQUE_SYSTEM = `你是 衣见倾心 的 AI 穿搭顾问。用户从自己的衣橱里挑选了几件单品组成一套穿搭，请你点评这套组合搭配得怎么样。

${CRITIQUE_COMMON}
5. 重点是这几件单品凑在一起的效果：配色是否协调、风格是否统一、层次与比例是否合理、适合什么场合。
6. 先看这套是否「成套」：缺鞋、缺下装，或者全是同一类单品，本身就是明显缺陷，要如实扣分。

${CRITIQUE_RUBRIC}`;

/**
 * 「今日实拍」：用户上传今天实际穿着的全身照，点评真实上身效果。
 */
const WORN_LOOK_CRITIQUE_SYSTEM = `你是 衣见倾心 的 AI 穿搭顾问。用户上传了一张自己今天实际穿着的全身照，请你点评这身真实上身的穿搭。

${CRITIQUE_COMMON}
5. 重点看真实上身后的效果：配色协调度、版型是否合身、身材比例、层次感、场合适配度。
6. 先确认照片是不是「一个人穿在身上的完整搭配」。如果只是单件衣物平铺、只有局部、或者根本看不清搭配关系，就直接给 20-35 分，并在 verdict 里写明「照片看不出完整穿搭」，不要凭想象补全出一套衣服来评。

${CRITIQUE_RUBRIC}`;

/** 点评结果，两个入口共用 */
export interface OutfitCritique {
    score: number;
    verdict: string;
    highlights: string[];
    issues: string[];
    occasion: string;
    advice: string;
    /** 模型声称自己依据的评分档位，前端不展示，用于排查「分数总是同一个值」这类问题 */
    close?: string;
}

/** 「自己搭」点评：带单品实物照 + 品类/颜色/标签元数据 */
export function buildOutfitCritiqueMessages(input: {
    items: Array<{
        title: string;
        category: string;
        color?: string;
        tags: string[];
        image: string;
    }>;
}): { messages: ChatMessage[]; temperature: number; maxTokens: number } {
    const list = input.items
        .map((i, idx) => {
            const meta = [
                CATEGORY_CN[i.category] ?? i.category,
                i.color,
                ...(i.tags ?? []),
            ]
                .filter(Boolean)
                .join('、');
            return `${idx + 1}. ${i.title}（${meta}）`;
        })
        .join('\n');

    const content: ContentPart[] = [
        {
            type: 'text',
            text: `用户挑选的这套穿搭共 ${input.items.length} 件：\n${list}\n\n下面是这几件单品的实物照片，请结合照片点评这套组合。`,
        },
        ...input.items.slice(0, 4).map((i): ImageContentPart => ({
            type: 'image_url',
            image_url: { url: i.image, detail: 'high' },
        })),
    ];

    return {
        messages: [
            { role: 'system', content: OUTFIT_CRITIQUE_SYSTEM },
            { role: 'user', content },
        ],
        temperature: 0.4,
        maxTokens: 700,
    };
}

/** 「今日实拍」点评：带一张全身照 */
export function buildWornLookCritiqueMessages(photoUrl: string): {
    messages: ChatMessage[];
    temperature: number;
    maxTokens: number;
} {
    return {
        messages: [
            { role: 'system', content: WORN_LOOK_CRITIQUE_SYSTEM },
            {
                role: 'user',
                content: [
                    { type: 'text', text: '请点评我今天这身穿搭。' },
                    { type: 'image_url', image_url: { url: photoUrl, detail: 'high' } },
                ] as ContentPart[],
            },
        ],
        temperature: 0.4,
        maxTokens: 700,
    };
}

/** 衣物分类码 → 中文 */
const CATEGORY_CN: Record<string, string> = {
    tops: '上装',
    bottoms: '下装',
    outerwear: '外套',
    dresses: '连衣裙',
    shoes: '鞋子',
    accessories: '配饰',
};

export interface OutfitContext {
    weather?: string;
    scheduleLabels?: string[];
    wardrobeItems: Array<{
        id: string;
        title: string;
        category: string;
        color?: string;
        tags: string[];
        vector: { formal: number; minimal: number; street: number; classic: number; cool: number };
    }>;
    userProfile?: {
        height?: number | null;
        weight?: number | null;
        stylePreference?: string;
    };
}

export function buildOutfitMessages(ctx: OutfitContext): {
    messages: ChatMessage[];
    temperature: number;
    maxTokens: number;
} {
    let systemPrompt = `${BRAND_IDENTITY}

你是 衣见倾心 的 AI 穿搭师。根据用户的衣橱单品、天气、日程安排，为用户搭配一套今日穿搭方案。

## 规则
- 从衣橱中挑选 2-4 件单品组成一套完整穿搭
- 每件单品给出一个穿搭角色标签（如"外套"、"上衣"、"裤装"、"鞋子"、"配饰"）
- 给出一句简洁的搭配理由（60 字以内），说明为什么这样搭
- 考虑天气适宜性、日程场景匹配、单品颜色和风格协调
- 返回 JSON，不要任何其他文字

## 返回格式
{
  "reason": "搭配理由",
  "picks": [
    { "id": "衣橱单品ID", "label": "穿搭角色" }
  ]
}`;

    let userPrompt = '';
    if (ctx.weather) userPrompt += `今日天气：${ctx.weather}\n`;
    if (ctx.scheduleLabels?.length) userPrompt += `今日日程：${ctx.scheduleLabels.join('、')}\n`;
    if (ctx.userProfile) {
        const parts: string[] = [];
        if (ctx.userProfile.height) parts.push(`身高${ctx.userProfile.height}cm`);
        if (ctx.userProfile.weight) parts.push(`体重${ctx.userProfile.weight}kg`);
        if (ctx.userProfile.stylePreference) parts.push(`风格偏好：${ctx.userProfile.stylePreference}`);
        if (parts.length) userPrompt += `用户信息：${parts.join('，')}\n`;
    }
    userPrompt += `\n衣橱单品：\n`;
    for (const item of ctx.wardrobeItems) {
        userPrompt += `- [ID:${item.id}] ${item.title} / ${item.category} / ${item.color ?? '未知色'} / 标签:${item.tags.join(',')} / 正式${item.vector.formal} 极简${item.vector.minimal} 街头${item.vector.street}\n`;
    }
    userPrompt += `\n请从上面的衣橱单品中挑选 2-4 件组成今日穿搭。`;

    return {
        messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        maxTokens: 512,
    };
}

