"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Search, Users } from "lucide-react";
import type { Building, RoomCatalogItem, RoomType } from "@/types";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeading, SectionCard } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { RoomStatusBadge } from "@/components/bookings/status-badge";

export default function RoomsCatalogPage() {
  const requestIdRef = useRef(0);
  const [rooms, setRooms] = useState<RoomCatalogItem[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);

  const [search, setSearch] = useState("");
  const [buildingId, setBuildingId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (buildingId) qs.set("buildingId", buildingId);
      if (typeId) qs.set("typeId", typeId);
      if (minCapacity) qs.set("minCapacity", minCapacity);

      const res = await fetch(`/api/rooms?${qs.toString()}`);
      const json = await res.json();
      if (requestId !== requestIdRef.current) return;
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to load room catalog.");
        return;
      }
      setRooms(json.data);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError("Unable to load room catalog. Please try again.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [search, buildingId, typeId, minCapacity]);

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

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadRooms(), 250);
    return () => window.clearTimeout(timeout);
  }, [loadRooms]);

  return (
    <PageContainer>
      <PageHeading
        title="Room Catalog"
        subtitle="Browse university spaces, capacities, buildings, and available facilities."
        action={
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Smart Room Finder
          </Link>
        }
      />

      <SectionCard>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadRooms();
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="lg:col-span-2">
            <Label htmlFor="cat-search">Search</Label>
            <Input
              id="cat-search"
              placeholder="Room name, code (e.g. A-101), or building..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="cat-building">Building</Label>
            <Select
              id="cat-building"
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
            <Label htmlFor="cat-type">Room Type</Label>
            <Select
              id="cat-type"
              value={typeId}
              onChange={(e) => setTypeId(e.target.value)}
            >
              <option value="">All Types</option>
              {roomTypes.map((rt) => (
                <option key={rt.type_id} value={rt.type_id}>
                  {rt.type_name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="cat-cap">Min Capacity</Label>
            <div className="flex gap-2">
              <Input
                id="cat-cap"
                type="number"
                min={1}
                placeholder="Any"
                value={minCapacity}
                onChange={(e) => setMinCapacity(e.target.value)}
              />
              <Button type="submit" size="icon" aria-label="Filter rooms">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </form>
      </SectionCard>

      {error ? (
        <ErrorState message={error} onRetry={loadRooms} />
      ) : loading ? (
        <LoadingState label="Loading rooms..." />
      ) : rooms.length === 0 ? (
        <EmptyState
          title="No rooms found"
          description="Try clearing or broadening your search filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <div
              key={room.room_id}
              className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-primary">
                      {room.room_code}
                    </span>
                    <h2 className="mt-0.5 text-base font-semibold text-foreground">
                      {room.name}
                    </h2>
                  </div>
                  <RoomStatusBadge status={room.status} />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {room.building_name}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Users className="h-3.5 w-3.5" />
                    {room.capacity} pax
                  </span>
                  <span className="rounded bg-muted px-1.5 py-0.5">
                    {room.type_name}
                  </span>
                </div>

                {room.description ? (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {room.description}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {room.facilities.map((f) => (
                    <span
                      key={f.facility_id}
                      className="rounded border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-muted-foreground"
                    >
                      {f.facility_name}
                      {f.quantity > 1 ? ` ×${f.quantity}` : ""}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <Link
                  href={`/rooms/${room.room_id}`}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  View Details &amp; Schedule
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
