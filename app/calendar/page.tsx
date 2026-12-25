"use client";

import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  MapPin,
  Undo2,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useOpenJourney, useUserJourneys } from "@/lib/hooks/cabinet";
import { setJourneyDate } from "@/lib/api/savedJourneys";
import { openAuthDialog } from "@/components/AuthDialog";
import { CabinetHeader } from "@/components/CabinetHeader";
import { PlannedWeatherBadge } from "@/components/PlannedWeatherBadge";
import {
  googleCalendarUrl,
  icsDataUrl,
  icsFileName,
} from "@/lib/calendarExport";
import type { SavedJourney } from "@/types";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

function ymd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

type DragState = {
  journey: SavedJourney;
  x: number;
  y: number;
};

export default function CalendarPage() {
  const { enabled, loading, user, journeys, setJourneys } = useUserJourneys();
  const openJourney = useOpenJourney();

  const today = new Date();
  const [cursor, setCursor] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [overRemove, setOverRemove] = useState(false);
  // A finger is down on this card; it becomes a drag once it moves.
  const pressed = useRef<{ journey: SavedJourney; x: number; y: number } | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, SavedJourney[]>();
    for (const journey of journeys ?? []) {
      if (!journey.plannedDate) continue;
      const list = map.get(journey.plannedDate) ?? [];
      list.push(journey);
      map.set(journey.plannedDate, list);
    }
    return map;
  }, [journeys]);

  const todayYmd = ymd(today);
  const upcoming = useMemo(
    () =>
      (journeys ?? [])
        .filter((j) => j.plannedDate && j.plannedDate >= todayYmd)
        .sort((a, b) => (a.plannedDate ?? "").localeCompare(b.plannedDate ?? "")),
    [journeys, todayYmd],
  );

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: (Date | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(new Date(year, month, d));
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [cursor]);

  async function assignDate(journey: SavedJourney, date: string | null) {
    if (!user) return;
    setJourneys((current) =>
      current
        ? current.map((item) =>
            item.id === journey.id
              ? { ...item, plannedDate: date ?? undefined }
              : item,
          )
        : current,
    );
    await setJourneyDate(user.uid, journey.id, date).catch(() => {});
  }

  // ---- Pointer-based drag & drop (works for mouse and touch alike) ----

  function onDragStart(journey: SavedJourney) {
    return (event: React.PointerEvent<HTMLElement>) => {
      event.preventDefault();
      (event.target as HTMLElement).setPointerCapture(event.pointerId);
      pressed.current = { journey, x: event.clientX, y: event.clientY };
    };
  }

  function onDragMove(event: React.PointerEvent<HTMLElement>) {
    const press = pressed.current;
    if (!press) return;
    if (!drag && Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 6) return;
    setDrag({ journey: press.journey, x: event.clientX, y: event.clientY });
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const cell = under?.closest("[data-drop-date]");
    setHoverDate(cell ? cell.getAttribute("data-drop-date") : null);
    setOverRemove(Boolean(under?.closest("[data-drop-remove]")));
  }

  // The browser took the gesture over (scrolling the strip): nothing dropped.
  function onDragCancel() {
    pressed.current = null;
    setDrag(null);
    setHoverDate(null);
    setOverRemove(false);
  }

  function onDragEnd() {
    const journey = pressed.current?.journey;
    if (!journey) return;
    const dropDate = hoverDate;
    const remove = overRemove;
    const moved = drag !== null;
    onDragCancel();
    if (!moved) {
      // A plain tap opens the card.
      openJourney(journey);
      return;
    }
    if (remove) {
      assignDate(journey, null);
      return;
    }
    if (dropDate && dropDate !== journey.plannedDate) {
      assignDate(journey, dropDate);
    }
  }

  // In the strip a sideways swipe scrolls and an upward one drags; the
  // small pictures on the calendar can be dragged any way.
  const dragHandlers = (journey: SavedJourney, touchAction: "none" | "pan-x" = "none") => ({
    onPointerDown: onDragStart(journey),
    onPointerMove: onDragMove,
    onPointerUp: onDragEnd,
    onPointerCancel: onDragCancel,
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter") openJourney(journey);
    },
    role: "button",
    tabIndex: 0,
    style: { touchAction },
  });

  const todayKey = ymd(today);
  const strip = journeys ?? [];

  return (
    <section className="mx-auto min-h-[calc(100vh-4rem)] max-w-5xl px-4 pb-20 pt-32 sm:px-6">
      <CabinetHeader
        eyebrow="スケジュール"
        title="旅のカレンダー"
        subtitle="下のカードを上の日付マスへドラッグすると、その日に予定されます。"
        mascot="walking"
        accent="sky"
      />

      {!enabled && (
        <p className="mt-10 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface)] p-6 text-sm font-medium text-[color:var(--muted)]">
          アカウント機能は現在設定されていません。
        </p>
      )}

      {enabled && !loading && !user && (
        <div className="mt-10 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface)] p-8 text-center">
          <p className="text-sm font-medium text-[color:var(--muted)]">
            ログインすると、カレンダーが使えます。
          </p>
          <button
            type="button"
            onClick={() => openAuthDialog()}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
          >
            ログイン / 新規登録
          </button>
        </div>
      )}

      {enabled && user && (
        <div className="mt-8">
          {upcoming.length > 0 && (
            <div className="mb-6 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface)] p-4 sm:p-5">
              <h2 className="text-sm font-black">近日の予定</h2>
              <ul className="mt-3 space-y-2">
                {upcoming.map((journey) => {
                  const gcal = googleCalendarUrl(journey);
                  const ics = icsDataUrl(journey);
                  return (
                    <li
                      key={journey.id}
                      className="flex items-center gap-3 rounded-lg border border-[color:var(--line)] p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => openJourney(journey)}
                        aria-label={journey.destination.name}
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-forest/10 bg-cover bg-center"
                        style={
                          journey.destination.imageUrl
                            ? {
                                backgroundImage: `url('${journey.destination.imageUrl}')`,
                              }
                            : undefined
                        }
                      >
                        {!journey.destination.imageUrl && (
                          <span className="grid h-full w-full place-items-center text-forest-ink/50">
                            <MapPin size={16} />
                          </span>
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-black">
                          {journey.destination.name}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-[color:var(--muted)]">
                          <span className="text-vermilion">
                            {journey.plannedDate!.slice(5).replace("-", "/")}
                          </span>
                          <PlannedWeatherBadge
                            latitude={journey.destination.latitude}
                            longitude={journey.destination.longitude}
                            date={journey.plannedDate!}
                          />
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {gcal && (
                          <a
                            href={gcal}
                            target="_blank"
                            rel="noreferrer"
                            title="Googleカレンダーに追加"
                            className="grid h-8 w-8 place-items-center rounded-full text-[color:var(--muted)] transition hover:bg-[color:var(--surface-muted)] hover:text-vermilion"
                          >
                            <CalendarPlus size={16} />
                          </a>
                        )}
                        {ics && (
                          <a
                            href={ics}
                            download={icsFileName(journey)}
                            title=".ics をダウンロード"
                            className="grid h-8 w-8 place-items-center rounded-full text-[color:var(--muted)] transition hover:bg-[color:var(--surface-muted)] hover:text-vermilion"
                          >
                            <Download size={15} />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-[color:var(--line)] bg-[color:var(--surface)] p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-black">
                {cursor.getFullYear()}年 {cursor.getMonth() + 1}月
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="前の月"
                  onClick={() =>
                    setCursor(
                      (c) => new Date(c.getFullYear(), c.getMonth() - 1, 1),
                    )
                  }
                  className="grid h-8 w-8 place-items-center rounded-full text-[color:var(--muted)] transition hover:bg-[color:var(--surface-muted)]"
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  type="button"
                  aria-label="次の月"
                  onClick={() =>
                    setCursor(
                      (c) => new Date(c.getFullYear(), c.getMonth() + 1, 1),
                    )
                  }
                  className="grid h-8 w-8 place-items-center rounded-full text-[color:var(--muted)] transition hover:bg-[color:var(--surface-muted)]"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[color:var(--muted)]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((date, index) => {
                if (!date)
                  return <div key={`blank-${index}`} className="min-h-16 sm:min-h-20" />;
                const key = ymd(date);
                const items = byDate.get(key) ?? [];
                const isToday = key === todayKey;
                const isHover = hoverDate === key && drag;
                return (
                  <div
                    key={key}
                    data-drop-date={key}
                    className={`min-h-16 rounded-md border p-1 transition sm:min-h-20 ${
                      isHover
                        ? "border-vermilion bg-vermilion/10 ring-2 ring-vermilion/40"
                        : isToday
                          ? "border-vermilion/60 bg-vermilion/5"
                          : "border-[color:var(--line)]"
                    }`}
                  >
                    <div
                      className={`text-[10px] font-bold ${
                        isToday ? "text-vermilion" : "text-[color:var(--muted)]"
                      }`}
                    >
                      {date.getDate()}
                    </div>
                    <div
                      className={`mt-0.5 ${
                        items.length > 1 ? "grid grid-cols-2 gap-0.5" : ""
                      }`}
                    >
                      {items.slice(0, 4).map((journey) => (
                        <div
                          key={journey.id}
                          {...dragHandlers(journey)}
                          title={journey.destination.name}
                          className={`cursor-grab overflow-hidden rounded bg-forest/15 bg-cover bg-center active:cursor-grabbing ${
                            items.length > 1
                              ? "aspect-square"
                              : "aspect-[4/3] w-full"
                          }`}
                          style={{
                            ...(journey.destination.imageUrl
                              ? {
                                  backgroundImage: `url('${journey.destination.imageUrl}')`,
                                }
                              : {}),
                            touchAction: "none",
                          }}
                        >
                          {!journey.destination.imageUrl && (
                            <span className="grid h-full w-full place-items-center text-[10px]">
                              <MapPin size={12} className="text-forest-ink/60" />
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    {items.length > 4 && (
                      <div className="mt-0.5 text-[9px] font-bold text-[color:var(--muted)]">
                        +{items.length - 4}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Unschedule zone appears while dragging */}
            {drag && (
              <div
                data-drop-remove
                className={`mt-3 flex items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-3 text-xs font-bold transition ${
                  overRemove
                    ? "border-vermilion bg-vermilion/10 text-vermilion"
                    : "border-[color:var(--line)] text-[color:var(--muted)]"
                }`}
              >
                <Undo2 size={14} />
                ここにドロップで日付を解除
              </div>
            )}
          </div>

          {/* Draggable saved cards */}
          <div className="mt-6">
            <p className="text-xs font-bold text-[color:var(--muted)]">
              保存した旅（ドラッグして日付へ・タップで開く）
            </p>
            {journeys === null ? (
              <p className="mt-2 text-sm font-medium text-[color:var(--muted)]">
                読み込み中…
              </p>
            ) : strip.length === 0 ? (
              <p className="mt-2 rounded-lg border border-[color:var(--line)] bg-[color:var(--surface)] p-5 text-sm font-medium text-[color:var(--muted)]">
                まだ保存された旅がありません。ホームで行き先を見つけてみよう。
              </p>
            ) : (
              <div className="mt-2 flex gap-3 overflow-x-auto pb-2">
                {strip.map((journey) => (
                  <div
                    key={journey.id}
                    {...dragHandlers(journey, "pan-x")}
                    className="w-24 shrink-0 cursor-grab select-none active:cursor-grabbing"
                  >
                    <div
                      className="aspect-square w-full overflow-hidden rounded-lg border border-[color:var(--line)] bg-forest/10 bg-cover bg-center shadow-sm"
                      style={
                        journey.destination.imageUrl
                          ? {
                              backgroundImage: `url('${journey.destination.imageUrl}')`,
                            }
                          : undefined
                      }
                    >
                      {!journey.destination.imageUrl && (
                        <span className="grid h-full w-full place-items-center text-forest-ink/50">
                          <MapPin size={22} />
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[10px] font-bold">
                      {journey.destination.name}
                    </p>
                    {journey.plannedDate && (
                      <p className="text-[9px] font-bold text-vermilion">
                        {journey.plannedDate.slice(5).replace("-", "/")} 予定
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drag ghost */}
          {drag && (
            <div
              className="pointer-events-none fixed z-[3000] h-16 w-16 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg border-2 border-white bg-forest/20 bg-cover bg-center shadow-xl"
              style={{
                left: drag.x,
                top: drag.y,
                ...(drag.journey.destination.imageUrl
                  ? {
                      backgroundImage: `url('${drag.journey.destination.imageUrl}')`,
                    }
                  : {}),
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
