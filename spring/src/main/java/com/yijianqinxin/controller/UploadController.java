package com.yijianqinxin.controller;

import com.yijianqinxin.common.ApiResponse;
import com.yijianqinxin.common.BusinessException;
import com.yijianqinxin.service.UploadService;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Map;

/**
 * 图片上传与同源代理 —— 对齐 Node 版路由前缀 POST /api/v1/upload/image，
 * 新增 GET /api/v1/upload/proxy 供前端画布拼贴与去背景安全读取 OSS 图片。
 */
@RestController
@RequestMapping("/api/v1/upload")
public class UploadController {

    private final UploadService uploadService;

    public UploadController(UploadService uploadService) {
        this.uploadService = uploadService;
    }

    @GetMapping("/proxy")
    public ResponseEntity<byte[]> proxyImage(@RequestParam("url") String url) {
        UploadService.ProxiedImage img = uploadService.fetchTrustedImage(url);
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(img.contentType());
        } catch (Exception e) {
            mediaType = MediaType.IMAGE_PNG;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                .body(img.bytes());
    }

    @PostMapping(value = "/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<Map<String, String>> uploadImage(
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
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            throw new BusinessException("图片上传失败", 500);
        }
    }
}
