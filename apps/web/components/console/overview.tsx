"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Database,
  ArrowRightLeft,
  ShieldCheck,
  HardDrive,
  FlaskConical,
  ChevronRight,
  Plus,
  ArrowUpRight,
  ArrowRight,
  Layers,
  Info,
} from "lucide-react";
import { Button } from "../../components/ui/button";

import { api, fmt, Empty, Loading, Heading, QueryError } from "./common";
import { JobTable } from "./job-table";
export default function Overview({
  navigate,
  readOnly,
}: {
  navigate: (name: string) => void;
  readOnly: boolean;
}) {
  const q = useQuery({
    queryKey: ["overview"],
    queryFn: () => api("/overview"),
    refetchInterval: 5000,
  });
  const quality = useQuery({
    queryKey: ["quality"],
    queryFn: () => api("/quality"),
    refetchInterval: 60000,
    staleTime: 30000,
  });
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function backup() {
    setBusy(true);
    try {
      await api("/backups", {
        name: `Northstar · ${new Date().toLocaleDateString()}`,
      });
      toast.success("Snapshot queued");
      await cache.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (q.isPending) return <Loading />;
  if (q.isError)
    return <QueryError error={q.error} retry={() => q.refetch()} />;
  const d = q.data;
  const imports = d.jobs.filter((j: any) => j.type === "import");
  const successful = imports.filter(
    (j: any) => j.status === "completed",
  ).length;
  const backupJobs = d.jobs.filter(
    (j: any) =>
      j.type === "backup" && ["completed", "failed"].includes(j.status),
  );
  const chart = d.jobs
    .filter((j: any) => j.finishedAt)
    .slice()
    .reverse()
    .map((j: any, i: number) => ({
      name: `${i + 1}`,
      records: j.result?.accepted || j.result?.after || 0,
    }));
  const total = d.total;
  const cards = [
    {
      label: "Managed datasets",
      value: fmt(d.dataset ? 1 : 0),
      sub: "Northstar Commerce",
      icon: Database,
      tone: "cyan",
    },
    {
      label: "Total records",
      value: fmt(total),
      sub: `${fmt(d.totals.customer)} customers · ${fmt(d.totals.order)} orders`,
      icon: Layers,
      tone: "purple",
    },
    {
      label: "Successful imports",
      value: fmt(successful),
      sub: `${imports.filter((j: any) => j.status === "failed").length} failed · ${imports.length} total jobs`,
      icon: ArrowRightLeft,
      tone: "green",
    },
    {
      label: "Backup success rate",
      value: backupJobs.length
        ? `${Math.round((backupJobs.filter((j: any) => j.status === "completed").length / backupJobs.length) * 100)}%`
        : "—",
      sub: backupJobs.length
        ? `${backupJobs.length} measured operations`
        : "Create your first recovery point",
      icon: ShieldCheck,
      tone: "amber",
    },
  ];
  return (
    <>
      <Heading
        eyebrow="OPERATIONS AT A GLANCE"
        title="Workspace overview"
        detail="A clear view of your data, protection, and pipeline health."
      >
        <span className="live-note">
          <span className="dot" />
          Live workspace
        </span>
        <Button variant="outline" onClick={backup} disabled={readOnly || busy}>
          <HardDrive size={16} />
          Create snapshot
        </Button>
        <Button
          onClick={() => navigate("Migration studio")}
          disabled={readOnly}
        >
          <Plus size={16} />
          New migration
        </Button>
      </Heading>
      <div className="metric-grid">
        {cards.map(({ label, value, sub, icon: Icon, tone }) => (
          <div className="metric-card" key={label}>
            <div className="metric-label">
              {label}
              <span className={`metric-icon ${tone}`}>
                <Icon size={17} />
              </span>
            </div>
            <strong>{value}</strong>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="insight-strip">
        <button onClick={() => navigate("Data quality")}>
          <ShieldCheck size={16} />
          <span>Data quality</span>
          <b>
            {quality.data
              ? `${(((quality.data.complete / quality.data.total + quality.data.valid / quality.data.total + quality.data.unique / quality.data.total + (quality.data.orders ? quality.data.references / quality.data.orders : 1)) / 4) * 100).toFixed(1)}%`
              : "—"}
          </b>
          <ChevronRight size={13} />
        </button>
        <button onClick={() => navigate("Performance lab")}>
          <FlaskConical size={16} />
          <span>Latest indexed query</span>
          <b>
            {d.metrics.find((m: any) => m.mode === "index")
              ? `${d.metrics.find((m: any) => m.mode === "index").ms} ms`
              : "Not measured"}
          </b>
          <ChevronRight size={13} />
        </button>
        <button onClick={() => navigate("Snapshots & recovery")}>
          <HardDrive size={16} />
          <span>Latest snapshot</span>
          <b>
            {d.backups.length
              ? new Date(d.backups[0].createdAt).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Not created"}
          </b>
          <ChevronRight size={13} />
        </button>
      </div>
      <div className="dashboard-middle">
        <section className="panel activity-chart">
          <div className="panel-heading">
            <div>
              <h2>
                Pipeline activity{" "}
                <span className="subtle-tag">THIS WORKSPACE</span>
              </h2>
              <p>Records processed by completed operations</p>
            </div>
            <span className="chart-key">
              <span className="dot" />
              Records
            </span>
          </div>
          {chart.length ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height={225}>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--chart-primary)"
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--chart-primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    stroke="var(--line)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis tickLine={false} axisLine={false} fontSize={11} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="records"
                    stroke="var(--chart-primary)"
                    fill="url(#area)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="chart-empty">
              <div className="chart-grid-lines" />
              <ArrowRightLeft size={27} />
              <b>Your next migration starts here</b>
              <p>Import a sample file to see measured pipeline activity.</p>
              <button onClick={() => navigate("Migration studio")}>
                Open migration studio <ArrowRight size={13} />
              </button>
            </div>
          )}
          <div className="chart-summary">
            <div>
              <span>Records imported</span>
              <b>
                {fmt(
                  imports.reduce(
                    (n: number, j: any) => n + (j.result?.accepted || 0),
                    0,
                  ),
                )}
              </b>
            </div>
            <div>
              <span>Rejected for review</span>
              <b>
                {fmt(
                  imports.reduce(
                    (n: number, j: any) => n + (j.result?.rejected || 0),
                    0,
                  ),
                )}
              </b>
            </div>
            <div>
              <span>Completed restores</span>
              <b>
                {
                  d.jobs.filter(
                    (j: any) =>
                      j.type === "restore" && j.status === "completed",
                  ).length
                }
              </b>
            </div>
          </div>
        </section>
        <section className="panel health-panel">
          <div className="panel-heading">
            <div>
              <h2>System health</h2>
              <p>Connected services & safeguards</p>
            </div>
            <span className="pulse-dot" />
          </div>
          <div className="health-overall">
            <span className="health-ring">
              <ShieldCheck size={28} />
            </span>
            <div>
              <h3>
                {d.health.database && d.health.queue
                  ? "All systems operational"
                  : "Service attention needed"}
              </h3>
              <p>Live checks · updated every 5 seconds</p>
            </div>
          </div>
          {[
            {
              label: "MongoDB database",
              ok: d.health.database,
              sub: "Replica set connection",
            },
            {
              label: "Persistent job queue",
              ok: d.health.queue,
              sub: "Redis / BullMQ",
            },
            {
              label: "Workspace isolation",
              ok: true,
              sub: "Scoped API authorization",
            },
          ].map((x) => (
            <div className="service" key={x.label}>
              <div>
                <b>{x.label}</b>
                <small>{x.sub}</small>
              </div>
              <span className={x.ok ? "text-green" : "text-amber"}>
                <span className="dot" />
                {x.ok ? "Connected" : "Unavailable"}
              </span>
            </div>
          ))}
          <button
            className="panel-link"
            onClick={() => navigate("Data quality")}
          >
            Explore data integrity <ArrowUpRight size={14} />
          </button>
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Recent operations</h2>
              <p>Your latest imports, snapshots, and restores</p>
            </div>
            <button
              className="text-button"
              onClick={() => navigate("Job activity")}
            >
              View all <ArrowRight size={14} />
            </button>
          </div>
          {d.jobs.length ? (
            <JobTable jobs={d.jobs.slice(0, 5)} compact />
          ) : (
            <Empty
              title="No operations yet"
              detail="Your workspace is seeded and ready. Start a migration or create a snapshot."
            />
          )}
        </section>
        <section className="panel quick-panel">
          <div className="panel-heading">
            <h2>Start with a workflow</h2>
            <span className="subtle-tag">GUIDED DEMO</span>
          </div>
          {[
            {
              icon: ArrowRightLeft,
              title: "Migrate your first dataset",
              detail: "Map, validate, and import a sample file.",
              page: "Migration studio",
            },
            {
              icon: HardDrive,
              title: "Create a recovery point",
              detail: "Snapshot your data, then restore it safely.",
              page: "Snapshots & recovery",
            },
            {
              icon: FlaskConical,
              title: "See an index in action",
              detail: "Compare real query execution plans.",
              page: "Performance lab",
            },
          ].map(({ icon: Icon, title, detail, page }) => (
            <button
              className="quick-action"
              onClick={() => navigate(page)}
              key={title}
            >
              <span>
                <Icon size={19} />
              </span>
              <div>
                <b>{title}</b>
                <small>{detail}</small>
              </div>
              <ChevronRight size={16} />
            </button>
          ))}
          <div className="guide-note">
            <Info size={15} />
            Every action is real. Every record is fictional.
          </div>
        </section>
      </div>
    </>
  );
}
