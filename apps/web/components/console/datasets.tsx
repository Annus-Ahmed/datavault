"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import {
  Database,
  ChevronRight,
  ChevronLeft,
  Search,
  Trash2,
  Pencil,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { api, fmt, Badge, Empty, Loading, Heading, QueryError } from "./common";

export default function Datasets({ readOnly }: { readOnly: boolean }) {
  const [model, setModel] = useState("customer");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("asc");
  const [edit, setEdit] = useState<any>(null);
  const [remove, setRemove] = useState<any>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["records", model, search, page, sort],
    queryFn: () =>
      api(
        `/records?model=${model}&search=${encodeURIComponent(search)}&page=${page}&sort=${sort}`,
      ),
  });
  async function save(deleting = false) {
    setBusy(true);
    try {
      await api(
        `/records/${(deleting ? remove : edit)._id}`,
        deleting ? {} : { name },
        deleting ? "DELETE" : "PATCH",
      );
      toast.success(deleting ? "Record deleted" : "Record updated");
      setEdit(null);
      setRemove(null);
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
        eyebrow="YOUR DATA ESTATE"
        title="Managed datasets"
        detail="Explore and safely modify fictional business records."
      />
      <div className="dataset-banner">
        <span className="large-icon">
          <Database />
        </span>
        <div>
          <h2>Northstar Commerce</h2>
          <p>Retail operations · MongoDB · Customer, product & order models</p>
        </div>
        <Badge status="healthy" />
      </div>
      <section className="panel">
        <div className="toolbar">
          <div className="tabs">
            {["customer", "product", "order"].map((m) => (
              <button
                key={m}
                className={model === m ? "selected" : ""}
                onClick={() => {
                  setModel(m);
                  setPage(1);
                }}
              >
                {m}s
              </button>
            ))}
          </div>
          <div className="filters">
            <label className="search">
              <Search size={16} />
              <input
                aria-label="Search records"
                placeholder="Search records…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <select
              aria-label="Sort records"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="asc">ID ascending</option>
              <option value="desc">ID descending</option>
            </select>
          </div>
        </div>
        {q.isPending ? (
          <Loading />
        ) : q.isError ? (
          <QueryError error={q.error} retry={() => q.refetch()} />
        ) : !q.data.records.length ? (
          <Empty
            title="No records found"
            detail="Try a different search or import a new sample."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {(model === "customer"
                    ? ["ID", "Name", "Email", "City"]
                    : model === "product"
                      ? ["ID", "Name", "Price"]
                      : [
                          "ID",
                          "Customer",
                          "Product",
                          "Quantity",
                          "Total",
                          "Date",
                        ]
                  ).map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  {!readOnly && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {q.data.records.map((r: any) => (
                  <tr key={r._id}>
                    {Object.entries(r.data).map(([k, v]) => (
                      <td className={k === "id" ? "mono" : ""} key={k}>
                        {k.toLowerCase().includes("cents")
                          ? `$${(Number(v) / 100).toFixed(2)}`
                          : String(v)}
                      </td>
                    ))}
                    {!readOnly && (
                      <td>
                        <div className="row-actions">
                          {model !== "order" && (
                            <button
                              title="Edit record"
                              className="icon-button"
                              onClick={() => {
                                setEdit(r);
                                setName(r.data.name);
                              }}
                            >
                              <Pencil size={15} />
                            </button>
                          )}
                          <button
                            title="Delete record"
                            className="icon-button"
                            onClick={() => setRemove(r)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <span>
            {fmt(q.data?.total)} records · Page {page} of {q.data?.pages || 1}
          </span>
          <div>
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft size={14} />
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= (q.data?.pages || 1)}
              onClick={() => setPage(page + 1)}
            >
              Next
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      </section>
      <Dialog
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title="Modify fictional record"
        description="Create a snapshot first to demonstrate recovering the original value."
      >
        <label>
          Name
          <input
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <Button disabled={busy || !name.trim()} onClick={() => save()}>
            Save changes
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={!!remove}
        onOpenChange={(o) => !o && setRemove(null)}
        title="Delete this record?"
        description="Referenced customers and products are protected. A saved snapshot can recover deleted records."
      >
        <p className="mono">{remove?.key}</p>
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setRemove(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => save(true)}
          >
            Delete record
          </Button>
        </div>
      </Dialog>
    </>
  );
}
