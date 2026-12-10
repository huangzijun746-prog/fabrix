import { useState, useCallback, useEffect, useRef } from "react";

type ToastType = "error" | "warn" | "info" | "success";

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const STYLE: Record<ToastType, string> = {
  error: "bg-red-500 text-white",
  warn: "bg-amber-500 text-white",
  info: "bg-neutral-800 text-white",
  success: "bg-green-500 text-white",
};

let _push: ((msg: string, type?: ToastType) => void) | null = null;

export function toast(msg: string, type: ToastType = "error") {
  _push?.(msg, type);
}

export default function ToastContainer() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const push = useCallback((message: string, type: ToastType = "error") => {
    const id = ++idRef.current;

    setItems((prev) => [...prev.slice(-4), { id, message, type }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  useEffect(() => {
    _push = push;

    return () => {
      _push = null;
    };
  }, [push]);

  if (items.length === 0) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto px-4 py-2.5 rounded-xl text-sm font-medium shadow-lg animate-[slideDown_0.25s_ease-out] ${STYLE[t.type]}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
