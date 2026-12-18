/**
 * Auth API
 */
import { api } from '@/lib/http';

export interface LoginParams {
  phone: string;
  code: string;
}

export interface VirtualCodeParams {
  phone: string;
  code: string;
  type?: "login" | "reset";
}

export interface PasswordLoginParams {
  account: string;
  password: string;
}

export interface RegisterParams {
  account: string;
  password: string;
  nickname?: string;
  phone?: string;
}

export interface ResetPasswordParams {
  phone: string;
  code: string;
  newPassword: string;
}

export interface AuthResponse {
  uid: string;
  token: {
    accessToken: string;
    refreshToken: string;
  };
}

export interface UserProfile {
  id: string;
  phone: string | null;
  nickname: string | null;
  avatar: string | null;
  createdAt: string | null;
  role?: "user" | "studio" | "admin";
  // 人体数据
  height?: number | null;
  weight?: number | null;
  bust?: number | null;
  waist?: number | null;
  hip?: number | null;
}

/** 上报前端生成的虚拟验证码（不发送真实短信） */
export async function sendVirtualCode(params: VirtualCodeParams): Promise<void> {
  await api.post(
    '/v1/users/otp/virtual',
    { phone: params.phone, code: params.code, ...(params.type ? { type: params.type } : {}) },
    { skipAuth: true }
  );
}

/** 登录/注册（验证码） */
export async function login(params: LoginParams): Promise<AuthResponse> {
  return api.post<AuthResponse>(
    '/v1/users',
    { phone: params.phone, code: params.code },
    { skipAuth: true }
  );
}

/** 账号密码登录 */
export async function loginWithPassword(params: PasswordLoginParams): Promise<AuthResponse> {
  return api.post<AuthResponse>('/v1/users/login/password', params, { skipAuth: true });
}

/** 账号密码注册 */
export async function register(params: RegisterParams): Promise<AuthResponse> {
  return api.post<AuthResponse>('/v1/users/register', params, { skipAuth: true });
}

/** 忘记密码：通过已绑定手机号与验证码重置密码 */
export async function resetPasswordByPhone(params: ResetPasswordParams): Promise<void> {
  await api.post('/v1/users/password/reset', params, { skipAuth: true });
}

/** 获取当前用户信息 */
export async function getMe(): Promise<UserProfile> {
  return api.get<UserProfile>('/v1/users/me');
}

/** 退出登录（服务端使 token 失效） */
export async function logout(): Promise<void> {
  // 发送退出请求（服务端会使该用户的 refreshToken 版本递增）
  // 即使请求失败，前端也会清除本地状态
  try {
    await api.post('/v1/users/me/logout', undefined, { silent: true });
  } catch { /* 忽略错误，前端状态已清除 */ }
}
