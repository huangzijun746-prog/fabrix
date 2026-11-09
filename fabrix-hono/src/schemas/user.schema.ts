import { z } from 'zod';

export const OTPUserSchema = z.object({
  phone: z.string().regex(/^1[3-9]\d{9}$/, "手机号格式不正确"),
  timestamp: z.number().int(),
});
export const CreateUserSchema = z.object({
  phone: z.string().regex(/^1[3-9]\d{9}$/, "手机号格式不正确"),
  code: z.string().regex(/^\d{6}$/, "验证码格式不正确"),
});
export const VirtualCodeSchema = z.object({
  phone: z.string().regex(/^1[3-9]\d{9}$/, "手机号格式不正确"),
  code: z.string().regex(/^\d{6}$/, "验证码格式不正确"),
});
export const RegisterSchema = z.object({
  account: z.string().trim().min(3, "账号至少 3 个字符").max(50, "账号最多 50 个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "账号只能包含字母、数字和下划线"),
  password: z.string().min(6, "密码至少 6 个字符").max(64, "密码最多 64 个字符"),
  nickname: z.string().trim().min(1).max(50).optional(),
});
export const PasswordLoginSchema = z.object({
  account: z.string().trim().min(1, "请输入账号").max(50),
  password: z.string().min(1, "请输入密码").max(64),
});
export const UpdateUserSchema = z.object({
  nickname: z.string().min(1).max(50).optional(),
  avatar: z.string().url().optional(),
  bio: z.string().max(200).optional(),
  height: z.number().min(50).max(250).optional(),
  weight: z.number().min(20).max(300).optional(),
  bust: z.number().min(50).max(200).optional(),
  waist: z.number().min(40).max(200).optional(),
  hip: z.number().min(50).max(200).optional(),
});