import * as React from "react";
import { cn } from "@/lib/utils/cn";

export function SectionCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-surface p-4 shadow-warm-sm sm:p-6",
        className
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-[19px] font-bold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "mx-auto w-full max-w-content space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8",
        className
      )}
    >
      {children}
    </main>
  );
}

export function PageHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-extrabold tracking-tight text-foreground leading-tight">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
}) {
  const toneClass = {
    default: "text-foreground",
    primary: "text-primary",
    success: "text-success",
    warning: "text-accent",
    danger: "text-danger",
  }[tone];

  const tintClass = {
    default: "bg-surface",
    primary: "bg-[#F5F7FF]",
    success: "bg-[#F2FBF5]",
    warning: "bg-[#FFF7F0]",
    danger: "bg-[#FFF5F5]",
  }[tone];

  return (
    <div
      className={cn(
        "rounded-lg border border-border p-4 sm:p-5 transition-colors",
        tintClass
      )}
    >
      <p className="text-xs font-semibold text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-2 text-[28px] font-extrabold tabular-nums leading-none tracking-tight",
          toneClass
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
