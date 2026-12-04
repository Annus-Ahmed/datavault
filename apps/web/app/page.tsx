"use client";
import { useState, useEffect } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { Toaster, toast } from "sonner";

import {
  Database,
  LayoutDashboard,
  ArrowRightLeft,
  ShieldCheck,
  HardDrive,
  Activity,
  FlaskConical,
  ScrollText,
  ChevronRight,
  ArrowUpRight,
  CheckCircle2,
  Menu,
  Sun,
  Moon,
  LogOut,
  RotateCcw,
  ArrowRight,
  LockKeyhole,
  Loader2,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
import { api } from "../components/console/common";
import Overview from "../components/console/overview";
import Datasets from "../components/console/datasets";
import Migration from "../components/console/migration";
import Quality from "../components/console/quality";
import Snapshots from "../components/console/snapshots";
import Performance from "../components/console/performance";
import Jobs from "../components/console/jobs";
import Audit from "../components/console/audit";
const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});
const nav = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Datasets", icon: Database },
  { name: "Migration studio", icon: ArrowRightLeft },
  { name: "Data quality", icon: ShieldCheck },
  { name: "Snapshots & recovery", icon: HardDrive },
  { name: "Performance lab", icon: FlaskConical },
  { name: "Job activity", icon: Activity },
  { name: "Audit trail", icon: ScrollText },
];
export default function Page() {
  return (
    <QueryClientProvider client={client}>
      <App />
      <Toaster richColors position="bottom-right" />
    </QueryClientProvider>
  );
}
function App() {
  const cache = useQueryClient();
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () => api("/session"),
    retry: false,
  });
  const [page, setPage] = useState("Overview");
  const [mobile, setMobile] = useState(false);
  const [dark, setDark] = useState(true);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState("admin");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const theme = localStorage.getItem("dv-theme") !== "light";
    setDark(theme);
    document.documentElement.dataset.theme = theme ? "dark" : "light";
  }, []);
  async function start() {
    setBusy(true);
    try {
      await api("/demo", { role });
      await cache.invalidateQueries();
      toast.success("Your isolated workspace is ready");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    setBusy(true);
    try {
      await api("/reset", {});
      await cache.invalidateQueries();
      toast.success("Dataset reset to 55,500 seed records");
      setConfirm(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const navigate = (name: string) => {
    setPage(name);
    setMobile(false);
  };
  if (session.isPending)
    return (
      <main className="initial">
        <Database size={32} />
        <p>Connecting to DataVault…</p>
      </main>
    );
  if (!session.data)
    return (
      <main className="welcome">
        <div className="welcome-brand">
          <Database /> DataVault<span>BY BIT-WOLF</span>
        </div>
        <div className="welcome-inner">
          <span className="eyebrow">DATABASE OPERATIONS PLATFORM</span>
          <h1>
            Your data.
            <br />
            Always recoverable.
          </h1>
          <p>
            Migrate with confidence. Validate every record. Recover what
            matters. Explore a working operations platform in your own private
            sandbox.
          </p>
          <div className="welcome-facts">
            <span>
              <CheckCircle2 />
              55,500 fictional records
            </span>
            <span>
              <ShieldCheck />
              Isolated for every visitor
            </span>
            <span>
              <HardDrive />
              Real snapshots & recovery
            </span>
          </div>
          <label htmlFor="role">Explore as</label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="admin">
              Database administrator — full demo access
            </option>
            <option value="operator">
              Data operator — imports and snapshots
            </option>
            <option value="auditor">
              Read-only auditor — inspect and verify
            </option>
          </select>
          <Button onClick={start} disabled={busy}>
            {busy ? (
              <Loader2 className="spin" size={17} />
            ) : (
              <ArrowRight size={17} />
            )}{" "}
            {busy ? "Preparing your workspace…" : "Try Live Demo"}
          </Button>
          <small>
            No registration · Expires in 24 hours · No external services
          </small>
        </div>
        <div className="welcome-art">
          <div className="orb">
            <Database size={80} />
          </div>
          <div className="art-tag one">
            <ShieldCheck />
            Integrity verified <span>SHA-256</span>
          </div>
          <div className="art-tag two">
            <CheckCircle2 />
            Recovery point secured
          </div>
          <div className="art-code">
            CUSTOMERS <b>5,000</b>
            <br />
            PRODUCTS <b>500</b>
            <br />
            ORDERS <b>50,000</b>
            <hr />
            WORKSPACE <em>ISOLATED</em>
          </div>
        </div>
        <footer>Demo Project — Developed by BIT-WOLF</footer>
      </main>
    );
  const readOnly = session.data.user.role === "auditor";
  const admin = session.data.user.role === "admin";
  return (
    <div className="shell">
      <aside
        className={mobile ? "sidebar open" : "sidebar"}
        aria-label="Workspace sidebar"
        tabIndex={0}
      >
        <a href="#" className="brand" onClick={() => navigate("Overview")}>
          <span className="brand-icon">
            <Database size={22} />
          </span>
          DataVault<span className="version">v1.0</span>
        </a>
        <div className="workspace">
          <span className="workspace-avatar">N</span>
          <div>
            <b>Northstar Commerce</b>
            <small>Demo workspace</small>
          </div>
          <LockKeyhole size={14} />
        </div>
        <span className="nav-label">WORKSPACE</span>
        <nav>
          {nav.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={page === name ? "active" : ""}
              onClick={() => navigate(name)}
            >
              <Icon size={18} />
              {name}
              {page === name && <span className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sandbox">
            <ShieldCheck size={19} />
            <b>Safe by design</b>
            <p>Your data stays in an isolated sandbox. Explore freely.</p>
            <span>24-hour workspace</span>
          </div>
          <div className="attribution">
            Demo Project — Developed by{" "}
            <b>
              BIT-WOLF <ArrowUpRight size={11} />
            </b>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          aria-label="Close navigation"
          className="mobile-shade"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobile(true)}
          >
            <Menu size={21} />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={14} />
            <b>{page}</b>
          </div>
          <div className="top-actions">
            <span className="demo-chip">
              <span className="dot" />
              LIVE DEMO
            </span>
            <button
              className="icon-button"
              aria-label="Toggle color theme"
              onClick={() => {
                setDark(!dark);
                document.documentElement.dataset.theme = dark
                  ? "light"
                  : "dark";
                localStorage.setItem("dv-theme", dark ? "light" : "dark");
              }}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <div className="user-chip">
              <span>JD</span>
              <div>
                <b>Jamie Dawson</b>
                <small>
                  {admin
                    ? "Administrator"
                    : readOnly
                      ? "Read-only auditor"
                      : "Data operator"}
                </small>
              </div>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={async () => {
                await api("/logout", {});
                cache.clear();
                await session.refetch();
              }}
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <div className="content">
          <div className="sandbox-banner">
            <ShieldCheck size={16} />
            <span>
              <b>Your sandbox is ready.</b> All operations use isolated
              fictional data. Nothing touches a production database.
            </span>
            {admin && (
              <button onClick={() => setConfirm(true)}>
                Reset demo <RotateCcw size={13} />
              </button>
            )}
          </div>
          {page === "Overview" ? (
            <Overview navigate={navigate} readOnly={readOnly} />
          ) : page === "Datasets" ? (
            <Datasets readOnly={readOnly} />
          ) : page === "Migration studio" ? (
            <Migration readOnly={readOnly} />
          ) : page === "Data quality" ? (
            <Quality />
          ) : page === "Snapshots & recovery" ? (
            <Snapshots readOnly={readOnly} admin={admin} />
          ) : page === "Performance lab" ? (
            <Performance readOnly={readOnly} />
          ) : page === "Job activity" ? (
            <Jobs readOnly={readOnly} />
          ) : (
            <Audit />
          )}
          <footer className="content-footer">
            <span>
              <span className="dot" />
              DataVault Operations Console
            </span>
            <span>
              Fictional data. Real capabilities.{" "}
              <span className="footer-divider">|</span> Built by BIT-WOLF
            </span>
          </footer>
        </div>
      </div>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Reset this demonstration?"
        description="Replace business records with the original 55,500 fictional records. Snapshots and audit history remain available."
      >
        <div className="dialog-actions">
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Keep exploring
          </Button>
          <Button variant="destructive" disabled={busy} onClick={reset}>
            Reset dataset
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
