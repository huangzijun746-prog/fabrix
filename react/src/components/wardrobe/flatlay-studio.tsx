/**
 * FlatlayStudio — 杂志风穿搭画布（Flat-lay 拖拽拼贴 + AI 立体叠穿重绘）
 *
 * 能力：
 *  - 3 套杂志画报主题（极简白底 / 暖纸杂志 / 暗调画报）
 *  - 3 种智能排版（错落平铺 / 叠穿平铺 / 极简网格）
 *  - 2D 精细调节：拖拽、缩放、旋转、图层顺序、水平镜像翻转、鞋履「成双错落」模式、叠穿露边裁剪
 *  - 画布内一键去背景（快速去底 / AI 精细抠图）
 *  - 「AI 立体叠穿重绘」：调用视觉+生图模型渲染外套微敞嵌入内搭、双鞋立体 3/4 俯拍的杂志大片，可随时与 2D 拼贴切换对比
 *  - 高清 1080×1440 PNG 导出（下载 / 存为搭配封面 / 一键发布到时尚社区）
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Download,
  Share2,
  Heart,
  Scissors,
  Sparkles,
  RotateCcw,
  Layers,
  LayoutGrid,
  Move,
  ArrowUp,
  ArrowDown,
  Loader2,
  Palette,
  Wand2,
  FlipHorizontal2,
  Crop,
  Footprints,
  RefreshCw,
  Trash2,
  Search,
  Check,
  Shirt,
} from "lucide-react";
import {
  extractOutfitPalette,
  loadImageForCanvas,
  proxyImageUrl,
  removeImageBackground,
} from "@/lib/background-removal";
import { api } from "@/lib/http";
import { uploadImage } from "@/api/upload";
import { toast } from "@/components/toast";
import type { WardrobeCategory, WardrobeItem } from "@/api/types";

export interface FlatlayGarment {
  id: string;
  name: string;
  image: string;
  category: string;
  label?: string;
  color?: string;
}

interface FlatlayStudioProps {
  /** modal: 弹窗模式；page: 独立三栏工作台页面模式 */
  mode?: "modal" | "page";
  isOpen?: boolean;
  items: FlatlayGarment[];
  /** 独立工作台左侧衣橱素材库（仅 mode="page" 使用） */
  wardrobeItems?: WardrobeItem[];
  wardrobeLoading?: boolean;
  onToggleWardrobeItem?: (item: WardrobeItem) => void;
  onRemoveGarment?: (id: string) => void;
  onLoadAiPick?: () => void;
  aiPickLoading?: boolean;
  onClearCanvas?: () => void;
  initialTitle?: string;
  initialNote?: string;
  weatherText?: string;
  onClose?: () => void;
  /** 保存为带杂志封面的搭配 */
  onSaveOutfit?: (posterUrl: string, itemIds: string[], note: string) => Promise<void>;
  /** 一键带杂志画报发到时尚社区 */
  onPublishPoster?: (posterUrl: string, title: string, note: string) => void;
}

const ASSET_CATEGORIES: { key: WardrobeCategory; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "outerwear", label: "外套" },
  { key: "tops", label: "上装" },
  { key: "bottoms", label: "下装" },
  { key: "dresses", label: "连衣裙" },
  { key: "shoes", label: "鞋履" },
  { key: "accessories", label: "配饰" },
];

type ThemeId = "editorial" | "kinfolk" | "noir";
type LayoutPreset = "scatter" | "layered" | "grid";
type StudioView = "2d" | "ai3d";

interface ThemeConfig {
  id: ThemeId;
  name: string;
  bg: string;
  border: string;
  titleColor: string;
  mutedColor: string;
  swatchBorder: string;
  shadowColor: string;
  previewSwatch: string;
  aiBackdropDesc: string;
}

const THEMES: ThemeConfig[] = [
  {
    id: "editorial",
    name: "极简白底",
    bg: "#F8F7F4",
    border: "rgba(23,23,23,0.10)",
    titleColor: "#171717",
    mutedColor: "#737373",
    swatchBorder: "rgba(0,0,0,0.12)",
    shadowColor: "rgba(18,18,18,0.18)",
    previewSwatch: "#F8F7F4",
    aiBackdropDesc: "极简浅米白纯色摄影棚无缝背景（#F8F7F4）",
  },
  {
    id: "kinfolk",
    name: "暖纸杂志",
    bg: "#F2EAE0",
    border: "rgba(92,71,52,0.16)",
    titleColor: "#3A2D22",
    mutedColor: "#8C7560",
    swatchBorder: "rgba(58,45,34,0.16)",
    shadowColor: "rgba(58,45,34,0.20)",
    previewSwatch: "#EFE5D8",
    aiBackdropDesc: "温润浅米棕亚麻纹理暖纸背景（#F2EAE0）",
  },
  {
    id: "noir",
    name: "暗调画报",
    bg: "#161618",
    border: "rgba(255,255,255,0.14)",
    titleColor: "#F5F5F4",
    mutedColor: "#A3A3A3",
    swatchBorder: "rgba(255,255,255,0.28)",
    shadowColor: "rgba(0,0,0,0.52)",
    previewSwatch: "#18181B",
    aiBackdropDesc: "深炭黑高级影棚磨砂背景配柔和顶光（#161618）",
  },
];

interface CanvasLayer {
  id: string;
  name: string;
  category: string;
  originalSrc: string;
  src: string;
  cutoutDone: boolean;
  /** 中心点 X 百分比（0~100） */
  x: number;
  /** 中心点 Y 百分比（0~100） */
  y: number;
  /** 占画布宽度的百分比 */
  widthPct: number;
  scale: number;
  rotation: number;
  zIndex: number;
  /** 水平镜像翻转 */
  flipX: boolean;
  /** 鞋履成双错落模式（仅鞋履默认开启，其他单品可选关闭） */
  pairMode: boolean;
  /** 四边裁切百分比（0~55），用于在 2D 拼贴里做叠穿露领口/下摆/侧边效果 */
  cropTop: number;
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
}

