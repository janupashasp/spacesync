"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { getTimeOptions } from "@/lib/constants/schedule";
import type { RoomCatalogItem } from "@/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/form-controls";

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  room: Pick<RoomCatalogItem, "room_id" | "room_code" | "name" | "capacity" | "building_name"> | null;
  initialDate: string;
  initialStartTime: string;
  initialEndTime: string;
  initialParticipants?: number;
  onSuccess?: () => void;
}

export function BookingDialog({
  open,
  onOpenChange,
  room,
  initialDate,
  initialStartTime,
  initialEndTime,
  initialParticipants = 2,
  onSuccess,
}: BookingDialogProps) {
  const timeOptions = getTimeOptions(true);
  const startOptions = getTimeOptions(false);

  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [participants, setParticipants] = useState(String(initialParticipants));
  const [purpose, setPurpose] = useState("");
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDate(initialDate);
      setStartTime(initialStartTime);
      setEndTime(initialEndTime);
      setParticipants(
        String(
          room ? Math.min(Math.max(1, initialParticipants), room.capacity) : initialParticipants
        )
      );
      setPurpose("");
      setConfirmStep(false);
      setError(null);
      setSuccessMsg(null);
    }
  }, [open, initialDate, initialStartTime, initialEndTime, initialParticipants, room]);

  async function handleSubmit() {
    if (!room) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: room.room_id,
          date,
          start_time: startTime,
          end_time: endTime,
          participants: Number(participants),
          purpose,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Failed to submit booking request.");
        setConfirmStep(false);
        return;
      }
      setSuccessMsg("Booking request submitted successfully. Status: Pending approval.");
      onSuccess?.();
    } catch {
      setError("Network error while submitting booking request.");
      setConfirmStep(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleProceedConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!purpose.trim()) {
      setError("Activity purpose is required.");
      return;
    }
    const pax = Number(participants);
    if (!Number.isInteger(pax) || pax <= 0) {
      setError("Participant count must be at least 1.");
      return;
    }
    if (room && pax > room.capacity) {
      setError(`Participant count cannot exceed room capacity (${room.capacity}).`);
      return;
    }
    if (endTime <= startTime) {
      setError("End time must be later than start time.");
      return;
    }
    setConfirmStep(true);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={room ? `Reserve ${room.room_code} — ${room.name}` : "Reserve Room"}
        description={
          room
            ? `${room.building_name} · Max capacity ${room.capacity} participants · Operating hours 08:00–18:00 WIB`
            : undefined
        }
      >
        {successMsg ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-md border border-green-200 bg-success-surface p-3.5 text-sm text-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">{successMsg}</p>
                <p className="mt-1 text-xs text-green-800">
                  Your request is queued for administrator review. Pending requests do not lock the room until approved.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : confirmStep && room ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Please confirm your reservation details before submitting:
            </p>
            <div className="rounded-md border border-border bg-muted/40 p-3.5 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Room</span>
                <span className="font-medium">
                  {room.room_code} · {room.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span className="font-mono tabular-nums">{date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time (WIB)</span>
                <span className="font-mono tabular-nums">
                  {startTime} – {endTime}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Participants</span>
                <span className="font-mono tabular-nums">
                  {participants} / {room.capacity}
                </span>
              </div>
              <div className="pt-1.5 border-t border-border">
                <span className="text-xs text-muted-foreground">Activity Purpose</span>
                <p className="mt-0.5 text-foreground">{purpose.trim()}</p>
              </div>
            </div>

            {error ? (
              <div
                className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmStep(false)}
                disabled={submitting}
              >
                Back
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Submitting..." : "Confirm & Submit Request"}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleProceedConfirm} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="booking-date">Date</Label>
                <Input
                  id="booking-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="booking-start">Start Time (WIB)</Label>
                <Select
                  id="booking-start"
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
                <Label htmlFor="booking-end">End Time (WIB)</Label>
                <Select
                  id="booking-end"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                >
                  {timeOptions.slice(1).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="booking-participants">
                Participants {room ? `(max ${room.capacity})` : ""}
              </Label>
              <Input
                id="booking-participants"
                type="number"
                min={1}
                max={room?.capacity ?? 500}
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="booking-purpose">Activity Purpose</Label>
              <Textarea
                id="booking-purpose"
                placeholder="Describe the academic activity, meeting, or study session..."
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            {error ? (
              <div
                className="flex items-start gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Review Request</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
