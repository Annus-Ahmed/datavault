"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Search } from "lucide-react";
import { Button } from "../../components/ui/button";

import { api, time, Loading, Heading, QueryError } from "./common";

export default function Audit() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["audit"],
    queryFn: () => api("/audit"),
    refetchInterval: 5000,
  });
  const rows = q.data?.filter((r: any) => r.action.includes(search)) || [];
  return (
    <>
      <Heading
        eyebrow="TRACEABLE BY DESIGN"
        title="Audit trail"
        detail="An append-only record of actions within your isolated workspace."
      />
      <section className="panel">
        <div className="toolbar">
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Search audit events"
              placeholder="Filter action…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <span className="muted">Latest 200 events</span>
        </div>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <QueryError error={q.error} retry={() => q.refetch()} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice((page - 1) * 15, page * 15).map((r: any) => (
                  <tr key={r._id}>
                    <td>
                      <span className="audit-dot" />
                      {r.action}
                    </td>
                    <td>{time(r.createdAt)}</td>
                    <td className="mono">{r.user?.slice(-8) || "worker"}</td>
                    <td className="mono audit-detail">
                      {JSON.stringify(r.detail)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>{rows.length} events</span>
          <div>
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page * 15 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
