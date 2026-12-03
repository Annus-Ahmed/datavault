"use client";

import { useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import {
  ArrowRightLeft,
  HardDrive,
  FlaskConical,
  ArrowDownToLine,
  X,
  RotateCcw,
  RefreshCw,
} from "lucide-react";

import { api, time, Badge } from "./common";
export function JobTable({
  jobs,
  compact = false,
  readOnly = false,
}: {
  jobs: any[];
  compact?: boolean;
  readOnly?: boolean;
}) {
  const cache = useQueryClient();
  async function action(id: string, type: string) {
    try {
      await api(`/jobs/${id}/${type}`, {});
      toast.success(type === "retry" ? "Retry queued" : "Job cancelled");
      await cache.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Operation</th>
            <th>Status</th>
            <th>Started</th>
            <th>Duration</th>
            {!compact && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j._id}>
              <td>
                <span className={`operation-icon ${j.type}`}>
                  {j.type === "import" ? (
                    <ArrowRightLeft size={15} />
                  ) : j.type === "backup" ? (
                    <HardDrive size={15} />
                  ) : j.type === "restore" ? (
                    <RotateCcw size={15} />
                  ) : (
                    <FlaskConical size={15} />
                  )}
                </span>
                <span className="table-title">
                  {j.type === "import"
                    ? "Data migration"
                    : j.type === "backup"
                      ? "Dataset snapshot"
                      : j.type === "restore"
                        ? "Dataset recovery"
                        : "Query comparison"}
                  <small>{j._id.slice(-8)}</small>
                </span>
              </td>
              <td>
                <Badge status={j.status} />
                {!compact && j.status === "running" && (
                  <progress value={j.progress} max={100} />
                )}
              </td>
              <td className="muted">{time(j.createdAt)}</td>
              <td className="mono muted">
                {j.finishedAt && j.startedAt
                  ? `${((Date.parse(j.finishedAt) - Date.parse(j.startedAt)) / 1000).toFixed(2)}s`
                  : "—"}
              </td>
              {!compact && (
                <td>
                  <div className="row-actions">
                    <a
                      href={`/api/jobs/${j._id}/report`}
                      className="icon-button"
                      title="Download job report"
                    >
                      <ArrowDownToLine size={16} />
                    </a>
                    {j.status === "failed" && !readOnly && (
                      <button
                        title="Retry job"
                        className="icon-button"
                        onClick={() => action(j._id, "retry")}
                      >
                        <RefreshCw size={16} />
                      </button>
                    )}
                    {j.status === "queued" && !readOnly && (
                      <button
                        title="Cancel queued job"
                        className="icon-button"
                        onClick={() => action(j._id, "cancel")}
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {j.error && <small className="text-danger">{j.error}</small>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
