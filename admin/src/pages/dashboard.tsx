import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Flag,
  MessageSquare,
  ShieldAlert,
  Users,
} from "lucide-react";

import {
  getAdminMe,
  listAdminComments,
  listAdminPosts,
  listAdminReports,
  listAdminUsers,
} from "@/api/admin";
import { toast } from "@/components/toast";
import { Card, Loading, PageHeader } from "@/components/admin/ui";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    users: 0,
    posts: 0,
    comments: 0,
    pendingReports: 0,
  });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        await getAdminMe();
      } catch {
        // 后端 403：本地缓存的 role 已过期，回前台
        toast("当前账号已无管理员权限", "warn");
        navigate("/login", { replace: true });

        return;
      }
      try {
        const [users, posts, comments, reports] = await Promise.all([
          listAdminUsers({ pageSize: 1 }),
          listAdminPosts({ pageSize: 1 }),
          listAdminComments({ pageSize: 1 }),
          listAdminReports({ status: "pending", pageSize: 1 }),
        ]);

        if (!cancelled) {
          setStats({
            users: users.total,
            posts: posts.total,
            comments: comments.total,
            pendingReports: reports.total,
          });
        }
      } catch {
        if (!cancelled) toast("数据加载失败，请刷新重试", "error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const cards = [
    {
      label: "注册用户",
      value: stats.users,
      icon: Users,
      to: "/users",
      tone: "text-blue-500",
    },
    {
      label: "社区帖子",
      value: stats.posts,
      icon: ShieldAlert,
      to: "/posts",
      tone: "text-emerald-500",
    },
    {
      label: "评论总数",
      value: stats.comments,
      icon: MessageSquare,
      to: "/comments",
      tone: "text-amber-500",
    },
    {
      label: "待处理举报",
      value: stats.pendingReports,
      icon: Flag,
      to: "/reports",
      tone: "text-red-500",
    },
  ];

  return (
    <div>
      <PageHeader desc="社区运营数据与待办事项" title="概览" />
      {loading ? (
        <Loading />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map((c) => (
            <button
              key={c.label}
              className="text-left"
              onClick={() => navigate(c.to)}
            >
              <Card className="p-4 hover:border-neutral-200 transition-colors">
                <div className="flex items-center justify-between">
                  <div
                    className={`w-8 h-8 rounded-lg bg-neutral-50 flex items-center justify-center ${c.tone}`}
                  >
                    <c.icon size={15} />
                  </div>
                  <ArrowUpRight className="text-neutral-200" size={13} />
                </div>
                <p className="mt-3 text-2xl font-semibold tabular-nums text-neutral-900">
                  {c.value}
                </p>
                <p className="mt-0.5 text-xs text-neutral-400">{c.label}</p>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
