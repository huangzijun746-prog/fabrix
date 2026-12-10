import { useAuthStore } from "@/store/auth";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:3100/api";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions<B = unknown> {
  method?: Method;
  body?: B;
  headers?: Record<string, string>;
  params?: Record<string, string | number | undefined>;
  skipAuth?: boolean;
  silent?: boolean;
  _retry?: boolean;
}

function getToken(): string | null {
  return useAuthStore.getState().token ?? null;
}

function getRefreshToken(): string | null {
  return useAuthStore.getState().refreshToken ?? null;
}

function setTokens(accessToken: string, refreshToken: string) {
  // 直接更新 Zustand 内存状态 → persist 中间件会自动同步到 localStorage
  // 避免只改 localStorage 而内存仍持旧 token 导致后续覆盖
  useAuthStore.setState({ token: accessToken, refreshToken });
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ToastFn = (msg: string, type?: "error" | "warn" | "info") => void;
type ClearAuthFn = () => void;
type UpdateRoleFn = (id: string, role: string) => void;

let _toast: ToastFn | null = null;
let _clearAuth: ClearAuthFn | null = null;
let _updateUserRole: UpdateRoleFn | null = null;

export function registerHttpHandlers(toast: ToastFn, onAuthFail: ClearAuthFn) {
  _toast = toast;
  _clearAuth = onAuthFail;
}

export function registerRoleUpdater(fn: UpdateRoleFn) {
  _updateUserRole = fn;
}

function handleApiError(err: ApiError, silent: boolean, skipAuth = false) {
  // 401 的 token 刷新流程只对携带 token 的请求生效（http() 里已处理）；
  // skipAuth 的请求（登录 / 注册等）拿到 401 是业务错误（如密码错误），必须提示
  if (err.status === 401 && !skipAuth) return;
  if (!silent) {
    _toast?.(err.message || "请求失败，请稍后重试", "error");
  }
}

/** 401 最终处理：refresh 也失败后才真正下线 */
function handleAuthExpired() {
  _clearAuth?.();
  _toast?.("登录已过期，请重新登录", "warn");
}

let _refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (_refreshing) return _refreshing;

  _refreshing = (async () => {
    const rt = getRefreshToken();
    if (!rt) return false;
    try {
      const res = await fetch(`${API_BASE}/v1/users/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${rt}`,
        },
      });
      if (!res.ok) return false;
      const json = await res.json() as {
        data?: {
          token?: { accessToken: string; refreshToken: string };
          user?: { id: string; role: string };
        }
      };
      const tokens = json.data?.token;
      if (!tokens) return false;
      setTokens(tokens.accessToken, tokens.refreshToken);

      // 如果返回了用户信息（含最新 role），同步到 auth store
      const updatedUser = json.data?.user;
      if (updatedUser && _updateUserRole) {
        _updateUserRole(updatedUser.id, updatedUser.role);
      }
      return true;
    } catch {
      return false;
    } finally {
      _refreshing = null;
    }
  })();

  return _refreshing;
}

export async function http<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, headers = {}, params, skipAuth = false, silent = false, _retry = false } = options;

  const token = skipAuth ? null : getToken();
  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };
  if (token) reqHeaders["Authorization"] = `Bearer ${token}`;

  // Build URL with params - use string concatenation to properly handle full API_BASE
  let fullUrl = `${API_BASE}${path}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value));
      }
    });
    const qs = searchParams.toString();
    if (qs) fullUrl += '?' + qs;
  }

  let res: Response;
  try {
    res = await fetch(fullUrl, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new ApiError(0, "NETWORK_ERROR", "网络连接失败，请检查网络");
    if (!silent) _toast?.(err.message, "error");
    throw err;
  }

  // ── 401 Token 刷新流程 ──
  if (res.status === 401 && !skipAuth) {
    if (!_retry) {
      // 首次 401：尝试用 refreshToken 换新 accessToken
      const refreshed = await tryRefresh();
      if (refreshed) {
        // 拿到新 token，立即用新 token 重发原请求
        return http<T>(path, { ...options, _retry: true });
      }
      // refreshToken 也过期了 → 真正下线
      handleAuthExpired();
      throw new ApiError(401, "TOKEN_EXPIRED", "登录已过期，请重新登录");
    }
    // _retry=true 但依然 401 → 新 token 也无效，彻底下线
    handleAuthExpired();
    throw new ApiError(401, "TOKEN_INVALID", "登录已过期，请重新登录");
  }

  if (!res.ok) {
    let code = "UNKNOWN_ERROR";
    let message = `HTTP ${res.status}`;
    try {
      const err = (await res.json()) as { code?: string; message?: string };
      code = err.code ?? code;
      message = err.message ?? message;
    } catch { /* ignore */ }
    const apiErr = new ApiError(res.status, code, message);
    handleApiError(apiErr, silent, skipAuth);
    throw apiErr;
  }

  if (res.status === 204) return undefined as T;
  const json = await res.json() as { data?: T; success?: boolean } & Record<string, unknown>;
  return (json.data !== undefined ? json.data : json) as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) =>
    http<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method">) =>
    http<T>(path, { ...opts, method: "POST", body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method">) =>
    http<T>(path, { ...opts, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method">) =>
    http<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) =>
    http<T>(path, { ...opts, method: "DELETE" }),
};
