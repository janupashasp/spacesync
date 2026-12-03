"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import {
  getTimeOptions,
  getTodayWibDate,
  shiftDateString,
} from "@/lib/constants/schedule";
import { cn } from "@/lib/utils/cn";
import type {
  AvailableRoomItem,
  Building,
  DailyScheduleResponse,
  Facility,
  OverviewMetrics,
  RoomCatalogItem,
  RoomType,
} from "@/types";
import { Button } from "@/components/ui/button";
import {
  MetricCard,
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import {
  AvailabilityTimeline,
  type SelectedTimeRange,
} from "@/components/timeline/availability-timeline";
import { BookingDialog } from "@/components/bookings/booking-dialog";

export function DashboardClient() {
  const searchRequestId = useRef(0);
  const scheduleRequestId = useRef(0);
  const tomorrow = shiftDateString(getTodayWibDate(), 1);
  const startOptions = getTimeOptions(false);
  const endOptions = getTimeOptions(true).slice(1);

  // Master data
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  // Overview metrics
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);

  // Smart Room Finder state
  const [searchDate, setSearchDate] = useState(tomorrow);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("11:00");
  const [participants, setParticipants] = useState("8");
  const [buildingId, setBuildingId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [selectedFacilities, setSelectedFacilities] = useState<number[]>([]);

  // Timeline state
  const [timelineDate, setTimelineDate] = useState(tomorrow);
  const [schedule, setSchedule] = useState<DailyScheduleResponse | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Search results state
  const [matchingRooms, setMatchingRooms] = useState<AvailableRoomItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Selected overlay & Booking Dialog
  const [selectedRange, setSelectedRange] = useState<SelectedTimeRange>({
    date: tomorrow,
    startTime: "09:00",
    endTime: "11:00",
    roomId: null,
  });
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingRoom, setBookingRoom] = useState<Pick<
    RoomCatalogItem,
    "room_id" | "room_code" | "name" | "capacity" | "building_name"
  > | null>(null);

  const loadSchedule = useCallback(async (targetDate: string) => {
    const requestId = ++scheduleRequestId.current;
    setScheduleLoading(true);
    setScheduleError(null);
    try {
      const res = await fetch(`/api/schedule?date=${encodeURIComponent(targetDate)}`);
      const json = await res.json();
      if (requestId !== scheduleRequestId.current) return;
      if (!res.ok || json.error) {
        setScheduleError(json.error?.message ?? "Unable to load room availability.");
        return;
      }
      setSchedule(json.data);
    } catch {
      if (requestId !== scheduleRequestId.current) return;
      setScheduleError("Unable to load room availability. Please try again.");
    } finally {
      if (requestId === scheduleRequestId.current) setScheduleLoading(false);
    }
  }, []);

  const runSearch = useCallback(
    async (opts?: {
      date?: string;
      start?: string;
      end?: string;
      pax?: string;
      bId?: string;
      tId?: string;
      facIds?: number[];
    }) => {
      const requestId = ++searchRequestId.current;
      const d = opts?.date ?? searchDate;
      const s = opts?.start ?? startTime;
      const e = opts?.end ?? endTime;
      const p = opts?.pax ?? participants;
      const b = opts?.bId ?? buildingId;
      const t = opts?.tId ?? typeId;
      const f = opts?.facIds ?? selectedFacilities;

      setSearching(true);
      setSearchError(null);
      setMatchingRooms(null);
      setSelectedRange({ date: d, startTime: s, endTime: e, roomId: null });
      if (d !== timelineDate) {
        setTimelineDate(d);
      }

      try {
        const qs = new URLSearchParams({
          date: d,
          startTime: s,
          endTime: e,
          participants: p || "1",
        });
        if (b) qs.set("buildingId", b);
        if (t) qs.set("typeId", t);
        if (f.length > 0) qs.set("facilityIds", f.join(","));

        const res = await fetch(`/api/rooms/available?${qs.toString()}`);
        const json = await res.json();
        if (requestId !== searchRequestId.current) return;
        if (!res.ok || json.error) {
          setSearchError(json.error?.message ?? "Invalid search criteria.");
          setMatchingRooms([]);
          return;
        }
        setMatchingRooms(json.data.rooms);
      } catch {
        if (requestId !== searchRequestId.current) return;
        setSearchError("Unable to search rooms. Please try again.");
      } finally {
        if (requestId === searchRequestId.current) setSearching(false);
      }
    },
    [searchDate, startTime, endTime, participants, buildingId, typeId, selectedFacilities, timelineDate]
  );

  // Initial load: master data + overview metrics + initial search
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [bRes, tRes, fRes, mRes] = await Promise.all([
          fetch("/api/buildings").then((r) => r.json()),
          fetch("/api/room-types").then((r) => r.json()),
          fetch("/api/facilities").then((r) => r.json()),
          fetch("/api/dashboard/summary").then((r) => r.json()),
        ]);
        if (!active) return;
        if (bRes.data) setBuildings(bRes.data);
        if (tRes.data) setRoomTypes(tRes.data);
        if (fRes.data) setFacilities(fRes.data);
        if (mRes.data) setMetrics(mRes.data);
      } catch {
        // Non-blocking
      }
    }
    init();
    runSearch({
      date: tomorrow,
      start: "09:00",
      end: "11:00",
      pax: "8",
      bId: "",
      tId: "",
      facIds: [],
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadSchedule(timelineDate);
  }, [timelineDate, loadSchedule]);

  function toggleFacility(id: number) {
    setSelectedFacilities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleReset() {
    setSearchDate(tomorrow);
    setTimelineDate(tomorrow);
    setStartTime("09:00");
    setEndTime("11:00");
    setParticipants("8");
    setBuildingId("");
    setTypeId("");
    setSelectedFacilities([]);
    runSearch({
      date: tomorrow,
      start: "09:00",
      end: "11:00",
      pax: "8",
      bId: "",
      tId: "",
      facIds: [],
    });
  }

  function handleSlotSelect(
    room: RoomCatalogItem,
    clickedStart: string,
    clickedEnd: string
  ) {
    setSearchDate(timelineDate);
    setStartTime(clickedStart);
    setEndTime(clickedEnd);
    setSelectedRange({
      date: timelineDate,
      startTime: clickedStart,
      endTime: clickedEnd,
      roomId: room.room_id,
    });
    setBookingRoom(room);
    setBookingModalOpen(true);
  }

  function openBookingForRoom(room: AvailableRoomItem) {
    setBookingRoom(room);
    setSelectedRange({
      date: searchDate,
      startTime,
      endTime,
      roomId: room.room_id,
    });
    setBookingModalOpen(true);
  }

  return (
    <PageContainer>
      <PageHeading
        title="Room Reservation"
        subtitle="Find the right space at the right time."
        action={
          <Link
            href="/bookings"
            className="inline-flex h-10 items-center rounded-md border border-border bg-surface px-4 text-sm font-medium text-foreground hover:bg-muted"
          >
            My Bookings
          </Link>
        }
      />

      {/* 3-Column Metric Summary (PRD Section 20 & 26.1) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Active Rooms"
          value={metrics ? metrics.active_rooms : "—"}
          hint={
            metrics
              ? `${metrics.total_rooms} total registered campus rooms`
              : "Loading status..."
          }
        />
        <MetricCard
          label="Available Now"
          value={
            metrics
              ? metrics.is_within_operating_hours
                ? metrics.available_now ?? 0
                : "Closed"
              : "—"
          }
          tone={
            metrics && !metrics.is_within_operating_hours
              ? "default"
              : "success"
          }
          hint={
            metrics && !metrics.is_within_operating_hours
              ? "Outside operating hours (08:00–18:00 WIB)"
              : "Active rooms with no ongoing approved booking"
          }
        />
        <MetricCard
          label="Occupied Now"
          value={
            metrics
              ? metrics.is_within_operating_hours
                ? metrics.occupied_now ?? 0
                : "Closed"
              : "—"
          }
          tone={
            metrics && !metrics.is_within_operating_hours
              ? "default"
              : "primary"
          }
          hint={
            metrics?.personal_stats
              ? `Your pending: ${metrics.personal_stats.pending} · Upcoming: ${metrics.personal_stats.approved}`
              : "Confirmed ongoing reservations"
          }
        />
      </div>

      {/* Smart Room Finder (PRD Section 7.2 & 20) */}
      <SectionCard>
        <SectionHeader
          title="Find a Room"
          description="Search active rooms using deterministic SQL matching by capacity, schedule availability, and required facilities."
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="search-date">Date</Label>
              <Input
                id="search-date"
                type="date"
                value={searchDate}
                onChange={(e) => setSearchDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="search-start">Start Time (WIB)</Label>
              <Select
                id="search-start"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              >
                {startOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="search-end">End Time (WIB)</Label>
              <Select
                id="search-end"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              >
                {endOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="search-participants">Participants</Label>
              <Input
                id="search-participants"
                type="number"
                min={1}
                max={500}
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="search-building">Building (Optional)</Label>
              <Select
                id="search-building"
                value={buildingId}
                onChange={(e) => setBuildingId(e.target.value)}
              >
                <option value="">All Buildings</option>
                {buildings.map((b) => (
                  <option key={b.building_id} value={b.building_id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="search-type">Room Type (Optional)</Label>
              <Select
                id="search-type"
                value={typeId}
                onChange={(e) => setTypeId(e.target.value)}
              >
                <option value="">All Room Types</option>
                {roomTypes.map((rt) => (
                  <option key={rt.type_id} value={rt.type_id}>
                    {rt.type_name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Required Facilities Chips */}
          <div>
            <Label>Required Facilities (Optional)</Label>
            <div className="flex flex-wrap gap-2">
              {facilities.map((f) => {
                const selected = selectedFacilities.includes(f.facility_id);
                return (
                  <button
                    key={f.facility_id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleFacility(f.facility_id)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors",
                      selected
                        ? "border-accent bg-accent-surface text-accent"
                        : "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {selected ? <Check className="h-3 w-3" /> : null}
                    {f.facility_name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button type="submit" disabled={searching}>
              <Search className="h-4 w-4" />
              {searching ? "Searching..." : "Find Available Rooms"}
            </Button>
            <Button type="button" variant="outline" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
          </div>
        </form>
      </SectionCard>

      {/* Interactive Room Availability Timeline (Centerpiece) */}
      <SectionCard>
        <SectionHeader
          title="Room Availability Timeline"
          description="Daily confirmed schedule (08:00–18:00 WIB). Click any available slot to prefill a booking request."
        />
        {scheduleError ? (
          <ErrorState
            message={scheduleError}
            onRetry={() => loadSchedule(timelineDate)}
          />
        ) : scheduleLoading && !schedule ? (
          <LoadingState label="Loading room availability..." />
        ) : schedule ? (
          <AvailabilityTimeline
            date={timelineDate}
            onDateChange={(next) => setTimelineDate(next)}
            rooms={schedule.rooms}
            blocks={schedule.blocks}
            selectedRange={selectedRange}
            onSlotSelect={handleSlotSelect}
            loading={scheduleLoading}
          />
        ) : null}
      </SectionCard>

      {/* Matching Rooms Results */}
      <SectionCard>
        <SectionHeader
          title="Matching Rooms"
          description="Sorted by smallest sufficient capacity (unused_capacity = room_capacity - participants) with room_id as tie-breaker."
        />

        {searchError ? (
          <ErrorState message={searchError} onRetry={() => runSearch()} />
        ) : searching ? (
          <LoadingState label="Finding available rooms..." />
        ) : !matchingRooms || matchingRooms.length === 0 ? (
          <EmptyState
            title="No rooms match your requirements."
            description="Try changing your date, time, participant count, or required facilities."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-md border border-border md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Room</th>
                    <th className="px-4 py-3">Building &amp; Type</th>
                    <th className="px-4 py-3 text-right">Capacity</th>
                    <th className="px-4 py-3">Facilities</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {matchingRooms.map((room, idx) => (
                    <tr key={room.room_id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/rooms/${room.room_id}`}
                            className="font-mono text-xs font-semibold text-primary hover:underline"
                          >
                            {room.room_code}
                          </Link>
                          <span className="font-medium text-foreground">
                            {room.name}
                          </span>
                          {idx === 0 ? (
                            <span className="rounded-md border border-orange-200 bg-accent-surface px-2 py-0.5 text-[10px] font-bold text-accent">
                              Best Fit
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="text-foreground">{room.building_name}</div>
                        <div>{room.type_name}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <div className="font-medium text-foreground">
                          {room.capacity} pax
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          +{room.unused_capacity} spare
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {room.facilities.map((f) => (
                            <span
                              key={f.facility_id}
                              className="rounded border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {f.facility_name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openBookingForRoom(room)}
                        >
                          Book
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Compact Cards */}
            <div className="space-y-3 md:hidden">
              {matchingRooms.map((room, idx) => (
                <div
                  key={room.room_id}
                  className="rounded-md border border-border bg-surface p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {room.room_code}
                        </span>
                        {idx === 0 ? (
                          <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            Best Fit
                          </span>
                        ) : null}
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {room.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {room.building_name} · {room.type_name}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users className="h-3.5 w-3.5 text-muted-foreground" />
                        {room.capacity}
                      </span>
                      <p className="text-[11px] text-muted-foreground">
                        +{room.unused_capacity} spare
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {room.facilities.map((f) => (
                      <span
                        key={f.facility_id}
                        className="rounded border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {f.facility_name}
                      </span>
                    ))}
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => openBookingForRoom(room)}
                    >
                      Book Room
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </SectionCard>

      <BookingDialog
        open={bookingModalOpen}
        onOpenChange={setBookingModalOpen}
        room={bookingRoom}
        initialDate={selectedRange.date}
        initialStartTime={selectedRange.startTime}
        initialEndTime={selectedRange.endTime}
        initialParticipants={Number(participants) || 2}
        onSuccess={() => {
          loadSchedule(timelineDate);
          runSearch();
        }}
      />
    </PageContainer>
  );
}
