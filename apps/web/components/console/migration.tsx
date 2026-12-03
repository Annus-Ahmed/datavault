"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import {
  ShieldCheck,
  ArrowDownToLine,
  Upload,
  Check,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  LockKeyhole,
  Loader2,
  Info,
} from "lucide-react";
import { Button } from "../../components/ui/button";

import { api, Badge, Heading } from "./common";

const importForm = z.object({
  model: z.enum(["customer", "product", "order"]),
  content: z.string().min(1, "Upload a file or paste CSV / JSON."),
  format: z.enum(["csv", "json"]),
});
export default function Migration({ readOnly }: { readOnly: boolean }) {
  const [step, setStep] = useState(1);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [report, setReport] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState("");
  const [job, setJob] = useState<any>(null);
  const cache = useQueryClient();
  const form = useForm<z.infer<typeof importForm>>({
    resolver: zodResolver(importForm),
    defaultValues: { model: "customer", content: "", format: "csv" },
  });
  const model = form.watch("model");
  const jobs = useQuery({
    queryKey: ["migration-jobs", job?._id],
    queryFn: () => api("/jobs"),
    enabled: !!job,
    refetchInterval: 2000,
  });
  const current = jobs.data?.find((j: any) => j._id === job?._id);
  const columns = report?.columns || [];
  const targetFields: Record<string, string[]> = {
    customer: ["id", "name", "email", "city"],
    product: ["id", "name", "priceCents"],
    order: ["id", "customerId", "productId", "quantity", "totalCents", "date"],
  };
  async function validate(next: number) {
    setBusy(true);
    try {
      const result = await api("/import/validate", {
        ...form.getValues(),
        mapping,
      });
      setReport(result);
      setStep(next);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function execute() {
    setBusy(true);
    try {
      const j = await api("/import", { ...form.getValues(), mapping });
      setJob(j);
      setStep(4);
      toast.success("Import queued for the worker");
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
        eyebrow="CONTROLLED DATA MOVEMENT"
        title="Migration studio"
        detail="From source file to trusted records, with validation at every step."
      >
        <a className="button outline" href={`/api/samples/${model}`}>
          <ArrowDownToLine size={16} />
          Download sample
        </a>
      </Heading>
      <div className="wizard-steps">
        {[
          "Source & destination",
          "Column mapping",
          "Validation review",
          "Import results",
        ].map((s, i) => (
          <div
            className={step === i + 1 ? "current" : step > i + 1 ? "done" : ""}
            key={s}
          >
            <span>{step > i + 1 ? <Check size={14} /> : i + 1}</span>
            {s}
          </div>
        ))}
      </div>
      {readOnly ? (
        <div className="notice">
          <LockKeyhole size={18} />
          Auditors can inspect records and reports. Start an operator or
          administrator demo to import data.
        </div>
      ) : (
        <section className="panel wizard-panel">
          {step === 1 ? (
            <form onSubmit={form.handleSubmit(() => validate(2))}>
              <h2>Choose your source</h2>
              <p>
                Import into the isolated Northstar Commerce dataset. CSV or JSON
                · 2 MB · 2,000 rows maximum.
              </p>
              <div className="form-row">
                <label>
                  Destination model
                  <select
                    {...form.register("model")}
                    onChange={(e) => {
                      form.setValue("model", e.target.value as any);
                      setMapping({});
                      setReport(null);
                    }}
                  >
                    <option value="customer">Customer</option>
                    <option value="product">Product</option>
                    <option value="order">Order</option>
                  </select>
                </label>
                <label>
                  File format
                  <select {...form.register("format")}>
                    <option value="csv">CSV</option>
                    <option value="json">JSON array</option>
                  </select>
                </label>
              </div>
              <label className="upload-box">
                <Upload size={28} />
                <b>{file || "Choose a migration file"}</b>
                <span>Upload CSV or JSON, or paste the source below</span>
                <input
                  aria-label="Upload migration file"
                  type="file"
                  accept=".csv,.json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 2000000) {
                      toast.error("File exceeds 2 MB");
                      return;
                    }
                    if (!/\.(csv|json)$/i.test(f.name)) {
                      toast.error("Choose CSV or JSON");
                      return;
                    }
                    setFile(f.name);
                    form.setValue(
                      "format",
                      f.name.endsWith(".json") ? "json" : "csv",
                    );
                    form.setValue("content", await f.text(), {
                      shouldValidate: true,
                    });
                  }}
                />
              </label>
              <label>
                Source content
                <textarea
                  {...form.register("content")}
                  rows={7}
                  placeholder="id,name,email,city…"
                />
              </label>
              {form.formState.errors.content && (
                <p className="text-danger">
                  {form.formState.errors.content.message}
                </p>
              )}
              <div className="wizard-footer">
                <span>
                  <LockKeyhole size={14} />
                  Your file never leaves this demo workspace
                </span>
                <Button type="submit" disabled={busy}>
                  {busy ? <Loader2 className="spin" size={15} /> : null}Preview
                  & map columns <ArrowRight size={15} />
                </Button>
              </div>
            </form>
          ) : step === 2 ? (
            <>
              <h2>Map your columns</h2>
              <p>
                Connect source columns to the predefined {model} model. Mapping
                is validated on the server.
              </p>
              <div className="mapping-table">
                <div className="mapping-head">
                  DESTINATION FIELD <span>SOURCE COLUMN</span>
                </div>
                {targetFields[model].map((f) => (
                  <label key={f} className="mapping-row">
                    <span className="mono">
                      {f} <em>required</em>
                    </span>
                    <ArrowRight size={15} />
                    <select
                      aria-label={`Map ${f}`}
                      value={mapping[f] || f}
                      onChange={(e) =>
                        setMapping({ ...mapping, [f]: e.target.value })
                      }
                    >
                      <option value="">Select a column</option>
                      {columns.map((c: string) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <h3>Source preview</h3>
              <div className="code-preview">
                <pre>{JSON.stringify(report.preview, null, 2)}</pre>
              </div>
              <div className="wizard-footer">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button disabled={busy} onClick={() => validate(3)}>
                  Validate records <ShieldCheck size={16} />
                </Button>
              </div>
            </>
          ) : step === 3 ? (
            <>
              <h2>Validation complete</h2>
              <p>
                Valid records can be imported while rejected rows remain
                available in the report.
              </p>
              <div className="validation-cards">
                <div>
                  <span>Source records</span>
                  <b>{report.total}</b>
                </div>
                <div className="valid">
                  <span>Ready to import</span>
                  <b>{report.accepted}</b>
                </div>
                <div className="invalid">
                  <span>Rejected records</span>
                  <b>{report.rejected}</b>
                </div>
                <div>
                  <span>Duplicates</span>
                  <b>{report.duplicates}</b>
                </div>
              </div>
              {report.errors.length ? (
                <>
                  <div className="notice warning">
                    <AlertTriangle size={18} />
                    Rejected records will be excluded. Correct the source file
                    and validate again to resolve them.
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Source row</th>
                          <th>Validation issues</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.errors.slice(0, 100).map((e: any) => (
                          <tr key={e.row}>
                            <td>{e.row}</td>
                            <td>{e.messages.join(" · ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(
                        new Blob([JSON.stringify(report.errors, null, 2)], {
                          type: "application/json",
                        }),
                      );
                      a.download = "validation-errors.json";
                      a.click();
                      URL.revokeObjectURL(a.href);
                    }}
                  >
                    <ArrowDownToLine size={15} />
                    Download error report
                  </Button>
                </>
              ) : (
                <div className="notice">
                  <CheckCircle2 size={18} />
                  All source records passed validation.
                </div>
              )}
              <div className="wizard-footer">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Correct source
                </Button>
                <Button disabled={busy || !report.accepted} onClick={execute}>
                  Import {report.accepted} valid records{" "}
                  <ArrowRight size={15} />
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="result-header">
                <span className="large-icon">
                  {current?.status === "completed" ? (
                    <CheckCircle2 />
                  ) : current?.status === "failed" ? (
                    <AlertTriangle />
                  ) : (
                    <Loader2 className="spin" />
                  )}
                </span>
                <h2>
                  {current?.status === "completed"
                    ? "Migration committed"
                    : current?.status === "failed"
                      ? "Migration failed"
                      : "Processing your migration"}
                </h2>
                <p>Progress reflects persisted worker state.</p>
              </div>
              <progress max={100} value={current?.progress || 0} />
              {current && (
                <div className="validation-cards">
                  <div>
                    <span>Status</span>
                    <Badge status={current.status} />
                  </div>
                  <div>
                    <span>Imported</span>
                    <b>{current.result?.accepted ?? "—"}</b>
                  </div>
                  <div>
                    <span>Rejected</span>
                    <b>{current.result?.rejected ?? "—"}</b>
                  </div>
                </div>
              )}
              {current?.error && (
                <div className="notice warning">{current.error}</div>
              )}
              <pre className="terminal">
                {current?.logs?.join("\n") || "Waiting for worker…"}
              </pre>
              <div className="wizard-footer">
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep(1);
                    setJob(null);
                  }}
                >
                  New migration
                </Button>
                {job && (
                  <a
                    className="button outline"
                    href={`/api/jobs/${job._id}/report`}
                  >
                    <ArrowDownToLine size={16} />
                    Download import report
                  </a>
                )}
              </div>
            </>
          )}
        </section>
      )}
      <div className="notice">
        <Info size={17} />
        <span>
          <b>Safe to repeat.</b> IDs and customer emails are checked against
          your current dataset. Duplicate records are rejected instead of being
          inserted again.
        </span>
      </div>
    </>
  );
}