/** 按品类与布局模式智能分配初始位置、倾角与叠穿层次 */
function computeAutoLayout(
  items: FlatlayGarment[],
  preset: LayoutPreset,
  prevLayers?: CanvasLayer[]
): CanvasLayer[] {
  const prevMap = new Map((prevLayers ?? []).map((l) => [l.id, l]));
  const n = items.length;
  if (n === 0) return [];

  const carryVisual = (it: FlatlayGarment) => {
    const prev = prevMap.get(it.id);
    return {
      src: prev?.src ?? it.image,
      cutoutDone: prev?.cutoutDone ?? false,
      flipX: prev?.flipX ?? false,
      pairMode: prev?.pairMode ?? it.category === "shoes",
    };
  };

  if (preset === "grid") {
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const stageTop = 18;
    const stageBottom = 80;
    const stageH = stageBottom - stageTop;
    const cellW = 86 / cols;
    const cellH = stageH / rows;
    const itemW = Math.min(38, Math.max(22, cellW * 0.86));

    return items.map((it, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rowItems = row === rows - 1 ? n - row * cols : cols;
      const rowOffset = ((cols - rowItems) * cellW) / 2;
      const carried = carryVisual(it);
      return {
        id: it.id,
        name: it.name,
        category: it.category,
        originalSrc: it.image,
        ...carried,
        x: 7 + rowOffset + cellW * (col + 0.5),
        y: stageTop + cellH * (row + 0.5),
        widthPct: itemW,
        scale: 1,
        rotation: 0,
        zIndex: i + 1,
        cropTop: 0,
        cropBottom: 0,
        cropLeft: 0,
        cropRight: 0,
      };
    });
  }

  // 「叠穿平铺」：当同时有外套 + 内搭时，制造主外套居左中、内搭半嵌/微露领口侧边、裤装承接正下、双鞋落右下角的叠穿构图
  if (preset === "layered") {
    const hasOuter = items.some((i) => i.category === "outerwear");
    const hasTop = items.some((i) => i.category === "tops");
    const usedCount: Record<string, number> = {};

    return items.map((it, idx) => {
      const carried = carryVisual(it);
      const c = usedCount[it.category] ?? 0;
      usedCount[it.category] = c + 1;

      if (it.category === "outerwear") {
        return {
          id: it.id,
          name: it.name,
          category: it.category,
          originalSrc: it.image,
          ...carried,
          x: hasTop ? 38 : 48,
          y: 37,
          widthPct: 43,
          scale: 1,
          rotation: -3,
          zIndex: 5 + c,
          cropTop: 0,
          cropBottom: 0,
          cropLeft: 0,
          cropRight: 0,
        };
      }
      if (it.category === "tops") {
        return {
          id: it.id,
          name: it.name,
          category: it.category,
          originalSrc: it.image,
          ...carried,
          // 若有外套，内搭靠紧外套右肩/领口内侧微露，形成叠穿错层感
          x: hasOuter ? 57 : 48,
          y: hasOuter ? 33 : 35,
          widthPct: hasOuter ? 35 : 40,
          scale: 1,
          rotation: hasOuter ? 4 : 0,
          zIndex: hasOuter ? 3 + c : 4 + c,
          cropTop: 0,
          cropBottom: 0,
          cropLeft: 0,
          cropRight: 0,
        };
      }
      if (it.category === "dresses") {
        return {
          id: it.id,
          name: it.name,
          category: it.category,
          originalSrc: it.image,
          ...carried,
          x: 45,
          y: 47,
          widthPct: 44,
          scale: 1,
          rotation: -1,
          zIndex: 4 + c,
          cropTop: 0,
          cropBottom: 0,
          cropLeft: 0,
          cropRight: 0,
        };
      }
      if (it.category === "bottoms") {
        return {
          id: it.id,
          name: it.name,
          category: it.category,
          originalSrc: it.image,
          ...carried,
          x: 45,
          y: 66,
          widthPct: 37,
          scale: 1,
          rotation: 1,
          zIndex: 2 + c,
          cropTop: 0,
          cropBottom: 0,
          cropLeft: 0,
          cropRight: 0,
        };
      }
      if (it.category === "shoes") {
        return {
          id: it.id,
          name: it.name,
          category: it.category,
          originalSrc: it.image,
          ...carried,
          x: 73,
          y: 69,
          widthPct: 28,
          scale: 1,
          rotation: -5,
          zIndex: 7 + c,
          cropTop: 0,
          cropBottom: 0,
          cropLeft: 0,
          cropRight: 0,
        };
      }
      return {
        id: it.id,
        name: it.name,
        category: it.category,
        originalSrc: it.image,
        ...carried,
        x: 79,
        y: 25 + idx * 4,
        widthPct: 21,
        scale: 1,
        rotation: 8,
        zIndex: 8 + c,
        cropTop: 0,
        cropBottom: 0,
        cropLeft: 0,
        cropRight: 0,
      };
    });
  }

  // 「错落平铺」：按品类分散呈现完整版型
  const categorySlots: Record<string, { x: number; y: number; w: number; rot: number; z: number }[]> = {
    outerwear: [
      { x: 29, y: 36, w: 42, rot: -4, z: 3 },
      { x: 70, y: 38, w: 38, rot: 4, z: 3 },
    ],
    tops: [
      { x: 65, y: 34, w: 38, rot: 3, z: 4 },
      { x: 34, y: 34, w: 36, rot: -3, z: 4 },
    ],
    dresses: [
      { x: 42, y: 46, w: 44, rot: -2, z: 4 },
      { x: 62, y: 46, w: 40, rot: 3, z: 4 },
    ],
    bottoms: [
      { x: 37, y: 65, w: 38, rot: 2, z: 2 },
      { x: 63, y: 65, w: 36, rot: -2, z: 2 },
    ],
    shoes: [
      { x: 73, y: 69, w: 28, rot: -5, z: 5 },
      { x: 26, y: 71, w: 26, rot: 5, z: 5 },
    ],
    accessories: [
      { x: 80, y: 24, w: 22, rot: 8, z: 6 },
      { x: 20, y: 24, w: 22, rot: -8, z: 6 },
    ],
  };

  const fallbackSlots = [
    { x: 32, y: 36, w: 38, rot: -4, z: 2 },
    { x: 68, y: 36, w: 36, rot: 4, z: 3 },
    { x: 36, y: 65, w: 36, rot: 2, z: 2 },
    { x: 70, y: 66, w: 28, rot: -5, z: 4 },
    { x: 52, y: 48, w: 34, rot: -2, z: 5 },
    { x: 22, y: 54, w: 28, rot: 5, z: 6 },
  ];

  const usedCount: Record<string, number> = {};

  return items.map((it, idx) => {
    const carried = carryVisual(it);
    const slots = categorySlots[it.category];
    const count = usedCount[it.category] ?? 0;
    usedCount[it.category] = count + 1;

    const slot = slots?.[count] ?? fallbackSlots[idx % fallbackSlots.length];
    const adjustX = n === 2 ? (idx === 0 ? 34 : 66) : slot.x;
    const adjustY = n === 2 ? (idx === 0 ? 44 : 55) : slot.y;
    const adjustW = n === 2 ? 42 : slot.w;

    return {
      id: it.id,
      name: it.name,
      category: it.category,
      originalSrc: it.image,
      ...carried,
      x: adjustX,
      y: adjustY,
      widthPct: adjustW,
      scale: 1,
      rotation: slot.rot,
      zIndex: slot.z + idx,
      cropTop: 0,
      cropBottom: 0,
      cropLeft: 0,
      cropRight: 0,
    };
  });
}

function formatEditorialDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

/** CJK 友好的 Canvas 自动换行绘制 */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  let line = "";
  let lineIdx = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      if (lineIdx === maxLines - 1) {
        ctx.fillText(line.slice(0, -1) + "…", x, y + lineIdx * lineHeight);
        return;
      }
      ctx.fillText(line, x, y + lineIdx * lineHeight);
      line = ch;
      lineIdx++;
    } else {
      line = test;
    }
  }
  if (line && lineIdx < maxLines) {
    ctx.fillText(line, x, y + lineIdx * lineHeight);
  }
}

/** 在 Canvas 上按四边裁切与镜像精确绘制单张图片 */
function drawCroppedGarment(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  drawW: number,
  drawH: number,
  crop: { top: number; bottom: number; left: number; right: number },
  flipX: boolean
) {
  const ct = Math.max(0, Math.min(48, crop.top)) / 100;
  const cb = Math.max(0, Math.min(48, crop.bottom)) / 100;
  const cl = Math.max(0, Math.min(48, crop.left)) / 100;
  const cr = Math.max(0, Math.min(48, crop.right)) / 100;

  const visW = Math.max(0.05, 1 - cl - cr);
  const visH = Math.max(0.05, 1 - ct - cb);

  const sx = img.naturalWidth * cl;
  const sy = img.naturalHeight * ct;
  const sw = img.naturalWidth * visW;
  const sh = img.naturalHeight * visH;

  const dx = -drawW / 2 + drawW * cl;
  const dy = -drawH / 2 + drawH * ct;
  const dw = drawW * visW;
  const dh = drawH * visH;

  ctx.save();
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  ctx.restore();
}

