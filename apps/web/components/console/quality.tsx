"use client";

import { useQuery } from "@tanstack/react-query";

import { ShieldCheck } from "lucide-react";

import { api, fmt, Loading, Heading, QueryError } from "./common";

export default function Quality() {
  const q = useQuery({ queryKey: ["quality"], queryFn: () => api("/quality") });
  if (q.isPending) return <Loading />;
  if (q.isError)
    return <QueryError error={q.error} retry={() => q.refetch()} />;
  const d = q.data;
  const pct = (n: number, total: number) =>
    total ? Math.round((n / total) * 10000) / 100 : 100;
  const metrics = [
    {
      name: "Record completeness",
      value: pct(d.complete, d.total),
      formula: "Records with all required values ÷ total stored records.",
    },
    {
      name: "Uniqueness",
      value: pct(d.unique, d.total),
      formula: "Distinct model + business ID pairs ÷ total stored records.",
    },
    {
      name: "Value validity",
      value: pct(d.valid, d.total),
      formula:
        "Records passing email, monetary or date checks ÷ total stored records.",
    },
    {
      name: "Referential integrity",
      value: pct(d.references, d.orders),
      formula:
        "Orders referencing an existing customer and product ÷ total orders.",
    },
    {
      name: "Import rejection rate",
      value: d.imported ? pct(d.rejected, d.imported) : 0,
      formula:
        "Rejected rows ÷ source rows from completed imports. No imports means 0%.",
    },
    {
      name: "Source duplicate rate",
      value: d.imported ? pct(d.duplicates, d.imported) : 0,
      formula: "Duplicate rows rejected ÷ source rows from completed imports.",
    },
  ];
  return (
    <>
      <Heading
        eyebrow="TRUST, MEASURED"
        title="Data quality"
        detail={`Integrity checks across ${fmt(d.total)} stored business records.`}
      />
      <div className="quality-grid">
        {metrics.map((m, i) => (
          <section key={m.name} className="panel quality-card">
            <div className="metric-label">
              {m.name}
              <ShieldCheck size={18} />
            </div>
            <strong>{m.value}%</strong>
            <div className="quality-track">
              <span
                style={{
                  width: `${Math.max(1, m.value)}%`,
                  background: i > 3 && m.value > 0 ? "#f59e0b" : "#10b981",
                }}
              />
            </div>
            <p>{m.formula}</p>
          </section>
        ))}
      </div>
      <div className="notice">
        <ShieldCheck size={19} />
        <span>
          Invalid source rows are excluded before import. Correct them in
          Migration studio and revalidate. Stored records are protected by
          unique indexes, field validation and reference checks.
        </span>
      </div>
    </>
  );
}
