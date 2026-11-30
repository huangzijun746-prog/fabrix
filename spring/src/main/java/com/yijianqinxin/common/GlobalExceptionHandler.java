package com.yijianqinxin.common;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.UUID;

/**
 * 全局异常处理 —— 对应 Node 版 ErrorManager。
 * 响应结构保持一致，前端 http.ts 依赖 message 字段做提示。
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse<Void>> business(BusinessException e, HttpServletRequest req) {
        return ResponseEntity.status(e.getStatus())
                .body(ApiResponse.error(e.getMessage(), e.getStatus(), requestId(req)));
    }

    /** Zod 校验失败在 Node 版统一返回 422「参数错误」 */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> invalid(MethodArgumentNotValidException e, HttpServletRequest req) {
        FieldError fe = e.getBindingResult().getFieldError();
        String msg = fe != null ? fe.getDefaultMessage() : "参数错误";
        return ResponseEntity.status(422)
                .body(ApiResponse.error(msg, 422, requestId(req)));
    }

    @ExceptionHandler({NoHandlerFoundException.class, NoResourceFoundException.class})
    public ResponseEntity<ApiResponse<Void>> notFound(Exception e, HttpServletRequest req) {
        String url = e instanceof NoHandlerFoundException n
                ? n.getRequestURL() : ((NoResourceFoundException) e).getResourcePath();
        return ResponseEntity.status(404)
                .body(ApiResponse.error("接口不存在: " + url, 404, requestId(req)));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> unhandled(Exception e, HttpServletRequest req) {
        log.error("Unhandled Server Error, requestId={}", requestId(req), e);
        String msg = e.getMessage() != null ? e.getMessage() : "未知服务器错误";
        return ResponseEntity.status(500)
                .body(ApiResponse.error(msg, 500, requestId(req)));
    }

    private String requestId(HttpServletRequest req) {
        Object id = req.getAttribute("requestId");
        return id != null ? id.toString() : UUID.randomUUID().toString().substring(0, 8);
    }
}
