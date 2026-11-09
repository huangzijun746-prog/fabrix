import { useNavigate } from "react-router-dom";

import { BokehField } from "@/components/auth/auth-atmosphere";

/**
 * 首屏。
 *
 * 原先是「整屏模糊大图 + 白字」，图撤掉后白字在白底上不可见，所以骨架一并重做：
 * 纯白底 + 弥散散景光斑，视觉主角交给字本身，与登录 / 注册页同源。
 * 氛围层复用 `BokehField`，参数与登录页完全一致，全站同一套空气感。
 *
 * 首屏下方原本还有六个介绍区块，以及「了解更多」按钮和下滑提示；
 * 现在整页只剩这一屏，所以那两处引导也一并去掉，页面不再产生滚动。
 */

/** 入场节奏：自上而下依次浮现，单位毫秒 */
const REVEAL = [0, 90, 180, 270];

export default function Hero() {
  const navigate = useNavigate();

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-white">
      {/* 氛围层：白底上的散景光斑，纯装饰 */}
      <div className="absolute inset-0 z-0">
        <BokehField />
      </div>

      <div className="relative z-10 w-full max-w-[720px] px-6 pt-20 pb-24 text-center">
        {/* 结形标记：首屏唯一的图像元素，给大字一个视觉落点 */}
        <img
          alt=""
          aria-hidden="true"
          className="mx-auto w-11 h-11 sm:w-12 sm:h-12 animate-rise motion-reduce:animate-none"
          height={48}
          src="/logo-96.png"
          style={{ animationDelay: `${REVEAL[0]}ms` }}
          width={48}
        />

        <h1
          className="mt-7 text-5xl sm:text-7xl lg:text-8xl font-semibold tracking-tight leading-[1.06] text-neutral-900 animate-rise motion-reduce:animate-none"
          style={{ animationDelay: `${REVEAL[1]}ms` }}
        >
          衣见倾心
        </h1>

        <p
          className="mx-auto mt-6 max-w-[26rem] text-[15px] sm:text-base leading-[1.9] text-neutral-500 animate-rise motion-reduce:animate-none"
          style={{ animationDelay: `${REVEAL[2]}ms` }}
        >
          不是选择风格，而是创造风格。
          <br />
          你的智能衣橱，懂你每一面。
        </p>

        <div
          className="mt-10 flex flex-wrap items-center justify-center gap-3 animate-rise motion-reduce:animate-none"
          style={{ animationDelay: `${REVEAL[3]}ms` }}
        >
          <button
            className="h-11 px-8 rounded-full bg-neutral-900 text-white text-sm font-medium transition-all duration-300 hover:bg-neutral-700 hover:shadow-[0_10px_30px_-12px_rgba(10,10,10,.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            onClick={() => navigate("/login")}
          >
            开始体验
          </button>
        </div>
      </div>
    </section>
  );
}
