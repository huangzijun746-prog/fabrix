/**
 * WardrobePage — 我的衣橱
 * 功能：分类浏览、搜索、衣物详情编辑、AI识图、风格向量调节
 */
import { useState, useEffect } from "react";
import { Sparkles, Plus, Search, X } from "lucide-react";
import { getWardrobeItems, deleteWardrobeItem } from "@/api/wardrobe";
import { useCacheStore } from "@/store/cache";
import type { WardrobeItem, WardrobeCategory } from "@/api/types";
import WardrobeItemDrawer from "@/components/wardrobe/wardrobe-item-drawer";
import AddItemDrawer from "@/components/wardrobe/add-item-drawer";

const CATEGORIES: { key: WardrobeCategory; label: string }[] = [
  { key: "all",          label: "全部" },
  { key: "tops",         label: "上装" },
  { key: "bottoms",      label: "下装" },
  { key: "outerwear",    label: "外套" },
  { key: "dresses",      label: "连衣裙" },
  { key: "shoes",        label: "鞋履" },
  { key: "accessories",  label: "配饰" },
];

function SkeletonCard() {
  return (
    <div className="animate-pulse">
      <div className="aspect-square bg-neutral-100 rounded-2xl" />
      <div className="mt-2 space-y-1.5 px-0.5">
        <div className="h-3 bg-neutral-100 rounded-full w-3/4" />
        <div className="h-2.5 bg-neutral-100 rounded-full w-1/2" />
      </div>
    </div>
  );
}

function ItemCard({ item, onClick }: { item: WardrobeItem; onClick: () => void }) {
  const isCutout = item.image.includes("-cutout.png");
  return (
    <button onClick={onClick} className="group text-left w-full">
      <div
        className="relative aspect-square rounded-2xl overflow-hidden bg-white border border-neutral-100 group-hover:border-neutral-300 transition-colors"
        style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}
      >
        <img
          src={item.image}
          alt={item.title}
          className={`w-full h-full object-contain p-2.5 sm:p-3 group-hover:scale-[1.04] transition-transform duration-500 ${
            isCutout ? "drop-shadow-[0_8px_12px_rgba(0,0,0,0.14)]" : ""
          }`}
        />
        {item.aiGenerated && (
          <span className="absolute top-2 left-2 flex items-center gap-0.5 text-[9px] font-medium text-neutral-600 bg-neutral-100/90 backdrop-blur-sm rounded-full px-1.5 py-0.5">
            <Sparkles size={8} /> AI
          </span>
        )}
      </div>
      <div className="mt-1.5 px-0.5 space-y-1">
        <p className="text-xs font-medium text-neutral-900 line-clamp-1">{item.title}</p>
        <div className="flex items-center gap-1 flex-wrap">
          {item.brand && (
            <span className="text-[10px] text-neutral-400 truncate max-w-[80px]">{item.brand}</span>
          )}
          {item.tags.slice(0, 2).map((t) => (
            <span
              key={t}
              className="text-[9px] text-neutral-500 bg-neutral-100 rounded-full px-1.5 py-0.5 leading-none"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}

export default function WardrobePage() {
  const [category, setCategory] = useState<WardrobeCategory>("all");
  const [allItems, setAllItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [selectedItem, setSelectedItem] = useState<WardrobeItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    setLoading(true);
    getWardrobeItems("all").then((data) => {
      setAllItems(data);
      setLoading(false);
    });
  }, []);

  const categoryFiltered = category === "all"
    ? allItems
    : allItems.filter((i) => i.category === category);

  const filtered = keyword
    ? categoryFiltered.filter((i) =>
        i.title.includes(keyword) ||
        i.tags.some((t) => t.includes(keyword)) ||
        (i.brand ?? "").includes(keyword)
      )
    : categoryFiltered;

  const invalidateCache = useCacheStore((s) => s.invalidate);

  const handleItemUpdate = (updated: WardrobeItem) => {
    setAllItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    setSelectedItem(updated);
    invalidateCache("feed:wardrobeOutfit");
  };

  const handleItemAdded = (item: WardrobeItem) => {
    setAllItems((prev) => [item, ...prev]);
    invalidateCache("feed:wardrobeOutfit");
  };

  const handleItemDelete = async (id: string) => {
    await deleteWardrobeItem(id);
    setAllItems((prev) => prev.filter((i) => i.id !== id));
    setDrawerOpen(false);
    invalidateCache("feed:wardrobeOutfit");
  };

  return (
    <div className="min-h-full bg-neutral-50 text-neutral-900 flex flex-col pb-20 lg:pb-0">

      {/* ── Header ── */}
      <div className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-neutral-100/60">
        <div className="px-6 lg:px-8 h-14 flex items-center gap-3">
          <div className="hidden lg:block shrink-0">
            <span className="text-xs text-neutral-400 tracking-[0.15em] uppercase">我的衣橱</span>
          </div>
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="搜索衣物、品牌、标签…"
              className="w-full pl-9 pr-8 py-2 text-sm bg-neutral-100 rounded-full outline-none focus:bg-white focus:ring-2 focus:ring-neutral-200 transition-all placeholder:text-neutral-400 text-neutral-900"
            />
            {keyword && (
              <button onClick={() => setKeyword("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600">
                <X size={13} />
              </button>
            )}
          </div>
          <span className="hidden lg:block shrink-0 text-xs text-neutral-400">{filtered.length} 件</span>
          <button
            onClick={() => setAddOpen(true)}
            className="shrink-0 w-9 h-9 rounded-full bg-neutral-900 text-white flex items-center justify-center hover:bg-neutral-700 transition-colors"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="px-6 lg:px-8 pt-5 pb-1">
        <div className="flex gap-3">
          {[
            { label: "全部单品", value: allItems.length },
            { label: "AI 识别",  value: allItems.filter((i) => i.aiGenerated).length },
            { label: "品类数",   value: CATEGORIES.length - 1 },
          ].map((s) => (
            <div
              key={s.label}
              className="flex-1 bg-white rounded-2xl border border-neutral-100 px-3 py-3 text-center"
              style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}
            >
              <p className="text-xl font-bold text-neutral-900">{s.value}</p>
              <p className="text-[10px] text-neutral-400 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Category bar ── */}
      <div className="px-6 lg:px-8 mt-4">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-0.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setCategory(cat.key)}
              className={`shrink-0 text-xs px-4 py-2 rounded-full font-medium transition-all ${
                category === cat.key
                  ? "bg-neutral-900 text-white shadow-sm"
                  : "bg-white text-neutral-500 border border-neutral-200 hover:border-neutral-400"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Grid ── */}
      <div className="px-6 lg:px-8 py-5">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
            {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-14 h-14 rounded-2xl bg-neutral-100 flex items-center justify-center mb-3">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-neutral-300">
                <rect x="2" y="3" width="20" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" />
              </svg>
            </div>
            <p className="text-sm font-medium text-neutral-900">这里还没有衣物</p>
            <p className="text-xs text-neutral-400 mt-1">点击右上角 + 按钮添加第一件</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
            {filtered.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}
              />
            ))}
          </div>
        )}
      </div>

      <WardrobeItemDrawer
        item={selectedItem}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onUpdate={handleItemUpdate}
        onDelete={handleItemDelete}
      />

      <AddItemDrawer
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={handleItemAdded}
      />
    </div>
  );
}
