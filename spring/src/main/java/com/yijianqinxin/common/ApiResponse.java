package com.yijianqinxin.common;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * 统一响应结构 —— 对应 Node 版 responseHandler 的 resOk：
 * { success, message, data, requestId, datetime }
 */
public class ApiResponse<T> {

    private static final DateTimeFormatter FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private boolean success;
    private String message;
    private T data;
    private String requestId;
    private String datetime;

    public static <T> ApiResponse<T> ok(T data, String message, String requestId) {
        ApiResponse<T> r = new ApiResponse<>();
        r.success = true;
        r.message = message;
        r.data = data;
        r.requestId = requestId;
        r.datetime = LocalDateTime.now().format(FMT);
        return r;
    }

    /** 便捷版：requestId 从 RequestContext 取不到时先允许 null，由 ResponseBodyAdvice 补 */
    public static <T> ApiResponse<T> ok(T data, String message) {
        return ok(data, message, null);
    }

    public static ApiResponse<Void> error(String message, Object code, String requestId) {
        ApiResponse<Void> r = new ApiResponse<>();
        r.success = false;
        r.message = message;
        r.requestId = requestId;
        r.datetime = LocalDateTime.now().format(FMT);
        return r;
    }

    // error 结构里 code 是可选字段，序列化时保留位置
    public Object getCode() {
        return null;
    }

    public boolean isSuccess() { return success; }
    public String getMessage() { return message; }
    public T getData() { return data; }
    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getDatetime() { return datetime; }
}
