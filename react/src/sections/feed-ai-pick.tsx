import React, { useState } from "react";
import { Button } from "@heroui/button";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth";
import { ArrowRightIcon } from "@/components/icons";
import { CalendarDays, Sparkles, RefreshCw, Shirt, Plus, Trash2 } from "lucide-react";
import { useWeather, useSchedule, useWardrobeOutfit } from "@/hooks/use-feed";
import { PickCard, PickCardIconBadge } from "@/components/pick-card";
import { WeatherCard } from "@/components/weather-card";
import ScheduleModal from "@/components/schedule-modal";
import type { ScheduleEvent } from "@/api/types";
import type { CreateScheduleBody } from "@/api/feed";
import { localToday } from "@/lib/format";

// ── Helpers ───────────────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours();
  if (h < 6) return "夜深了";
  if (h < 12) return "早安";
  if (h < 14) return "午安";
  if (h < 18) return "下午好";
  return "晚上好";
}

// ── FeedAIPick ────────────────────────────────────────────────
export default function FeedAIPick() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const { data: weather } = useWeather();
  const { data: schedule, add: addSchedule, update: updateSchedule, remove: removeSchedule } = useSchedule();
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const { data: outfit, loading: outfitLoading, empty: outfitEmpty, refresh } = useWardrobeOutfit({
    weather: weather ? `${weather.condition} ${weather.temp}` : undefined,
    schedule: schedule.map((e) => e.label),
  });

  const cardShadow: React.CSSProperties = {
    boxShadow: [
      "0 1px 0 0 rgba(255,255,255,0.9) inset",
      "0 4px 6px -1px rgba(0,0,0,0.04)",
      "0 12px 24px -4px rgba(0,0,0,0.07)",
      "0 32px 48px -8px rgba(0,0,0,0.04)",
    ].join(", "),
  };

  return (
    <section className="pb-6 space-y-4">

      {/* ── Greeting ── */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold text-neutral-900 tracking-tight">
            {getGreeting()}，{user?.nickname ?? "你"}
          </h2>
          <p className="text-xs text-neutral-400 mt-0.5">开始今日探索</p>
        </div>
        <button
          onClick={refresh}
          className="w-8 h-8 rounded-full bg-white flex items-center justify-center transition-colors text-neutral-400 hover:text-neutral-600"
          style={{ boxShadow: "0 1px 4px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)" }}
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* ── Weather + Schedule ── */}
      <div className="grid grid-cols-2 gap-3">

        {/* Weather */}
        <WeatherCard data={weather} style={cardShadow} />

        {/* Schedule */}
        <div
          className="rounded-2xl p-4"
          style={{ background: "rgba(255,255,255,0.85)", ...cardShadow }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1.5 text-neutral-500">
              <CalendarDays size={13} className="text-indigo-400" />
              <span className="text-[10px] tracking-widest uppercase">近期日程</span>
            </div>
            <button
              onClick={() => { setEditingEvent(null); setScheduleOpen(true); }}
              className="w-5 h-5 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-400 hover:bg-indigo-100 transition-colors"
            >
              <Plus size={11} />
            </button>
          </div>
          <div className="space-y-2">
            {schedule.length > 0 ? schedule.map((ev: ScheduleEvent) => (
              <div
                key={ev.id}
                className="group flex items-center gap-2.5 cursor-pointer rounded-lg px-1 py-1 -mx-1 hover:bg-black/[0.03] transition-colors"
                onClick={() => { setEditingEvent(ev); setScheduleOpen(true); }}
              >
                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${ev.type === "work" ? "bg-blue-400"
                  : ev.type === "social" ? "bg-amber-400"
                    : "bg-neutral-300"
                  }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-neutral-900 leading-none truncate">{ev.label}</p>
                  <p className="text-[10px] text-neutral-400 mt-0.5">
                    {ev.date && ev.date !== localToday() ? `${ev.date} · ${ev.time}` : ev.time}
                  </p>
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); removeSchedule(ev.id); }}
                  className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-full flex items-center justify-center text-neutral-300 hover:text-red-400 transition-all"
                >
                  <Trash2 size={10} />
                </button>
              </div>
            )) : (
              <button
                onClick={() => { setEditingEvent(null); setScheduleOpen(true); }}
                className="w-full text-left"
              >
                <p className="text-xs text-neutral-300">点击添加今日日程</p>
              </button>
            )}
          </div>
          <div className="mt-3 pt-3 border-t border-black/[0.04]">
            <button
              onClick={() => { setEditingEvent(null); setScheduleOpen(true); }}
              className="text-[10px] text-indigo-400 hover:text-indigo-500 transition-colors"
            >
              + 添加日程
            </button>
          </div>
        </div>
      </div>

      {/* ── AI Pick ── */}
      <div className="grid grid-cols-1 gap-4">

        {/* AI Pick */}
        <div className="h-full">
          {outfitEmpty && !outfitLoading ? (
            <div
              className="rounded-2xl overflow-hidden flex flex-col h-full"
              style={{
                background: "rgba(255,255,255,0.85)",
                backdropFilter: "blur(12px)",
                boxShadow: "0 4px 6px -1px rgba(0,0,0,0.04), 0 12px 24px -4px rgba(0,0,0,0.07)",
              }}
            >
              <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-[#1a1a2e] via-[#2d2d44] to-[#1e1e32]">
                <div className="flex items-center gap-2 mb-2">
                  <PickCardIconBadge Icon={Sparkles} dark />
                  <span className="text-sm font-semibold tracking-tight text-white">AI · 今日精选</span>
                </div>
                <p className="text-xs text-white/55">衣橱为空，无法生成搭配建议</p>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center px-5 py-10">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 flex items-center justify-center mb-4">
                  <Shirt size={24} className="text-neutral-300" />
                </div>
                <p className="text-sm font-medium text-neutral-900">衣橱还是空的</p>
                <p className="text-xs text-neutral-400 mt-1 text-center">添加衣物后，AI 将为你生成专属穿搭</p>
              </div>
              <div className="px-5 pb-5 pt-1 border-t border-black/[0.03]">
                <Button
                  radius="full" size="sm"
                  className="w-full bg-[#1a1a2e] text-white text-xs"
                  endContent={<ArrowRightIcon size={11} />}
                  onPress={() => navigate("/wardrobe")}
                >
                  前往衣橱添加服装
                </Button>
              </div>
            </div>
          ) : (
            <PickCard
              icon={<PickCardIconBadge Icon={Sparkles} dark />}
              title="AI · 今日精选"
              badge="衣橱穿搭"
              headerGradient="from-[#1a1a2e] via-[#2d2d44] to-[#1e1e32]"
              headerTextColor="text-white"
              reason={outfit?.reason}
              items={outfit?.items}
              loading={outfitLoading}
              showPrice={false}
              onItemClick={() => navigate("/wardrobe")}
              footer={
                <div className="flex gap-2">
                  <Button
                    radius="full" size="sm"
                    className="flex-1 bg-[#1a1a2e] text-white text-xs"
                    endContent={<ArrowRightIcon size={11} />}
                    onPress={() => navigate("/wardrobe")}
                  >
                    查看衣橱
                  </Button>
                  <Button
                    radius="full" size="sm" variant="bordered"
                    className="border-neutral-200 text-neutral-500 text-xs px-4"
                    startContent={<RefreshCw size={11} />}
                    isLoading={outfitLoading}
                    onPress={refresh}
                  >
                    换一套
                  </Button>
                  <Button
                    radius="full" size="sm"
                    className="bg-neutral-100 text-neutral-700 text-xs px-4 hover:bg-neutral-200"
                    endContent={<ArrowRightIcon size={11} />}
                    onPress={() => navigate("/outfit")}
                  >
                    AI 搭配
                  </Button>
                </div>
              }
            />
          )}
        </div>

      </div>

      {/* Schedule Modal */}
      <ScheduleModal
        isOpen={scheduleOpen}
        onClose={() => { setScheduleOpen(false); setEditingEvent(null); }}
        editItem={editingEvent}
        onSubmit={async (body: CreateScheduleBody) => {
          if (editingEvent) {
            await updateSchedule(editingEvent.id, body);
          } else {
            await addSchedule(body);
          }
        }}
        onDelete={removeSchedule}
      />
    </section>
  );
}
