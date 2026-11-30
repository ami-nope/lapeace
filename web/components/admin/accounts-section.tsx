"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAdminDashboard } from "@/components/admin/admin-context";
import {
  bytesFromGiB,
  formatQuota,
  quotaInput,
} from "@/components/admin/format";
import type { PlanId, PortalAccount } from "@/lib/accounts";
import { getPlan, PLAN_CATALOG } from "@/lib/plans";

type AccountEditor = {
  id: string;
  username: string;
  peerId: string;
  planId: PlanId | null;
  note: string;
  dailyQuota: string;
  monthlyQuota: string;
  uploadLimit: string;
  downloadLimit: string;
  connectionLimit: string;
  windowStart: string;
  windowEnd: string;
  newPassword: string;
};

export function AccountsSection() {
  const {
    accounts,
    accountUsage,
    managedPeers,
    accountPeers,
    accountsError,
    refreshAccounts,
  } = useAdminDashboard();

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [peerId, setPeerId] = useState("");
  const [planId, setPlanId] = useState<PlanId | null>(null);
  const [note, setNote] = useState("");
  const [dailyQuota, setDailyQuota] = useState("");
  const [monthlyQuota, setMonthlyQuota] = useState("");
  const [uploadLimit, setUploadLimit] = useState("");
  const [downloadLimit, setDownloadLimit] = useState("");
  const [connectionLimit, setConnectionLimit] = useState("");
  const [windowStart, setWindowStart] = useState("");
  const [windowEnd, setWindowEnd] = useState("");
  const [editing, setEditing] = useState<AccountEditor | null>(null);

  const displayedError = error || accountsError;

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const body = {
      username,
      password,
      peerId,
      planId,
      note,
      dailyQuotaBytes: bytesFromGiB(dailyQuota),
      monthlyQuotaBytes: bytesFromGiB(monthlyQuota),
      planQuotaBytes: planId ? getPlan(planId)?.planQuotaBytes ?? null : null,
      uploadLimitMbps: uploadLimit ? Number(uploadLimit) : null,
      downloadLimitMbps: downloadLimit ? Number(downloadLimit) : null,
      maxConcurrentConnections: connectionLimit
        ? Number(connectionLimit)
        : null,
      accessWindow:
        windowStart && windowEnd
          ? {
              start: windowStart,
              end: windowEnd,
              timeZone: "Asia/Kolkata",
            }
          : null,
    };
    try {
      const response = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(
          result.error ?? `Account creation failed (${response.status}).`,
        );
        return;
      }
      setNotice("Account created. The password is stored as a one-way hash.");
      setUsername("");
      setPassword("");
      setPeerId("");
      setPlanId(null);
      setNote("");
      setDailyQuota("");
      setMonthlyQuota("");
      setUploadLimit("");
      setDownloadLimit("");
      setConnectionLimit("");
      setWindowStart("");
      setWindowEnd("");
      await refreshAccounts();
    } catch {
      setError("Account service is unreachable.");
    } finally {
      setBusy(false);
    }
  }

  async function setAccountStatus(account: PortalAccount) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: account.status === "active" ? "suspended" : "active",
        }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Could not update account status.");
        return;
      }
      setNotice(
        account.status === "active"
          ? "Account suspended. Portal access is blocked."
          : "Account reactivated.",
      );
      await refreshAccounts();
    } catch {
      setError("Account service is unreachable.");
    }
  }

  function startEditing(account: PortalAccount) {
    setEditing({
      id: account.id,
      username: account.username,
      peerId: account.peerId ?? "",
      planId: account.planId,
      note: account.note,
      dailyQuota: quotaInput(account.dailyQuotaBytes),
      monthlyQuota: quotaInput(account.monthlyQuotaBytes),
      uploadLimit: account.uploadLimitMbps?.toString() ?? "",
      downloadLimit: account.downloadLimitMbps?.toString() ?? "",
      connectionLimit: account.maxConcurrentConnections?.toString() ?? "",
      windowStart: account.accessWindow?.start ?? "",
      windowEnd: account.accessWindow?.end ?? "",
      newPassword: "",
    });
    setError("");
    setNotice("");
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    if (Boolean(editing.windowStart) !== Boolean(editing.windowEnd)) {
      setError("Enter both access-window times or leave both blank.");
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    const body = {
      note: editing.note,
      planId: editing.planId,
      ...(editing.peerId !==
      accounts.find((account) => account.id === editing.id)?.peerId
        ? { peerId: editing.peerId }
        : {}),
      dailyQuotaBytes: bytesFromGiB(editing.dailyQuota),
      monthlyQuotaBytes: bytesFromGiB(editing.monthlyQuota),
      uploadLimitMbps: editing.uploadLimit ? Number(editing.uploadLimit) : null,
      downloadLimitMbps: editing.downloadLimit
        ? Number(editing.downloadLimit)
        : null,
      maxConcurrentConnections: editing.connectionLimit
        ? Number(editing.connectionLimit)
        : null,
      accessWindow:
        editing.windowStart && editing.windowEnd
          ? {
              start: editing.windowStart,
              end: editing.windowEnd,
              timeZone: "Asia/Kolkata",
            }
          : null,
      ...(editing.newPassword ? { password: editing.newPassword } : {}),
    };
    try {
      const response = await fetch(`/api/accounts/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? `Account update failed (${response.status}).`);
        return;
      }
      setNotice(`Updated ${editing.username}.`);
      setEditing(null);
      await refreshAccounts();
    } catch {
      setError("Account service is unreachable.");
    } finally {
      setBusy(false);
    }
  }

  function applyCreatePlan(value: string) {
    const selected = getPlan(value || null);
    setPlanId(selected?.id ?? null);
    if (!selected) return;
    setDailyQuota(quotaInput(selected.dailyQuotaBytes));
    setMonthlyQuota(quotaInput(selected.monthlyQuotaBytes));
    setUploadLimit(selected.uploadLimitMbps.toString());
    setDownloadLimit(selected.downloadLimitMbps.toString());
  }

  function applyEditorPlan(value: string) {
    if (!editing) return;
    const selected = getPlan(value || null);
    setEditing({
      ...editing,
      planId: selected?.id ?? null,
      dailyQuota: selected ? quotaInput(selected.dailyQuotaBytes) : editing.dailyQuota,
      monthlyQuota: selected ? quotaInput(selected.monthlyQuotaBytes) : editing.monthlyQuota,
      uploadLimit: selected ? selected.uploadLimitMbps.toString() : editing.uploadLimit,
      downloadLimit: selected ? selected.downloadLimitMbps.toString() : editing.downloadLimit,
    });
  }

  async function deleteAccount(account: PortalAccount) {
    if (!window.confirm(`Permanently delete account ${account.username}?`))
      return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        setError(result.error ?? "Could not delete account.");
        return;
      }
      setNotice("Account deleted; its AWG peer was not modified.");
      await refreshAccounts();
    } catch {
      setError("Account service is unreachable.");
    }
  }

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">AmneziaWG // portal access</p>
          <h1 className="mt-1 text-base font-medium tracking-wide">
            Accounts
          </h1>
        </div>
        <p className="text-[9px] text-[#718276]">
          {accounts.length} ACCOUNTS · PLAN + POLICY SYNCED
        </p>
      </section>

      <section className="panel" aria-labelledby="accounts-title">
        <div className="panel-heading">
          <span id="accounts-title">Portal accounts</span>
          <span className="text-[9px] text-[#718276]">
            {accounts.length} ACCOUNTS · PLAN + POLICY SYNCED
          </span>
        </div>
        <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
          <div className="min-w-0">
            <div className="overflow-x-auto border border-[#26382b] bg-[#090d0a]">
              <table className="w-full min-w-[690px] text-left text-[10px]">
                <thead>
                  <tr className="border-b border-[#26382b] text-[9px] text-[#718276]">
                    <th className="px-3 py-2 font-normal">ACCOUNT / NOTE</th>
                    <th className="px-3 py-2 font-normal">PEER</th>
                    <th className="px-3 py-2 font-normal">QUOTA / SPEED</th>
                    <th className="px-3 py-2 font-normal">STATE</th>
                    <th className="px-3 py-2 font-normal">CONTROL</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => {
                    const peer = accountPeers.find(
                      (item) => item.id === account.peerId,
                    );
                    return (
                      <tr
                        className="border-b border-[#1e2b21] last:border-0"
                        key={account.id}
                      >
                        <td className="px-3 py-2">
                          <div className="text-[#c5d5c7]">
                            {account.username}
                          </div>
                          <div className="mt-0.5 text-[9px] text-[#61f3d5]">
                            {account.planId
                              ? getPlan(account.planId)?.name ?? account.planId
                              : "CUSTOM POLICY"}
                          </div>
                          <div className="mt-0.5 max-w-48 truncate text-[9px] text-[#718276]">
                            {account.note || "NO NOTE"}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-[#9caf9e]">
                          {peer?.allowedIps.join(", ") ||
                            peer?.fingerprint ||
                            (account.peerId ? account.peerId.slice(0, 12) : "UNASSIGNED")}
                        </td>
                        <td className="px-3 py-2 text-[#9caf9e]">
                          <div>
                            {formatQuota(account.dailyQuotaBytes)} /{" "}
                            {formatQuota(account.monthlyQuotaBytes)}
                          </div>
                          {account.planQuotaBytes !== null && (
                            <div className="mt-0.5 text-[9px] text-[#61f3d5]">
                              PLAN {formatQuota(account.planQuotaBytes)} ONE-TIME
                            </div>
                          )}
                          <div className="mt-0.5 text-[9px] text-[#718276]">
                            UP {account.uploadLimitMbps ?? "—"} / DOWN {account.downloadLimitMbps ?? "—"} Mbps
                          </div>
                          {account.emergencyQuotaBytes !== null && (
                            <div className="mt-0.5 text-[9px] text-[#61f3d5]">
                              EMERGENCY {formatQuota(account.emergencyQuotaBytes)} RESERVE
                            </div>
                          )}
                          {accountUsage[account.id] && (
                            <div className="mt-1 text-[9px] text-[#718276]">
                              USED {formatQuota(accountUsage[account.id].todayBytes)} TODAY / {formatQuota(accountUsage[account.id].monthlyBytes)} MONTH
                              {accountUsage[account.id].estimated ? " · ESTIMATED HISTORY" : ""}
                            </div>
                          )}
                        </td>
                        <td
                          className={
                            account.status === "active"
                              ? "px-3 py-2 text-[#65d98a]"
                              : "px-3 py-2 text-[#d8a64e]"
                          }
                        >
                          {account.status.toUpperCase()}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex gap-1">
                            <Button
                              onClick={() => startEditing(account)}
                              size="small"
                              variant="quiet"
                            >
                              EDIT
                            </Button>
                            <Button
                              onClick={() => void setAccountStatus(account)}
                              size="small"
                              variant="quiet"
                            >
                              {account.status === "active"
                                ? "SUSPEND"
                                : "ACTIVATE"}
                            </Button>
                            <Button
                              onClick={() => void deleteAccount(account)}
                              size="small"
                              variant="quiet"
                            >
                              DELETE
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!accounts.length && (
                    <tr>
                      <td
                        className="px-3 py-5 text-center text-[#718276]"
                        colSpan={5}
                      >
                        No portal accounts created.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {editing && (
              <form
                className="mt-3 space-y-2 border border-[#354839] bg-[#111813] p-3"
                onSubmit={saveAccount}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="mono-label">Edit {editing.username}</p>
                  <button
                    className="text-[9px] text-[#718276] hover:text-[#c5d5c7]"
                    onClick={() => setEditing(null)}
                    type="button"
                  >
                    CANCEL
                  </button>
                </div>
                <label className="block">
                  <span className="mono-label mb-1 block">Assigned product plan</span>
                  <select
                    className="h-8 w-full border border-[#28585f] bg-[#071013] px-2 text-[10px] outline-none focus:border-[#61f3d5]"
                    onChange={(event) => applyEditorPlan(event.target.value)}
                    value={editing.planId ?? ""}
                  >
                    <option value="">CUSTOM POLICY</option>
                    {Object.values(PLAN_CATALOG).map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name.toUpperCase()} · {plan.priceLabel} · {plan.quotaLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mono-label mb-1 block">
                    Assigned existing peer
                  </span>
                  <select
                    className="h-8 w-full border border-[#354839] bg-[#090d0a] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                    onChange={(event) =>
                      setEditing({ ...editing, peerId: event.target.value })
                    }
                    required
                    value={editing.peerId}
                  >
                    {!accountPeers.some(
                      (peer) => peer.id === editing.peerId,
                    ) && (
                      <option value={editing.peerId}>
                        CURRENT PEER · {editing.peerId.slice(0, 12)} (TELEMETRY
                        UNAVAILABLE)
                      </option>
                    )}
                    {accountPeers
                      .filter(
                        (peer) =>
                          (peer.id === editing.peerId ||
                            managedPeers.every(
                              (managedPeer) =>
                                managedPeer.clientId !== peer.id ||
                                managedPeer.status === "active",
                            )) &&
                          (peer.id === editing.peerId ||
                            !accounts.some(
                              (account) =>
                                account.id !== editing.id &&
                                account.peerId === peer.id,
                            )),
                      )
                      .map((peer) => (
                        <option key={peer.id} value={peer.id}>
                          {peer.allowedIps.join(", ") || peer.fingerprint}
                        </option>
                      ))}
                  </select>
                  <span className="mt-1 block text-[9px] text-[#718276]">
                    Changing peers starts a new usage-accounting period.
                  </span>
                </label>
                <label className="block">
                  <span className="mono-label mb-1 block">Admin note</span>
                  <input
                    className="h-8 w-full border border-[#354839] bg-[#090d0a] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                    maxLength={240}
                    onChange={(event) =>
                      setEditing({ ...editing, note: event.target.value })
                    }
                    value={editing.note}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["Daily cap · GiB", "dailyQuota"],
                      ["Monthly cap · GiB", "monthlyQuota"],
                      ["Upload cap · Mbps", "uploadLimit"],
                      ["Download cap · Mbps", "downloadLimit"],
                      ["Connection limit · advisory", "connectionLimit"],
                    ] as const
                  ).map(([label, field]) => (
                    <label className="block" key={field}>
                      <span className="mono-label mb-1 block">{label}</span>
                      <input
                        className="h-8 w-full border border-[#354839] bg-[#090d0a] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                        min={field === "connectionLimit" ? "1" : "0.1"}
                        max={field === "connectionLimit" ? "64" : undefined}
                        onChange={(event) =>
                          setEditing({
                            ...editing,
                            [field]: event.target.value,
                          })
                        }
                        step={field === "connectionLimit" ? "1" : "0.1"}
                        type="number"
                        value={editing[field]}
                      />
                    </label>
                  ))}
                  <div className="grid grid-cols-2 gap-1">
                    <label className="block">
                      <span className="mono-label mb-1 block">
                        Window start
                      </span>
                      <input
                        className="h-8 w-full border border-[#354839] bg-[#090d0a] px-1 text-[10px] outline-none focus:border-[#65d98a]"
                        onChange={(event) =>
                          setEditing({
                            ...editing,
                            windowStart: event.target.value,
                          })
                        }
                        type="time"
                        value={editing.windowStart}
                      />
                    </label>
                    <label className="block">
                      <span className="mono-label mb-1 block">Window end</span>
                      <input
                        className="h-8 w-full border border-[#354839] bg-[#090d0a] px-1 text-[10px] outline-none focus:border-[#65d98a]"
                        onChange={(event) =>
                          setEditing({
                            ...editing,
                            windowEnd: event.target.value,
                          })
                        }
                        type="time"
                        value={editing.windowEnd}
                      />
                    </label>
                  </div>
                </div>
                <label className="block">
                  <span className="mono-label mb-1 block">
                    Reset password · optional
                  </span>
                  <input
                    autoComplete="new-password"
                    className="h-8 w-full border border-[#354839] bg-[#090d0a] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                    minLength={12}
                    onChange={(event) =>
                      setEditing({
                        ...editing,
                        newPassword: event.target.value,
                      })
                    }
                    type="password"
                    value={editing.newPassword}
                  />
                </label>
                <p className="text-[9px] text-[#718276]">
                  Quotas and speed caps are enforced by the VPS agent; connection
                  limits and access windows remain advisory.
                </p>
                <Button disabled={busy} size="small" type="submit">
                  SAVE ACCOUNT
                </Button>
              </form>
            )}
          </div>

          <form
            className="space-y-2 border border-[#26382b] bg-[#090d0a] p-3"
            onSubmit={createAccount}
          >
            <p className="mono-label">Create user account</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="mono-label mb-1 block">User ID</span>
                <input
                  autoComplete="off"
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  maxLength={48}
                  minLength={3}
                  onChange={(event) => setUsername(event.target.value)}
                  pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,47}"
                  required
                  value={username}
                />
              </label>
              <label className="block">
                <span className="mono-label mb-1 block">
                  Initial password · min 12 chars
                </span>
                <input
                  autoComplete="new-password"
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  minLength={12}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
            </div>
            <label className="block">
              <span className="mono-label mb-1 block">Assign product plan</span>
              <select
                className="h-8 w-full border border-[#28585f] bg-[#071013] px-2 text-[10px] outline-none focus:border-[#61f3d5]"
                onChange={(event) => applyCreatePlan(event.target.value)}
                value={planId ?? ""}
              >
                <option value="">CUSTOM POLICY</option>
                {Object.values(PLAN_CATALOG).map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name.toUpperCase()} · {plan.priceLabel} · {plan.quotaLabel}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mono-label mb-1 block">
                Assigned existing peer
              </span>
              <select
                className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                onChange={(event) => setPeerId(event.target.value)}
                required
                value={peerId}
              >
                <option value="">SELECT PEER</option>
                {accountPeers
                  .filter(
                    (peer) =>
                      !accounts.some((account) => account.peerId === peer.id) &&
                      managedPeers.every(
                        (managedPeer) =>
                          managedPeer.clientId !== peer.id ||
                          managedPeer.status === "active",
                      ),
                  )
                  .map((peer) => (
                    <option key={peer.id} value={peer.id}>
                      {peer.allowedIps.join(", ") || peer.fingerprint}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block">
              <span className="mono-label mb-1 block">Admin note</span>
              <input
                className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                maxLength={240}
                onChange={(event) => setNote(event.target.value)}
                value={note}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mono-label mb-1 block">Daily cap · GiB</span>
                <input
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  min="0.1"
                  onChange={(event) => setDailyQuota(event.target.value)}
                  step="0.1"
                  type="number"
                  value={dailyQuota}
                />
              </label>
              <label className="block">
                <span className="mono-label mb-1 block">Monthly cap · GiB</span>
                <input
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  min="0.1"
                  onChange={(event) => setMonthlyQuota(event.target.value)}
                  step="0.1"
                  type="number"
                  value={monthlyQuota}
                />
              </label>
              <label className="block">
                <span className="mono-label mb-1 block">Upload cap · Mbps</span>
                <input
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  min="0.1"
                  onChange={(event) => setUploadLimit(event.target.value)}
                  step="0.1"
                  type="number"
                  value={uploadLimit}
                />
              </label>
              <label className="block">
                <span className="mono-label mb-1 block">
                  Download cap · Mbps
                </span>
                <input
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  min="0.1"
                  onChange={(event) => setDownloadLimit(event.target.value)}
                  step="0.1"
                  type="number"
                  value={downloadLimit}
                />
              </label>
              <label className="block">
                <span className="mono-label mb-1 block">
                  Connection limit · advisory
                </span>
                <input
                  className="h-8 w-full border border-[#354839] bg-[#111813] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                  min="1"
                  max="64"
                  onChange={(event) => setConnectionLimit(event.target.value)}
                  type="number"
                  value={connectionLimit}
                />
              </label>
              <div className="grid grid-cols-2 gap-1">
                <label className="block">
                  <span className="mono-label mb-1 block">Window start</span>
                  <input
                    className="h-8 w-full border border-[#354839] bg-[#111813] px-1 text-[10px] outline-none focus:border-[#65d98a]"
                    onChange={(event) => setWindowStart(event.target.value)}
                    type="time"
                    value={windowStart}
                  />
                </label>
                <label className="block">
                  <span className="mono-label mb-1 block">Window end</span>
                  <input
                    className="h-8 w-full border border-[#354839] bg-[#111813] px-1 text-[10px] outline-none focus:border-[#65d98a]"
                    onChange={(event) => setWindowEnd(event.target.value)}
                    type="time"
                    value={windowEnd}
                  />
                </label>
              </div>
            </div>
            <p className="text-[9px] leading-4 text-[#718276]">
              Daily/monthly quotas block internet forwarding without disconnecting
              the tunnel. Speed caps are enforced per peer; connection limits and
              access windows remain advisory.
            </p>
            <div aria-live="polite" className="min-h-4 text-[9px] text-[#d8a64e]">
              {displayedError || notice}
            </div>
            <Button
              className="w-full"
              disabled={busy || accountPeers.length === 0}
              type="submit"
            >
              {busy ? "CREATING…" : "CREATE USER"}
            </Button>
          </form>
        </div>
      </section>
    </>
  );
}
