import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";

import Hero from "@/sections/hero";

function LandingHeader() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-white/60 backdrop-blur-xl border-b border-neutral-200/60 shadow-sm"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center justify-between">
        <span className="text-base font-semibold tracking-tight text-neutral-900 cursor-pointer">
          衣见倾心
        </span>

        <button
          className="text-xs font-medium h-8 px-5 rounded-full bg-neutral-900 text-white transition-all duration-300 hover:bg-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
          onClick={() => navigate("/login")}
        >
          登录 / 注册
        </button>
      </div>
    </header>
  );
}

/**
 * 落地页只剩首屏。
 * 原先首屏下方还有衣橱展示、AI 平台、商业方案、消费者、品牌横幅、页脚六个区块，
 * 以及首屏底部一个「了解更多」按钮和下滑提示；现在整段移除，
 * 用户从首页只能做一件事：开始体验（或登录 / 注册）。
 */
export default function IndexPage() {
  return (
    <div className="bg-white min-h-screen text-neutral-900">
      <LandingHeader />
      <Hero />
    </div>
  );
}
