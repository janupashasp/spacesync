"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Pencil, Plus, Power } from "lucide-react";
import type { Building, Facility, RoomCatalogItem, RoomType } from "@/types";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeading } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { RoomStatusBadge } from "@/components/bookings/status-badge";

interface FacilityAssignment {
  facility_id: number;
  quantity: number;
}

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState<RoomCatalogItem[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Create / Edit Dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomCatalogItem | null>(null);
  const [buildingId, setBuildingId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("10");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [assignedFacilities, setAssignedFacilities] = useState<FacilityAssignment[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Deactivate Confirmation Dialog
  const [toggleTarget, setToggleTarget] = useState<RoomCatalogItem | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rRes, bRes, tRes, fRes] = await Promise.all([
        fetch("/api/rooms?includeInactive=true").then((r) => r.json()),
        fetch("/api/buildings").then((r) => r.json()),
        fetch("/api/room-types").then((r) => r.json()),
        fetch("/api/facilities").then((r) => r.json()),
      ]);
      if (rRes.error) {
        setError(rRes.error.message);
        return;
      }
      setRooms(rRes.data ?? []);
      setBuildings(bRes.data ?? []);
      setRoomTypes(tRes.data ?? []);
      setFacilities(fRes.data ?? []);
    } catch {
      setError("Unable to load rooms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openCreate() {
    setEditingRoom(null);
    setBuildingId(buildings[0] ? String(buildings[0].building_id) : "");
    setTypeId(roomTypes[0] ? String(roomTypes[0].type_id) : "");
    setRoomCode("");
    setName("");
    setCapacity("12");
    setDescription("");
    setStatus("active");
    setAssignedFacilities([]);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(room: RoomCatalogItem) {
    setEditingRoom(room);
    setBuildingId(String(room.building_id));
    setTypeId(String(room.type_id));
    setRoomCode(room.room_code);
    setName(room.name);
    setCapacity(String(room.capacity));
    setDescription(room.description ?? "");
    setStatus(room.status);
    setAssignedFacilities(
      room.facilities.map((f) => ({
        facility_id: f.facility_id,
        quantity: f.quantity,
      }))
    );
    setFormError(null);
    setFormOpen(true);
  }

  function toggleFacilityItem(facilityId: number) {
    setAssignedFacilities((prev) => {
      if (prev.some((f) => f.facility_id === facilityId)) {
        return prev.filter((f) => f.facility_id !== facilityId);
      }
      return [...prev, { facility_id: facilityId, quantity: 1 }];
    });
  }

  function updateFacilityQty(facilityId: number, qty: number) {
    setAssignedFacilities((prev) =>
      prev.map((f) =>
        f.facility_id === facilityId ? { ...f, quantity: Math.max(1, qty) } : f
      )
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setNotice(null);
    setBannerError(null);

    const payload = {
      building_id: Number(buildingId),
      type_id: Number(typeId),
      room_code: roomCode,
      name,
      capacity: Number(capacity),
      description: description.trim() || null,
      status,
      facilities: assignedFacilities,
    };

    try {
      const url = editingRoom
        ? `/api/rooms/${editingRoom.room_id}`
        : "/api/rooms";
      const method = editingRoom ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setFormError(json.error?.message ?? "Failed to save room.");
        return;
      }

      setFormOpen(false);
      setNotice(
        editingRoom
          ? `Room ${json.data.room_code} updated successfully.`
          : `Room ${json.data.room_code} created successfully.`
      );
      loadAll();
    } catch {
      setFormError("Network error while saving room.");
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    setBannerError(null);
    setNotice(null);
    const nextStatus = toggleTarget.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/rooms/${toggleTarget.room_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBannerError(json.error?.message ?? "Unable to update room status.");
        setToggleTarget(null);
        return;
      }
      setNotice(`Room ${toggleTarget.room_code} is now ${nextStatus}.`);
      setToggleTarget(null);
      loadAll();
    } catch {
      setBannerError("Network error while updating room status.");
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  }

  return (
    <PageContainer>
      <PageHeading
        title="Room Management"
        subtitle="Manage rooms, capacities, facility assignments, and operational status. Rooms with history use soft deactivation."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Room
          </Button>
        }
      />

      {bannerError ? (
        <div
          className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3.5 text-sm text-danger"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      ) : null}

      {notice ? (
        <div
          className="flex items-center gap-2 rounded-md border border-green-200 bg-success-surface p-3.5 text-sm text-success"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <ErrorState message={error} onRetry={loadAll} />
      ) : loading ? (
        <LoadingState label="Loading rooms..." />
      ) : rooms.length === 0 ? (
        <EmptyState title="No rooms registered yet" />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Code &amp; Name</th>
                <th className="px-4 py-3">Building &amp; Type</th>
                <th className="px-4 py-3 text-right">Capacity</th>
                <th className="px-4 py-3">Facilities</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rooms.map((room) => (
                <tr key={room.room_id} className="hover:bg-muted/30">
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs font-semibold text-primary">
                      {room.room_code}
                    </div>
                    <div className="font-medium text-foreground">{room.name}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="text-foreground">{room.building_name}</div>
                    <div className="text-muted-foreground">{room.type_name}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                    {room.capacity} pax
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 max-w-xs">
                      {room.facilities.map((f) => (
                        <span
                          key={f.facility_id}
                          className="rounded border border-border bg-muted/50 px-1.5 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {f.facility_name}
                          {f.quantity > 1 ? ` ×${f.quantity}` : ""}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <RoomStatusBadge status={room.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(room)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant={
                          room.status === "active" ? "danger-outline" : "secondary"
                        }
                        size="sm"
                        onClick={() => setToggleTarget(room)}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {room.status === "active" ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Room Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent
          title={editingRoom ? `Edit Room ${editingRoom.room_code}` : "Add New Room"}
          description="Capacity cannot be reduced below the participant count of upcoming approved reservations."
          className="max-w-xl"
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rm-code">Room Code</Label>
                <Input
                  id="rm-code"
                  placeholder="e.g. A-103"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="rm-cap">Capacity</Label>
                <Input
                  id="rm-cap"
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="rm-name">Room Name</Label>
              <Input
                id="rm-name"
                placeholder="e.g. Ruang Diskusi Gamma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="rm-bldg">Building</Label>
                <Select
                  id="rm-bldg"
                  value={buildingId}
                  onChange={(e) => setBuildingId(e.target.value)}
                  required
                >
                  {buildings.map((b) => (
                    <option key={b.building_id} value={b.building_id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="rm-type">Room Type</Label>
                <Select
                  id="rm-type"
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value)}
                  required
                >
                  {roomTypes.map((rt) => (
                    <option key={rt.type_id} value={rt.type_id}>
                      {rt.type_name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="rm-desc">Description (Optional)</Label>
              <Textarea
                id="rm-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes about layout, acoustics, or equipment..."
              />
            </div>

            <div>
              <Label>Room Facilities &amp; Quantities</Label>
              <div className="max-h-44 overflow-y-auto rounded-md border border-border p-2.5 space-y-2">
                {facilities.map((f) => {
                  const found = assignedFacilities.find(
                    (a) => a.facility_id === f.facility_id
                  );
                  return (
                    <div
                      key={f.facility_id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(found)}
                          onChange={() => toggleFacilityItem(f.facility_id)}
                          className="h-4 w-4 rounded border-border accent-primary"
                        />
                        <span>{f.facility_name}</span>
                      </label>
                      {found ? (
                        <input
                          type="number"
                          min={1}
                          value={found.quantity}
                          onChange={(e) =>
                            updateFacilityQty(
                              f.facility_id,
                              Number(e.target.value) || 1
                            )
                          }
                          aria-label={`${f.facility_name} quantity`}
                          className="h-7 w-16 rounded border border-border px-2 font-mono text-xs tabular-nums"
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>

            {formError ? (
              <div
                className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : editingRoom ? "Save Changes" : "Create Room"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Soft Deactivation Confirmation Dialog (PRD Section 24 & TC-32) */}
      <Dialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
      >
        <DialogContent
          title={
            toggleTarget?.status === "active"
              ? `Deactivate ${toggleTarget.room_code}`
              : `Activate ${toggleTarget?.room_code}`
          }
          description="Rooms with future or ongoing approved bookings cannot be deactivated."
        >
          {toggleTarget ? (
            <div className="space-y-4 text-sm">
              <p className="text-muted-foreground">
                {toggleTarget.status === "active"
                  ? `Deactivating ${toggleTarget.room_code} (${toggleTarget.name}) will hide it from the Smart Room Finder and prevent new booking requests while preserving historical records.`
                  : `Reactivating ${toggleTarget.room_code} (${toggleTarget.name}) will make it available for new reservations.`}
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setToggleTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant={toggleTarget.status === "active" ? "danger" : "primary"}
                  onClick={handleConfirmToggle}
                  disabled={toggling}
                >
                  {toggling
                    ? "Updating..."
                    : toggleTarget.status === "active"
                    ? "Confirm Deactivation"
                    : "Confirm Activation"}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
