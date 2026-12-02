"use client";

import { useCallback, useEffect, useState } from "react";
import { getTodayWibDate } from "@/lib/constants/schedule";
import type {
  Building,
  DailyScheduleResponse,
  RoomCatalogItem,
  RoomType,
} from "@/types";
import {
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { Label, Select } from "@/components/ui/form-controls";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { AvailabilityTimeline } from "@/components/timeline/availability-timeline";
import { BookingDialog } from "@/components/bookings/booking-dialog";

export default function SchedulePage() {
  const [date, setDate] = useState(getTodayWibDate());
  const [buildingId, setBuildingId] = useState("");
  const [typeId, setTypeId] = useState("");

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [schedule, setSchedule] = useState<DailyScheduleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState<RoomCatalogItem | null>(null);
  const [slotStart, setSlotStart] = useState("09:00");
  const [slotEnd, setSlotEnd] = useState("10:00");

  useEffect(() => {
    Promise.all([
      fetch("/api/buildings").then((r) => r.json()),
      fetch("/api/room-types").then((r) => r.json()),
    ])
      .then(([b, t]) => {
        if (b.data) setBuildings(b.data);
        if (t.data) setRoomTypes(t.data);
      })
      .catch(() => {});
  }, []);

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ date });
      if (buildingId) qs.set("buildingId", buildingId);
      if (typeId) qs.set("typeId", typeId);

      const res = await fetch(`/api/schedule?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to load schedule.");
        return;
      }
      setSchedule(json.data);
    } catch {
      setError("Unable to load schedule. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [date, buildingId, typeId]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  return (
    <PageContainer>
      <PageHeading
        title="Schedule Timeline"
        subtitle="Inspect daily room occupancy across campus (08:00–18:00 WIB)."
      />

      <SectionCard>
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="sched-building">Filter by Building</Label>
            <Select
              id="sched-building"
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
            <Label htmlFor="sched-type">Filter by Room Type</Label>
            <Select
              id="sched-type"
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

        <SectionHeader
          title="Daily Room Grid"
          description="Pending requests do not block slots. Click any open 30-minute cell on today or future dates to create a booking request."
        />

        {error ? (
          <ErrorState message={error} onRetry={loadSchedule} />
        ) : loading && !schedule ? (
          <LoadingState label="Loading daily schedule..." />
        ) : schedule ? (
          <AvailabilityTimeline
            date={date}
            onDateChange={setDate}
            rooms={schedule.rooms}
            blocks={schedule.blocks}
            onSlotSelect={(room, start, end) => {
              setSelectedRoom(room);
              setSlotStart(start);
              setSlotEnd(end);
              setDialogOpen(true);
            }}
            loading={loading}
          />
        ) : null}
      </SectionCard>

      <BookingDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        room={selectedRoom}
        initialDate={date}
        initialStartTime={slotStart}
        initialEndTime={slotEnd}
        onSuccess={loadSchedule}
      />
    </PageContainer>
  );
}
