import { useState, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  images: string[];
}

export default function ImageCarousel({ images }: Props) {
  const [current, setCurrent] = useState(0);
  const touchStart = useRef(0);

  const prev = () => setCurrent((c) => (c > 0 ? c - 1 : c));
  const next = () => setCurrent((c) => (c < images.length - 1 ? c + 1 : c));

  return (
    <div
      className="relative w-full bg-neutral-100 rounded-2xl overflow-hidden select-none"
      onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touchStart.current;
        if (dx > 50) prev();
        else if (dx < -50) next();
      }}
    >
      <div className="relative w-full aspect-[3/4] lg:aspect-[4/5] lg:max-h-[600px]">
        {images.map((src, i) => (
          <img
            key={i}
            src={src}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
            style={{ opacity: i === current ? 1 : 0, zIndex: i === current ? 1 : 0 }}
          />
        ))}
      </div>

      {images.length > 1 && (
        <>
          {current > 0 && (
            <button
              onClick={prev}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm text-neutral-600 flex items-center justify-center hover:bg-white transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
          )}
          {current < images.length - 1 && (
            <button
              onClick={next}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm text-neutral-600 flex items-center justify-center hover:bg-white transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          )}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
            {images.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`h-1.5 rounded-full transition-all ${i === current ? "bg-neutral-900 w-4" : "bg-neutral-900/20 w-1.5"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
