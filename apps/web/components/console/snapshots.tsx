"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import {
  ShieldCheck,
  HardDrive,
  ChevronRight,
  Plus,
  RotateCcw,
  ArrowRight,
  Info,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import {
  api,
  fmt,
  time,
  Badge,
  Empty,
  Loading,
  Heading,
  QueryError,
} from "./common";

export default function Snapshots({
  readOnly,
  admin,
}: {
  readOnly: boolean;
  admin: boolean;
}) {
  const cache = useQueryClient();
  const snapshotLimit =
    cache.getQueryData<{ limits?: { snapshots: number } }>(["session"])?.limits
      ?.snapshots ?? 20;
  const q = useQuery({
    queryKey: ["backups"],
    queryFn: () => api("/backups"),
    refetchInterval: 3000,
  });
  const [name, setName] = useState("Northstar recovery point");
  const [selected, setSelected] = useState<any>(null);
  const [verification, setVerification] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  async function create() {
    setBusy(true);
    try {
      await api("/backups", { name });
      await cache.invalidateQueries();
      toast.success("Snapshot queued. Follow progress in Job activity.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function inspect(b: any) {
    setBusy(true);
    try {
      const v = await api(`/backups/${b._id}/verify`, {});
      setSelected(b);
      setVerification(v);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function recover() {
    setBusy(true);
    try {
      await api(`/backups/${selected._id}/restore`, {});
      toast.success(
        "Recovery queued. A pre-restore snapshot will be created automatically.",
      );
      setSelected(null);
      await cache.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Heading
        eyebrow="A WAY BACK, ALWAYS"
        title="Snapshots & recovery"
        detail="Real logical snapshots. Verified integrity. Transactional recovery."
      />
      <div className="notice">
        <Info size={18} />
        <span>
          These are application dataset snapshots, not full database backups.
          Stored with SHA-256 checksums · 7-day retention, bounded by the
          24-hour workspace · {snapshotLimit} retained snapshots maximum,
          including recovery points.
        </span>
      </div>
      {!readOnly && (
        <section className="panel snapshot-create">
          <div>
            <h2>Create a recovery point</h2>
            <p>
              Capture all customers, products, and orders in this workspace.
            </p>
          </div>
          <label className="sr-only" htmlFor="snapshot-name">
            Snapshot name
          </label>
          <input
            id="snapshot-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
          />
          <Button disabled={busy || !name.trim()} onClick={create}>
            <Plus size={16} />
            Create snapshot
          </Button>
        </section>
      )}
      <section className="panel">
        <div className="panel-heading">
          <h2>Snapshot history</h2>
          <span className="subtle-tag">SHA-256 VERIFIED ON RESTORE</span>
        </div>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <QueryError error={q.error} retry={() => q.refetch()} />
        ) : q.data.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Snapshot</th>
                  <th>Created</th>
                  <th>Records</th>
                  <th>Size</th>
                  <th>Type</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((b: any) => (
                  <tr key={b._id}>
                    <td>
                      <span className="table-title">
                        <HardDrive size={16} />
                        {b.name}
                        <small className="mono">
                          {b.checksum.slice(0, 20)}…
                        </small>
                      </span>
                    </td>
                    <td>{time(b.createdAt)}</td>
                    <td className="mono">{fmt(b.count)}</td>
                    <td>{(b.bytes / 1024 / 1024).toFixed(2)} MB</td>
                    <td>
                      <Badge status={b.kind} />
                    </td>
                    <td>
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() => inspect(b)}
                      >
                        Verify & preview <ChevronRight size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Your first recovery point awaits"
            detail="Create a snapshot before modifying a record. You can recover its original value here."
          />
        )}
      </section>
      <Dialog
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        title="Review dataset recovery"
        description="Restoration replaces only this workspace’s fictional business records. Metadata and audit history are preserved."
      >
        {verification && (
          <>
            <div className={`notice ${verification.valid ? "" : "warning"}`}>
              <ShieldCheck size={18} />
              {verification.valid
                ? "SHA-256 checksum verified"
                : "Integrity check failed"}
            </div>
            <div className="recovery-counts">
              <span>
                Current records <b>{fmt(verification.current)}</b>
              </span>
              <ArrowRight />
              <span>
                Snapshot records <b>{fmt(verification.count)}</b>
              </span>
            </div>
            <p>
              A recovery snapshot is created automatically before the restore.
              The replacement and verification commit in one transaction.
            </p>
            <details>
              <summary>Preview affected records & checksum</summary>
              <pre className="code-preview">
                {JSON.stringify(
                  {
                    checksum: verification.checksum,
                    records: verification.preview,
                  },
                  null,
                  2,
                )}
              </pre>
            </details>
            <div className="dialog-actions">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close
              </Button>
              {admin && (
                <Button
                  disabled={busy || !verification.valid}
                  onClick={recover}
                >
                  <RotateCcw size={16} />
                  Confirm restore
                </Button>
              )}
            </div>
            {!admin && (
              <p className="muted">
                Only a database administrator can restore datasets.
              </p>
            )}
          </>
        )}
      </Dialog>
    </>
  );
}
