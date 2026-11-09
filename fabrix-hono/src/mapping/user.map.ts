export const USER_OTP_TYPES = {
    login: {
        label: '登录',
        validate: (type: string) => type === 'login',
    },
    reset_password: {
        label: '重置密码',
        validate: (type: string) => type === 'reset_password',
    },
} as const;