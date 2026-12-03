"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { Search, Clock3 } from "lucide-react";
import { Button } from "../../components/ui/button";

import { api, Empty, Loading, Heading, QueryError } from "./common";
import { JobTable } from "./job-table";
export default function Jobs({ readOnly }: { readOnly: boolean }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api("/jobs"),
    refetchInterval: 2000,
  });
  const jobs =
    q.data?.filter(
      (j: any) =>
        (filter === "all" || j.status === filter) &&
        `${j.type} ${j._id}`.includes(search),
    ) || [];
  return (
    <>
      <Heading
        eyebrow="EVERY EXECUTION, ACCOUNTED FOR"
        title="Job activity"
        detail="Persistent jobs, committed results, and actionable failure details."
      />
      <section className="panel">
        <div className="toolbar">
          <label className="search">
            <Search size={16} />
            <input
              aria-label="Search jobs"
              placeholder="Search type or job ID…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <select
            aria-label="Filter job status"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
          >
            {[
              "all",
              "queued",
              "running",
              "completed",
              "failed",
              "cancelled",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <QueryError error={q.error} retry={() => q.refetch()} />
        ) : jobs.length ? (
          <JobTable
            jobs={jobs.slice((page - 1) * 10, page * 10)}
            readOnly={readOnly}
          />
        ) : (
          <Empty
            title="No matching jobs"
            detail="Create an import, snapshot or performance test to see execution history."
          />
        )}
        <div className="pagination">
          <span>{jobs.length} jobs · latest 100 retained in this view</span>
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
              disabled={page * 10 >= jobs.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </section>
      <div className="notice">
        <Clock3 size={18} />
        Queued jobs can be cancelled safely. Running transactions finish
        atomically. Failed jobs can be retried by authorized roles.
      </div>
    </>
  );
}
