"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { OverviewMetrics, UserProfile } from "@/types";
import { Button } from "@/components/ui/button";
import {
  MetricCard,
  PageContainer,
  PageHeading,
  SectionCard,
  SectionHeader,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/form-controls";
import { LoadingState } from "@/components/ui/states";

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [summary, setSummary] = useState<OverviewMetrics | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/dashboard/summary").then((r) => r.json()),
    ]).then(([me, sum]) => {
      if (me.data) {
        setProfile(me.data);
        setName(me.data.name);
      }
      if (sum.data) setSummary(sum.data);
    });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Failed to update profile.");
        return;
      }
      setProfile(json.data);
      setSaved(true);
    } catch {
      setError("Network error while updating profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return (
      <PageContainer>
        <LoadingState label="Loading profile..." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeading
        title="Profile"
        subtitle="Manage your account details and review personal reservation statistics."
      />

      {summary?.personal_stats ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard
            label="Total Reservations"
            value={summary.personal_stats.total}
          />
          <MetricCard
            label="Pending Requests"
            value={summary.personal_stats.pending}
            tone="warning"
          />
          <MetricCard
            label="Upcoming Approved"
            value={summary.personal_stats.approved}
            tone="primary"
          />
          <MetricCard
            label="Completed"
            value={summary.personal_stats.completed}
            tone="success"
          />
        </div>
      ) : null}

      <SectionCard className="max-w-xl">
        <SectionHeader
          title="Account Information"
          description="Roles are managed by system administrators and cannot be self-assigned."
        />
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="prof-email">Email</Label>
            <Input id="prof-email" value={profile.email} disabled />
          </div>
          <div>
            <Label htmlFor="prof-role">Role</Label>
            <Input
              id="prof-role"
              value={profile.role === "admin" ? "Administrator" : "Regular User"}
              disabled
            />
          </div>
          <div>
            <Label htmlFor="prof-name">Display Name</Label>
            <Input
              id="prof-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          {error ? (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-danger-surface p-3 text-xs text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {saved ? (
            <div className="flex items-center gap-2 rounded-md border border-green-200 bg-success-surface p-3 text-xs text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Profile updated successfully.</span>
            </div>
          ) : null}

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </SectionCard>
    </PageContainer>
  );
}
