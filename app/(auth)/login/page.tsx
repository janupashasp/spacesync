"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CalendarClock } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form-controls";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      const meRes = await fetch("/api/auth/me");
      const meJson = await meRes.json();
      if (meRes.ok && meJson.data?.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please check your configuration."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-xl border border-border bg-surface shadow-warm md:grid-cols-12">
        <div className="p-6 sm:p-10 md:col-span-7">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-foreground"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Space<span className="text-primary">Sync</span>
            </span>
          </Link>

          <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-foreground">
            Sign in to your account
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Enter your university email and password to access room schedules.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="login-email">Email Address</Label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error ? (
              <div
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-danger-surface p-3 text-xs text-danger"
                role="alert"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            New to SpaceSync?{" "}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        <div className="hidden flex-col items-center justify-center bg-[#FFF4EC] p-8 text-center md:col-span-5 md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-room-3d.jpg"
            alt="Student checking campus room schedule"
            width={280}
            height={280}
            className="h-auto w-full max-w-[260px] object-contain mix-blend-multiply"
          />
          <h2 className="mt-4 text-base font-bold text-foreground">
            Find the right space at the right time.
          </h2>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Live availability from 08:00 to 18:00 WIB with zero overlapping reservations.
          </p>
        </div>
      </div>
    </div>
  );
}
