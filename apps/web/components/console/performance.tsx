"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { toast } from "sonner";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { FlaskConical, Play, Info } from "lucide-react";
import { Button } from "../../components/ui/button";

import { api, fmt, time, Empty, Loading, Heading, QueryError } from "./common";

export default function Performance({ readOnly }: { readOnly: boolean }) {
  const q = useQuery({
    queryKey: ["performance"],
    queryFn: () => api("/performance"),
    refetchInterval: 3000,
  });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState(0);
  async function run() {
    setBusy(true);
    try {
      await api("/performance", {});
      toast.success(
        "Performance comparison queued. Results appear when measurements finish.",
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const d = q.data?.[selected];
  const data = d
    ? Array.from({ length: 5 }, (_, i) => ({
        run: `Run ${i + 1}`,
        Collection: d.measurements.find(
          (m: any) => m.run === i + 1 && m.mode === "collection",
        )?.ms,
        Index: d.measurements.find(
          (m: any) => m.run === i + 1 && m.mode === "index",
        )?.ms,
      }))
    : [];
  return (
    <>
      <Heading
        eyebrow="EVIDENCE OVER ASSUMPTIONS"
        title="Performance lab"
        detail="Compare actual MongoDB execution plans across five repeated measurements."
      >
        <Button disabled={readOnly || busy} onClick={run}>
          <Play size={16} />
          Run comparison
        </Button>
      </Heading>
      <div className="notice">
        <FlaskConical size={19} />
        <span>
          Predefined query: orders for customer CUS-42. A forced collection scan
          is compared with the existing compound index. No indexes are dropped
          and no arbitrary queries are accepted.
        </span>
      </div>
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <QueryError error={q.error} retry={() => q.refetch()} />
      ) : !d ? (
        <section className="panel">
          <Empty
            title="Make performance visible"
            detail="Run the safe comparison against 50,000 fictional orders. All timings and scan counts come from real database execution."
          />
        </section>
      ) : (
        <>
          <div className="toolbar">
            <h2>Measured execution time</h2>
            <select
              aria-label="Measurement history"
              value={selected}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {q.data.map((t: any, i: number) => (
                <option key={t._id} value={i}>
                  {time(t.createdAt)}
                </option>
              ))}
            </select>
          </div>
          <section className="panel performance-chart">
            <ResponsiveContainer height={300} width="100%">
              <BarChart data={data}>
                <CartesianGrid
                  stroke="var(--line)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis dataKey="run" />
                <YAxis unit="ms" />
                <Tooltip />
                <Legend />
                <Bar
                  name="Collection scan (ms)"
                  dataKey="Collection"
                  fill="#94a3b8"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  name="Index scan (ms)"
                  dataKey="Index"
                  fill="var(--chart-primary)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <div className="notice">
            <Info size={18} />
            <span>
              {d.conditions.method} Smaller datasets, warm caches or network
              overhead can reduce or reverse timing gains. Compare documents
              examined as well as duration.
            </span>
          </div>
          <section className="panel">
            <div className="panel-heading">
              <h2>Execution evidence</h2>
              <span>{fmt(d.conditions.orders)} orders · 5 runs per plan</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Plan</th>
                    <th>Wall time</th>
                    <th>Server time</th>
                    <th>Docs examined</th>
                    <th>Keys examined</th>
                    <th>Returned</th>
                  </tr>
                </thead>
                <tbody>
                  {d.measurements.map((m: any, i: number) => (
                    <tr key={i}>
                      <td>{m.run}</td>
                      <td>{m.mode}</td>
                      <td>{m.ms} ms</td>
                      <td>{m.serverMs} ms</td>
                      <td>{fmt(m.docs)}</td>
                      <td>{fmt(m.keys)}</td>
                      <td>{m.returned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details className="plan-details">
              <summary>Inspect raw winning execution plans</summary>
              <pre className="terminal">
                {JSON.stringify(
                  d.measurements.map((m: any) => ({
                    run: m.run,
                    mode: m.mode,
                    plan: m.plan,
                  })),
                  null,
                  2,
                )}
              </pre>
            </details>
          </section>
          {d.pagination?.length > 0 && (
            <section className="panel">
              <div className="panel-heading">
                <h2>Pagination comparison</h2>
                <span>
                  20 orders per page · offset {fmt(d.pagination[0].offset)} · 3
                  runs
                </span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Run</th>
                      <th>Strategy</th>
                      <th>Wall time</th>
                      <th>Documents</th>
                      <th>Keys</th>
                      <th>Returned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.pagination.map((m: any, i: number) => (
                      <tr key={i}>
                        <td>{m.run}</td>
                        <td>{m.mode}</td>
                        <td>{m.ms} ms</td>
                        <td>{fmt(m.docs)}</td>
                        <td>{fmt(m.keys)}</td>
                        <td>{m.returned}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="guide-note">
                Cursor pagination starts after a measured anchor key; setup of
                the anchor is excluded. Both strategies return the next 20
                ordered records.
              </div>
            </section>
          )}
          <section className="panel">
            <div className="panel-heading">
              <h2>Aggregation evidence</h2>
              <span>Top 5 products by order revenue</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Orders</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {d.aggregation.map((r: any) => (
                    <tr key={r._id}>
                      <td className="mono">{r._id}</td>
                      <td>{fmt(r.orders)}</td>
                      <td>
                        $
                        {(r.revenueCents / 100).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
