package com.yijianqinxin.dto;

import jakarta.validation.constraints.*;

import java.util.List;

/**
 * 衣橱模块请求 DTO —— 校验规则对齐 Node 版 wardrobe.controller.ts 的 Zod schema。
 */
public final class WardrobeDtos {

    private WardrobeDtos() {}

    /** 风格向量（对齐 VectorSchema） */
    public record Vector(
            @NotNull @DecimalMin("0") @DecimalMax("100") Integer formal,
            @NotNull @DecimalMin("0") @DecimalMax("100") Integer minimal,
            @NotNull @DecimalMin("0") @DecimalMax("100") Integer street,
            @NotNull @DecimalMin("0") @DecimalMax("100") Integer classic,
            @NotNull @DecimalMin("0") @DecimalMax("100") Integer cool) {

        @Override
        public String toString() {
            return "{\"formal\":" + formal + ",\"minimal\":" + minimal + ",\"street\":" + street
                    + ",\"classic\":" + classic + ",\"cool\":" + cool + "}";
        }
    }

    /** AI 分析（对齐 AIAnalysisSchema，全字段可选） */
    public record AiAnalysis(
            String style_identity,
            String visual_elements,
            String structure_details,
            String fashion_analysis,
            String matching_advice) {}

    /** 新增衣物（对齐 AddItemSchema） */
    public record AddItemRequest(
            @NotBlank @org.hibernate.validator.constraints.URL(message = "图片地址格式不正确") String image,
            @NotBlank @Size(min = 1, max = 200) String title,
            String desc,
            @NotBlank @Pattern(regexp = "tops|bottoms|outerwear|dresses|shoes|accessories",
                    message = "category 必须是 tops/bottoms/outerwear/dresses/shoes/accessories") String category,
            String color,
            String brand,
            String purchasedAt,
            List<String> tags,
            Vector vector,
            Boolean aiGenerated,
            AiAnalysis aiAnalysis) {}

    /** 更新衣物（对齐 PatchItemSchema，全字段可选；支持抠图后替换图片） */
    public record PatchItemRequest(
            @org.hibernate.validator.constraints.URL(message = "图片地址格式不正确") String image,
            @Size(min = 1, max = 200) String title,
            String desc,
            List<String> tags,
            Vector vector) {}

    /** AI 识图 */
    public record RecognizeRequest(@NotBlank @org.hibernate.validator.constraints.URL String imageUrl) {}

    /** 今日 AI 搭配 */
    public record AiOutfitRequest(String weather, List<String> schedule, Boolean force) {}

    /** 「自己搭」点评 */
    public record CritiqueRequest(@NotEmpty @Size(min = 2, max = 8) List<String> itemIds) {}

    /** 「今日实拍」点评 */
    public record CritiqueWornRequest(@NotBlank @org.hibernate.validator.constraints.URL String photoUrl) {}

    /** 收藏搭配 */
    public record SaveOutfitRequest(
            @NotBlank String reason,
            @NotNull List<String> itemIds,
            @org.hibernate.validator.constraints.URL String imageUrl) {}
}
