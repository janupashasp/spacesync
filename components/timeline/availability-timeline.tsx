"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
} from "lucide-react";
import {
  buildWibTimestamp,
  calculateTimelinePosition,
  clampDefaultSelection,
  formatWibDateDisplay,
  formatWibTime,
  getHourlyLabels,
  getTodayWibDate,
  intervalsOverlap,
  OPERATING_TOTAL_MINUTES,
  shiftDateString,
  timeStringToMinutesSinceOpening,
  TOTAL_DAILY_SLOTS,
} from "@/lib/constants/schedule";
import { cn } from "@/lib/utils/cn";
import type { PublicTimelineBlock, RoomCatalogItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/states";

export interface SelectedTimeRange {
  date: string;
  startTime: string;
  endTime: string;
  roomId?: number | null;
}

interface AvailabilityTimelineProps {
  date: string;
  onDateChange: (nextDate: string) => void;
  rooms: RoomCatalogItem[];
  blocks: PublicTimelineBlock[];
  selectedRange?: SelectedTimeRange | null;
  onSlotSelect?: (room: RoomCatalogItem, startTime: string, endTime: string) => void;
  loading?: boolean;
}

export function AvailabilityTimeline({
  date,
  onDateChange,
  rooms,
  blocks,
  selectedRange,
  onSlotSelect,
  loading = false,
}: AvailabilityTimelineProps) {
  const [inspectedBlock, setInspectedBlock] = useState<{
    block: PublicTimelineBlock;
    room: RoomCatalogItem;
  } | null>(null);

  const todayWib = getTodayWibDate();
  const isHistoricalDate = date < todayWib;
  const hourlyLabels = useMemo(() => getHourlyLabels(), []);

  const blocksByRoom = useMemo(() => {
    const map = new Map<number, PublicTimelineBlock[]>();
    for (const b of blocks) {
      const list = map.get(b.room_id) ?? [];
      list.push(b);
      map.set(b.room_id, list);
    }
    return map;
  }, [blocks]);

  // Precompute requested range overlay CSS geometry when it matches the displayed date
  const overlayGeo = useMemo(() => {
    if (!selectedRange || selectedRange.date !== date) return null;
    const startMin = Math.max(0, timeStringToMinutesSinceOpening(selectedRange.startTime));
    const endMin = Math.min(
      OPERATING_TOTAL_MINUTES,
      timeStringToMinutesSinceOpening(selectedRange.endTime)
    );
    if (endMin <= startMin) return null;
    return {
      leftPercent: (startMin / OPERATING_TOTAL_MINUTES) * 100,
      widthPercent: ((endMin - startMin) / OPERATING_TOTAL_MINUTES) * 100,
      startIso: buildWibTimestamp(date, selectedRange.startTime),
      endIso: buildWibTimestamp(date, selectedRange.endTime),
    };
  }, [selectedRange, date]);

  return (
    <div className="space-y-4">
      {/* Date Navigation Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDateChange(shiftDateString(date, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>

          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value);
              }}
              aria-label="Select schedule date"
              className="h-8 rounded-md border border-border bg-surface pl-8 pr-2.5 font-mono text-xs tabular-nums text-foreground"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDateChange(shiftDateString(date, 1))}
            aria-label="Next day"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>

          <Button
            type="button"
            variant={date === todayWib ? "secondary" : "outline"}
            size="sm"
            onClick={() => onDateChange(todayWib)}
          >
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {formatWibDateDisplay(date)}
          </span>
          <span className="font-mono tabular-nums">· 08:00–18:00 WIB</span>
          {isHistoricalDate ? (
            <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              <Lock className="h-3 w-3" />
              Read-only (Past)
            </span>
          ) : null}
        </div>
      </div>

      {/* Contextual Status Callout Banner */}
      {overlayGeo ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange-200 bg-accent-surface/70 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-foreground">
            <Clock className="h-4 w-4 text-accent shrink-0" />
            <span>
              Requested window:{" "}
              <strong className="font-mono tabular-nums">
                {selectedRange?.startTime}–{selectedRange?.endTime} WIB
              </strong>{" "}
              on <strong className="font-mono tabular-nums">{date}</strong>.
              {isHistoricalDate
                ? " Historical dates are read-only."
                : " Click any open 30-minute cell to reserve that room."}
            </span>
          </div>
        </div>
      ) : null}

      {/* Timeline Grid */}
      {rooms.length === 0 ? (
        <EmptyState
          title="No active rooms to display"
          description="Try adjusting your building or room type filter."
        />
      ) : (
        <div
          className={cn(
            "relative overflow-x-auto rounded-lg border border-border bg-surface",
            loading && "opacity-60 pointer-events-none"
          )}
        >
          <div className="min-w-[820px]">
            {/* Time Axis Header */}
            <div className="grid grid-cols-[180px_1fr] border-b border-border bg-muted/60">
              <div className="sticky left-0 z-20 border-r border-border bg-muted/95 px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Room
              </div>
              <div className="relative grid grid-cols-10 px-0">
                {hourlyLabels.slice(0, 10).map((label, idx) => (
                  <div
                    key={label}
                    className={cn(
                      "border-l border-border/70 px-1.5 py-2.5 font-mono text-[11px] font-medium tabular-nums text-muted-foreground",
                      idx === 0 && "border-l-0"
                    )}
                  >
                    {label}
                  </div>
                ))}
                <span className="pointer-events-none absolute right-1.5 top-2.5 font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
                  18:00
                </span>
              </div>
            </div>

            {/* Room Rows */}
            <div className="divide-y divide-border">
              {rooms.map((room) => {
                const roomBlocks = blocksByRoom.get(room.room_id) ?? [];
                const hasConflictWithOverlay =
                  overlayGeo !== null &&
                  roomBlocks.some((b) =>
                    intervalsOverlap(
                      b.start_time,
                      b.end_time,
                      overlayGeo.startIso,
                      overlayGeo.endIso
                    )
                  );
                const isSelectedRoom = selectedRange?.roomId === room.room_id;

                return (
                  <div
                    key={room.room_id}
                    className={cn(
                      "grid grid-cols-[180px_1fr] items-stretch transition-colors",
                      isSelectedRoom && "bg-blue-50/30"
                    )}
                  >
                    {/* Sticky Room Identity Column */}
                    <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-border bg-surface px-3 py-2">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                          {room.room_code}
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                          {room.capacity} pax
                        </span>
                      </div>
                      <span
                        className="truncate text-xs text-muted-foreground"
                        title={room.name}
                      >
                        {room.name}
                      </span>
                    </div>

                    {/* 20 x 30-min Interactive Slot Grid + Positioned Booking Blocks */}
                    <div className="relative h-[52px] bg-slot-available/40">
                      {/* Background 30-min clickable cells */}
                      <div className="grid h-full grid-cols-20">
                        {Array.from({ length: TOTAL_DAILY_SLOTS }).map((_, slotIdx) => {
                          const { startTime, endTime } = clampDefaultSelection(slotIdx);
                          const isHourBoundary = slotIdx % 2 === 0;
                          return (
                            <button
                              key={slotIdx}
                              type="button"
                              disabled={isHistoricalDate || !onSlotSelect}
                              onClick={() => onSlotSelect?.(room, startTime, endTime)}
                              title={
                                isHistoricalDate
                                  ? `${room.room_code} · Past date (read-only)`
                                  : `Select ${room.room_code} starting at ${startTime} WIB`
                              }
                              aria-label={`Select ${room.room_code} from ${startTime} to ${endTime}`}
                              className={cn(
                                "h-full border-l transition-colors focus-visible:z-30",
                                isHourBoundary
                                  ? "border-border/80"
                                  : "border-border/35 border-dashed",
                                slotIdx === 0 && "border-l-0",
                                !isHistoricalDate &&
                                  onSlotSelect &&
                                  "hover:bg-blue-100/70 cursor-pointer",
                                (isHistoricalDate || !onSlotSelect) && "cursor-default"
                              )}
                            />
                          );
                        })}
                      </div>

                      {/* Requested Time Range Overlay */}
                      {overlayGeo ? (
                        <div
                          style={{
                            left: `${overlayGeo.leftPercent}%`,
                            width: `${overlayGeo.widthPercent}%`,
                          }}
                          className={cn(
                            "pointer-events-none absolute inset-y-1 z-10 flex items-center justify-center rounded border px-1 text-[10px] font-semibold",
                            hasConflictWithOverlay
                              ? "border-danger bg-slot-conflict/85 text-danger timeline-hatch-conflict"
                              : isSelectedRoom
                              ? "border-primary bg-primary/20 text-primary"
                              : "border-primary/50 bg-primary/10 text-primary"
                          )}
                        >
                          {hasConflictWithOverlay ? (
                            <span className="inline-flex items-center gap-0.5 truncate rounded bg-white/90 px-1 py-0.5 text-[10px] text-danger">
                              <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                              Conflict
                            </span>
                          ) : isSelectedRoom ? (
                            <span className="truncate font-mono tabular-nums">
                              Selected
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Confirmed Approved / Completed Booking Blocks */}
                      {roomBlocks.map((block) => {
                        const { leftPercent, widthPercent } = calculateTimelinePosition(
                          block.start_time,
                          block.end_time
                        );
                        if (widthPercent <= 0) return null;

                        const startLabel = formatWibTime(block.start_time);
                        const endLabel = formatWibTime(block.end_time);
                        const isCompleted = block.status === "completed";

                        return (
                          <button
                            key={block.booking_id}
                            type="button"
                            onClick={() => setInspectedBlock({ block, room })}
                            style={{
                              left: `${leftPercent}%`,
                              width: `${widthPercent}%`,
                            }}
                            title={`${room.room_code} · ${startLabel}–${endLabel} WIB (${block.status})`}
                            className={cn(
                              "absolute inset-y-1.5 z-20 flex items-center justify-between overflow-hidden rounded px-2 text-left text-[11px] font-medium text-white shadow-[inset_-2px_0_0_rgba(255,255,255,0.45)] transition-opacity hover:opacity-95 focus-visible:z-30",
                              isCompleted
                                ? "bg-slot-completed timeline-hatch-completed"
                                : "bg-slot-booked",
                              block.is_own_booking && "ring-1 ring-inset ring-white/80"
                            )}
                          >
                            <span className="truncate font-mono tabular-nums">
                              {startLabel}–{endLabel}
                            </span>
                            {widthPercent >= 14 ? (
                              <span className="ml-1 shrink-0 text-[10px] opacity-90">
                                {isCompleted
                                  ? "Done"
                                  : block.is_own_booking
                                  ? "Yours"
                                  : "Booked"}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Legend (PRD Section 20 & 21.3) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-border bg-slot-available" />
          Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slot-booked" />
          Booked (Approved)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slot-completed timeline-hatch-completed" />
          Completed (Historical)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-primary bg-primary/20" />
          Selected Window
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-danger bg-slot-conflict timeline-hatch-conflict" />
          Conflict
        </span>
      </div>

      {/* Permitted Booking Details Dialog (TC-35: No private details exposed) */}
      <Dialog
        open={inspectedBlock !== null}
        onOpenChange={(open) => {
          if (!open) setInspectedBlock(null);
        }}
      >
        <DialogContent
          title={
            inspectedBlock
              ? `${inspectedBlock.room.room_code} — ${inspectedBlock.room.name}`
              : "Reservation Slot"
          }
          description="Permitted public availability details."
        >
          {inspectedBlock ? (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/40 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p className="font-mono font-medium tabular-nums">{date}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Time (WIB)</p>
                  <p className="font-mono font-medium tabular-nums">
                    {formatWibTime(inspectedBlock.block.start_time)} –{" "}
                    {formatWibTime(inspectedBlock.block.end_time)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="inline-flex items-center gap-1 font-medium capitalize">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    {inspectedBlock.block.status}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Building</p>
                  <p className="font-medium">{inspectedBlock.room.building_name}</p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {inspectedBlock.block.is_own_booking
                  ? "This is your reservation. View full activity details in My Bookings."
                  : "Reserved by another user. Personal information and activity descriptions are hidden for privacy."}
              </p>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInspectedBlock(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
