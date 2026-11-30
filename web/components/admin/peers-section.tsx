"use client";

import { FormEvent, useState } from "react";
import { Signal, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdminDashboard } from "@/components/admin/admin-context";
import {
  formatAge,
  formatBitRate,
  formatBytes,
  handshakeActivity,
} from "@/components/admin/format";
import type { ManagedPeer } from "@/components/admin/types";

export function PeersSection() {
  const {
    snapshot,
    peerRates,
    adminPeerMetadata,
    accounts,
    managedPeers,
    peerError,
    refreshAccounts,
  } = useAdminDashboard();

  const [peerBusy, setPeerBusy] = useState<string | null>(null);
  const [peerLabel, setPeerLabel] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [qrPeerId, setQrPeerId] = useState<string | null>(null);
  const [assignmentTargets, setAssignmentTargets] = useState<
    Record<string, string>
  >({});

  const peers = snapshot?.peers ?? [];
  const displayedPeerError = actionError || peerError;

  async function createPeer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPeerBusy("create");
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch("/api/panel/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: peerLabel }),
      });
      if (!response.ok) {
        const result = (await response.json()) as {
          error?: string;
          detail?: string;
        };
        throw new Error(
          result.error ??
            result.detail ??
            `Peer creation failed (${response.status}).`,
        );
      }
      setPeerLabel("");
      setActionNotice(
        "Peer created. Download its config or show the QR code.",
      );
      await refreshAccounts();
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : "Peer service unavailable.",
      );
    } finally {
      setPeerBusy(null);
    }
  }

  async function assignPeer(peer: ManagedPeer) {
    const targetAccountId =
      accounts.find((account) => account.peerId === peer.clientId)?.id ??
      assignmentTargets[peer.clientId] ??
      "";
    const account = accounts.find((item) => item.id === targetAccountId);
    if (!account) {
      setActionError("Select an account to assign this peer to.");
      return;
    }
    if (account.peerId === peer.clientId) {
      setActionNotice(
        `${peer.label} is already assigned to ${account.username}.`,
      );
      return;
    }
    setPeerBusy(peer.clientId);
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerId: peer.clientId }),
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error ?? "Could not assign peer to account.");
      }
      setActionNotice(`Assigned ${peer.label} to ${account.username}.`);
      await refreshAccounts();
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : "Account service unavailable.",
      );
    } finally {
      setPeerBusy(null);
    }
  }

  async function toggleInternetBlock(peer: ManagedPeer) {
    const manuallyBlocked = peer.blockReasons?.includes("manual") ?? false;
    const operation = manuallyBlocked ? "unblock" : "block";
    setPeerBusy(peer.clientId);
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch(
        `/api/panel/clients/${peer.clientId}/${operation}`,
        { method: "POST" },
      );
      if (!response.ok) {
        const result = (await response.json()) as {
          error?: string;
          detail?: string;
        };
        throw new Error(
          result.error ?? result.detail ?? `Internet ${operation} failed.`,
        );
      }
      setActionNotice(
        manuallyBlocked
          ? `Manual internet block removed for ${peer.label}. Other restrictions remain in force.`
          : `Internet access blocked for ${peer.label}. The VPN tunnel remains connected.`,
      );
      await refreshAccounts();
    } catch (caught) {
      setActionError(
        caught instanceof Error ? caught.message : "Peer service unavailable.",
      );
    } finally {
      setPeerBusy(null);
    }
  }

  async function changePeerStatus(
    peer: ManagedPeer,
    action: "pause" | "resume" | "revoke" | "regenerate",
  ) {
    const assignedAccount = accounts.find(
      (account) => account.peerId === peer.clientId,
    );
    if (action === "revoke" || action === "regenerate") {
      if (assignedAccount) {
        setActionError(
          `Reassign ${peer.label} from ${assignedAccount.username} before ${action === "revoke" ? "revoking" : "regenerating"} it.`,
        );
        return;
      }
      const prompt =
        action === "revoke"
          ? `Permanently revoke ${peer.label}?`
          : `Regenerate keys for ${peer.label}? Its current config will stop working.`;
      if (!window.confirm(prompt)) return;
    }

    setPeerBusy(peer.clientId);
    setActionError("");
    setActionNotice("");
    try {
      const response = await fetch(
        `/api/panel/clients/${peer.clientId}${action === "revoke" ? "" : `/${action}`}`,
        { method: action === "revoke" ? "DELETE" : "POST" },
      );
      if (!response.ok) {
        const result = (await response.json()) as {
          error?: string;
          detail?: string;
        };
        throw new Error(
          result.error ??
            result.detail ??
            `Peer ${action} failed (${response.status}).`,
        );
      }
      setActionNotice(
        action === "revoke"
          ? `Revoked ${peer.label}.`
          : action === "regenerate"
            ? `Regenerated keys for ${peer.label}; download its new config.`
            : `${peer.label} ${action === "pause" ? "paused" : "resumed"}.`,
      );
      if (qrPeerId === peer.clientId) setQrPeerId(null);
      await refreshAccounts();
    } catch (caught) {
      setActionError(
        caught instanceof Error
          ? caught.message
          : "Peer service unavailable.",
      );
    } finally {
      setPeerBusy(null);
    }
  }

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mono-label">AmneziaWG // interface peers</p>
          <h1 className="mt-1 text-base font-medium tracking-wide">Peers</h1>
        </div>
        <p className="text-[9px] text-[#718276]">
          {snapshot
            ? `${peers.length} LIVE ENTRIES · ${managedPeers.length} MANAGED`
            : "NO TELEMETRY"}
        </p>
      </section>

      <section className="panel min-w-0">
        <div className="panel-heading">
          <span className="flex items-center gap-2">
            <Signal className="h-3.5 w-3.5 text-[#65d98a]" aria-hidden="true" />{" "}
            Peer table
          </span>
          <span className="text-[9px] text-[#718276]">
            {snapshot
              ? `${peers.length} ENTRIES · SAMPLE ${formatAge(
                  Date.parse(snapshot.sampledAt) / 1000,
                )} AGO`
              : "NO TELEMETRY"}
          </span>
        </div>
        <p className="border-b border-[#26382b] px-3 py-2 text-[9px] text-[#718276]">
          LINK ACTIVITY IS BASED ON HANDSHAKE RECENCY, NOT A PERSISTENT ONLINE
          FLAG. RATE IS A COUNTER-DELTA AVERAGE BETWEEN SAMPLES.
        </p>
        <div className="scroll-table">
          <table className="w-full min-w-[980px] border-collapse text-left text-[10px]">
            <thead>
              <tr className="border-b border-[#26382b] text-[9px] text-[#718276]">
                <th className="px-3 py-2 font-normal">PEER / ACCOUNT</th>
                <th className="px-3 py-2 font-normal">CLIENT IP</th>
                <th className="px-3 py-2 font-normal">PROVISIONING / LINK</th>
                <th className="px-3 py-2 font-normal">UPLOAD / DOWNLOAD</th>
                <th className="px-3 py-2 font-normal">TODAY</th>
                <th className="px-3 py-2 font-normal">MEASURED RATE</th>
                <th className="px-3 py-2 font-normal">HANDSHAKE</th>
                <th className="px-3 py-2 font-normal">CONTROL</th>
              </tr>
            </thead>
            <tbody>
              {peers.map((peer) => {
                const activity = handshakeActivity(peer.handshakeAt);
                const lifecycle =
                  adminPeerMetadata.lifecycleByPeerId?.[peer.id];
                const label =
                  adminPeerMetadata.labelsByPeerId?.[peer.id] ??
                  `Peer ${peer.fingerprint}`;
                const owners = adminPeerMetadata.accountsByPeerId?.[peer.id];
                const rate = peerRates[peer.id];
                const rateAgeSeconds = rate
                  ? Date.now() / 1000 - Date.parse(rate.sampledAt) / 1000
                  : Number.POSITIVE_INFINITY;
                const rateIsFresh = Boolean(rate && rateAgeSeconds <= 60);
                return (
                  <tr
                    className="border-b border-[#1e2b21] last:border-0"
                    key={peer.id}
                  >
                    <td className="px-3 py-2.5">
                      <div className="text-[#c5d5c7]">{label}</div>
                      <div className="mt-0.5 text-[9px] text-[#718276]">
                        ACCOUNT{" "}
                        {adminPeerMetadata.accountsByPeerId === null
                          ? "UNAVAILABLE"
                          : owners?.length
                            ? owners.join(", ")
                            : "UNASSIGNED"}
                      </div>
                      <div className="mt-0.5 font-mono text-[9px] text-[#718276]">
                        {peer.fingerprint}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[#9caf9e]">
                      {peer.allowedIps.join(", ") || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div
                        className={
                          lifecycle === "paused"
                            ? "text-[#d8a64e]"
                            : lifecycle === "active"
                              ? "text-[#9caf9e]"
                              : "text-[#718276]"
                        }
                      >
                        {lifecycle
                          ? lifecycle === "active"
                            ? "ENABLED"
                            : "PAUSED"
                          : "LIFECYCLE UNKNOWN"}
                      </div>
                      <div
                        className={
                          activity.recent
                            ? "mt-0.5 text-[#65d98a]"
                            : "mt-0.5 text-[#d8a64e]"
                        }
                      >
                        {activity.label}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 leading-5 text-[#9caf9e]">
                      <div>↑ UP {formatBytes(peer.rxBytes)}</div>
                      <div>↓ DOWN {formatBytes(peer.txBytes)}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[#9caf9e]">
                      {formatBytes(peer.todayBytes)}
                    </td>
                    <td className="px-3 py-2.5 leading-5 text-[#9caf9e]">
                      <div>
                        ↑ UP{" "}
                        {rateIsFresh && rate ? formatBitRate(rate.rxBps) : "—"}
                      </div>
                      <div>
                        ↓ DOWN{" "}
                        {rateIsFresh && rate ? formatBitRate(rate.txBps) : "—"}
                      </div>
                      <div className="mt-0.5 text-[8px] text-[#718276]">
                        {rateIsFresh && rate
                          ? `${rate.intervalSeconds.toFixed(1)}S AVG · ${formatAge(
                              Date.parse(rate.sampledAt) / 1000,
                            )} AGO`
                          : rate
                            ? `STALE · ${formatAge(
                                Date.parse(rate.sampledAt) / 1000,
                              )} AGO`
                            : "WAITING FOR TWO SAMPLES"}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[#9caf9e]">
                      {formatAge(peer.handshakeAt)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Button
                        disabled
                        size="small"
                        variant="quiet"
                        title="Peer controls await configuration inspection"
                      >
                        LOCKED
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {peers.length === 0 && (
                <tr>
                  <td
                    className="px-3 py-8 text-center text-[10px] text-[#718276]"
                    colSpan={8}
                  >
                    {snapshot
                      ? "No peers reported by the interface."
                      : "Peer records appear here when the agent is connected."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel" aria-labelledby="managed-peers-title">
        <div className="panel-heading">
          <span id="managed-peers-title" className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 text-[#65d98a]" aria-hidden="true" />{" "}
            Managed peers
          </span>
          <span className="text-[9px] text-[#718276]">
            {managedPeers.length} PROVISIONED
          </span>
        </div>
        <div className="space-y-3 p-3">
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={createPeer}
          >
            <label className="min-w-48 flex-1">
              <span className="mono-label mb-1 block">
                Create AmneziaWG peer · label
              </span>
              <input
                className="h-8 w-full border border-[#354839] bg-[#090d0a] px-2 text-[10px] outline-none focus:border-[#65d98a]"
                maxLength={48}
                minLength={1}
                onChange={(event) => setPeerLabel(event.target.value)}
                pattern="[A-Za-z0-9 _.-]+"
                required
                value={peerLabel}
              />
            </label>
            <Button disabled={peerBusy !== null} size="small" type="submit">
              {peerBusy === "create" ? "CREATING…" : "CREATE PEER"}
            </Button>
          </form>
          {displayedPeerError && (
            <p className="text-[9px] text-[#e2a095]" role="alert">
              {displayedPeerError}
            </p>
          )}
          {actionNotice && (
            <p className="text-[9px] text-[#65d98a]" role="status">
              {actionNotice}
            </p>
          )}
          <div className="overflow-x-auto border border-[#26382b] bg-[#090d0a]">
            <table className="w-full min-w-[900px] text-left text-[10px]">
              <thead>
                <tr className="border-b border-[#26382b] text-[9px] text-[#718276]">
                  <th className="px-3 py-2 font-normal">MANAGED PEER</th>
                  <th className="px-3 py-2 font-normal">VPN IP</th>
                  <th className="px-3 py-2 font-normal">ACCOUNT ASSIGNMENT</th>
                  <th className="px-3 py-2 font-normal">LIFECYCLE</th>
                  <th className="px-3 py-2 font-normal">CONFIG</th>
                </tr>
              </thead>
              <tbody>
                {managedPeers.map((peer) => {
                  const owner = accounts.find(
                    (account) => account.peerId === peer.clientId,
                  );
                  const targetAccountId =
                    owner?.id ?? assignmentTargets[peer.clientId] ?? "";
                  return (
                    <tr
                      className="border-b border-[#1e2b21] last:border-0"
                      key={peer.clientId}
                    >
                      <td className="px-3 py-2">
                        <div className="text-[#c5d5c7]">{peer.label}</div>
                        <div className="mt-0.5 text-[9px] text-[#718276]">
                          {peer.clientId.slice(0, 16)}…
                        </div>
                        <div
                          className={
                            peer.status === "active"
                              ? "mt-1 text-[9px] text-[#65d98a]"
                              : "mt-1 text-[9px] text-[#d8a64e]"
                          }
                        >
                          {peer.status.toUpperCase()}
                        </div>
                        {peer.blockReasons?.length ? (
                          <div className="mt-1 text-[9px] leading-4 text-[#e2a095]">
                            INTERNET BLOCKED · {peer.blockReasons.map((reason) =>
                              reason === "manual"
                                ? "MANUALLY BLOCKED"
                                : reason === "daily_quota"
                                  ? "DAILY QUOTA REACHED"
                                  : "MONTHLY QUOTA REACHED",
                            ).join(" + ")}
                            {peer.blockedUntil
                              ? ` · UNTIL ${new Date(peer.blockedUntil).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST`
                              : ""}
                          </div>
                        ) : (
                          <div className="mt-1 text-[9px] text-[#65d98a]">
                            INTERNET ALLOWED
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-[#9caf9e]">
                        {peer.address}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <select
                            aria-label={`Account assignment for ${peer.label}`}
                            className="h-7 min-w-32 border border-[#354839] bg-[#111813] px-1 text-[9px]"
                            onChange={(event) =>
                              setAssignmentTargets({
                                ...assignmentTargets,
                                [peer.clientId]: event.target.value,
                              })
                            }
                            value={targetAccountId}
                          >
                            <option value="">SELECT ACCOUNT</option>
                            {accounts
                              .filter(
                                (account) =>
                                  account.peerId === peer.clientId || !owner,
                              )
                              .map((account) => (
                                <option key={account.id} value={account.id}>
                                  {account.username}
                                </option>
                              ))}
                          </select>
                          <Button
                            disabled={
                              peerBusy !== null ||
                              !targetAccountId ||
                              owner?.id === targetAccountId
                            }
                            onClick={() => void assignPeer(peer)}
                            size="small"
                            variant="quiet"
                          >
                            ASSIGN
                          </Button>
                        </div>
                        <span className="mt-1 block text-[9px] text-[#718276]">
                          {owner
                            ? `ASSIGNED · ${owner.username}`
                            : "UNASSIGNED"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <Button
                            disabled={peerBusy !== null}
                            onClick={() =>
                              void changePeerStatus(
                                peer,
                                peer.status === "active" ? "pause" : "resume",
                              )
                            }
                            size="small"
                            variant="quiet"
                          >
                            {peer.status === "active" ? "PAUSE" : "RESUME"}
                          </Button>
                          <Button
                            disabled={peerBusy !== null || Boolean(owner)}
                            onClick={() =>
                              void changePeerStatus(peer, "regenerate")
                            }
                            size="small"
                            title={
                              owner ? "Reassign this peer first." : undefined
                            }
                            variant="quiet"
                          >
                            REKEY
                          </Button>
                          <Button
                            disabled={peerBusy !== null}
                            onClick={() => void toggleInternetBlock(peer)}
                            size="small"
                            variant="quiet"
                          >
                            {peer.blockReasons?.includes("manual")
                              ? "UNBLOCK NET"
                              : "BLOCK NET"}
                          </Button>
                          <Button
                            disabled={peerBusy !== null || Boolean(owner)}
                            onClick={() =>
                              void changePeerStatus(peer, "revoke")
                            }
                            size="small"
                            title={
                              owner ? "Reassign this peer first." : undefined
                            }
                            variant="quiet"
                          >
                            REVOKE
                          </Button>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <a
                            aria-disabled={peer.status !== "active"}
                            className={`inline-flex h-7 items-center border border-[#354839] px-2 text-[9px] text-[#9caf9e] hover:border-[#65d98a]${peer.status !== "active" ? " pointer-events-none opacity-40" : ""}`}
                            href={`/api/panel/clients/${peer.clientId}/config`}
                            tabIndex={peer.status === "active" ? 0 : -1}
                          >
                            DOWNLOAD
                          </a>
                          <Button
                            disabled={peer.status !== "active"}
                            onClick={() =>
                              setQrPeerId(
                                qrPeerId === peer.clientId
                                  ? null
                                  : peer.clientId,
                              )
                            }
                            size="small"
                            variant="quiet"
                          >
                            {qrPeerId === peer.clientId ? "HIDE QR" : "SHOW QR"}
                          </Button>
                        </div>
                        {qrPeerId === peer.clientId && (
                          <div className="mt-2 border border-[#26382b] bg-white p-2">
                            <img
                              alt={`AmneziaWG configuration QR code for ${peer.label}`}
                              className="h-36 w-36"
                              src={`/api/panel/clients/${peer.clientId}/config/qr`}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!managedPeers.length && (
                  <tr>
                    <td
                      className="px-3 py-5 text-center text-[#718276]"
                      colSpan={5}
                    >
                      {peerError
                        ? "MANAGED PEERS UNAVAILABLE"
                        : "NO MANAGED PEERS"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
