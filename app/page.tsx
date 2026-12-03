import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Database,
  FileCheck2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { HeroQuickSearch } from "@/components/landing/hero-quick-search";

const PROCESS_STEPS = [
  {
    title: "Find a Room",
    description:
      "Filter active campus spaces by date, capacity, building, and required facilities.",
    color: "#2F55E0",
    bg: "#EEF2FF",
    Icon: Search,
  },
  {
    title: "Check Timeline",
    description:
      "Inspect open 30-minute slots across the daily 08:00 to 18:00 WIB schedule grid.",
    color: "#F26419",
    bg: "#FFF1E8",
    Icon: CalendarClock,
  },
  {
    title: "Submit Request",
    description:
      "Select a slot, add your activity purpose and participant count, and send for review.",
    color: "#D97706",
    bg: "#FEF3C7",
    Icon: FileCheck2,
  },
  {
    title: "Get Confirmed",
    description:
      "Administrators approve atomically with PostgreSQL conflict protection built in.",
    color: "#6366F1",
    bg: "#EEF2FF",
    Icon: CheckCircle2,
  },
];

const CAPABILITY_TILES = [
  {
    title: "08:00 to 18:00 WIB",
    description:
      "Every reservation is validated in Asia/Jakarta local time with 30-minute increments.",
    bg: "bg-[#EEF2FF]",
    iconBg: "bg-primary/15 text-primary",
    Icon: Clock,
    offset: false,
  },
  {
    title: "30m to 4h Duration",
    description:
      "Database CHECK constraints enforce single-day bookings within fair duration limits.",
    bg: "bg-[#ECFDF5]",
    iconBg: "bg-success/15 text-success",
    Icon: SlidersHorizontal,
    offset: true,
  },
  {
    title: "3NF PostgreSQL Schema",
    description:
      "Seven normalized tables with GiST exclusion constraints prevent overlapping slots.",
    bg: "bg-[#FFF4EC]",
    iconBg: "bg-accent/15 text-accent",
    Icon: Database,
    offset: false,
  },
  {
    title: "Server-Side RBAC",
    description:
      "Public signups always register as regular users; admin approvals are verified on the server.",
    bg: "bg-[#FDF2F8]",
    iconBg: "bg-pink-600/15 text-pink-700",
    Icon: ShieldCheck,
    offset: true,
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen bg-surface text-foreground">
      {/* Top Navigation (Solid, non-transparent) */}
      <header className="sticky top-0 z-40 border-b border-border bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Space<span className="text-primary">Sync</span>
            </span>
          </Link>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground"
            aria-label="Landing navigation"
          >
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#why-spacesync" className="hover:text-foreground transition-colors">
              Conflict Protection
            </a>
            <a href="#capabilities" className="hover:text-foreground transition-colors">
              Schedule Rules
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {user.role === "admin" ? (
                  <Link
                    href="/admin"
                    className="rounded-lg px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                  >
                    Admin Panel
                  </Link>
                ) : null}
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  Open Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section (Split Editorial + Floating Pill Search + 3D Illustration) */}
        <section className="relative overflow-hidden bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-[54px] lg:leading-[1.12]">
                Find Your{" "}
                <span className="text-accent">Right Space</span>
                <br />
                Now It&apos;s Easy.
              </h1>
              <p className="mt-4 max-w-xl text-base text-muted-foreground leading-relaxed">
                Discover available university rooms by capacity and facilities, inspect
                daily schedules in WIB, and book without worrying about double reservations.
              </p>

              <HeroQuickSearch />
            </div>

            <div className="relative flex justify-center lg:col-span-5">
              {/* Subtle warm geometric backdrop circle inspired by references */}
              <div
                className="pointer-events-none absolute -right-4 top-6 h-64 w-64 rounded-full bg-[#FFF1E8] sm:h-72 sm:w-72"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -left-2 bottom-6 h-24 w-24 rounded-full bg-[#EEF2FF]"
                aria-hidden="true"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-room-3d.jpg"
                alt="Student using a tablet to browse campus room availability schedules"
                width={520}
                height={520}
                fetchPriority="high"
                className="relative z-10 h-auto w-full max-w-[440px] object-contain mix-blend-multiply"
              />
            </div>
          </div>
        </section>

        {/* 4-Step Process Section (Signature Diagonal Corner-Accent Cards) */}
        <section id="how-it-works" className="bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-xl text-center">
              <p className="text-xs font-bold text-accent">How It Works</p>
              <h2 className="mt-1.5 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                Reserve in 4 Easy Steps
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                From searching available spaces to receiving confirmed approval, every
                step is backed directly by live PostgreSQL availability data.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS_STEPS.map((step) => {
                const Icon = step.Icon;
                return (
                  <div
                    key={step.title}
                    style={{ "--corner-color": step.color } as React.CSSProperties}
                    className="corner-accent-card rounded-[18px] bg-surface p-6 shadow-warm-sm transition-transform hover:-translate-y-0.5"
                  >
                    <div
                      style={{ backgroundColor: step.bg, color: step.color }}
                      className="flex h-11 w-11 items-center justify-center rounded-xl"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 text-base font-bold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Split Feature Showcase (3D Workflow Illustration + 3 Focused Feature Rows) */}
        <section id="why-spacesync" className="bg-surface py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="relative flex justify-center lg:col-span-6">
              <div
                className="pointer-events-none absolute left-8 top-8 h-64 w-64 rounded-full bg-[#EEF2FF]/80"
                aria-hidden="true"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/workflow-3d.jpg"
                alt="Student reviewing a confirmed room schedule board"
                width={460}
                height={460}
                loading="lazy"
                className="relative z-10 h-auto w-full max-w-[420px] object-contain mix-blend-multiply"
              />
            </div>

            <div className="lg:col-span-6">
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                Built so double bookings never happen.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Instead of relying on manual spreadsheets or frontend-only checks,
                SpaceSync enforces schedule integrity at the database layer.
              </p>

              <div className="mt-8 space-y-6">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-white">
                    <Search className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Smart Room Finder
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Matches every requested facility using SQL relational division and
                      ranks rooms by smallest spare capacity so spaces are allocated efficiently.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
                    <CalendarClock className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Interactive Availability Timeline
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Scan daily room occupancy from 08:00 to 18:00 WIB, spot conflicts
                      before submitting, and keep other users&apos; private activity details hidden.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-white">
                    <Database className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Atomic Concurrent Approvals
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      PostgreSQL GiST exclusion constraints and Room-to-Booking row locking
                      guarantee only one conflicting approval succeeds under simultaneous requests.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Staggered Pastel Capability Grid + Narrative (Inspired by Reference 2) */}
        <section id="capabilities" className="bg-background py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
              {CAPABILITY_TILES.map((tile) => {
                const Icon = tile.Icon;
                return (
                  <div
                    key={tile.title}
                    className={`rounded-xl p-6 ${tile.bg} ${
                      tile.offset ? "sm:translate-y-6" : ""
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${tile.iconBg}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-foreground">
                      {tile.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {tile.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-5 lg:pl-4">
              <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                Clear rules for every campus room.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Students and lecturers can browse rooms, track booking status, and cancel
                before start time. Administrators manage master data, review queues, and
                inspect SQL-computed room utilization.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
                >
                  Create Free Account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Vibrant Coral-Orange CTA Banner (Inspired by Reference 1 Bottom) */}
        <section className="bg-background pb-16 pt-4 sm:pb-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div className="relative overflow-hidden rounded-[28px] bg-accent px-6 py-12 text-center text-white sm:px-12">
              <div
                className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-[#FFB703]/35"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-14 -right-10 h-52 w-52 rounded-full bg-white/15"
                aria-hidden="true"
              />
              <div className="relative z-10 mx-auto max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Ready to reserve your next campus room?
                </h2>
                <p className="mt-2.5 text-sm text-white/90">
                  Sign in to inspect today&apos;s live availability timeline or create a
                  student account in seconds.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center rounded-lg bg-surface px-6 text-sm font-bold text-foreground transition-colors hover:bg-background"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center rounded-lg border border-white/40 bg-white/10 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/20"
                  >
                    Sign In to SpaceSync
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>SpaceSync</span>
            <span className="font-normal text-muted-foreground">
              : Smart Room Reservation &amp; Management System
            </span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#how-it-works" className="hover:text-foreground">
              How It Works
            </a>
            <a href="#capabilities" className="hover:text-foreground">
              Schedule Rules
            </a>
            <Link href="/login" className="hover:text-foreground">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
