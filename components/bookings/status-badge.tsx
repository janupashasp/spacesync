import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  CircleCheck,
  XCircle,
  Power,
  PowerOff,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { BookingStatus, RoomStatus } from "@/types";

export function BookingStatusBadge({
  status,
  isExpired = false,
}: {
  status: BookingStatus;
  isExpired?: boolean;
}) {
  if (status === "pending" && isExpired) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-warning-surface px-2 py-0.5 text-xs font-medium text-warning">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        Expired
      </span>
    );
  }

  const config: Record<
    BookingStatus,
    { label: string; className: string; Icon: typeof Clock }
  > = {
    pending: {
      label: "Pending",
      className: "border-amber-200 bg-warning-surface text-warning",
      Icon: Clock,
    },
    approved: {
      label: "Approved",
      className: "border-green-200 bg-success-surface text-success",
      Icon: CheckCircle2,
    },
    completed: {
      label: "Completed",
      className: "border-slate-300 bg-slate-100 text-slate-700",
      Icon: CircleCheck,
    },
    rejected: {
      label: "Rejected",
      className: "border-red-200 bg-danger-surface text-danger",
      Icon: XCircle,
    },
    cancelled: {
      label: "Cancelled",
      className: "border-slate-200 bg-slate-50 text-muted-foreground",
      Icon: Ban,
    },
  };

  const { label, className, Icon } = config[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium",
        className
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function RoomStatusBadge({ status }: { status: RoomStatus }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-green-200 bg-success-surface px-2 py-0.5 text-xs font-medium text-success">
        <Power className="h-3 w-3" aria-hidden="true" />
        Active
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-muted-foreground">
      <PowerOff className="h-3 w-3" aria-hidden="true" />
      Inactive
    </span>
  );
}
