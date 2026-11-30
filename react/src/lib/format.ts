export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d >= 30) return `${Math.floor(d / 30)} 个月前`;
  if (d >= 1) return `${d} 天前`;
  const h = Math.floor(diff / 3600000);
  if (h >= 1) return `${h} 小时前`;
  const m = Math.floor(diff / 60000);
  if (m >= 1) return `${m} 分钟前`;
  return "刚刚";
}

export function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

/**
 * 本地时区的今天，格式 YYYY-MM-DD。
 *
 * 不要用 `toISOString().slice(0, 10)`：那是 UTC 日期，东八区凌晨 0–8 点
 * 会被算成前一天，日程会被分到错误的一天。
 */
export function localToday(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
