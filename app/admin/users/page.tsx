"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleUserRound, Search, ShieldCheck, Trash2, UserCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeading, SectionCard } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/form-controls";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";

type ManagedUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  emailVerified: boolean;
  lastSignInAt: string | null;
  lastSeenAt: string | null;
  online: boolean;
  bookingCount: number;
};

function formatDate(value: string | null) {
  if (!value) return "Belum pernah";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadUsers = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users");
      const json = await response.json();
      if (!response.ok || json.error) {
        setError(json.error?.message ?? "Gagal memuat daftar pengguna.");
        return;
      }
      setUsers(json.data);
    } catch {
      setError("Gagal terhubung untuk memuat daftar pengguna.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
    const timer = window.setInterval(() => void loadUsers(false), 30_000);
    return () => window.clearInterval(timer);
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return users.filter((user) => {
      const matchesSearch = !normalized ||
        `${user.name} ${user.email}`.toLocaleLowerCase().includes(normalized);
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  async function verifyUser(user: ManagedUser) {
    setBusyId(user.id);
    setNotice(null);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: "PATCH" });
      const json = await response.json();
      if (!response.ok || json.error) {
        setError(json.error?.message ?? "Gagal memverifikasi email pengguna.");
        return;
      }
      setNotice(`Email ${user.email} sudah ditandai terverifikasi.`);
      await loadUsers(false);
    } catch {
      setError("Gagal terhubung saat memverifikasi email.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setDeleteError(null);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/admin/users/${deleteTarget.id}`, { method: "DELETE" });
      const json = await response.json();
      if (!response.ok || json.error) {
        setDeleteError(json.error?.message ?? "Gagal menghapus akun pengguna.");
        return;
      }
      setNotice(`Akun ${deleteTarget.email} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadUsers(false);
    } catch {
      setDeleteError("Gagal terhubung saat menghapus akun.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageContainer>
      <PageHeading
        title="Users"
        subtitle="Kelola akun, verifikasi email, dan pantau aktivitas sesi terbaru."
      />

      {notice ? (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-success-surface p-3.5 text-sm text-success" role="status">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}
      {error ? <ErrorState message={error} onRetry={loadUsers} /> : null}

      <SectionCard>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
          <div>
            <Label htmlFor="users-search">Cari pengguna</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="users-search"
                className="pl-10"
                placeholder="Nama atau email"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="users-role">Role</Label>
            <Select id="users-role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="all">Semua role</option>
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </Select>
          </div>
        </div>
      </SectionCard>

      {loading ? (
        <LoadingState label="Memuat pengguna..." />
      ) : error && users.length === 0 ? null : filteredUsers.length === 0 ? (
        <EmptyState title="Pengguna tidak ditemukan" description="Coba ubah kata pencarian atau filter role." />
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <Users className="h-4 w-4" aria-hidden="true" />
            {filteredUsers.length} dari {users.length} pengguna
          </p>
          <div className="grid gap-3 lg:hidden">
            {filteredUsers.map((user) => (
              <UserCard
                key={user.id}
                user={user}
                busy={busyId === user.id}
                onVerify={() => void verifyUser(user)}
                onDelete={() => setDeleteTarget(user)}
              />
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Role &amp; verifikasi</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="align-top hover:bg-muted/30">
                    <td className="px-4 py-4">
                      <div className="font-semibold text-foreground">{user.name}</div>
                      <div className="mt-0.5 text-sm text-muted-foreground">{user.email}</div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <RoleBadge role={user.role} />
                        <VerificationBadge verified={user.emailVerified} />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Presence user={user} />
                      <div className="mt-1 text-xs text-muted-foreground">Login: {formatDate(user.lastSignInAt)}</div>
                    </td>
                    <td className="px-4 py-4">
                      <UserActions user={user} busy={busyId === user.id} onVerify={() => void verifyUser(user)} onDelete={() => setDeleteTarget(user)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && busyId === null) { setDeleteTarget(null); setDeleteError(null); } }}>
        <DialogContent title="Hapus akun pengguna?" description="Akun akan dihapus dari Supabase Auth sehingga pengguna tidak dapat login lagi.">
          {deleteTarget ? (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <p className="font-semibold text-foreground">{deleteTarget.name}</p>
                <p className="text-muted-foreground">{deleteTarget.email}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {deleteTarget.bookingCount > 0
                    ? `Akun ini punya ${deleteTarget.bookingCount} riwayat booking dan tidak bisa dihapus agar rekaman tetap utuh.`
                    : "Penghapusan permanen dan tidak dapat dibatalkan."}
                </p>
              </div>
              {deleteError ? <p className="rounded-lg border border-red-200 bg-danger-surface p-3 text-sm text-danger" role="alert">{deleteError}</p> : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setDeleteTarget(null); setDeleteError(null); }} disabled={busyId !== null}>Kembali</Button>
                <Button type="button" variant="danger" onClick={() => void deleteUser()} disabled={busyId !== null || deleteTarget.bookingCount > 0}>
                  {busyId === deleteTarget.id ? "Menghapus..." : "Hapus akun"}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function RoleBadge({ role }: { role: ManagedUser["role"] }) {
  return role === "admin" ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-surface px-2.5 py-1 text-xs font-semibold text-primary"><ShieldCheck className="h-3.5 w-3.5" />Admin</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground"><CircleUserRound className="h-3.5 w-3.5" />User</span>
  );
}

function VerificationBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-success-surface px-2.5 py-1 text-xs font-semibold text-success"><CheckCircle2 className="h-3.5 w-3.5" />Terverifikasi</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-surface px-2.5 py-1 text-xs font-semibold text-warning">Belum verifikasi</span>
  );
}

function Presence({ user }: { user: ManagedUser }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${user.online ? "bg-success" : "bg-slate-300"}`} aria-hidden="true" />
      <span className={user.online ? "font-semibold text-success" : "text-muted-foreground"}>{user.online ? "Online" : "Offline"}</span>
      <span className="text-xs text-muted-foreground">· {formatDate(user.lastSeenAt)}</span>
    </div>
  );
}

function UserActions({ user, busy, onVerify, onDelete }: {
  user: ManagedUser;
  busy: boolean;
  onVerify: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      {!user.emailVerified ? (
        <Button type="button" variant="outline" size="sm" onClick={onVerify} disabled={busy} title="Tandai email terverifikasi tanpa mengirim email">
          <UserCheck className="h-4 w-4" />Verifikasi
        </Button>
      ) : null}
      <Button type="button" variant="danger-outline" size="sm" onClick={onDelete} disabled={busy} title={user.bookingCount ? "Akun memiliki riwayat booking" : "Hapus akun"}>
        <Trash2 className="h-4 w-4" />Hapus
      </Button>
    </div>
  );
}

function UserCard({ user, busy, onVerify, onDelete }: {
  user: ManagedUser;
  busy: boolean;
  onVerify: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="rounded-xl border border-border bg-surface p-4 shadow-warm-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-foreground">{user.name}</h2>
          <p className="break-all text-sm text-muted-foreground">{user.email}</p>
        </div>
        <Presence user={user} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <RoleBadge role={user.role} />
        <VerificationBadge verified={user.emailVerified} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Login: {formatDate(user.lastSignInAt)}</p>
      <div className="mt-4 border-t border-border pt-3">
        <UserActions user={user} busy={busy} onVerify={onVerify} onDelete={onDelete} />
      </div>
    </article>
  );
}
