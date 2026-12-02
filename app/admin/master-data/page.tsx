"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Plus, Trash2 } from "lucide-react";
import type { Building, Facility, RoomType } from "@/types";
import { Button } from "@/components/ui/button";
import {
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/form-controls";
import { ErrorState, LoadingState } from "@/components/ui/states";

export default function AdminMasterDataPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Add forms
  const [bName, setBName] = useState("");
  const [bAddr, setBAddr] = useState("");
  const [rtName, setRtName] = useState("");
  const [facName, setFacName] = useState("");
  const [busy, setBusy] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<{
    endpoint: string;
    label: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [b, rt, f] = await Promise.all([
        fetch("/api/buildings").then((r) => r.json()),
        fetch("/api/room-types").then((r) => r.json()),
        fetch("/api/facilities").then((r) => r.json()),
      ]);
      if (b.error || rt.error || f.error) {
        setError("Unable to load master data.");
        return;
      }
      setBuildings(b.data);
      setRoomTypes(rt.data);
      setFacilities(f.data);
    } catch {
      setError("Unable to load master data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function postMaster(endpoint: string, body: Record<string, string>, successMsg: string) {
    setBusy(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBannerError(json.error?.message ?? "Operation failed.");
        return false;
      }
      setBannerSuccess(successMsg);
      loadAll();
      return true;
    } catch {
      setBannerError("Network error while saving record.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(deleteTarget.endpoint, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBannerError(json.error?.message ?? "Cannot delete referenced master data.");
        setDeleteTarget(null);
        return;
      }
      setBannerSuccess(`Deleted "${deleteTarget.label}".`);
      setDeleteTarget(null);
      loadAll();
    } catch {
      setBannerError("Network error while deleting record.");
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <LoadingState label="Loading master data..." />
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <ErrorState message={error} onRetry={loadAll} />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeading
        title="Master Data Management"
        subtitle="Manage buildings, room categories, and facilities. Referenced records are protected by PostgreSQL foreign key constraints."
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

      {bannerSuccess ? (
        <div
          className="flex items-center gap-2 rounded-md border border-green-200 bg-success-surface p-3.5 text-sm text-success"
          role="status"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bannerSuccess}</span>
        </div>
      ) : null}

      {/* Buildings */}
      <SectionCard>
        <SectionHeader
          title="Buildings"
          description="Campus buildings containing reservable rooms."
        />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postMaster(
              "/api/buildings",
              { name: bName, address: bAddr },
              "Building added."
            );
            if (ok) {
              setBName("");
              setBAddr("");
            }
          }}
          className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div>
            <Label htmlFor="b-name">Building Name</Label>
            <Input
              id="b-name"
              placeholder="e.g. Gedung D — Perpustakaan"
              value={bName}
              onChange={(e) => setBName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="b-addr">Address</Label>
            <Input
              id="b-addr"
              placeholder="Campus street address"
              value={bAddr}
              onChange={(e) => setBAddr(e.target.value)}
              required
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" />
              Add Building
            </Button>
          </div>
        </form>

        <div className="divide-y divide-border rounded-md border border-border">
          {buildings.map((b) => (
            <div
              key={b.building_id}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
            >
              <div>
                <p className="font-medium text-foreground">{b.name}</p>
                <p className="text-xs text-muted-foreground">
                  {b.address} ·{" "}
                  <span className="font-mono tabular-nums">
                    {b.room_count ?? 0} rooms
                  </span>
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={(b.room_count ?? 0) > 0}
                title={
                  (b.room_count ?? 0) > 0
                    ? "Cannot delete a building referenced by rooms"
                    : "Delete unused building"
                }
                onClick={() =>
                  setDeleteTarget({
                    endpoint: `/api/buildings/${b.building_id}`,
                    label: b.name,
                  })
                }
              >
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Room Types */}
        <SectionCard>
          <SectionHeader
            title="Room Types"
            description="Categories used to classify rooms."
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postMaster(
                "/api/room-types",
                { type_name: rtName },
                "Room type added."
              );
              if (ok) setRtName("");
            }}
            className="mb-4 flex gap-2"
          >
            <Input
              placeholder="e.g. Conference Hall"
              value={rtName}
              onChange={(e) => setRtName(e.target.value)}
              required
            />
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </form>

          <div className="divide-y divide-border rounded-md border border-border">
            {roomTypes.map((rt) => (
              <div
                key={rt.type_id}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {rt.type_name}
                  </span>
                  <span className="ml-2 font-mono text-xs tabular-nums text-muted-foreground">
                    ({rt.room_count ?? 0} rooms)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={(rt.room_count ?? 0) > 0}
                  title={
                    (rt.room_count ?? 0) > 0
                      ? "Referenced by rooms"
                      : "Delete unused room type"
                  }
                  onClick={() =>
                    setDeleteTarget({
                      endpoint: `/api/room-types/${rt.type_id}`,
                      label: rt.type_name,
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Facilities */}
        <SectionCard>
          <SectionHeader
            title="Facilities"
            description="Equipment and amenities assignable to rooms."
          />
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await postMaster(
                "/api/facilities",
                { facility_name: facName },
                "Facility added."
              );
              if (ok) setFacName("");
            }}
            className="mb-4 flex gap-2"
          >
            <Input
              placeholder="e.g. Smart Board"
              value={facName}
              onChange={(e) => setFacName(e.target.value)}
              required
            />
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </form>

          <div className="divide-y divide-border rounded-md border border-border">
            {facilities.map((f) => (
              <div
                key={f.facility_id}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-medium text-foreground">
                    {f.facility_name}
                  </span>
                  <span className="ml-2 font-mono text-xs tabular-nums text-muted-foreground">
                    ({f.room_count ?? 0} rooms)
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={(f.room_count ?? 0) > 0}
                  title={
                    (f.room_count ?? 0) > 0
                      ? "Referenced by rooms"
                      : "Delete unused facility"
                  }
                  onClick={() =>
                    setDeleteTarget({
                      endpoint: `/api/facilities/${f.facility_id}`,
                      label: f.facility_name,
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-danger" />
                </Button>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent
          title="Delete Unused Master Data"
          description="Only unreferenced master data records can be deleted."
        >
          <p className="text-sm text-muted-foreground">
            Are you sure you want to permanently delete{" "}
            <strong className="text-foreground">{deleteTarget?.label}</strong>?
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={confirmDelete}
              disabled={busy}
            >
              Confirm Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
