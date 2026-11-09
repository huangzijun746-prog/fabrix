import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PublishModal from "./feed/publish-modal";

export default function CameraFab() {
  const [pressed, setPressed] = useState(false);
  const [isStyleFlowVisible, setIsStyleFlowVisible] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setIsStyleFlowVisible(entry.isIntersecting),
      { threshold: 0.1 }
    );
    const element = document.querySelector("#feed-style-flow");
    if (element) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const handleClick = () => {
    if (isStyleFlowVisible) {
      setPublishOpen(true);
    } else {
      navigate("/wardrobe");
      setTimeout(() => {
        const addButton = document.querySelector("[data-add-item]");
        if (addButton) (addButton as HTMLElement).click();
        else window.dispatchEvent(new CustomEvent("open-add-wardrobe"));
      }, 100);
    }
  };

  return (
    <>
      <button
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        onClick={handleClick}
        aria-label={isStyleFlowVisible ? "发布到时尚社区" : "拍照识别入库"}
        className={`fixed right-4 bottom-20 z-50 w-13 h-13 rounded-full bg-neutral-900 shadow-xl shadow-neutral-400/30 flex items-center justify-center transition-transform duration-150 ${
          pressed ? "scale-90" : "scale-100"
        }`}
        style={{ width: 52, height: 52 }}
      >
        <span className="absolute inset-0 rounded-full ring-1 ring-neutral-700 animate-ping opacity-20" />
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {isStyleFlowVisible ? (
            <>
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </>
          ) : (
            <>
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </>
          )}
        </svg>
      </button>
      <PublishModal
        isOpen={publishOpen}
        onClose={() => setPublishOpen(false)}
        onSuccess={() => {
          setPublishOpen(false);
          window.dispatchEvent(new CustomEvent("refresh-feed"));
        }}
      />
    </>
  );
}
