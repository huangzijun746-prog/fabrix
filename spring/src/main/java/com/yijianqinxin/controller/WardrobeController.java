package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.dto.WardrobeDtos.AddItemRequest;
import com.yijianqinxin.dto.WardrobeDtos.AiOutfitRequest;
import com.yijianqinxin.dto.WardrobeDtos.CritiqueRequest;
import com.yijianqinxin.dto.WardrobeDtos.CritiqueWornRequest;
import com.yijianqinxin.dto.WardrobeDtos.PatchItemRequest;
import com.yijianqinxin.dto.WardrobeDtos.RecognizeRequest;
import com.yijianqinxin.dto.WardrobeDtos.SaveOutfitRequest;
import com.yijianqinxin.security.AuthRequired;
import com.yijianqinxin.service.UploadService;
import com.yijianqinxin.service.WardrobeService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 衣橱管理控制器 —— 对齐 Node 版 wardrobe.controller.ts 的全部 12 条路由。
 * 所有路由都在 tokenManager.authenticate() 之后（@AuthRequired）。
 */
@RestController
@RequestMapping("/api/v1/wardrobe")
@AuthRequired
public class WardrobeController {

    private final WardrobeService wardrobeService;
    private final UploadService uploadService;

    public WardrobeController(WardrobeService wardrobeService, UploadService uploadService) {
        this.wardrobeService = wardrobeService;
        this.uploadService = uploadService;
    }

    /** AuthInterceptor 放进 request 的 uid 是 String，这里统一转成 UUID */
    private static UUID uid(HttpServletRequest request) {
        return UUID.fromString((String) request.getAttribute("uid"));
    }

    /** POST /upload —— multipart 上传图片到 OSS */
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Map<String, String>> upload(
            @RequestParam(value = "file", required = false) MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("请上传图片文件", 400);
        }
        try {
            String url = uploadService.upload(
                    file.getBytes(),
                    file.getOriginalFilename(),
                    file.getContentType()
            );
            return ApiResponse.ok(Map.of("url", url), "上传成功");
        } catch (IOException e) {
            throw new BusinessException("图片上传失败", 500);
        }
    }

    /** GET /items?category= */
    @GetMapping("/items")
    public ApiResponse<List<Map<String, Object>>> getItems(
            HttpServletRequest request,
            @RequestParam(value = "category", required = false) String category) {
        List<Map<String, Object>> data = wardrobeService.getItems(uid(request), category);
        return ApiResponse.ok(data, "获取衣橱成功");
    }

    /** POST /items */
    @PostMapping("/items")
    public ApiResponse<Map<String, Object>> addItem(
            HttpServletRequest request,
            @Valid @RequestBody AddItemRequest body) {
        Map<String, Object> data = wardrobeService.addItem(uid(request), body);
        return ApiResponse.ok(data, "添加成功");
    }

    /** PATCH /items/:id */
    @PatchMapping("/items/{id}")
    public ApiResponse<Map<String, Object>> updateItem(
            HttpServletRequest request,
            @PathVariable String id,
            @Valid @RequestBody PatchItemRequest patch) {
        Map<String, Object> data = wardrobeService.updateItem(uid(request), id, patch);
        return ApiResponse.ok(data, "更新成功");
    }

    /** DELETE /items/:id */
    @DeleteMapping("/items/{id}")
    public ApiResponse<Void> deleteItem(HttpServletRequest request, @PathVariable String id) {
        wardrobeService.deleteItem(uid(request), id);
        return ApiResponse.ok(null, "删除成功");
    }

    /** POST /ai-recognize —— AI 识图 */
    @PostMapping("/ai-recognize")
    public ApiResponse<Map<String, Object>> aiRecognize(@Valid @RequestBody RecognizeRequest body) {
        Map<String, Object> data = wardrobeService.aiRecognize(body.imageUrl());
        return ApiResponse.ok(data, "AI 识图成功");
    }

    /** POST /ai-outfit —— 从衣橱生成今日 AI 搭配 */
    @PostMapping("/ai-outfit")
    public ApiResponse<Map<String, Object>> aiOutfit(
            HttpServletRequest request,
            @RequestBody(required = false) AiOutfitRequest body) {
        AiOutfitRequest ctx = body != null ? body : new AiOutfitRequest(null, null, null);
        Map<String, Object> data = wardrobeService.aiOutfit(
                uid(request), ctx.weather(), ctx.schedule(),
                Boolean.TRUE.equals(ctx.force())
        );
        return ApiResponse.ok(data, "AI 搭配生成成功");
    }

    /**
     * POST /critique —— 「自己搭」点评：用户从衣橱挑几件组成一套，AI 点评这个组合
     */
    @PostMapping("/critique")
    public ApiResponse<Map<String, Object>> critiqueOutfit(
            HttpServletRequest request,
            @Valid @RequestBody CritiqueRequest body) {
        Map<String, Object> data = wardrobeService.critiqueOutfit(uid(request), body.itemIds());
        return ApiResponse.ok(data, "点评完成");
    }

    /**
     * POST /critique-worn —— 「今日实拍」点评：上传一张全身照，AI 点评真实上身效果
     */
    @PostMapping("/critique-worn")
    public ApiResponse<Map<String, Object>> critiqueWornLook(
            HttpServletRequest request,
            @Valid @RequestBody CritiqueWornRequest body) {
        Map<String, Object> data = wardrobeService.critiqueWornLook(uid(request), body.photoUrl());
        return ApiResponse.ok(data, "点评完成");
    }

    // ── 搭配收藏 ──────────────────────────────

    /** GET /outfits */
    @GetMapping("/outfits")
    public ApiResponse<List<Map<String, Object>>> listOutfits(HttpServletRequest request) {
        List<Map<String, Object>> data = wardrobeService.listOutfits(uid(request));
        return ApiResponse.ok(data, "获取搭配成功");
    }

    /** POST /outfits —— 收藏一套搭配 */
    @PostMapping("/outfits")
    public ApiResponse<Map<String, Object>> saveOutfit(
            HttpServletRequest request,
            @Valid @RequestBody SaveOutfitRequest body) {
        Map<String, Object> data = wardrobeService.saveOutfit(
                uid(request), body.reason(), body.itemIds(), body.imageUrl());
        return ApiResponse.ok(data, "收藏成功");
    }

    /** DELETE /outfits/:id */
    @DeleteMapping("/outfits/{id}")
    public ApiResponse<Void> deleteOutfit(HttpServletRequest request, @PathVariable String id) {
        wardrobeService.deleteOutfit(uid(request), id);
        return ApiResponse.ok(null, "已删除");
    }
}
