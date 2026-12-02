"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Users } from "lucide-react";
import { getTodayWibDate, shiftDateString } from "@/lib/constants/schedule";

export function HeroQuickSearch() {
  const router = useRouter();
  const [date, setDate] = useState(shiftDateString(getTodayWibDate(), 1));
  const [participants, setParticipants] = useState("10");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (date) qs.set("date", date);
    if (participants) qs.set("participants", participants);
    router.push(`/dashboard?${qs.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-2.5 shadow-warm sm:flex-row sm:items-center sm:rounded-full sm:pl-5 sm:pr-2.5"
    >
      <div className="flex flex-1 items-center gap-2.5 px-2 py-1.5 sm:border-r sm:border-border sm:pr-4">
        <Calendar className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <label
            htmlFor="hero-date"
            className="block text-[11px] font-semibold text-muted-foreground"
          >
            Reservation Date
          </label>
          <input
            id="hero-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-transparent font-mono text-xs font-medium tabular-nums text-foreground focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-1 items-center gap-2.5 px-2 py-1.5 sm:pl-3">
        <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <label
            htmlFor="hero-pax"
            className="block text-[11px] font-semibold text-muted-foreground"
          >
            Participants
          </label>
          <input
            id="hero-pax"
            type="number"
            min={1}
            max={500}
            value={participants}
            onChange={(e) => setParticipants(e.target.value)}
            placeholder="Number of people"
            className="w-full bg-transparent font-mono text-xs font-medium tabular-nums text-foreground focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        className="h-11 shrink-0 rounded-xl bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent-hover sm:rounded-full"
      >
        Search Rooms
      </button>
    </form>
  );
}
