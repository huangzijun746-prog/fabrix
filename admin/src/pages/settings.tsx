import { useEffect, useState } from "react";
import { Loader2, Save, Settings2 } from "lucide-react";

import {
  getAdminSettings,
  updateAdminSetting,
  type AdminSettings,
} from "@/api/admin";
import { toast } from "@/components/toast";
import { Card, errorToast, Loading, PageHeader } from "@/components/admin/ui";

function Field({
  label,
  desc,
  children,
}: {
  label: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-start gap-2 lg:gap-8 py-4 border-b border-neutral-50 last:border-0">
      <div className="lg:w-56 shrink-0">
        <p className="text-sm font-medium text-neutral-900">{label}</p>
        {desc && <p className="mt-0.5 text-[11px] text-neutral-400">{desc}</p>}
      </div>
      <div className="flex-1 max-w-md">{children}</div>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [siteName, setSiteName] = useState("");
  const [siteDescription, setSiteDescription] = useState("");

  useEffect(() => {
    let cancelled = false;

    getAdminSettings()
      .then((res) => {
        if (cancelled) return;
        setSettings(res);
        setSiteName(res.siteName);
        setSiteDescription(res.siteDescription);
      })
      .catch(() => {
        if (!cancelled) toast("加载系统设置失败", "error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (key: string, value: unknown) => {
    setSaving(key);
    try {
      const res = await updateAdminSetting(key, value);

      setSettings(res);
      setSiteName(res.siteName);
      setSiteDescription(res.siteDescription);
      toast("设置已保存", "success");
    } catch (e) {
      errorToast(e, "保存失败");
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader desc="站点信息与注册开关" title="系统设置" />
        <Card>
          <Loading />
        </Card>
      </div>
    );
  }

  if (!settings) {
    return (
      <div>
        <PageHeader desc="站点信息与注册开关" title="系统设置" />
        <Card className="p-10 text-center text-sm text-neutral-400">
          设置加载失败，请刷新重试
        </Card>
      </div>
    );
  }

  const dirtyName = siteName.trim() !== settings.siteName;
  const dirtyDesc = siteDescription.trim() !== settings.siteDescription;

  return (
    <div>
      <PageHeader desc="站点信息与注册开关，保存后立即生效" title="系统设置" />

      <Card className="px-5 lg:px-6">
        <Field desc="关闭后现有账号仍可登录，但不能注册新账号" label="开放注册">
          <div className="flex items-center gap-3">
            <button
              aria-checked={settings.registrationEnabled}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                settings.registrationEnabled
                  ? "bg-neutral-900"
                  : "bg-neutral-200"
              }`}
              disabled={saving === "registration_enabled"}
              role="switch"
              onClick={() =>
                save("registration_enabled", !settings.registrationEnabled)
              }
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.registrationEnabled
                    ? "translate-x-[22px]"
                    : "translate-x-0.5"
                }`}
              />
            </button>
            <span className="text-xs text-neutral-500">
              {settings.registrationEnabled ? "已开放" : "已关闭"}
            </span>
            {saving === "registration_enabled" && (
              <Loader2 className="animate-spin text-neutral-300" size={13} />
            )}
          </div>
          <p className="mt-2 text-[10px] text-neutral-400">
            管理员与已登录用户不受影响；手机号首次登录也会被拒绝。
          </p>
        </Field>

        <Field label="站点名称">
          <div className="flex items-center gap-2">
            <input
              className="flex-1 h-9 px-3 rounded-lg border border-neutral-200 bg-white text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
            />
            <button
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg text-xs text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40"
              disabled={!dirtyName || saving !== null}
              onClick={() => save("site_name", siteName.trim())}
            >
              <Save size={12} /> 保存
            </button>
          </div>
        </Field>

        <Field label="站点简介">
          <div className="flex items-start gap-2">
            <textarea
              className="flex-1 min-h-[72px] px-3 py-2 rounded-lg border border-neutral-200 bg-white text-sm text-neutral-900 focus:outline-none focus:border-neutral-900 resize-y"
              value={siteDescription}
              onChange={(e) => setSiteDescription(e.target.value)}
            />
            <button
              className="inline-flex items-center gap-1 px-3 h-9 rounded-lg text-xs text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40"
              disabled={!dirtyDesc || saving !== null}
              onClick={() => save("site_description", siteDescription.trim())}
            >
              <Save size={12} /> 保存
            </button>
          </div>
        </Field>
      </Card>

      <div className="mt-4 flex items-start gap-2 text-[11px] text-neutral-400">
        <Settings2 className="mt-0.5 shrink-0" size={13} />
        <p>
          设置保存在 <code className="text-neutral-500">system_settings</code>{" "}
          表（jsonb），后台只开放白名单内的键；每次修改都会写入操作日志。
        </p>
      </div>
    </div>
  );
}
