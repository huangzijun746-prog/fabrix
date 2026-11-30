/**
 * WeatherCard — 今日天气卡片
 * 根据天气状况自动切换渐变背景、图标与动画
 */
import { Cloud, CloudRain, CloudSnow, CloudLightning, Sun, CloudSun, Cloudy, Wind as WindIcon, Thermometer, Wind } from "lucide-react";
import type { WeatherInfo } from "@/api/types";
import type { CSSProperties } from "react";

// ── 天气类型映射 ───────────────────────────────────────────────
type WeatherType = "sunny" | "partly" | "cloudy" | "rainy" | "snowy" | "stormy" | "windy";

export function detectWeatherType(condition: string): WeatherType {
  if (/雷|雷阵雨/.test(condition))                     return "stormy";
  if (/雪/.test(condition))                            return "snowy";
  if (/雨/.test(condition))                            return "rainy";
  if (/大风|狂风/.test(condition))                     return "windy";
  if (/晴/.test(condition) && /云|阴/.test(condition)) return "partly";
  if (/晴/.test(condition))                            return "sunny";
  if (/多云|阴/.test(condition))                      return "cloudy";
  return "cloudy";
}

const WEATHER_CONFIG: Record<WeatherType, {
  Icon: typeof Cloud;
  colorClass: string;
  iconBgClass: string;
  cardGradient: string;
}> = {
  sunny:  { Icon: Sun,            colorClass: "text-amber-500",  iconBgClass: "bg-amber-100/80",  cardGradient: "from-amber-50/80 via-orange-50/60 to-white" },
  partly: { Icon: CloudSun,       colorClass: "text-amber-400",  iconBgClass: "bg-amber-50",      cardGradient: "from-amber-50/60 via-sky-50/40 to-white" },
  cloudy: { Icon: Cloudy,         colorClass: "text-slate-400",  iconBgClass: "bg-slate-100/80",  cardGradient: "from-slate-50/80 via-neutral-50/60 to-white" },
  rainy:  { Icon: CloudRain,      colorClass: "text-blue-500",   iconBgClass: "bg-blue-100/80",   cardGradient: "from-blue-50/80 via-sky-50/60 to-white" },
  snowy:  { Icon: CloudSnow,      colorClass: "text-sky-400",    iconBgClass: "bg-sky-100/80",    cardGradient: "from-sky-50/80 via-indigo-50/40 to-white" },
  stormy: { Icon: CloudLightning, colorClass: "text-violet-500", iconBgClass: "bg-violet-100/80", cardGradient: "from-violet-50/80 via-purple-50/60 to-white" },
  windy:  { Icon: WindIcon,       colorClass: "text-teal-500",   iconBgClass: "bg-teal-100/80",   cardGradient: "from-teal-50/80 via-cyan-50/60 to-white" },
};

// ── WeatherIcon ───────────────────────────────────────────────
function WeatherIcon({ condition }: { condition: string }) {
  const { Icon, colorClass, iconBgClass } = WEATHER_CONFIG[detectWeatherType(condition)];
  return (
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${iconBgClass}`}>
      <Icon size={26} className={colorClass} />
    </div>
  );
}

// ── WeatherCard ───────────────────────────────────────────────
export interface WeatherCardProps {
  data: WeatherInfo | null;
  style?: CSSProperties;
}

export function WeatherCard({ data, style }: WeatherCardProps) {
  const gradient = data
    ? WEATHER_CONFIG[detectWeatherType(data.condition)].cardGradient
    : "from-white to-white";

  return (
    <div
      className={`rounded-2xl p-4 bg-gradient-to-br ${gradient}`}
      style={style}
    >
      <div className="flex items-center gap-1.5 text-neutral-500 mb-3">
        <Cloud size={13} />
        <span className="text-[10px] tracking-widest uppercase">今日天气</span>
      </div>

      {data ? (
        <>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-end gap-2">
                <span className="text-3xl font-semibold text-neutral-900 leading-none">{data.temp}</span>
                <span className="text-xs text-neutral-400 mb-0.5">{data.condition}</span>
              </div>
              <p className="text-[10px] text-neutral-400 mt-1">{data.city}</p>
            </div>
            <WeatherIcon condition={data.condition} />
          </div>
          <div className="mt-3 pt-3 border-t border-black/[0.05] flex items-center justify-between">
            <div className="flex items-center gap-1 text-neutral-400">
              <Thermometer size={11} />
              <span className="text-[10px]">{data.humidity}</span>
            </div>
            <div className="flex items-center gap-1 text-neutral-400">
              <Wind size={11} />
              <span className="text-[10px]">{data.wind}</span>
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-2 animate-pulse">
          <div className="h-8 w-20 bg-white/60 rounded" />
          <div className="h-3 w-12 bg-white/60 rounded" />
        </div>
      )}
    </div>
  );
}
