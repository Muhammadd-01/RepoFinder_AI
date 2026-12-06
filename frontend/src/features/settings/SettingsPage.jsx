import { setTheme, resolveTheme } from "../../lib/theme";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import ErrorState from "../../components/ui/ErrorState";
import SystemStatus from "../system/SystemStatus";
import { useMe } from "../dashboard/useMe";
import { api } from "../../lib/apiClient";
import { SORTS } from "../search/searchParams";

const select = "h-10 w-full rounded-md border border-border bg-surface-2 px-3 text-sm";

function ProfileForm({ me }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ full_name: me.profile.full_name ?? "", username: me.profile.username ?? "" });
  const save = useMutation({
    mutationFn: () => api("/users/me/profile", { method: "PATCH", auth: true, body: {
      full_name: form.full_name.trim() || null, ...(form.username.trim() ? { username: form.username.trim() } : {}) } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["me"] }); toast.success("Profile saved"); },
    onError: (e) => toast.error(e.message),
  });
  const badUsername = form.username && !/^[A-Za-z0-9_-]{3,39}$/.test(form.username);
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="space-y-4">
      <TextField label="Name" maxLength={100} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
      <TextField label="Username" hint="3–39 letters, numbers, - or _." error={badUsername ? "3–39 letters, numbers, - or _ only." : ""} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
      <TextField label="Email" value={me.email ?? ""} disabled readOnly />
      <Button type="submit" loading={save.isPending} disabled={badUsername}>Save profile</Button>
    </form>
  );
}

function PreferencesForm({ settings }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: (body) => api("/users/me/settings", { method: "PATCH", auth: true, body }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["me"] }); toast.success("Preferences saved"); },
    onError: (e) => toast.error(e.message),
  });
  const change = (key) => (e) => {
    // Apply the theme right away in this browser, then save it to the account.
    if (key === "theme") setTheme(e.target.value);
    save.mutate({ [key]: e.target.value });
  };
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="space-y-1.5 text-sm"><span className="font-medium">Theme</span>
        <select className={select} value={settings.theme === "system" ? resolveTheme("system") : settings.theme} onChange={change("theme")}>
          <option value="dark">Dark</option><option value="light">Light</option>
        </select></label>
      <label className="space-y-1.5 text-sm"><span className="font-medium">Results layout</span>
        <select className={select} value={settings.preferred_view} onChange={change("preferred_view")}>
          <option value="grid">Grid</option><option value="list">List</option>
        </select></label>
      <label className="space-y-1.5 text-sm"><span className="font-medium">Default sort</span>
        <select className={select} value={settings.default_sort} onChange={change("default_sort")}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select></label>
    </div>
  );
}

export default function SettingsPage() {
  const { data, isLoading, isError, error, refetch } = useMe();
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8">
      <PageHeader title="Settings" />
      {isLoading && <Skeleton className="h-64 rounded-md" />}
      {isError && <ErrorState key={error.message} error={error} onRetry={refetch} />}
      {data && (
        <>
          <section className="rounded-md border border-border bg-surface p-5"><h2 className="mb-4 text-sm font-medium text-muted">Profile</h2><ProfileForm me={data} /></section>
          <section className="rounded-md border border-border bg-surface p-5"><h2 className="mb-4 text-sm font-medium text-muted">Preferences</h2><PreferencesForm settings={data.settings} /></section>
        </>
      )}
      <SystemStatus />
    </div>
  );
}