export default function FlatlayStudio({
  mode = "modal",
  isOpen = true,
  items,
  wardrobeItems = [],
  wardrobeLoading = false,
  onToggleWardrobeItem,
  onRemoveGarment,
  onLoadAiPick,
  aiPickLoading = false,
  onClearCanvas,
  initialTitle,
  initialNote,
  weatherText,
  onClose,
  onSaveOutfit,
  onPublishPoster,
}: FlatlayStudioProps) {
  const isPage = mode === "page";
  const activeOpen = isPage ? true : isOpen;
  const stageRef = useRef<HTMLDivElement>(null);
  const blobUrlsRef = useRef<string[]>([]);

  const [assetCategory, setAssetCategory] = useState<WardrobeCategory>("all");
  const [assetKeyword, setAssetKeyword] = useState("");
  const [themeId, setThemeId] = useState<ThemeId>("editorial");
  const [layoutPreset, setLayoutPreset] = useState<LayoutPreset>("layered");
  const [studioView, setStudioView] = useState<StudioView>("2d");
  const [layers, setLayers] = useState<CanvasLayer[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState("TODAY'S LOOKBOOK");
  const [note, setNote] = useState("");
  const [showShadow, setShowShadow] = useState(true);
  const [showPalette, setShowPalette] = useState(true);
  const [showMeta, setShowMeta] = useState(true);
  const [palette, setPalette] = useState<string[]>([
    "#171717",
    "#6b7280",
    "#d6d3d1",
    "#f5f5f4",
  ]);
  const [cuttingId, setCuttingId] = useState<string | null>(null);
  const [cuttingAll, setCuttingAll] = useState(false);
  const [cutoutStatus, setCutoutStatus] = useState("");
  const [aiPosterUrl, setAiPosterUrl] = useState<string | null>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [exporting, setExporting] = useState<"download" | "save" | "publish" | null>(null);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const selectedLayer = layers.find((l) => l.id === selectedId) ?? null;

  // 同步外部传入标题与搭配理由
  useEffect(() => {
    if (!activeOpen) return;
    if (initialTitle !== undefined) {
      setTitle(initialTitle.trim() || "TODAY'S LOOKBOOK");
    }
    if (initialNote !== undefined) {
      setNote(initialNote.trim());
    }
  }, [activeOpen, initialTitle, initialNote]);

  // 增量同步画布单品：已有单品保留拖拽/抠图/裁剪状态，仅对新增单品分配智能坐标
  const itemsSig = items.map((i) => `${i.id}:${i.image}`).join("|");
  useEffect(() => {
    if (!activeOpen) return;
    if (items.length === 0) {
      setLayers([]);
      setSelectedId(null);
      setAiPosterUrl(null);
      setStudioView("2d");
      return;
    }

    setLayers((prev) => {
      if (prev.length === 0) {
        const hasOuterAndTop =
          items.some((i) => i.category === "outerwear") &&
          items.some((i) => i.category === "tops");
        const defaultPreset: LayoutPreset = hasOuterAndTop ? "layered" : "scatter";
        setLayoutPreset(defaultPreset);
        const fresh = computeAutoLayout(items, defaultPreset);
        setSelectedId(fresh[0]?.id ?? null);
        return fresh;
      }

      const prevMap = new Map(prev.map((l) => [l.id, l]));
      const incomingIds = new Set(items.map((i) => i.id));
      const kept = prev.filter((l) => incomingIds.has(l.id));
      const addedItems = items.filter((i) => !prevMap.has(i.id));

      if (addedItems.length === 0) {
        if (selectedId && !incomingIds.has(selectedId)) {
          setSelectedId(kept[0]?.id ?? null);
        }
        return kept;
      }

      // 若是整套替换（旧单品全不在新集合里），直接重排整套
      if (kept.length === 0) {
        const hasOuterAndTop =
          items.some((i) => i.category === "outerwear") &&
          items.some((i) => i.category === "tops");
        const defaultPreset: LayoutPreset = hasOuterAndTop ? "layered" : "scatter";
        setLayoutPreset(defaultPreset);
        const fresh = computeAutoLayout(items, defaultPreset);
        setSelectedId(fresh[0]?.id ?? null);
        setAiPosterUrl(null);
        setStudioView("2d");
        return fresh;
      }

      // 增量新增：保留已有单品位置，只把新增单品放到智能槽位并置顶选中
      const autoAll = computeAutoLayout(items, layoutPreset, kept);
      const autoMap = new Map(autoAll.map((l) => [l.id, l]));
      let maxZ = kept.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const addedLayers = addedItems.map((it) => {
        const slot = autoMap.get(it.id)!;
        maxZ += 1;
        return { ...slot, zIndex: maxZ };
      });
      setSelectedId(addedLayers[addedLayers.length - 1]?.id ?? kept[0]?.id ?? null);
      return [...kept, ...addedLayers];
    });

    let cancelled = false;
    extractOutfitPalette(
      items.map((i) => i.image),
      5
    ).then((colors) => {
      if (!cancelled && colors.length > 0) setPalette(colors);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOpen, itemsSig]);

  useEffect(() => {
    if (isPage) return;
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isPage, isOpen]);

  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      blobUrlsRef.current = [];
    };
  }, []);

  const updateLayer = useCallback(
    (id: string, patch: Partial<CanvasLayer>) => {
      setLayers((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
      );
    },
    []
  );

  // 拖拽交互
  const dragRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const handleLayerPointerDown = (e: React.PointerEvent, layer: CanvasLayer) => {
    e.stopPropagation();
    setSelectedId(layer.id);
    dragRef.current = {
      id: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: layer.x,
      startY: layer.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleLayerPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    const stage = stageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
    const nx = Math.max(8, Math.min(92, drag.startX + dxPct));
    const ny = Math.max(12, Math.min(86, drag.startY + dyPct));
    updateLayer(drag.id, { x: nx, y: ny });
  };

  const handleLayerPointerUp = () => {
    dragRef.current = null;
  };

  const handleReLayout = (preset: LayoutPreset) => {
    setStudioView("2d");
    setLayoutPreset(preset);
    setLayers((prev) => computeAutoLayout(items, preset, prev));
  };

  const bumpZ = (id: string, dir: "up" | "down") => {
    setLayers((prev) => {
      const sorted = [...prev].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === id);
      if (idx === -1) return prev;
      const swapIdx = dir === "up" ? idx + 1 : idx - 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
      const a = sorted[idx];
      const b = sorted[swapIdx];
      return prev.map((l) => {
        if (l.id === a.id) return { ...l, zIndex: b.zIndex };
        if (l.id === b.id) return { ...l, zIndex: a.zIndex };
        return l;
      });
    });
  };

  /** 画布内单件衣物抠图去背景 */
  const handleCutoutLayer = async (layer: CanvasLayer, mode: "ai" | "fast" = "ai") => {
    if (cuttingId || cuttingAll) return;
    setCuttingId(layer.id);
    setCutoutStatus(mode === "ai" ? `正在智能抠图：${layer.name}` : `正在快速去底：${layer.name}`);
    try {
      const res = await removeImageBackground(layer.originalSrc, {
        mode,
        fileName: `${layer.name}.png`,
        onProgress: (_, stage) => setCutoutStatus(stage),
      });
      const localUrl = URL.createObjectURL(res.blob);
      blobUrlsRef.current.push(localUrl);
      updateLayer(layer.id, { src: localUrl, cutoutDone: true });
      toast(`「${layer.name}」已去除背景`, "success");
    } catch {
      toast("抠图失败，请稍后重试", "error");
    } finally {
      setCuttingId(null);
      setCutoutStatus("");
    }
  };

  /** 一键批量去底 */
  const handleCutoutAll = async (mode: "fast" | "ai") => {
    if (cuttingAll || cuttingId) return;
    const targets = layers.filter((l) => !l.cutoutDone);
    if (targets.length === 0) {
      toast("画布上的单品均已去除背景", "info");
      return;
    }
    setCuttingAll(true);
    let doneCount = 0;
    try {
      for (let i = 0; i < targets.length; i++) {
        const layer = targets[i];
        setCutoutStatus(`正在处理 (${i + 1}/${targets.length})：${layer.name}`);
        try {
          const res = await removeImageBackground(layer.originalSrc, {
            mode,
            fileName: `${layer.name}.png`,
            onProgress: (_, stage) =>
              setCutoutStatus(`(${i + 1}/${targets.length}) ${stage}`),
          });
          const localUrl = URL.createObjectURL(res.blob);
          blobUrlsRef.current.push(localUrl);
          updateLayer(layer.id, { src: localUrl, cutoutDone: true });
          doneCount++;
        } catch {
          // 单件失败继续其余单品
        }
      }
      if (doneCount > 0) {
        toast(`已完成 ${doneCount} 件单品去背景`, "success");
      } else {
        toast("批量去背景未能完成，请重试", "warn");
      }
    } finally {
      setCuttingAll(false);
      setCutoutStatus("");
    }
  };

  /** AI 立体叠穿重绘：让外套真实微敞嵌入内搭、鞋子呈立体双鞋俯拍 */
  const handleGenerateAi3D = async () => {
    if (aiGenerating || layers.length === 0) return;
    setAiGenerating(true);
    try {
      // 按穿搭重要度排序选最多 4 张参考图（外套 → 上装 → 连衣裙 → 下装 → 鞋）
      const priority = ["outerwear", "tops", "dresses", "bottoms", "shoes", "accessories"];
      const ordered = [...layers].sort(
        (a, b) =>
          (priority.indexOf(a.category) === -1 ? 99 : priority.indexOf(a.category)) -
          (priority.indexOf(b.category) === -1 ? 99 : priority.indexOf(b.category))
      );
      const refImages = ordered
        .map((l) => l.originalSrc)
        .filter((u) => /^https?:\/\//i.test(u))
        .slice(0, 4);

      const fallbackDesc = ordered.map((l) => l.name).join(" + ");

      const res = await api.post<{ url: string }>("/v1/ai/generate-image", {
        templateId: "outfit-flatlay-3d",
        variables: {
          product: fallbackDesc,
          backdrop: theme.aiBackdropDesc,
        },
        referenceImages: refImages,
      });

      setAiPosterUrl(res.url);
      setStudioView("ai3d");
      toast("AI 立体叠穿大片已生成，可切换与 2D 拼贴对比", "success");
    } catch {
      // 错误提示由 http.ts 处理
    } finally {
      setAiGenerating(false);
    }
  };

  /** 将当前视图（2D 原衣拼贴 或 AI 立体叠穿大片）精准渲染为 1080×1440 高清 PNG */
  const renderPosterBlob = async (): Promise<Blob> => {
    const W = 1080;
    const H = 1440;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("浏览器不支持 Canvas 导出");

    // 1. 画报背景
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    if (theme.id === "noir") {
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.35, 60, W * 0.5, H * 0.42, W * 0.72);
      grad.addColorStop(0, "rgba(255,255,255,0.09)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (theme.id === "kinfolk") {
      const grad = ctx.createRadialGradient(W * 0.25, H * 0.22, 40, W * 0.4, H * 0.4, W * 0.85);
      grad.addColorStop(0, "rgba(255,252,245,0.55)");
      grad.addColorStop(1, "rgba(242,234,224,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // 杂志内描边线
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // 2. 顶部杂志报头
    if (showMeta) {
      ctx.fillStyle = theme.mutedColor;
      ctx.font = '500 22px "Inter", "PingFang SC", sans-serif';
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText(
        `${studioView === "ai3d" ? "AI EDITORIAL 3D FLAT-LAY" : "EDITORIAL FLAT-LAY"} · ${formatEditorialDate()}`,
        76,
        76
      );

      if (weatherText) {
        ctx.textAlign = "right";
        ctx.fillText(weatherText, W - 76, 76);
      }

      ctx.textAlign = "left";
      ctx.fillStyle = theme.titleColor;
      ctx.font = '600 44px "Georgia", "Songti SC", "Noto Serif SC", serif';
      ctx.fillText(title.trim() || "TODAY'S LOOKBOOK", 76, 114, W - 152);

      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(76, 176);
      ctx.lineTo(W - 76, 176);
      ctx.stroke();
    }

    // 3. 主视觉区：AI 立体大片 OR 2D 原衣拼贴图层
    const footerTop = H - 220;
    if (studioView === "ai3d" && aiPosterUrl) {
      const aiImg = await loadImageForCanvas(aiPosterUrl);
      const boxX = 76;
      const boxY = showMeta ? 198 : 76;
      const boxW = W - 152;
      const boxH = footerTop - boxY - 24;

      // object-cover 居中裁切并带圆角
      const imgRatio = aiImg.naturalWidth / Math.max(1, aiImg.naturalHeight);
      const boxRatio = boxW / boxH;
      let sx = 0, sy = 0, sw = aiImg.naturalWidth, sh = aiImg.naturalHeight;
      if (imgRatio > boxRatio) {
        sw = aiImg.naturalHeight * boxRatio;
        sx = (aiImg.naturalWidth - sw) / 2;
      } else {
        sh = aiImg.naturalWidth / boxRatio;
        sy = (aiImg.naturalHeight - sh) / 2;
      }

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 16);
      ctx.clip();
      ctx.drawImage(aiImg, sx, sy, sw, sh, boxX, boxY, boxW, boxH);
      ctx.restore();
    } else {
      const sorted = [...layers].sort((a, b) => a.zIndex - b.zIndex);
      for (const layer of sorted) {
        try {
          const img = await loadImageForCanvas(layer.src);
          const boxW = (layer.widthPct / 100) * W * layer.scale;
          const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
          const maxBoxH = H * 0.44 * layer.scale;
          let drawW = boxW;
          let drawH = drawW * aspect;
          if (drawH > maxBoxH) {
            drawH = maxBoxH;
            drawW = drawH / aspect;
          }

          const cx = (layer.x / 100) * W;
          const cy = (layer.y / 100) * H;
          const crop = {
            top: layer.cropTop,
            bottom: layer.cropBottom,
            left: layer.cropLeft,
            right: layer.cropRight,
          };

          if (layer.pairMode) {
            // 后只鞋（轻微错位 + 反向镜像 + 景深微缩）
            ctx.save();
            ctx.translate(cx + drawW * 0.16, cy - drawH * 0.24);
            ctx.rotate(((layer.rotation + 10) * Math.PI) / 180);
            ctx.scale(0.92, 0.92);
            if (showShadow) {
              ctx.shadowColor = theme.shadowColor;
              ctx.shadowBlur = 24;
              ctx.shadowOffsetX = 0;
              ctx.shadowOffsetY = 14;
            }
            drawCroppedGarment(ctx, img, drawW, drawH, crop, !layer.flipX);
            ctx.restore();

            // 前只鞋
            ctx.save();
            ctx.translate(cx - drawW * 0.12, cy + drawH * 0.12);
            ctx.rotate(((layer.rotation - 4) * Math.PI) / 180);
            if (showShadow) {
              ctx.shadowColor = theme.shadowColor;
              ctx.shadowBlur = 32;
              ctx.shadowOffsetX = 0;
              ctx.shadowOffsetY = 18;
            }
            drawCroppedGarment(ctx, img, drawW, drawH, crop, layer.flipX);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((layer.rotation * Math.PI) / 180);
            if (showShadow) {
              ctx.shadowColor = theme.shadowColor;
              ctx.shadowBlur = 32;
              ctx.shadowOffsetX = 0;
              ctx.shadowOffsetY = 18;
            }
            drawCroppedGarment(ctx, img, drawW, drawH, crop, layer.flipX);
            ctx.restore();
          }
        } catch {
          // 单张图片失败不中断整张海报导出
        }
      }
    }

    // 4. 底部色卡 + 搭配心得 + 品牌落款
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(76, footerTop);
    ctx.lineTo(W - 76, footerTop);
    ctx.stroke();

    if (showPalette && palette.length > 0) {
      ctx.fillStyle = theme.mutedColor;
      ctx.font = '500 18px "Inter", "PingFang SC", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("COLOR PALETTE", 76, footerTop + 26);

      palette.slice(0, 5).forEach((hex, i) => {
        const cx = 264 + i * 54;
        const cy = footerTop + 36;
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.strokeStyle = theme.swatchBorder;
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }

    if (note.trim()) {
      ctx.fillStyle = theme.titleColor;
      ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = "left";
      drawWrappedText(ctx, note.trim(), 76, footerTop + 76, W - 152, 34, 2);
    }

    ctx.fillStyle = theme.mutedColor;
    ctx.font = '500 20px "Inter", "PingFang SC", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("衣见倾心 · AI SMART WARDROBE", 76, H - 84);
    ctx.textAlign = "right";
    ctx.fillText(`${layers.length} PIECES`, W - 76, H - 84);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("生成海报失败"))),
        "image/png",
        0.95
      );
    });
  };

  const handleDownload = async () => {
    if (exporting) return;
    setExporting("download");
    try {
      const blob = await renderPosterBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `衣见倾心-穿搭画报-${formatEditorialDate().replace(/\./g, "")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("高清杂志画报已下载", "success");
    } catch {
      toast("导出海报失败，请稍后重试", "error");
    } finally {
      setExporting(null);
    }
  };

  const handleSaveAsOutfit = async () => {
    if (!onSaveOutfit || exporting || layers.length === 0) return;
    setExporting("save");
    try {
      const blob = await renderPosterBlob();
      const file = new File([blob], `flatlay-${Date.now()}.png`, { type: "image/png" });
      const posterUrl = await uploadImage(file);
      await onSaveOutfit(
        posterUrl,
        layers.map((l) => l.id),
        note.trim() || title.trim() || "杂志风 Flat-lay 搭配"
      );
      toast("已保存为带杂志封面的搭配", "success");
      if (!isPage) onClose?.();
    } catch {
      toast("保存搭配封面失败，请重试", "error");
    } finally {
      setExporting(null);
    }
  };

  const handlePublish = async () => {
    if (!onPublishPoster || exporting || layers.length === 0) return;
    setExporting("publish");
    try {
      const blob = await renderPosterBlob();
      const file = new File([blob], `flatlay-${Date.now()}.png`, { type: "image/png" });
      const posterUrl = await uploadImage(file);
      onPublishPoster(
        posterUrl,
        title.trim() || "今日杂志风穿搭 Lookbook",
        note.trim()
      );
      if (!isPage) onClose?.();
    } catch {
      toast("上传画报失败，请重试", "error");
    } finally {
      setExporting(null);
    }
  };

  if (!activeOpen) return null;

  const uncutCount = layers.filter((l) => !l.cutoutDone).length;
  const activeIdSet = new Set(layers.map((l) => l.id));
  const filteredAssets = wardrobeItems.filter((w) => {
    if (assetCategory !== "all" && w.category !== assetCategory) return false;
    if (assetKeyword.trim()) {
      const kw = assetKeyword.trim().toLowerCase();
      return (
        w.title.toLowerCase().includes(kw) ||
        (w.brand ?? "").toLowerCase().includes(kw) ||
        w.tags.some((t) => t.toLowerCase().includes(kw))
      );
    }
    return true;
  });

  const studioContent = (
    <div
      className={
        isPage
          ? "bg-white flex flex-col min-h-[calc(100dvh-3rem)] lg:h-[calc(100vh-3rem)] pb-20 lg:pb-0"
          : "bg-white rounded-2xl w-full max-w-[1080px] max-h-[94dvh] overflow-hidden shadow-2xl flex flex-col"
      }
      onClick={isPage ? undefined : (e) => e.stopPropagation()}
    >
      {/* Top bar */}
      <div className="shrink-0 px-5 py-3 border-b border-neutral-100 flex items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center shrink-0">
            <Layers size={14} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-neutral-900 truncate">
              穿搭画布工作台
            </h2>
            <p className="text-[11px] text-neutral-400 truncate">
              点选衣橱单品自由拼贴 · 成双鞋履 & 叠穿裁剪 · 支持一键 AI 立体叠穿重绘
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {studioView === "2d" && uncutCount > 0 && (
            <button
              type="button"
              disabled={cuttingAll || Boolean(cuttingId)}
              onClick={() => handleCutoutAll("fast")}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 transition-colors disabled:opacity-50"
            >
              {cuttingAll ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Scissors size={12} />
              )}
              一键全部去底 ({uncutCount})
            </button>
          )}
          <button
            type="button"
            disabled={aiGenerating || layers.length === 0}
            onClick={handleGenerateAi3D}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full bg-neutral-900 text-white hover:bg-neutral-800 transition-colors disabled:opacity-40"
            title="让 AI 把外套微敞嵌入内搭，并将鞋子渲染成双鞋立体俯拍大片"
          >
            {aiGenerating ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Sparkles size={12} />
            )}
            {aiGenerating ? "AI 立体渲染中…" : aiPosterUrl ? "重新 AI 立体渲染" : "AI 立体叠穿重绘"}
          </button>
          {!isPage && onClose && (
            <button
              type="button"
              aria-label="关闭画布"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Body: Left Wardrobe Asset Picker (Page mode) + Center Canvas + Right Inspector */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
        {/* Left: Wardrobe Asset Picker (独立工作台三栏左侧) */}
        {isPage && (
          <aside className="lg:w-[276px] xl:w-[296px] shrink-0 border-b lg:border-b-0 lg:border-r border-neutral-100 flex flex-col min-h-0 bg-white">
            <div className="p-3.5 border-b border-neutral-100 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-900">
                  衣橱素材库
                  <span className="ml-1.5 text-[10px] font-normal text-neutral-400">
                    已选 {layers.length} 件
                  </span>
                </span>
                {layers.length > 0 && onClearCanvas && (
                  <button
                    type="button"
                    onClick={onClearCanvas}
                    className="text-[11px] text-neutral-400 hover:text-red-500 transition-colors"
                  >
                    清空画布
                  </button>
                )}
              </div>

              {onLoadAiPick && (
                <button
                  type="button"
                  disabled={aiPickLoading}
                  onClick={onLoadAiPick}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 transition-colors disabled:opacity-50"
                >
                  {aiPickLoading ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Sparkles size={12} />
                  )}
                  一键载入今日 AI 推荐
                </button>
              )}

              <div className="relative">
                <Search
                  size={12}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={assetKeyword}
                  onChange={(e) => setAssetKeyword(e.target.value)}
                  placeholder="搜索衣物添加到画布…"
                  className="w-full pl-7 pr-6 py-1.5 text-xs bg-neutral-50 border border-neutral-200/80 rounded-full outline-none focus:bg-white focus:border-neutral-400 placeholder:text-neutral-400"
                />
                {assetKeyword && (
                  <button
                    type="button"
                    onClick={() => setAssetKeyword("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                  >
                    <X size={11} />
                  </button>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
                {ASSET_CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setAssetCategory(c.key)}
                    className={`shrink-0 text-[10px] px-2.5 py-1 rounded-full font-medium transition-colors ${
                      assetCategory === c.key
                        ? "bg-neutral-900 text-white"
                        : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 max-h-[240px] lg:max-h-none">
              {wardrobeLoading ? (
                <div className="grid grid-cols-3 lg:grid-cols-2 gap-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="aspect-square rounded-xl bg-neutral-100 animate-pulse" />
                  ))}
                </div>
              ) : filteredAssets.length === 0 ? (
                <div className="py-10 text-center">
                  <Shirt size={20} className="mx-auto text-neutral-300 mb-2" />
                  <p className="text-[11px] text-neutral-400">暂无匹配衣物</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                  {filteredAssets.map((w) => {
                    const active = activeIdSet.has(w.id);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onToggleWardrobeItem?.(w)}
                        className={`group relative rounded-xl border p-1.5 text-left transition-all bg-white ${
                          active
                            ? "border-neutral-900 ring-1 ring-neutral-900/10"
                            : "border-neutral-100 hover:border-neutral-300"
                        }`}
                      >
                        <div className="relative aspect-square rounded-lg overflow-hidden bg-neutral-50/70">
                          <img
                            src={w.image}
                            alt={w.title}
                            className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform duration-300"
                          />
                          {active && (
                            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-neutral-900 text-white flex items-center justify-center">
                              <Check size={10} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[10px] font-medium text-neutral-700 line-clamp-1 px-0.5">
                          {w.title}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Center: Canvas Stage */}
        <div className="lg:flex-1 bg-neutral-100/80 p-4 sm:p-6 flex flex-col items-center justify-center relative lg:overflow-y-auto">
          {layers.length === 0 ? (
            <div className="w-full max-w-[400px] aspect-[3/4] rounded-2xl border-2 border-dashed border-neutral-200 bg-white/75 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
                <Layers size={20} className="text-neutral-400" />
              </div>
              <p className="text-sm font-semibold text-neutral-900">开始创作你的杂志风穿搭画报</p>
              <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                在左侧衣橱素材库点选 2~6 件单品摆上画布，或者一键载入今日 AI 推荐穿搭
              </p>
              {onLoadAiPick && (
                <button
                  type="button"
                  disabled={aiPickLoading}
                  onClick={onLoadAiPick}
                  className="mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 transition-colors disabled:opacity-50"
                >
                  {aiPickLoading ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Sparkles size={12} />
                  )}
                  一键载入今日 AI 推荐
                </button>
              )}
            </div>
          ) : (
            <>
              {/* 2D 原衣拼贴 vs AI 立体叠穿大片 切换器 */}
              {aiPosterUrl && (
                <div className="mb-3 inline-flex rounded-full bg-white border border-neutral-200 p-0.5 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setStudioView("2d")}
                    className={`text-xs px-3.5 py-1 rounded-full font-medium transition-colors ${
                      studioView === "2d"
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    2D 原衣拼贴
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudioView("ai3d")}
                    className={`inline-flex items-center gap-1 text-xs px-3.5 py-1 rounded-full font-medium transition-colors ${
                      studioView === "ai3d"
                        ? "bg-neutral-900 text-white"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    <Sparkles size={11} /> AI 立体叠穿大片
                  </button>
                </div>
              )}

              {(cuttingAll || cuttingId) && (
                <div className="mb-3 inline-flex items-center gap-2 text-xs bg-neutral-900 text-white px-3.5 py-1.5 rounded-full shadow-md">
                  <Loader2 size={12} className="animate-spin" />
                  <span>{cutoutStatus || "正在处理去背景…"}</span>
                </div>
              )}

              {/* 3:4 Editorial Poster Stage */}
              <div
                ref={stageRef}
                onPointerDown={() => setSelectedId(null)}
                className="relative w-full max-w-[420px] aspect-[3/4] rounded-xl overflow-hidden shadow-xl select-none touch-none transition-colors duration-300"
                style={{
                  backgroundColor: theme.bg,
                  backgroundImage:
                    theme.id === "noir"
                      ? "radial-gradient(circle at 50% 35%, rgba(255,255,255,0.09), transparent 70%)"
                      : theme.id === "kinfolk"
                        ? "radial-gradient(circle at 25% 22%, rgba(255,252,245,0.55), transparent 75%)"
                        : undefined,
                }}
              >
                {/* Inner Editorial Border */}
                <div
                  className="pointer-events-none absolute inset-[3.8%] border z-20"
                  style={{ borderColor: theme.border }}
                />

                {/* Magazine Header */}
                {showMeta && (
                  <div className="pointer-events-none absolute top-[5.4%] inset-x-[7%] z-20">
                    <div
                      className="flex items-center justify-between text-[8px] tracking-[0.14em] uppercase"
                      style={{ color: theme.mutedColor }}
                    >
                      <span>
                        {studioView === "ai3d" ? "AI EDITORIAL 3D FLAT-LAY" : "EDITORIAL FLAT-LAY"} ·{" "}
                        {formatEditorialDate()}
                      </span>
                      {weatherText && <span>{weatherText}</span>}
                    </div>
                    <p
                      className="mt-1 text-[16px] sm:text-[18px] font-semibold leading-tight truncate"
                      style={{
                        color: theme.titleColor,
                        fontFamily: 'Georgia, "Songti SC", "Noto Serif SC", serif',
                      }}
                    >
                      {title.trim() || "TODAY'S LOOKBOOK"}
                    </p>
                    <div
                      className="mt-1.5 border-b"
                      style={{ borderColor: theme.border }}
                    />
                  </div>
                )}

                {/* 主视觉区：AI 立体叠穿大片 OR 2D 原衣可拖拽图层 */}
                {studioView === "ai3d" && aiPosterUrl ? (
                  <div
                    className={`absolute inset-x-[7%] rounded-lg overflow-hidden z-10 ${
                      showMeta ? "top-[13.8%]" : "top-[5.4%]"
                    } bottom-[17%]`}
                  >
                    <img
                      src={proxyImageUrl(aiPosterUrl)}
                      alt="AI 立体叠穿杂志平铺大片"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  layers.map((layer) => {
                    const isSelected = layer.id === selectedId;
                    const isCuttingThis = cuttingId === layer.id;
                    const resolvedSrc = layer.src.startsWith("blob:")
                      ? layer.src
                      : proxyImageUrl(layer.src);
                    const clipInset = `inset(${layer.cropTop}% ${layer.cropRight}% ${layer.cropBottom}% ${layer.cropLeft}%)`;
                    const shadowFilter = showShadow
                      ? `drop-shadow(0 10px 14px ${theme.shadowColor})`
                      : undefined;

                    return (
                      <div
                        key={layer.id}
                        onPointerDown={(e) => handleLayerPointerDown(e, layer)}
                        onPointerMove={handleLayerPointerMove}
                        onPointerUp={handleLayerPointerUp}
                        onPointerCancel={handleLayerPointerUp}
                        className="absolute cursor-grab active:cursor-grabbing"
                        style={{
                          left: `${layer.x}%`,
                          top: `${layer.y}%`,
                          width: `${layer.widthPct}%`,
                          zIndex: layer.zIndex,
                          transform: `translate(-50%, -50%) scale(${layer.scale}) rotate(${layer.rotation}deg)`,
                          transformOrigin: "center center",
                        }}
                      >
                        <div
                          className={`relative rounded-lg transition-shadow ${
                            isSelected
                              ? "ring-1.5 ring-dashed ring-neutral-900/70 bg-black/[0.02]"
                              : "hover:ring-1 hover:ring-neutral-400/50"
                          }`}
                        >
                          {layer.pairMode ? (
                            /* 成双鞋履错落展示（后只镜像微抬 + 前只前景立体阴影） */
                            <div className="relative w-full py-2">
                              <img
                                src={resolvedSrc}
                                alt=""
                                draggable={false}
                                className="w-full max-h-[175px] object-contain pointer-events-none"
                                style={{
                                  transform: `translate(16%, -22%) scale(${layer.flipX ? 0.92 : -0.92}, 0.92) rotate(10deg)`,
                                  clipPath: clipInset,
                                  filter: showShadow
                                    ? `drop-shadow(0 8px 10px ${theme.shadowColor})`
                                    : undefined,
                                }}
                              />
                              <img
                                src={resolvedSrc}
                                alt={layer.name}
                                draggable={false}
                                className="absolute inset-0 m-auto w-full max-h-[175px] object-contain pointer-events-none"
                                style={{
                                  transform: `translate(-12%, 14%) scaleX(${layer.flipX ? -1 : 1}) rotate(-4deg)`,
                                  clipPath: clipInset,
                                  filter: shadowFilter,
                                }}
                              />
                            </div>
                          ) : (
                            <img
                              src={resolvedSrc}
                              alt={layer.name}
                              draggable={false}
                              className="w-full max-h-[190px] object-contain pointer-events-none"
                              style={{
                                transform: layer.flipX ? "scaleX(-1)" : undefined,
                                clipPath: clipInset,
                                filter: shadowFilter,
                              }}
                            />
                          )}
                          {isCuttingThis && (
                            <div className="absolute inset-0 bg-black/35 rounded-lg flex items-center justify-center">
                              <Loader2 size={18} className="text-white animate-spin" />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {/* AI 立体渲染遮罩 */}
                {aiGenerating && (
                  <div className="absolute inset-0 z-30 bg-black/45 backdrop-blur-xs flex flex-col items-center justify-center text-white px-6 text-center">
                    <Loader2 size={28} className="animate-spin mb-3" />
                    <p className="text-xs font-medium">AI 正在渲染立体叠穿杂志大片…</p>
                    <p className="text-[10px] text-white/75 mt-1.5 leading-relaxed">
                      将自动敞开外套自然嵌入内搭，并将鞋履转为双鞋 3/4 立体俯拍视角（约 15–30 秒）
                    </p>
                  </div>
                )}

                {/* Magazine Footer */}
                <div
                  className="pointer-events-none absolute bottom-[4.8%] inset-x-[7%] pt-2 border-t z-20"
                  style={{ borderColor: theme.border }}
                >
                  {showPalette && (
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        className="text-[7px] tracking-[0.14em] uppercase"
                        style={{ color: theme.mutedColor }}
                      >
                        COLOR PALETTE
                      </span>
                      <div className="flex items-center gap-1.5">
                        {palette.slice(0, 5).map((hex) => (
                          <span
                            key={hex}
                            className="w-3.5 h-3.5 rounded-full border"
                            style={{
                              backgroundColor: hex,
                              borderColor: theme.swatchBorder,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {note.trim() && (
                    <p
                      className="text-[9.5px] leading-snug line-clamp-2 mb-1.5"
                      style={{ color: theme.titleColor }}
                    >
                      {note.trim()}
                    </p>
                  )}

                  <div
                    className="flex items-center justify-between text-[7.5px] tracking-[0.12em] uppercase"
                    style={{ color: theme.mutedColor }}
                  >
                    <span>衣见倾心 · AI SMART WARDROBE</span>
                    <span>{layers.length} PIECES</span>
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-[11px] text-neutral-400 flex items-center gap-1 text-center">
                <Move size={11} className="shrink-0" />
                {studioView === "ai3d"
                  ? "当前为 AI 立体叠穿大片（外套自动嵌入内搭 + 双鞋立体俯拍），可切回 2D 拼贴对比"
                  : "拖拽单品调整位置；需要外套自然包裹内搭与双鞋俯拍时，可点右上角「AI 立体叠穿重绘」"}
              </p>
            </>
          )}
        </div>

        {/* Right: Inspector & Export Controls */}
        <div className="lg:w-[340px] xl:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-l border-neutral-100 flex flex-col min-h-0 bg-white">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* 0. AI 立体叠穿重绘卡片 */}
            <div className="rounded-2xl bg-gradient-to-br from-[#18181b] to-[#27272a] text-white p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <Sparkles size={13} className="text-amber-300" />
                  AI 立体叠穿重绘
                </span>
                {aiPosterUrl && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/15 text-white/90">
                    已生成
                  </span>
                )}
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed">
                突破 2D 平面限制：让外套自然微敞把内搭真正嵌在里面，并将单只侧面鞋转为立体双鞋俯拍大片。
              </p>
              <button
                type="button"
                disabled={aiGenerating || layers.length === 0}
                onClick={handleGenerateAi3D}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white text-neutral-900 text-xs font-medium hover:bg-neutral-100 transition-colors disabled:opacity-50"
              >
                {aiGenerating ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : aiPosterUrl ? (
                  <RefreshCw size={12} />
                ) : (
                  <Wand2 size={12} />
                )}
                {aiGenerating
                  ? "正在生成立体叠穿大片…"
                  : aiPosterUrl
                    ? "按当前画报底色重新生成"
                    : "一键生成 AI 立体叠穿大片"}
              </button>
            </div>

            {/* 1. 杂志主题 */}
            <div>
              <p className="text-xs font-semibold text-neutral-800 mb-2.5 flex items-center gap-1.5">
                <Palette size={13} className="text-neutral-400" /> 画报风格模板
              </p>
              <div className="grid grid-cols-3 gap-2">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      themeId === t.id
                        ? "border-neutral-900 ring-1 ring-neutral-900/10"
                        : "border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    <div
                      className="w-full h-7 rounded-lg border border-black/10 mb-1.5"
                      style={{ backgroundColor: t.previewSwatch }}
                    />
                    <p className="text-[11px] font-medium text-neutral-800 text-center">
                      {t.name}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. 2D 排版与批量去背景 */}
            <div>
              <p className="text-xs font-semibold text-neutral-800 mb-2 flex items-center gap-1.5">
                <LayoutGrid size={13} className="text-neutral-400" /> 2D 智能排版与去背景
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { key: "layered", label: "叠穿平铺" },
                    { key: "scatter", label: "错落平铺" },
                    { key: "grid", label: "极简网格" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    disabled={layers.length === 0}
                    onClick={() => handleReLayout(p.key)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition-colors disabled:opacity-40 ${
                      studioView === "2d" && layoutPreset === p.key
                        ? "bg-neutral-900 text-white border-neutral-900"
                        : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {studioView === "2d" && uncutCount > 0 && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cuttingAll || Boolean(cuttingId)}
                    onClick={() => handleCutoutAll("fast")}
                    className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 transition-colors disabled:opacity-50"
                  >
                    <Scissors size={11} /> 全部快速去底
                  </button>
                  <button
                    type="button"
                    disabled={cuttingAll || Boolean(cuttingId)}
                    onClick={() => handleCutoutAll("ai")}
                    className="flex items-center justify-center gap-1 py-2 px-2.5 rounded-xl text-[11px] font-medium bg-neutral-100 hover:bg-neutral-200 text-neutral-800 transition-colors disabled:opacity-50"
                  >
                    <Wand2 size={11} /> 全部 AI 精抠
                  </button>
                </div>
              )}
            </div>

            {/* 3. 当前选中单品精细调节 */}
            {studioView === "2d" &&
              (selectedLayer ? (
                <div className="rounded-2xl bg-neutral-50 border border-neutral-100 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-900 truncate">
                      已选：{selectedLayer.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title="水平镜像翻转"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            flipX: !selectedLayer.flipX,
                          })
                        }
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-colors ${
                          selectedLayer.flipX
                            ? "bg-neutral-900 border-neutral-900 text-white"
                            : "bg-white border-neutral-200 text-neutral-600 hover:text-neutral-900"
                        }`}
                      >
                        <FlipHorizontal2 size={12} />
                      </button>
                      <button
                        type="button"
                        title="上移一层"
                        onClick={() => bumpZ(selectedLayer.id, "up")}
                        className="w-6 h-6 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-900"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        title="下移一层"
                        onClick={() => bumpZ(selectedLayer.id, "down")}
                        className="w-6 h-6 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-900"
                      >
                        <ArrowDown size={12} />
                      </button>
                      {onRemoveGarment && (
                        <button
                          type="button"
                          title="从画布移除"
                          onClick={() => onRemoveGarment(selectedLayer.id)}
                          className="w-6 h-6 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-400 hover:text-red-500 hover:border-red-200"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 鞋履成双展示开关 */}
                  {selectedLayer.category === "shoes" && (
                    <div className="flex items-center justify-between rounded-xl bg-white border border-neutral-200/80 px-3 py-2">
                      <span className="text-[11px] font-medium text-neutral-700 inline-flex items-center gap-1.5">
                        <Footprints size={12} className="text-neutral-500" />
                        成双错落展示（一双鞋）
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            pairMode: !selectedLayer.pairMode,
                          })
                        }
                        className={`text-[10px] font-medium px-2.5 py-1 rounded-full transition-colors ${
                          selectedLayer.pairMode
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                        }`}
                      >
                        {selectedLayer.pairMode ? "已开启" : "已关闭"}
                      </button>
                    </div>
                  )}

                  {/* 缩放 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-neutral-500">
                      <span>缩放大小</span>
                      <span className="tabular-nums">
                        {Math.round(selectedLayer.scale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.75}
                      step={0.05}
                      value={selectedLayer.scale}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          scale: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-neutral-900 cursor-pointer"
                    />
                  </div>

                  {/* 旋转 */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-neutral-500">
                      <span>旋转角度</span>
                      <span className="tabular-nums">{selectedLayer.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      step={1}
                      value={selectedLayer.rotation}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, {
                          rotation: parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full accent-neutral-900 cursor-pointer"
                    />
                  </div>

                  {/* 叠穿露边裁剪 */}
                  <div className="space-y-2 pt-1 border-t border-neutral-200/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-neutral-600 inline-flex items-center gap-1">
                        <Crop size={11} /> 叠穿露边裁剪
                      </span>
                      {(selectedLayer.cropTop > 0 ||
                        selectedLayer.cropBottom > 0 ||
                        selectedLayer.cropLeft > 0 ||
                        selectedLayer.cropRight > 0) && (
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(selectedLayer.id, {
                              cropTop: 0,
                              cropBottom: 0,
                              cropLeft: 0,
                              cropRight: 0,
                            })
                          }
                          className="text-[10px] text-neutral-500 underline hover:text-neutral-900"
                        >
                          还原完整
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            cropTop: 0,
                            cropBottom: 42,
                            cropLeft: 12,
                            cropRight: 12,
                          })
                        }
                        className="py-1.5 px-1.5 rounded-lg text-[10px] bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400"
                      >
                        仅露领口/帽
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            cropTop: 46,
                            cropBottom: 0,
                            cropLeft: 6,
                            cropRight: 6,
                          })
                        }
                        className="py-1.5 px-1.5 rounded-lg text-[10px] bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400"
                      >
                        仅露下摆
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateLayer(selectedLayer.id, {
                            cropTop: 0,
                            cropBottom: 0,
                            cropLeft: 32,
                            cropRight: 0,
                          })
                        }
                        className="py-1.5 px-1.5 rounded-lg text-[10px] bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-400"
                      >
                        露半侧叠穿
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                      <div>
                        <div className="flex justify-between text-[10px] text-neutral-400">
                          <span>上裁</span>
                          <span>{selectedLayer.cropTop}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={selectedLayer.cropTop}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, {
                              cropTop: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-neutral-900 cursor-pointer h-1"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-neutral-400">
                          <span>下裁</span>
                          <span>{selectedLayer.cropBottom}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={selectedLayer.cropBottom}
                          onChange={(e) =>
                            updateLayer(selectedLayer.id, {
                              cropBottom: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full accent-neutral-900 cursor-pointer h-1"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 单品抠图操作 */}
                  <div className="flex gap-2 pt-0.5">
                    {selectedLayer.cutoutDone ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(selectedLayer.id, {
                              src: selectedLayer.originalSrc,
                              cutoutDone: false,
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                        >
                          <RotateCcw size={11} /> 恢复原图
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(cuttingId) || cuttingAll}
                          onClick={() => handleCutoutLayer(selectedLayer, "ai")}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50"
                        >
                          <Sparkles size={11} /> AI 精抠重做
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(cuttingId) || cuttingAll}
                          onClick={() => handleCutoutLayer(selectedLayer, "fast")}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg bg-white border border-neutral-200 text-neutral-800 hover:border-neutral-400 disabled:opacity-50"
                        >
                          <Scissors size={11} /> 快速去底
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(cuttingId) || cuttingAll}
                          onClick={() => handleCutoutLayer(selectedLayer, "ai")}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-medium rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-50"
                        >
                          <Sparkles size={11} /> AI 精抠
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-200 p-3 text-center text-[11px] text-neutral-400">
                  点击画布中的任意单品，可调节大小、角度、镜像、叠穿裁剪或现场抠图
                </div>
              ))}

            {/* 4. 杂志文案与开关 */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-neutral-800">杂志标题与元素</p>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={40}
                placeholder="TODAY'S LOOKBOOK"
                className="w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white"
              />
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={100}
                rows={2}
                placeholder="写一句今日穿搭心情或搭配理由…"
                className="w-full px-3 py-2 text-xs bg-neutral-50 border border-neutral-200 rounded-xl outline-none focus:border-neutral-400 focus:bg-white resize-none"
              />
              <div className="flex flex-wrap gap-3 pt-0.5 text-[11px] text-neutral-600">
                {studioView === "2d" && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showShadow}
                      onChange={(e) => setShowShadow(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    立体阴影
                  </label>
                )}
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPalette}
                    onChange={(e) => setShowPalette(e.target.checked)}
                    className="accent-neutral-900"
                  />
                  自动色卡
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showMeta}
                    onChange={(e) => setShowMeta(e.target.checked)}
                    className="accent-neutral-900"
                  />
                  报头日期
                </label>
              </div>
            </div>
          </div>

          {/* Bottom Export Actions */}
          <div className="shrink-0 p-4 border-t border-neutral-100 space-y-2 bg-white">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(exporting) || aiGenerating || layers.length === 0}
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-neutral-200 text-xs font-medium text-neutral-700 hover:border-neutral-400 transition-colors disabled:opacity-40"
              >
                {exporting === "download" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                下载高清 PNG
              </button>
              {onSaveOutfit && (
                <button
                  type="button"
                  disabled={Boolean(exporting) || aiGenerating || layers.length === 0}
                  onClick={handleSaveAsOutfit}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full border border-neutral-200 text-xs font-medium text-neutral-700 hover:border-neutral-400 transition-colors disabled:opacity-40"
                >
                  {exporting === "save" ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Heart size={12} />
                  )}
                  存为搭配封面
                </button>
              )}
            </div>
            {onPublishPoster && (
              <button
                type="button"
                disabled={Boolean(exporting) || aiGenerating || layers.length === 0}
                onClick={handlePublish}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 transition-colors disabled:opacity-40"
              >
                {exporting === "publish" ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Share2 size={12} />
                )}
                一键发布杂志大片到社区
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (isPage) return studioContent;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      {studioContent}
    </div>
  );
}
