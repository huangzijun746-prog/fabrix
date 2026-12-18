import { useNavigate } from 'react-router-dom';
import {
  Bookmark, LogOut, ChevronRight, FileImage, Sparkles, KeyRound, Lock, ShieldCheck, Bell,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useNotificationStore } from '@/store/notification';
import { logout } from '@/api/auth';
import type { UserStats } from '@/api/user';

/** 独立部署的管理后台地址（构建时可通过 VITE_ADMIN_URL 覆盖） */
const ADMIN_URL = import.meta.env.VITE_ADMIN_URL || 'http://47.122.122.3:8080';

interface Props {
  stats: UserStats | null;
  collectCount?: number;
}

export default function ProfileMenu({ stats, collectCount = 0 }: Props) {
  const navigate = useNavigate();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const role = useAuthStore((s) => s.user?.role);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const clearUnread = useNotificationStore((s) => s.clearUnread);

  const handleLogout = async () => {
    await logout(); // 通知服务端使 token 失效
    clearUnread();
    clearAuth();    // 清除 auth localStorage + store
    navigate('/');
  };

  const sections = [
    {
      title: '我的服务',
      items: [
        {
          icon: Bell,
          label: '消息通知',
          desc: unreadCount > 0 ? `${unreadCount} 条未读` : '互动与动态提醒',
          badge: unreadCount > 0,
          onClick: () => navigate('/notifications'),
        },
        { icon: FileImage, label: '我的帖子', desc: `${stats?.postCount ?? 0} 篇`, onClick: () => navigate('/my-posts') },
        { icon: Sparkles, label: '我的搭配', desc: 'AI 穿搭方案', onClick: () => navigate('/outfit') },
        { icon: Bookmark, label: '我的收藏', desc: `${collectCount} 篇内容`, onClick: () => navigate('/wishlist') },
      ],
    },
    // 仅管理员可见；真正的权限由后端 @RequireRole 校验
    ...(role === 'admin'
      ? [
          {
            title: '系统',
            items: [
              {
                icon: ShieldCheck,
                label: '管理后台',
                desc: '独立后台系统',
                // 后台是独立应用，用新窗口打开，前台会话不受影响
                onClick: () => window.open(ADMIN_URL, '_blank', 'noopener,noreferrer'),
              },
            ],
          },
        ]
      : [
          {
            title: '系统',
            items: [
              { icon: KeyRound, label: '我有管理员邀请码', desc: '升级为管理员', onClick: () => navigate('/redeem-admin-invite') },
            ],
          },
        ]),
    {
      title: '账号',
      items: [
        { icon: Lock, label: '修改密码', onClick: () => navigate('/change-password') },
      ],
    } as const,
    {
      title: '',
      items: [
        { icon: LogOut, label: '退出登录', danger: true, onClick: handleLogout },
      ],
    },
  ] as const;

  return (
    <div className="mt-4 space-y-3 px-6 lg:px-8">
      {sections.map((section, si) => (
        <div key={si}>
          {section.title && (
            <p className="text-xs font-medium text-neutral-400 mb-2 tracking-wide">{section.title}</p>
          )}
          <div
            className="bg-white rounded-2xl border border-neutral-100 overflow-hidden"
            style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
          >
            {section.items.map((item, ii) => (
              <button
                key={item.label}
                onClick={item.onClick}
                className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-neutral-50 transition-colors
                  ${ii < section.items.length - 1 ? 'border-b border-neutral-50' : ''}
                  ${'danger' in item && item.danger ? 'text-red-500' : 'text-neutral-700'}`}
              >
                <item.icon size={16} className={'danger' in item && item.danger ? 'text-red-400' : 'text-neutral-400'} />
                <span className="flex-1 text-sm text-left font-medium">{item.label}</span>
                {'desc' in item && item.desc && (
                  <span
                    className={
                      'badge' in item && item.badge
                        ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500 text-white tabular-nums'
                        : 'text-xs text-neutral-400'
                    }
                  >
                    {item.desc}
                  </span>
                )}
                {!('danger' in item && item.danger) && <ChevronRight size={14} className="text-neutral-300" />}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
