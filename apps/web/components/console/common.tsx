"use client";

import { CheckCircle2, AlertTriangle, Layers, Loader2 } from "lucide-react";
import { Button } from "../../components/ui/button";

export async function api(path: string, body?: unknown, method?: string) {
  const response = await fetch(`/api${path}`, {
    method: method || (body ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}
export const fmt = (n: number = 0) => new Intl.NumberFormat("en-US").format(n);
export const time = (s: string) =>
  new Date(s).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function Badge({ status }: { status: string }) {
  return (
    <span className={`badge ${status}`}>
      {status === "running" ? (
        <Loader2 size={12} className="spin" />
      ) : status === "completed" || status === "healthy" ? (
        <CheckCircle2 size={12} />
      ) : status === "failed" ? (
        <AlertTriangle size={12} />
      ) : (
        <span className="dot" />
      )}
      {status}
    </span>
  );
}
export function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <Layers size={30} />
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </div>
  );
}
export function Loading() {
  return (
    <div aria-label="Loading" className="skeleton-grid">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div key={n} className="skeleton" />
      ))}
    </div>
  );
}
export function Heading({
  eyebrow,
  title,
  detail,
  children,
}: {
  eyebrow: string;
  title: string;
  detail: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{detail}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function QueryError({
  error,
  retry,
}: {
  error: Error | null;
  retry: () => void;
}) {
  return (
    <div role="alert" className="error-box">
      <AlertTriangle size={20} />
      <span>{error?.message || "Could not load data"}</span>
      <Button variant="outline" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}
