"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Building2, MapPin, Users } from "lucide-react";
import { getTodayWibDate, shiftDateString } from "@/lib/constants/schedule";
import type { DailyScheduleResponse, RoomCatalogItem } from "@/types";
import { Button } from "@/components/ui/button";
import {
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { RoomStatusBadge } from "@/components/bookings/status-badge";
import { AvailabilityTimeline } from "@/components/timeline/availability-timeline";
import { BookingDialog } from "@/components/bookings/booking-dialog";

export default function RoomDetailPage() {
  const params = useParams<{ id: string }>();
  const roomId = Number(params.id);
  const tomorrow = shiftDateString(getTodayWibDate(), 1);

  const [room, setRoom] = useState<RoomCatalogItem | null>(null);
  const [date, setDate] = useState(tomorrow);
  const [schedule, setSchedule] = useState<DailyScheduleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [slotStart, setSlotStart] = useState("09:00");
  const [slotEnd, setSlotEnd] = useState("10:00");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roomRes, schedRes] = await Promise.all([
        fetch(`/api/rooms/${roomId}`).then((r) => r.json()),
        fetch(`/api/schedule?date=${encodeURIComponent(date)}`).then((r) => r.json()),
      ]);
      if (roomRes.error || !roomRes.data) {
        setError(roomRes.error?.message ?? "Room not found.");
        return;
      }
      setRoom(roomRes.data);
      if (schedRes.data) {
        setSchedule(schedRes.data);
      }
    } catch {
      setError("Unable to load room details.");
    } finally {
      setLoading(false);
    }
  }, [roomId, date]);

  useEffect(() => {
    if (Number.isInteger(roomId) && roomId > 0) {
      loadData();
    }
  }, [roomId, loadData]);

  if (loading && !room) {
    return (
      <PageContainer>
        <LoadingState label="Loading room details..." />
      </PageContainer>
    );
  }

  if (error || !room) {
    return (
      <PageContainer>
        <ErrorState message={error ?? "Room not found."} onRetry={loadData} />
      </PageContainer>
    );
  }

  const roomBlocks =
    schedule?.blocks.filter((b) => b.room_id === room.room_id) ?? [];

  return (
    <PageContainer>
      <div>
        <Link
          href="/rooms"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Room Catalog
        </Link>
      </div>

      <PageHeading
        title={`${room.room_code} — ${room.name}`}
        subtitle={`${room.building_name} · ${room.type_name}`}
        action={
          room.status === "active" ? (
            <Button type="button" onClick={() => setDialogOpen(true)}>
              Request Reservation
            </Button>
          ) : null
        }
      />

      <SectionCard>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <RoomStatusBadge status={room.status} />
              <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {room.type_name}
              </span>
            </div>
            <p className="text-sm text-foreground">
              {room.description || "No additional description provided for this room."}
            </p>
            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" />
                {room.building_name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {room.building_address}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <Users className="h-3.5 w-3.5" />
                Capacity: {room.capacity} participants
              </span>
            </div>
          </div>

          <div className="border-t border-border pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Available Facilities
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-sm">
              {room.facilities.length === 0 ? (
                <li className="text-xs text-muted-foreground">No facilities listed.</li>
              ) : (
                room.facilities.map((f) => (
                  <li
                    key={f.facility_id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-foreground">{f.facility_name}</span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      ×{f.quantity}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </SectionCard>

      <SectionCard>
        <SectionHeader
          title="Room Daily Availability"
          description={
            room.status === "active"
              ? "Click an available slot to prefill a reservation request for this room."
              : "This room is currently inactive and cannot receive new bookings."
          }
        />
        <AvailabilityTimeline
          date={date}
          onDateChange={setDate}
          rooms={[room]}
          blocks={roomBlocks}
          onSlotSelect={
            room.status === "active"
              ? (_r, s, e) => {
                  setSlotStart(s);
                  setSlotEnd(e);
                  setDialogOpen(true);
                }
              : undefined
          }
          loading={loading}
        />
      </SectionCard>

      <BookingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        room={room}
        initialDate={date}
        initialStartTime={slotStart}
        initialEndTime={slotEnd}
        onSuccess={loadData}
      />
    </PageContainer>
  );
}
