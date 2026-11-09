import { Outlet } from "react-router-dom";

/**
 * 公开页面布局 — 无 Navbar（各页面自带），无底部 Tab
 * 用于首页等公开页面
 */
export default function PublicLayout() {
  return <Outlet />;
}
