import { useNavigate } from "react-router-dom";
import { Heart, Sparkles } from "lucide-react";
import { formatCount } from "@/lib/format";
import type { FeedItem } from "@/api/types";

const cardShadow = { boxShadow: "0 1px 3px rgba(0,0,0,0.04)" };

interface Props {
  items: FeedItem[];
}

export default function RelatedFeed({ items }: Props) {
  const navigate = useNavigate();

  if (items.length === 0) return null;

  return (
    <div className="mt-6 pb-8">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-medium text-neutral-500 tracking-wide">相关推荐</p>
        <button
          onClick={() => navigate("/feed")}
          className="text-[10px] text-neutral-400 hover:text-neutral-700 transition-colors"
        >
          查看更多
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(`/feed/${item.id}`)}
            className="group text-left w-full"
          >
            <div className="bg-white rounded-2xl border border-neutral-100 overflow-hidden hover:border-neutral-200 transition-colors" style={cardShadow}>
              <div className="relative overflow-hidden aspect-[3/4]">
                <img
                  src={item.image || item.images?.[0]}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                  loading="lazy"
                />
                {item.tag !== "社区穿搭" && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-neutral-900 text-white backdrop-blur-sm">
                    <Sparkles size={7} />
                    {item.tag}
                  </span>
                )}
              </div>
              <div className="px-3 pt-2 pb-2.5">
                <p className="text-xs font-medium text-neutral-900 line-clamp-1">{item.title}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="w-4 h-4 rounded-full bg-neutral-100 shrink-0 overflow-hidden">
                    {item.author.avatar ? (
                      <img src={item.author.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="flex items-center justify-center w-full h-full text-[7px] text-neutral-400">{item.author.name[0]}</span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-400 truncate">{item.author.name}</span>
                  <span className="ml-auto flex items-center gap-0.5 text-[10px] text-neutral-300">
                    <Heart size={9} />
                    {formatCount(item.likes)}
                  </span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
