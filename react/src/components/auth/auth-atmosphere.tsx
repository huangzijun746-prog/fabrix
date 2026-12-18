import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * 登录 / 注册页的背景氛围层。
 *
 * 纯白底 + 静态弥散散景光斑（bokeh）：低透明度、模糊、大小不一的浅灰圆盘，
 * 沿四边与角落分布，只作氛围纹理，不抢主体焦点，不做动画。
 */

type Bokeh = {
  /** 水平位置 */
  x: string;
  /** 垂直位置 */
  y: string;
  /** 直径 */
  s: number;
  /** 透明度 */
  o: number;
  /** 模糊半径 */
  b: number;
};

// 左边一列
const LEFT: Bokeh[] = [
  { x: "6%", y: "14%", s: 150, o: 0.085, b: 2.5 },
  { x: "15%", y: "8%", s: 62, o: 0.07, b: 1.5 },
  { x: "3%", y: "34%", s: 34, o: 0.075, b: 1 },
  { x: "10%", y: "52%", s: 104, o: 0.055, b: 3 },
  { x: "4%", y: "72%", s: 48, o: 0.08, b: 1.2 },
  { x: "17%", y: "86%", s: 132, o: 0.05, b: 3.5 },
  { x: "26%", y: "66%", s: 26, o: 0.06, b: 0.8 },
  { x: "22%", y: "24%", s: 20, o: 0.05, b: 0.6 },
];

// 右边一列
const RIGHT: Bokeh[] = [
  { x: "78%", y: "10%", s: 118, o: 0.06, b: 3 },
  { x: "90%", y: "22%", s: 44, o: 0.085, b: 1 },
  { x: "96%", y: "40%", s: 168, o: 0.045, b: 4 },
  { x: "74%", y: "44%", s: 22, o: 0.055, b: 0.8 },
  { x: "86%", y: "60%", s: 72, o: 0.07, b: 1.8 },
  { x: "80%", y: "78%", s: 140, o: 0.055, b: 3.5 },
  { x: "94%", y: "88%", s: 56, o: 0.08, b: 1.2 },
  { x: "68%", y: "92%", s: 28, o: 0.05, b: 0.8 },
];

// 上下零散几颗，补满留白
const SCATTER: Bokeh[] = [
  { x: "44%", y: "4%", s: 88, o: 0.045, b: 2.5 },
  { x: "56%", y: "96%", s: 96, o: 0.04, b: 2.5 },
  { x: "36%", y: "90%", s: 36, o: 0.045, b: 1 },
  { x: "62%", y: "2%", s: 30, o: 0.04, b: 0.8 },
];

export const BOKEH: Bokeh[] = [...LEFT, ...RIGHT, ...SCATTER];

/**
 * 散景纹理本体：两层弥散团 + 一组圆点。绝对定位铺满父容器，
 * 自带 `aria-hidden`，由调用方决定是固定还是随区块滚动。
 * 首屏（Hero）与登录 / 注册页共用同一份参数，保证全站氛围一致。
 */
export function BokehField() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* 底层：大尺寸低透明度的弥散团，给白底一点极弱的起伏 */}
      <div
        className="absolute -top-[18%] -left-[14%] w-[62vw] h-[62vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(10,10,10,.075), rgba(10,10,10,0) 70%)",
          filter: "blur(90px)",
        }}
      />
      <div
        className="absolute -bottom-[22%] -right-[16%] w-[58vw] h-[58vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(10,10,10,.06), rgba(10,10,10,0) 70%)",
          filter: "blur(90px)",
        }}
      />

      {/* 上层：散景圆点。中心稍实、向外连续衰减到底，是弥散不是描边的环 */}
      {BOKEH.map((d, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            left: d.x,
            top: d.y,
            width: d.s,
            height: d.s,
            opacity: d.o,
            filter: `blur(${d.b}px)`,
            background:
              "radial-gradient(circle at 50% 50%, rgba(10,10,10,.46) 0%, rgba(10,10,10,.44) 48%, rgba(10,10,10,.54) 72%, rgba(10,10,10,.30) 86%, rgba(10,10,10,.10) 95%, rgba(10,10,10,0) 100%)",
          }}
        />
      ))}
    </div>
  );
}

/**
 * 固定铺满视口的氛围层，放在页面内容之下（z-0），不接收指针事件。
 * 登录 / 注册页用这个：视口固定，滚动时氛围不动。
 */
export function AuthAtmosphere() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <BokehField />
    </div>
  );
}

/**
 * 登录 / 注册两页共用的落地骨架：纯白底、内容垂直居中、无卡片边框。
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col bg-white">
      <AuthAtmosphere />

      {/* 品牌标：跟随文档流，矮视口下不会压到表单 */}
      <header className="relative z-10 px-6 pt-6 lg:px-12 lg:pt-8">
        <Link
          className="inline-block text-neutral-900 no-underline tracking-tight"
          to="/"
        >
          <span className="text-lg font-semibold">衣见倾心</span>
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-8 lg:py-12">
        <div className="w-full max-w-[352px]">{children}</div>
      </main>
    </div>
  );
}
