import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FilePlus2,
  Filter,
  Flame,
  HardHat,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
  Zap,
} from "lucide-react";
const API = import.meta.env.VITE_API_URL || "http://localhost:8080/api";
const TYPES = {
  HOT_WORK: "Hot Work",
  CONFINED_SPACE: "Confined Space Entry",
  WORKING_AT_HEIGHT: "Working at Height",
  ELECTRICAL_LOTO: "Electrical / LOTO",
};
const STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "ACTIVE",
  "SUSPENDED",
  "CLOSED",
  "CLOSED_VERIFIED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
];
const badge = (s) => s?.replaceAll("_", " ");
const fmt = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";
function App() {
  const [token, setToken] = useState(localStorage.getItem("ptw_token") || "");
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("ptw_user") || "null"),
  );
  const [page, setPage] = useState("dashboard");
  const [permits, setPermits] = useState([]);
  const [meta, setMeta] = useState({ plants: [], areas: [], equipment: [] });
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState({
    status: "",
    type: "",
    areaId: "",
    minePending: false,
  });
  const [selected, setSelected] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [selectedPlantId, setSelectedPlantId] = useState(
    localStorage.getItem("ptw_plant") || "",
  );
  const [plantMenuOpen, setPlantMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [readNotifications, setReadNotifications] = useState(() =>
    JSON.parse(localStorage.getItem("ptw_read_notifications") || "[]"),
  );
  const [activityItems, setActivityItems] = useState([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const call = async (path, options = {}) => {
    const res = await fetch(`${API}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong");
    return data;
  };

  const refresh = async () => {
    if (!token) return false;

    setLoading(true);

    try {
      // STEP 1: Load plants before requesting permits
      const m = await call("/meta");
      setMeta(m);

      // STEP 2: Resolve the correct plant
      const savedPlantId = localStorage.getItem("ptw_plant");

      const savedPlantExists = m.plants?.some(
        (p) => String(p._id) === String(savedPlantId),
      );

      const chennaiPlant = m.plants?.find((p) =>
        p.name?.toLowerCase().includes("chennai"),
      );

      const firstPlant = m.plants?.[0];

      const plantId = savedPlantExists
        ? String(savedPlantId)
        : chennaiPlant
          ? String(chennaiPlant._id)
          : firstPlant
            ? String(firstPlant._id)
            : "";

      // STEP 3: Save and update selected plant
      if (plantId) {
        localStorage.setItem("ptw_plant", plantId);

        if (plantId !== selectedPlantId) {
          setSelectedPlantId(plantId);
        }
      }

      // STEP 4: Build filters only after plant is resolved
      const params = new URLSearchParams();

      Object.entries(filter).forEach(([k, v]) => {
        if (v !== "" && v !== false && v !== null && v !== undefined) {
          params.set(
            k === "minePending" ? "minePending" : k,
            v === true ? "true" : String(v),
          );
        }
      });

      if (query.trim()) {
        params.set("search", query.trim());
      }

      if (plantId) {
        params.set("plantId", plantId);
      }

      // STEP 5: Fetch plant-specific permits and stats
      const [p, statsData] = await Promise.all([
        call(`/permits?${params.toString()}`),
        call(`/permits/stats/summary${plantId ? `?plantId=${plantId}` : ""}`),
      ]);

      setPermits(p);
      setStats(statsData);

      // STEP 6: Refresh currently opened permit
      if (selected?.id) {
        try {
          const latest = await call(`/permits/${selected.id}`);
          setSelected(latest);
        } catch (detailError) {
          if (detailError.message === "Permit not found") {
            setSelected(null);
          } else {
            throw detailError;
          }
        }
      }

      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      refresh();
    }
  }, [token, filter, query, selectedPlantId]);
  useEffect(() => {
    let cancelled = false;
    if (page !== "activity" || !token) return () => {};
    const loadActivity = async () => {
      setActivityLoading(true);
      try {
        const details = await Promise.all(
          permits.map((p) => call(`/permits/${p.id}`)),
        );
        const items = details
          .flatMap((d) =>
            (d.auditLogs || []).map((a) => ({
              ...a,
              permitNumber: d.permitNumber,
              workDescription: d.workDescription,
              permitId: d.id,
            })),
          )
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        if (!cancelled) setActivityItems(items);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setActivityLoading(false);
      }
    };
    loadActivity();
    return () => {
      cancelled = true;
    };
  }, [page, permits, token]);
  useEffect(() => {
    if (success || error) {
      const t = setTimeout(() => {
        setSuccess("");
        setError("");
      }, 4200);
      return () => clearTimeout(t);
    }
  }, [success, error]);
  const login = async (e) => {
    e.preventDefault();

    if (loginLoading) return;

    setLoginLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);

    try {
      const d = await call("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: fd.get("email"),
          password: fd.get("password"),
        }),
      });

      localStorage.setItem("ptw_token", d.token);
      localStorage.setItem("ptw_user", JSON.stringify(d.user));

      setPage("dashboard");
      setSelected(null);
      setShowCreate(false);
      setFilter({
        status: "",
        type: "",
        areaId: "",
        from: "",
        to: "",
        minePending: false,
      });
      setQuery("");
      setPermits([]);
      setStats({});
      setMeta({ plants: [], areas: [], equipment: [] });
      setToken(d.token);
      setUser(d.user);
      setError("");
      setSuccess("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoginLoading(false);
    }
  };
  const logout = () => {
    localStorage.removeItem("ptw_token");
    localStorage.removeItem("ptw_user");
    setToken("");
    setUser(null);
    setPage("dashboard");
    setPermits([]);
    setStats({});
    setMeta({ plants: [], areas: [], equipment: [] });
    setSelected(null);
    setShowCreate(false);
    setMobileNav(false);
    setPlantMenuOpen(false);
    setNotificationOpen(false);
    setFilter({
      status: "",
      type: "",
      areaId: "",
      from: "",
      to: "",
      minePending: false,
    });
    setQuery("");
    setError("");
    setSuccess("");
  };
  const openPermit = async (id) => {
    try {
      const d = await call(`/permits/${id}`);
      setSelected(d);
      setPage("detail");
    } catch (e) {
      setError(e.message);
    }
  };
  const act = async (id, action, body = {}) => {
    try {
      await call(`/permits/${id}/action`, {
        method: "POST",
        body: JSON.stringify({ action, ...body }),
      });
      setSuccess("Permit updated successfully");
      await openPermit(id);
      await refresh();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };
  const decide = async (id, decision, role) => {
    const comments =
      decision === "REJECTED"
        ? prompt("Enter mandatory rejection reason:")
        : prompt("Add approval comment (optional):") || "";
    if (decision === "REJECTED" && !comments?.trim()) return;
    try {
      await call(`/permits/${id}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision, comments, role }),
      });
      setSuccess(`Permit ${decision.toLowerCase()}`);
      await openPermit(id);
      await refresh();
    } catch (e) {
      setError(e.message);
    }
  };
  const active = permits.filter((p) => p.status === "ACTIVE").length;
  const expiring = permits.filter(
    (p) =>
      p.status === "ACTIVE" &&
      new Date(p.plannedEnd) - Date.now() < 7200000 &&
      new Date(p.plannedEnd) > Date.now(),
  ).length;
  if (!token)
    return <Login onSubmit={login} error={error} loading={loginLoading} />;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <ShieldCheck size={22} />
          </div>
          <div>
            <b>opmaint</b>
            <span>OPERATIONS PLATFORM</span>
          </div>
          <button className="mobile-close" onClick={() => setMobileNav(false)}>
            <X />
          </button>
        </div>
        <div className="plant-picker-wrap">
          <button
            className="workspace"
            type="button"
            aria-expanded={plantMenuOpen}
            onClick={() => setPlantMenuOpen((v) => !v)}
          >
            <span className="plant-dot" />{" "}
            {(
              meta.plants.find((p) => String(p._id) === selectedPlantId)
                ?.name || "SELECT PLANT"
            ).toUpperCase()}{" "}
            <ChevronDown size={14} />
          </button>
          {plantMenuOpen && (
            <>
              <button
                className="click-away"
                aria-label="Close plant menu"
                onClick={() => setPlantMenuOpen(false)}
              />
              <div className="plant-menu">
                {meta.plants.map((plant) => (
                  <button
                    key={plant._id}
                    className={
                      String(plant._id) === selectedPlantId ? "active" : ""
                    }
                    onClick={() => {
                      setSelectedPlantId(String(plant._id));
                      localStorage.setItem("ptw_plant", String(plant._id));
                      setPlantMenuOpen(false);
                      setSelected(null);
                      setPage("dashboard");
                    }}
                  >
                    <span>{plant.name}</span>
                    <small>{plant.code || plant.location || "Plant"}</small>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="nav-label">WORKSPACE</div>
        <button
          className={`nav-item ${page === "dashboard" ? "selected" : ""}`}
          onClick={() => {
            setPage("dashboard");
            setSelected(null);
            setMobileNav(false);
          }}
        >
          <LayoutDashboard size={18} /> Overview
        </button>
        <button
          className={`nav-item ${page === "permits" ? "selected" : ""}`}
          onClick={() => {
            setFilter({
              status: "",
              type: "",
              areaId: "",
              from: "",
              to: "",
              minePending: false,
            });
            setQuery("");
            setPage("permits");
            setSelected(null);
            setMobileNav(false);
          }}
        >
          <ClipboardCheck size={18} /> All permits{" "}
          <span className="nav-count">{permits.length}</span>
        </button>
        <button
          className={`nav-item ${page === "permits" && filter.minePending ? "selected" : ""}`}
          onClick={() => {
            setFilter((f) => ({
              ...f,
              minePending: true,
              status: "PENDING_APPROVAL",
            }));
            setQuery("");
            setPage("permits");
            setSelected(null);
            setMobileNav(false);
          }}
        >
          <Shield size={18} /> My approvals
        </button>
        <div className="nav-label space-top">MANAGEMENT</div>
        <button
          className={`nav-item ${page === "activity" ? "selected" : ""}`}
          onClick={() => {
            setFilter({
              status: "",
              type: "",
              areaId: "",
              from: "",
              to: "",
              minePending: false,
            });
            setQuery("");
            setPage("activity");
            setSelected(null);
            setMobileNav(false);
          }}
        >
          <Activity size={18} /> Work activity
        </button>
        {user.role === "ADMIN" && (
          <button className="nav-item" onClick={() => setPage("admin")}>
            <Users size={18} /> Administration
          </button>
        )}
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <Shield size={17} />
            </div>
            <b>Safety first</b>
            <p>Every permit is a commitment to a safe workplace.</p>
          </div>
          <div className="profile">
            <div className="avatar">
              {user.name
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("")}
            </div>
            <div className="profile-info">
              <b>{user.name}</b>
              <span>{badge(user.role)}</span>
            </div>
            <button title="Sign out" onClick={logout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileNav(true)}>
            <Menu />
          </button>
          <div className="crumb">
            Operations <ChevronRight size={14} />{" "}
            <b>
              {page === "dashboard"
                ? "Overview"
                : page === "detail"
                  ? "Permit details"
                  : page === "admin"
                    ? "Administration"
                    : page === "activity"
                      ? "Work activity"
                      : "Permits"}
            </b>
          </div>
          <div className="top-actions">
            <div className="system-status">
              <i /> All systems operational
            </div>
            <button
              className="icon-button"
              title={loading ? "Refreshing…" : "Refresh data"}
              aria-label="Refresh data"
              onClick={refresh}
              disabled={loading}
            >
              <RefreshCw
                size={17}
                className={loading ? "refresh-spinning" : ""}
              />
            </button>
            <div className="notification-wrap">
              <button
                className="icon-button notification"
                title="Notifications"
                aria-label="Notifications"
                aria-expanded={notificationOpen}
                onClick={() => setNotificationOpen((v) => !v)}
              >
                <Bell size={17} />
                {notificationsFor(permits, user).filter(
                  (n) => !readNotifications.includes(n.id),
                ).length > 0 && <i />}
              </button>
              {notificationOpen && (
                <>
                  <button
                    className="click-away notification-away"
                    aria-label="Close notifications"
                    onClick={() => setNotificationOpen(false)}
                  />
                  <div className="notification-panel">
                    <div className="notification-head">
                      <div>
                        <b>Notifications</b>
                        <small>
                          {
                            notificationsFor(permits, user).filter(
                              (n) => !readNotifications.includes(n.id),
                            ).length
                          }{" "}
                          unread
                        </small>
                      </div>
                      <button
                        onClick={() => {
                          const ids = notificationsFor(permits, user).map(
                            (n) => n.id,
                          );
                          const next = [
                            ...new Set([...readNotifications, ...ids]),
                          ];
                          setReadNotifications(next);
                          localStorage.setItem(
                            "ptw_read_notifications",
                            JSON.stringify(next),
                          );
                        }}
                      >
                        Mark all read
                      </button>
                    </div>
                    {notificationsFor(permits, user).length ? (
                      notificationsFor(permits, user).map((n) => (
                        <button
                          key={n.id}
                          className={`notification-item ${readNotifications.includes(n.id) ? "read" : ""}`}
                          onClick={() => {
                            setNotificationOpen(false);
                            const next = [
                              ...new Set([...readNotifications, n.id]),
                            ];
                            setReadNotifications(next);
                            localStorage.setItem(
                              "ptw_read_notifications",
                              JSON.stringify(next),
                            );
                            openPermit(n.permit.id);
                          }}
                        >
                          <span className={`notification-icon ${n.kind}`}>
                            <Bell size={15} />
                          </span>
                          <span>
                            <b>{n.title}</b>
                            <small>{n.message}</small>
                            <em>{fmt(n.date)}</em>
                          </span>
                          {!readNotifications.includes(n.id) && <i />}
                        </button>
                      ))
                    ) : (
                      <div className="notification-empty">
                        You're all caught up.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="top-avatar">{user.name[0]}</div>
          </div>
        </header>
        {error && (
          <div className="toast error">
            <AlertTriangle size={17} />
            {error}
            <button onClick={() => setError("")}>
              <X size={15} />
            </button>
          </div>
        )}
        {success && (
          <div className="toast">
            <CheckCircle2 size={17} />
            {success}
            <button onClick={() => setSuccess("")}>
              <X size={15} />
            </button>
          </div>
        )}
        {page === "dashboard" && (
          <Dashboard
            canCreate={["REQUESTER", "ADMIN"].includes(user.role)}
            plantName={
              meta.plants.find((p) => String(p._id) === selectedPlantId)
                ?.name || "Plant"
            }
            permits={permits}
            stats={stats}
            expiring={expiring}
            active={active}
            loading={loading}
            setPage={setPage}
            setShowCreate={setShowCreate}
            openPermit={openPermit}
            filter={filter}
            setFilter={setFilter}
            meta={meta}
            query={query}
            setQuery={setQuery}
          />
        )}
        {page === "permits" && (
          <PermitList
            canCreate={["REQUESTER", "ADMIN"].includes(user.role)}
            permits={permits}
            loading={loading}
            filter={filter}
            setFilter={setFilter}
            meta={meta}
            query={query}
            setQuery={setQuery}
            openPermit={openPermit}
            setShowCreate={setShowCreate}
          />
        )}
        {page === "detail" && selected && (
          <Detail
            permit={selected}
            user={user}
            onBack={() => setPage("permits")}
            act={act}
            decide={decide}
            refresh={async () => {
              await openPermit(selected.id);
              await refresh();
            }}
            call={call}
            setError={setError}
            setSuccess={setSuccess}
          />
        )}
        {page === "admin" && (
          <Admin
            meta={meta}
            call={call}
            refresh={refresh}
            setError={setError}
            setSuccess={setSuccess}
          />
        )}
        {page === "activity" && (
          <WorkActivity
            items={activityItems}
            loading={activityLoading}
            onRefresh={refresh}
            openPermit={openPermit}
          />
        )}
      </main>
      {showCreate && ["REQUESTER", "ADMIN"].includes(user.role) && (
        <CreatePermit
          meta={meta}
          call={call}
          onClose={() => setShowCreate(false)}
          onCreated={async (result) => {
            setShowCreate(false);
            const p = result.permit || result;
            setSuccess(
              result.conflicts?.length
                ? `Created. Safety conflict warning: overlaps ${result.conflicts.map((c) => c.permitNumber).join(", ")}`
                : "Draft permit created",
            );
            await refresh();
            await openPermit(p.id || p._id);
          }}
          setError={setError}
        />
      )}
    </div>
  );
}
function WorkActivity({ items, loading, onRefresh, openPermit }) {
  return (
    <div className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MANAGEMENT / ACTIVITY LOG</div>
          <h1>Work activity</h1>
          <p>
            Recent permit actions and workflow events across your accessible
            permits.
          </p>
        </div>
        <button className="primary" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} className={loading ? "refresh-spinning" : ""} />{" "}
          Refresh
        </button>
      </div>
      <div className="panel detail-card">
        <div className="panel-head">
          <div>
            <h3>Recent activity</h3>
            <span>Latest recorded permit events</span>
          </div>
          <span className="audit-count">{items.length} EVENTS</span>
        </div>
        {loading ? (
          <div className="muted-empty">Loading activity…</div>
        ) : items.length ? (
          <div className="timeline">
            {items.map((a, i) => (
              <button
                type="button"
                className="timeline-item activity-entry"
                key={a._id || i}
                onClick={() => openPermit(a.permitId)}
              >
                <div className="timeline-dot" />
                <div className="timeline-content">
                  <div>
                    <b>{String(a.action || "ACTIVITY").replaceAll("_", " ")}</b>
                    <small>{fmt(a.createdAt)}</small>
                  </div>
                  <p>
                    {a.permitNumber} · {a.workDescription}
                  </p>
                  <p>
                    {a.actor?.name || "System"} · {a.actor?.role || "SYSTEM"}
                    {a.comment ? ` — ${a.comment}` : ""}
                  </p>
                  <span className="transition-text">
                    {a.fromValue || "New"} → {a.toValue || "—"}
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="muted-empty">
            No activity found for the selected plant.
          </div>
        )}
      </div>
    </div>
  );
}
function notificationsFor(permits, user) {
  if (!user) return [];
  const items = [];
  const now = Date.now();
  for (const p of permits) {
    if (
      p.status === "PENDING_APPROVAL" &&
      p.requesterId !== user.id &&
      ((user.role === "AREA_OWNER" &&
        user.assignedAreaIds?.includes(p.areaId)) ||
        user.role === "SAFETY_OFFICER" ||
        user.role === "ADMIN")
    )
      items.push({
        id: `approval-${p.id}`,
        kind: "approval",
        title: "Approval required",
        message: `${p.permitNumber} is awaiting your review.`,
        permit: p,
        date: p.submittedAt || p.updatedAt || p.createdAt,
      });
    if (
      p.status === "ACTIVE" &&
      new Date(p.plannedEnd).getTime() > now &&
      new Date(p.plannedEnd).getTime() - now < 2 * 60 * 60 * 1000
    )
      items.push({
        id: `expiry-${p.id}`,
        kind: "expiry",
        title: "Permit expiring soon",
        message: `${p.permitNumber} expires at ${fmt(p.plannedEnd)}.`,
        permit: p,
        date: p.plannedEnd,
      });
    if (
      [
        "REJECTED",
        "SUSPENDED",
        "APPROVED",
        "CLOSED",
        "CLOSED_VERIFIED",
        "EXPIRED",
      ].includes(p.status) &&
      new Date(p.updatedAt || p.createdAt).getTime() > now - 24 * 60 * 60 * 1000
    )
      items.push({
        id: `status-${p.id}-${p.status}`,
        kind: "status",
        title: `Permit ${badge(p.status).toLowerCase()}`,
        message: `${p.permitNumber} — ${p.workDescription}`,
        permit: p,
        date: p.updatedAt || p.createdAt,
      });
  }
  return items.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 15);
}
function Login({ onSubmit, error, loading }) {
  return (
    <div className="login-page">
      <div className="login-visual">
        <div className="brand login-brand">
          <div className="brand-mark">
            <ShieldCheck size={22} />
          </div>
          <div>
            <b>opmaint</b>
            <span>OPERATIONS PLATFORM</span>
          </div>
        </div>
        <div className="login-message">
          <div className="eyebrow">
            <span /> PERMIT TO WORK MANAGEMENT
          </div>
          <h1>
            Control risk.
            <br />
            Authorize work.
            <br />
            <em>Protect people.</em>
          </h1>
          <p>
            Plan, review and track high-risk work through a clear authorization
            workflow. Keep every approval, safety check and operational decision
            accountable.
          </p>
          <div className="visual-stats">
            <div>
              <b>04</b>
              <span>Permit categories</span>
            </div>
            <div>
              <b>04</b>
              <span>Role-based access</span>
            </div>
            <div>
              <b>24/7</b>
              <span>Safety oversight</span>
            </div>
          </div>
        </div>
        <div className="login-foot">OPMAINT · INDUSTRIAL OPERATIONS</div>
      </div>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={onSubmit}>
          <div className="mobile-login-brand">
            <div className="brand-mark">
              <ShieldCheck />
            </div>
            <b>opmaint</b>
          </div>
          <div className="eyebrow dark">WELCOME BACK</div>
          <h2>Access your operations workspace</h2>
          <p className="muted">
            Sign in with your assigned work account to manage permits and safety
            approvals.
          </p>
          {error && <div className="form-error">{error}</div>}
          <label>
            Work email
            <input
              name="email"
              type="email"
              placeholder="name@company.com"
              required
              defaultValue="requester@opmaint.demo"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              placeholder="Enter your password"
              required
            />
          </label>
          <button className="primary full" type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
            {!loading && <ChevronRight size={17} />}
          </button>
          <div className="demo-note">
            <ShieldCheck size={16} />
            <span>
              DEMO WORKSPACE · Use a seeded account
              <br />
              <b>Demo password: Opmaint@2026</b>
            </span>
          </div>
          <div className="login-copyright">
            © 2026 OPmaint. Built for safer operations.
          </div>
        </form>
      </div>
    </div>
  );
}
function Dashboard({
  canCreate,
  plantName,
  permits,
  stats,
  expiring,
  active,
  loading,
  setPage,
  setShowCreate,
  openPermit,
  filter,
  setFilter,
  meta,
  query,
  setQuery,
}) {
  const openCount = [
    "DRAFT",
    "PENDING_APPROVAL",
    "APPROVED",
    "ACTIVE",
    "SUSPENDED",
  ].reduce((n, k) => n + (stats.byStatus?.[k] || 0), 0);
  const closedCount =
    (stats.byStatus?.CLOSED || 0) + (stats.byStatus?.CLOSED_VERIFIED || 0);
  const cards = [
    [
      "Total permits",
      stats.total ?? permits.length,
      "All work authorizations",
      ClipboardCheck,
      "ALL",
    ],
    [
      "Open permits",
      openCount,
      "Draft, pending, approved or active",
      Activity,
      "OPEN",
    ],
    [
      "Closed permits",
      closedCount,
      "Closed and safety-verified",
      CheckCircle2,
      "CLOSED",
    ],
    [
      "Awaiting approval",
      stats.byStatus?.PENDING_APPROVAL || 0,
      "Needs your attention",
      Clock3,
      "PENDING_APPROVAL",
    ],
    [
      "Active now",
      stats.byStatus?.ACTIVE || 0,
      "Work in progress",
      ShieldCheck,
      "ACTIVE",
    ],
    [
      "Expiring soon",
      stats.expiringSoon || 0,
      "Within the next 2 hours",
      AlertTriangle,
      "ACTIVE",
    ],
  ];
  return (
    <div className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {new Date()
              .toLocaleDateString("en-IN", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric",
              })
              .toUpperCase()}{" "}
            · {plantName.toUpperCase()}
          </div>
          <h1>
            Good evening, team <span>✦</span>
          </h1>
          <p>Here's what's happening across your work permits today.</p>
        </div>
        {canCreate && (
          <button className="primary" onClick={() => setShowCreate(true)}>
            <Plus size={18} /> Create permit
          </button>
        )}
      </div>
      <div className="stat-grid">
        {cards.map(([title, value, sub, Icon, target], i) => (
          <button
            type="button"
            className={`stat-card stat-${i} stat-clickable`}
            key={title}
            onClick={() => {
              setQuery("");
              setFilter((f) =>
                target === "ALL"
                  ? {
                      status: "",
                      type: "",
                      areaId: "",
                      from: "",
                      to: "",
                      minePending: false,
                    }
                  : { ...f, status: target, minePending: false },
              );
              setPage("permits");
            }}
            aria-label={target ? `View ${title.toLowerCase()}` : title}
          >
            <div className="stat-top">
              <span>{title}</span>
              <div className="stat-icon">
                <Icon size={18} />
              </div>
            </div>
            <div className="stat-number">{value ?? 0}</div>
            <div className="stat-sub">
              {i === 1 ? (
                <span className="green-dot" />
              ) : i === 3 ? (
                <span className="amber-dot" />
              ) : null}
              {sub}
            </div>
          </button>
        ))}
      </div>
      <div className="section-row">
        <div>
          <h2>Permit activity</h2>
          <p>Monitor authorizations and operational risk at a glance.</p>
        </div>
        <button className="text-button" onClick={() => setPage("permits")}>
          View all permits <ChevronRight size={16} />
        </button>
      </div>
      <div className="dashboard-grid">
        <div className="panel permits-panel">
          <div className="panel-head">
            <div>
              <h3>Recent permits</h3>
              <span>Latest work authorizations</span>
            </div>
            <button className="icon-button" onClick={() => setPage("permits")}>
              <MoreHorizontal />
            </button>
          </div>
          <div className="filter-strip">
            <div className="search-box">
              <Search size={16} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search permits..."
              />
            </div>
            <select
              value={filter.status}
              onChange={(e) =>
                setFilter((f) => ({ ...f, status: e.target.value }))
              }
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open permits</option>
              <option value="CLOSED">Closed permits</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PERMIT</th>
                  <th>TYPE</th>
                  <th>AREA / EQUIPMENT</th>
                  <th>STATUS</th>
                  <th>VALID UNTIL</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {permits.slice(0, 6).map((p) => (
                  <tr key={p.id} onClick={() => openPermit(p.id)}>
                    <td>
                      <b className="permit-no">{p.permitNumber}</b>
                      <small>{p.contractorTeam}</small>
                    </td>
                    <td>
                      <TypeLabel type={p.type} />
                    </td>
                    <td>
                      <b>{p.area?.name || "Plant area"}</b>
                      <small>{p.equipment?.tag || "Equipment"}</small>
                    </td>
                    <td>
                      <Status status={p.status} />
                    </td>
                    <td className="date-cell">{fmt(p.plannedEnd)}</td>
                    <td>
                      <ChevronRight size={16} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!permits.length && <Empty text="No permits match your filters." />}
          </div>
          <button className="table-footer" onClick={() => setPage("permits")}>
            Open permit register <ArrowUpRight size={15} />
          </button>
        </div>
        <div className="right-column">
          <div className="safety-alert">
            <div className="alert-head">
              <div className="alert-symbol">
                <AlertTriangle size={19} />
              </div>
              <span>SAFETY WATCH</span>
              <i />
            </div>
            <h3>{expiring} permits expiring soon</h3>
            <p>
              Permits with less than 2 hours remaining need attention. Verify
              work is complete or stop work before expiry.
            </p>
            <button
              onClick={() => {
                setFilter((f) => ({ ...f, status: "ACTIVE" }));
                setPage("permits");
              }}
            >
              Review active permits <ChevronRight size={15} />
            </button>
          </div>
          <div className="panel breakdown">
            <div className="panel-head">
              <div>
                <h3>Permit status</h3>
                <span>Current distribution</span>
              </div>
              <SlidersHorizontal size={17} />
            </div>
            {[
              ["Active", "ACTIVE"],
              ["Pending approval", "PENDING_APPROVAL"],
              ["Approved", "APPROVED"],
              ["Draft", "DRAFT"],
              ["Closed", "CLOSED"],
            ].map(([label, key]) => {
              const n =
                key === "CLOSED"
                  ? (stats.byStatus?.CLOSED || 0) +
                    (stats.byStatus?.CLOSED_VERIFIED || 0)
                  : stats.byStatus?.[key] || 0;
              const total = Math.max(stats.total || 1, 1);
              return (
                <div className="bar-row" key={key}>
                  <div>
                    <span>{label}</span>
                    <b>{n}</b>
                  </div>
                  <div className="bar">
                    <i
                      style={{ width: `${Math.min((n / total) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="bottom-note">
        <ShieldCheck size={17} />
        <span>
          <b>Safety is a shared responsibility.</b> All permit actions are
          recorded in an immutable audit trail.
        </span>
        <span className="secure-label">SECURE · AUDIT READY</span>
      </div>
    </div>
  );
}
function PermitList({
  canCreate,
  permits,
  loading,
  filter,
  setFilter,
  meta,
  query,
  setQuery,
  openPermit,
  setShowCreate,
}) {
  return (
    <div className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">WORKSPACE / REGISTER</div>
          <h1>Permit register</h1>
          <p>
            Search, filter and review work authorizations across your plant.
          </p>
        </div>
        {canCreate && (
          <button className="primary" onClick={() => setShowCreate(true)}>
            <Plus size={18} /> New permit
          </button>
        )}
      </div>
      <div className="panel register-panel">
        <div className="register-toolbar">
          <div className="search-box large">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search permit number, work or contractor"
            />
          </div>
          <select
            value={filter.status}
            onChange={(e) =>
              setFilter((f) => ({ ...f, status: e.target.value }))
            }
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open permits</option>
            <option value="CLOSED">Closed permits</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            value={filter.type}
            onChange={(e) => setFilter((f) => ({ ...f, type: e.target.value }))}
          >
            <option value="">All types</option>
            {Object.entries(TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={filter.areaId}
            onChange={(e) =>
              setFilter((f) => ({ ...f, areaId: e.target.value }))
            }
          >
            <option value="">All areas</option>
            {meta.areas.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </select>
          <input
            className="date-filter"
            type="date"
            aria-label="From date"
            value={filter.from || ""}
            onChange={(e) => setFilter((f) => ({ ...f, from: e.target.value }))}
          />
          <input
            className="date-filter"
            type="date"
            aria-label="To date"
            value={filter.to || ""}
            onChange={(e) => setFilter((f) => ({ ...f, to: e.target.value }))}
          />
          <button
            className={`filter-button ${filter.minePending ? "active" : ""}`}
            onClick={() =>
              setFilter((f) => ({
                ...f,
                minePending: !f.minePending,
                status: !f.minePending ? "PENDING_APPROVAL" : "",
              }))
            }
          >
            <Filter size={16} /> My approvals
          </button>
        </div>
        <div className="table-wrap">
          <table className="wide-table">
            <thead>
              <tr>
                <th>PERMIT NUMBER</th>
                <th>WORK DESCRIPTION</th>
                <th>TYPE</th>
                <th>AREA</th>
                <th>REQUESTED BY</th>
                <th>VALIDITY</th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {permits.map((p) => (
                <tr key={p.id} onClick={() => openPermit(p.id)}>
                  <td>
                    <b className="permit-no">{p.permitNumber}</b>
                    <small>{fmt(p.createdAt)}</small>
                  </td>
                  <td className="work-cell">
                    {p.workDescription}
                    <small>{p.contractorTeam}</small>
                  </td>
                  <td>
                    <TypeLabel type={p.type} />
                  </td>
                  <td>
                    {p.area?.name || "—"}
                    <small>{p.equipment?.tag}</small>
                  </td>
                  <td>{p.requester?.name || "—"}</td>
                  <td>
                    {fmt(p.plannedStart)}
                    <small>to {fmt(p.plannedEnd)}</small>
                  </td>
                  <td>
                    <Status status={p.status} />
                  </td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="loading-row">Loading permits…</div>}
          {!loading && !permits.length && (
            <Empty text="No permits found. Try changing the filters." />
          )}
        </div>
        <div className="register-foot">
          Showing <b>{permits.length}</b> permits{" "}
          <span>All timestamps are local plant time.</span>
        </div>
      </div>
    </div>
  );
}
function TypeLabel({ type }) {
  const I =
    type === "HOT_WORK"
      ? Flame
      : type === "CONFINED_SPACE"
        ? Shield
        : type === "WORKING_AT_HEIGHT"
          ? HardHat
          : Zap;
  return (
    <span className="type-label">
      <I size={15} />
      {TYPES[type] || type}
    </span>
  );
}
function Status({ status }) {
  return (
    <span className={`status status-${status?.toLowerCase()}`}>
      {status === "ACTIVE" && <i />}
      {badge(status)}
    </span>
  );
}
function Empty({ text }) {
  return (
    <div className="empty">
      <ClipboardCheck size={28} />
      <p>{text}</p>
    </div>
  );
}
function Detail({
  permit: p,
  user,
  onBack,
  act,
  decide,
  refresh,
  call,
  setError,
  setSuccess,
}) {
  const [reason, setReason] = useState("");
  const [workNote, setWorkNote] = useState("");
  const [workLog, setWorkLog] = useState("");
  const [showLog, setShowLog] = useState(false);
  const isOwner = p.requesterId === user.id;
  const areaApproved = p.approvals?.some(
    (a) => a.role === "AREA_OWNER" && a.decision === "APPROVED",
  );
  const safetyApproved = p.approvals?.some(
    (a) => a.role === "SAFETY_OFFICER" && a.decision === "APPROVED",
  );
  const isArea =
    user.role === "AREA_OWNER" && user.assignedAreaIds.includes(p.areaId);
  const isSafety = ["SAFETY_OFFICER", "ADMIN"].includes(user.role);
  const canApprove =
    p.status === "PENDING_APPROVAL" &&
    p.requesterId !== user.id &&
    ((isArea && !areaApproved) ||
      ((user.role === "SAFETY_OFFICER" || user.role === "ADMIN") &&
        areaApproved &&
        !safetyApproved));
  const canActivate =
    (isOwner || user.role === "ADMIN") && p.status === "APPROVED";
  const canClose = (isOwner || user.role === "ADMIN") && p.status === "ACTIVE";
  const canSuspend = isSafety && p.status === "ACTIVE";
  const canResume = isSafety && p.status === "SUSPENDED";
  const detailRows = Object.entries(p.typeDetails || {})
    .filter(
      ([k, v]) =>
        !["entryExitLog"].includes(k) &&
        v !== "" &&
        v !== null &&
        v !== undefined,
    )
    .map(([k, v]) => [
      k.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()),
      Array.isArray(v)
        ? v.join(", ")
        : typeof v === "boolean"
          ? v
            ? "Yes"
            : "No"
          : String(v),
    ]);
  const addLog = async () => {
    try {
      await call(`/permits/${p.id}/work-logs`, {
        method: "POST",
        body: JSON.stringify({ description: workLog }),
      });
      setWorkLog("");
      setShowLog(false);
      setSuccess("Work log added");
      refresh();
    } catch (e) {
      setError(e.message);
    }
  };
  return (
    <div className="content detail-content">
      <button className="back-link" onClick={onBack}>
        ← Back to permits
      </button>
      <div className="detail-heading">
        <div>
          <div className="eyebrow">PERMIT REGISTER / {p.permitNumber}</div>
          <div className="detail-title">
            <h1>{p.workDescription}</h1>
            <Status status={p.status} />
          </div>
          <p>
            {p.permitNumber} <span>·</span> Created {fmt(p.createdAt)}{" "}
            <span>·</span> Requested by {p.requester?.name}
          </p>
        </div>
        <button className="outline-button" onClick={refresh}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>
      <div className="detail-layout">
        <div className="detail-main">
          <div className="panel detail-card">
            <div className="panel-head">
              <div>
                <h3>Work authorization</h3>
                <span>Core permit information</span>
              </div>
              <TypeLabel type={p.type} />
            </div>
            <div className="detail-grid">
              <Info label="Contractor / team" value={p.contractorTeam} />
              <Info label="Plant" value={p.plant?.name} />
              <Info label="Area" value={p.area?.name} />
              <Info
                label="Equipment"
                value={`${p.equipment?.name || ""} · ${p.equipment?.tag || ""}`}
              />
              <Info label="Planned start" value={fmt(p.plannedStart)} />
              <Info label="Planned end" value={fmt(p.plannedEnd)} />
            </div>
            <div className="detail-description">
              <label>WORK DESCRIPTION</label>
              <p>{p.workDescription}</p>
            </div>
            <div className="detail-grid triple">
              <Info label="Hazards identified" value={p.hazards?.join(", ")} />
              <Info label="Required PPE" value={p.requiredPpe?.join(", ")} />
              <Info
                label="Safety precautions"
                value={p.safetyPrecautions?.join(", ")}
              />
            </div>
          </div>
          <div className="panel detail-card">
            <div className="panel-head">
              <div>
                <h3>Permit-specific safety checks</h3>
                <span>{TYPES[p.type]}</span>
              </div>
              <ShieldCheck size={20} />
            </div>
            <div className="detail-grid">
              {detailRows.map(([k, v]) => (
                <Info key={k} label={k} value={v} />
              ))}
            </div>
            {p.type === "CONFINED_SPACE" &&
              p.typeDetails?.entryExitLog?.length > 0 && (
                <div className="detail-description">
                  <label>ENTRY / EXIT LOG</label>
                  {p.typeDetails.entryExitLog.map((x, i) => (
                    <p key={i}>{JSON.stringify(x)}</p>
                  ))}
                </div>
              )}
          </div>
          <div className="panel detail-card">
            <div className="panel-head">
              <div>
                <h3>Work log</h3>
                <span>Entries are only permitted while work is active</span>
              </div>
              {p.status === "ACTIVE" && (
                <button
                  className="small-primary"
                  onClick={() => setShowLog(!showLog)}
                >
                  <Plus size={15} /> Add entry
                </button>
              )}
            </div>
            {showLog && (
              <div className="inline-form">
                <textarea
                  value={workLog}
                  onChange={(e) => setWorkLog(e.target.value)}
                  placeholder="Describe work completed, observations or handover..."
                />
                <button className="primary" onClick={addLog}>
                  Save work log
                </button>
              </div>
            )}
            {p.workLogs?.length ? (
              p.workLogs.map((w) => (
                <div className="worklog-row" key={w._id}>
                  <div className="timeline-dot" />
                  <div>
                    <b>{w.userId?.name || "Team member"}</b>
                    <small>{fmt(w.createdAt)}</small>
                    <p>{w.description}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="muted-empty">No work log entries yet.</div>
            )}
          </div>
          <div className="panel detail-card">
            <div className="panel-head">
              <div>
                <h3>Audit trail</h3>
                <span>Immutable record of permit actions</span>
              </div>
              <span className="audit-count">
                {p.auditLogs?.length || 0} EVENTS
              </span>
            </div>
            <div className="timeline">
              {p.auditLogs?.map((a, i) => (
                <div className="timeline-item" key={a._id || i}>
                  <div className="timeline-dot" />
                  <div className="timeline-content">
                    <div>
                      <b>{a.action?.replaceAll("_", " ")}</b>
                      <small>{fmt(a.createdAt)}</small>
                    </div>
                    <p>
                      {a.actor?.name || "System"} · {a.actor?.role || "SYSTEM"}
                      {a.comment ? ` — ${a.comment}` : ""}
                    </p>
                    {a.fromValue !== undefined && (
                      <span className="transition-text">
                        {a.fromValue || "New"} → {a.toValue || "—"}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="detail-side">
          <div className="panel action-card">
            <h3>Available actions</h3>
            <p>
              Actions are based on your role and the permit's current state.
            </p>
            {canApprove && (
              <>
                <button
                  className="primary full"
                  onClick={() =>
                    decide(
                      p.id,
                      "APPROVED",
                      user.role === "ADMIN"
                        ? areaApproved
                          ? "SAFETY_OFFICER"
                          : "AREA_OWNER"
                        : undefined,
                    )
                  }
                >
                  <Check size={17} /> Approve permit
                </button>
                <button
                  className="danger-outline full"
                  onClick={() =>
                    decide(
                      p.id,
                      "REJECTED",
                      user.role === "ADMIN"
                        ? areaApproved
                          ? "SAFETY_OFFICER"
                          : "AREA_OWNER"
                        : undefined,
                    )
                  }
                >
                  Reject permit
                </button>
              </>
            )}
            {canActivate && (
              <button
                className="primary full"
                onClick={() => act(p.id, "ACTIVATE")}
              >
                Activate permit <ChevronRight size={16} />
              </button>
            )}
            {canSuspend && (
              <>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for suspension (required)"
                />
                <button
                  className="danger-button full"
                  onClick={async () => {
                    if (await act(p.id, "SUSPEND", { reason })) setReason("");
                  }}
                >
                  Suspend work immediately
                </button>
              </>
            )}
            {canResume && (
              <>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Resumption note (required)"
                />
                <button
                  className="primary full"
                  onClick={async () => {
                    if (await act(p.id, "RESUME", { reason })) setReason("");
                  }}
                >
                  Resume work
                </button>
              </>
            )}
            {canClose && (
              <>
                <textarea
                  value={workNote}
                  onChange={(e) => setWorkNote(e.target.value)}
                  placeholder="Completion notes (required)"
                />
                <label className="checkline">
                  <input type="checkbox" id="clean-confirm" /> I confirm the
                  work area is clean and tools are removed.
                </label>
                <button
                  className="primary full"
                  onClick={() =>
                    act(p.id, "CLOSE", {
                      completionNotes: workNote,
                      workAreaClean:
                        document.getElementById("clean-confirm")?.checked,
                    })
                  }
                >
                  Submit for closure verification
                </button>
              </>
            )}
            {isSafety && p.status === "CLOSED" && (
              <>
                <label className="checkline">
                  <input type="checkbox" id="verify-clean" /> I inspected and
                  confirm the area is clean.
                </label>
                <button
                  className="primary full"
                  onClick={() =>
                    act(p.id, "VERIFY_CLOSURE", {
                      workAreaClean:
                        document.getElementById("verify-clean")?.checked,
                    })
                  }
                >
                  Verify and close permit
                </button>
              </>
            )}
            {(isOwner || user.role === "ADMIN") &&
              !["CLOSED_VERIFIED", "REJECTED", "EXPIRED", "CANCELLED"].includes(
                p.status,
              ) && (
                <button
                  className="cancel-link"
                  onClick={() => {
                    const r = prompt("Reason for cancellation:");
                    if (r?.trim()) act(p.id, "CANCEL", { reason: r });
                  }}
                >
                  Cancel permit
                </button>
              )}
            {!canApprove &&
              !canActivate &&
              !canClose &&
              !canSuspend &&
              !canResume &&
              !(isSafety && p.status === "CLOSED") && (
                <div className="no-action">
                  <ShieldCheck size={22} />
                  <b>No action required</b>
                  <span>
                    There are no available actions for your role at this stage.
                  </span>
                </div>
              )}
          </div>
          <div className="panel approval-card">
            <h3>Approval progress</h3>
            <ApprovalStep
              title="Area Owner review"
              approved={areaApproved}
              record={p.approvals?.find((a) => a.role === "AREA_OWNER")}
            />
            <ApprovalStep
              title="Safety Officer review"
              approved={safetyApproved}
              record={p.approvals?.find((a) => a.role === "SAFETY_OFFICER")}
            />
          </div>
          <div className="panel validity-card">
            <div className="validity-head">
              <Clock3 size={17} /> PERMIT VALIDITY
            </div>
            <b>{fmt(p.plannedStart)}</b>
            <span>Start window</span>
            <b>{fmt(p.plannedEnd)}</b>
            <span>Expiry time</span>
            {p.status === "ACTIVE" && (
              <div className="validity-warning">
                <AlertTriangle size={15} /> Work must stop at expiry.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function Info({ label, value }) {
  return (
    <div className="info-item">
      <label>{label}</label>
      <b>{value || "—"}</b>
    </div>
  );
}
function ApprovalStep({ title, approved, record }) {
  return (
    <div className="approval-step">
      <div className={`approval-check ${approved ? "done" : ""}`}>
        {approved ? <Check size={14} /> : <Clock3 size={14} />}
      </div>
      <div>
        <b>{title}</b>
        <span>
          {approved
            ? `Approved by ${record?.approver?.name || "approver"}`
            : "Awaiting decision"}
        </span>
        {record?.comments && <small>“{record.comments}”</small>}
      </div>
      <Status status={record?.decision || "PENDING"} />
    </div>
  );
}
function CreatePermit({ meta, call, onClose, onCreated, setError }) {
  const [step, setStep] = useState(1);
  const [type, setType] = useState("HOT_WORK");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    contractorTeam: "",
    workDescription: "",
    plantId: "",
    areaId: "",
    equipmentId: "",
    plannedStart: new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16),
    plannedEnd: new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 16),
    hazards: "Fire / ignition, Hot surfaces",
    requiredPpe: "Safety helmet, Safety shoes, Safety glasses, Hand gloves",
    safetyPrecautions:
      "Barricade work area, Keep fire extinguisher accessible, Verify work area is safe",
  });
  const [details, setDetails] = useState({
    workType: "WELDING",
    fireWatch: "",
    extinguisherType: "CO2",
    clearedRadiusMeters: "10",
    lel: "0",
    oxygen: "20.9",
    gasTestAt: new Date().toISOString().slice(0, 16),
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setD = (k, v) => setDetails((d) => ({ ...d, [k]: v }));
  const areas = meta.areas.filter(
    (a) =>
      !form.plantId || String(a.plantId?._id || a.plantId) === form.plantId,
  );
  const equipment = meta.equipment.filter(
    (e) => !form.areaId || String(e.areaId?._id || e.areaId) === form.areaId,
  );
  const detailFields = {
    HOT_WORK: [
      [
        "workType",
        "Hot work type",
        "select",
        ["WELDING", "GRINDING", "CUTTING", "SOLDERING"],
      ],
      ["fireWatch", "Assigned fire watch", "text"],
      ["extinguisherType", "Fire extinguisher type", "text"],
      ["clearedRadiusMeters", "Combustibles cleared radius (metres)", "number"],
      ["lel", "LEL reading (%)", "number"],
      ["oxygen", "Oxygen reading (%)", "number"],
      ["gasTestAt", "Gas test time", "datetime-local"],
    ],
    CONFINED_SPACE: [
      ["spaceId", "Space ID", "text"],
      ["entryPoint", "Entry point", "text"],
      ["oxygen", "Oxygen (%)", "number"],
      ["lel", "LEL (%)", "number"],
      ["h2s", "H₂S (ppm)", "number"],
      ["co", "CO (ppm)", "number"],
      ["gasTestAt", "Gas test time", "datetime-local"],
      ["standbyAttendant", "Standby attendant", "text"],
      ["rescuePlan", "Rescue plan", "textarea"],
      ["ventilation", "Ventilation method", "text"],
      ["entryExitLog", "Entry / exit log (initial details)", "text"],
    ],
    WORKING_AT_HEIGHT: [
      ["workingHeightMeters", "Working height (metres)", "number"],
      [
        "accessMethod",
        "Access method",
        "select",
        ["SCAFFOLD", "LADDER", "MEWP", "ROPE"],
      ],
      ["fallArrestEquipment", "Fall arrest equipment", "text"],
      ["anchorPointChecked", "Anchor point checked", "checkbox"],
      ["barricadingBelow", "Barricading below", "checkbox"],
    ],
    ELECTRICAL_LOTO: [
      ["equipmentTag", "Equipment tag", "text"],
      ["voltage", "Voltage level", "text"],
      ["isolationPoints", "Isolation points (comma separated)", "text"],
      ["lockNumber", "Lock number(s)", "text"],
      ["tagNumber", "Tag number(s)", "text"],
      ["earthingDetails", "Earthing applied / details", "text"],
      ["testedDead", "Tested dead confirmed", "checkbox"],
      ["testedBy", "Tested dead by whom", "text"],
    ],
  };
  const updateType = (v) => {
    setType(v);
    const base = {
      HOT_WORK: {
        workType: "WELDING",
        fireWatch: "",
        extinguisherType: "CO2",
        clearedRadiusMeters: "10",
        lel: "0",
        oxygen: "20.9",
        gasTestAt: new Date().toISOString().slice(0, 16),
      },
      CONFINED_SPACE: {
        spaceId: "",
        entryPoint: "",
        oxygen: "20.9",
        lel: "0",
        h2s: "0",
        co: "0",
        gasTestAt: new Date().toISOString().slice(0, 16),
        standbyAttendant: "",
        rescuePlan: "",
        ventilation: "",
        entryExitLog: "",
      },
      WORKING_AT_HEIGHT: {
        workingHeightMeters: "",
        accessMethod: "SCAFFOLD",
        fallArrestEquipment: "",
        anchorPointChecked: false,
        barricadingBelow: false,
      },
      ELECTRICAL_LOTO: {
        equipmentTag: "",
        voltage: "415V",
        isolationPoints: "",
        lockNumber: "",
        tagNumber: "",
        earthingDetails: "",
        testedDead: false,
        testedBy: "",
      },
    };
    setDetails(base[v]);
  };
  const parseList = (s) =>
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  const makePayload = () => {
    const d = { ...details };
    for (const k of [
      "clearedRadiusMeters",
      "lel",
      "oxygen",
      "h2s",
      "co",
      "workingHeightMeters",
    ])
      if (d[k] !== undefined && d[k] !== "") d[k] = Number(d[k]);
    if (d.gasTestAt) d.gasTestAt = new Date(d.gasTestAt).toISOString();
    if (d.isolationPoints) d.isolationPoints = parseList(d.isolationPoints);
    if (d.entryExitLog)
      d.entryExitLog = [
        { note: d.entryExitLog, time: new Date().toISOString() },
      ];
    return {
      ...form,
      type,
      plannedStart: new Date(form.plannedStart).toISOString(),
      plannedEnd: new Date(form.plannedEnd).toISOString(),
      hazards: parseList(form.hazards),
      requiredPpe: parseList(form.requiredPpe),
      safetyPrecautions: parseList(form.safetyPrecautions),
      typeDetails: d,
    };
  };
  const save = async (submit) => {
    setBusy(true);
    try {
      const p = await call("/permits", {
        method: "POST",
        body: JSON.stringify(makePayload()),
      });
      if (submit)
        await call(`/permits/${p.permit.id || p.permit._id}/submit`, {
          method: "POST",
          body: "{}",
        });
      onCreated(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const next = () => {
    if (step === 1) {
      if (!type) return setError("Select a permit type");
      setStep(2);
    } else if (step === 2) {
      if (
        !form.contractorTeam ||
        !form.workDescription ||
        !form.plantId ||
        !form.areaId ||
        !form.equipmentId ||
        !form.plannedStart ||
        !form.plannedEnd
      )
        return setError("Complete all required work details");
      if (new Date(form.plannedEnd) <= new Date(form.plannedStart))
        return setError("Planned end must be after planned start");
      setStep(3);
    } else setStep(4);
  };
  return (
    <div className="modal-backdrop">
      <div className="create-modal">
        <div className="modal-header">
          <div>
            <div className="eyebrow">NEW WORK AUTHORIZATION</div>
            <h2>Create permit</h2>
          </div>
          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="steps">
          <div className={step >= 1 ? "current" : ""}>
            <i>1</i> Permit type
          </div>
          <span />
          <div className={step >= 2 ? "current" : ""}>
            <i>2</i> Work details
          </div>
          <span />
          <div className={step >= 3 ? "current" : ""}>
            <i>3</i> Safety checks
          </div>
          <span />
          <div className={step >= 4 ? "current" : ""}>
            <i>4</i> Review
          </div>
        </div>
        <div className="modal-body">
          {step === 1 && (
            <>
              <h3>What type of work will be performed?</h3>
              <p className="muted">
                Select the permit category. The required safety fields will
                adapt to your selection.
              </p>
              <div className="type-picker">
                {Object.entries(TYPES).map(([k, v]) => (
                  <button
                    className={type === k ? "chosen" : ""}
                    key={k}
                    onClick={() => updateType(k)}
                  >
                    <div className="picker-icon">
                      {k === "HOT_WORK" ? (
                        <Flame />
                      ) : k === "CONFINED_SPACE" ? (
                        <Shield />
                      ) : k === "WORKING_AT_HEIGHT" ? (
                        <HardHat />
                      ) : (
                        <Zap />
                      )}
                    </div>
                    <b>{v}</b>
                    <span>
                      {k === "HOT_WORK"
                        ? "Welding, grinding and cutting"
                        : k === "CONFINED_SPACE"
                          ? "Tank, vessel and enclosed entry"
                          : k === "WORKING_AT_HEIGHT"
                            ? "Elevated work and fall protection"
                            : "Electrical isolation and LOTO"}
                    </span>
                    {type === k && (
                      <CheckCircle2 className="chosen-check" size={18} />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <h3>Work information</h3>
              <p className="muted">
                Define the job, location, responsible contractor and validity
                window.
              </p>
              <div className="form-grid">
                <label className="span-2">
                  Work description *
                  <textarea
                    value={form.workDescription}
                    onChange={(e) => set("workDescription", e.target.value)}
                    placeholder="Describe the exact work to be performed, including scope and method..."
                  />
                </label>
                <label>
                  Contractor / team *
                  <input
                    value={form.contractorTeam}
                    onChange={(e) => set("contractorTeam", e.target.value)}
                    placeholder="Company or team name"
                  />
                </label>
                <label>
                  Plant *
                  <select
                    value={form.plantId}
                    onChange={(e) => {
                      set("plantId", e.target.value);
                      set("areaId", "");
                      set("equipmentId", "");
                    }}
                  >
                    <option value="">Select plant</option>
                    {meta.plants.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Area *
                  <select
                    value={form.areaId}
                    onChange={(e) => {
                      set("areaId", e.target.value);
                      set("equipmentId", "");
                    }}
                  >
                    <option value="">Select area</option>
                    {areas.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Equipment *
                  <select
                    value={form.equipmentId}
                    onChange={(e) => set("equipmentId", e.target.value)}
                  >
                    <option value="">Select equipment</option>
                    {equipment.map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name} · {x.tag}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Planned start *
                  <input
                    type="datetime-local"
                    value={form.plannedStart}
                    onChange={(e) => set("plannedStart", e.target.value)}
                  />
                </label>
                <label>
                  Planned end *
                  <input
                    type="datetime-local"
                    value={form.plannedEnd}
                    onChange={(e) => set("plannedEnd", e.target.value)}
                  />
                </label>
                <label className="span-2">
                  Hazards identified *
                  <input
                    value={form.hazards}
                    onChange={(e) => set("hazards", e.target.value)}
                    placeholder="Separate items with commas"
                  />
                  <small>
                    Examples: fire, toxic gas, electrical energy, falling
                    objects.
                  </small>
                </label>
                <label className="span-2">
                  Required PPE *
                  <input
                    value={form.requiredPpe}
                    onChange={(e) => set("requiredPpe", e.target.value)}
                    placeholder="Separate items with commas"
                  />
                </label>
                <label className="span-2">
                  Safety precautions *
                  <textarea
                    value={form.safetyPrecautions}
                    onChange={(e) => set("safetyPrecautions", e.target.value)}
                  />
                  <small>Separate each precaution with a comma.</small>
                </label>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <h3>{TYPES[type]} safety checks</h3>
              <p className="muted">
                Complete the risk-specific information before submitting for
                review.
              </p>
              <div className="form-grid">
                {detailFields[type].map(([k, label, kind, options]) => (
                  <label
                    className={kind === "textarea" ? "span-2" : ""}
                    key={k}
                  >
                    {label} *
                    {kind === "select" ? (
                      <select
                        value={details[k] || ""}
                        onChange={(e) => setD(k, e.target.value)}
                      >
                        {options.map((o) => (
                          <option key={o} value={o}>
                            {o.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    ) : kind === "checkbox" ? (
                      <span className="checkbox-field">
                        <input
                          type="checkbox"
                          checked={!!details[k]}
                          onChange={(e) => setD(k, e.target.checked)}
                        />{" "}
                        Confirmed
                      </span>
                    ) : kind === "textarea" ? (
                      <textarea
                        value={details[k] || ""}
                        onChange={(e) => setD(k, e.target.value)}
                      />
                    ) : (
                      <input
                        type={kind}
                        value={details[k] ?? ""}
                        onChange={(e) => setD(k, e.target.value)}
                      />
                    )}
                  </label>
                ))}
              </div>
              <div className="safety-tip">
                <ShieldCheck size={18} />
                <span>
                  <b>Safety reminder</b> Gas test readings and equipment checks
                  must reflect actual site conditions. Do not submit estimated
                  readings.
                </span>
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <h3>Review your permit</h3>
              <p className="muted">
                Check the information below before saving or submitting.
              </p>
              <div className="review-box">
                <div className="review-top">
                  <TypeLabel type={type} />
                  <span className="status status-draft">DRAFT</span>
                </div>
                <h4>{form.workDescription}</h4>
                <p>{form.contractorTeam}</p>
                <div className="review-grid">
                  <Info
                    label="Plant"
                    value={
                      meta.plants.find((x) => x._id === form.plantId)?.name
                    }
                  />
                  <Info
                    label="Area"
                    value={meta.areas.find((x) => x._id === form.areaId)?.name}
                  />
                  <Info
                    label="Equipment"
                    value={
                      meta.equipment.find((x) => x._id === form.equipmentId)
                        ?.name
                    }
                  />
                  <Info label="Start" value={fmt(form.plannedStart)} />
                  <Info label="End" value={fmt(form.plannedEnd)} />
                </div>
                <div className="review-safety">
                  <b>Safety checks</b>
                  {detailFields[type].map(([k, label]) => (
                    <span key={k}>
                      <CheckCircle2 size={14} />
                      {label}:{" "}
                      {Array.isArray(details[k])
                        ? details[k].join(", ")
                        : String(details[k] ?? "—")}
                    </span>
                  ))}
                </div>
              </div>
              <div className="safety-tip">
                <ClipboardCheck size={18} />
                <span>
                  Submitting routes the permit to the assigned Area Owner first,
                  followed by the Safety Officer. Work cannot start until both
                  approvals are recorded.
                </span>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button
            className="outline-button"
            onClick={step === 1 ? onClose : () => setStep((s) => s - 1)}
          >
            {step === 1 ? "Cancel" : "Back"}
          </button>
          <div>
            {step === 4 ? (
              <>
                <button
                  className="outline-button"
                  disabled={busy}
                  onClick={() => save(false)}
                >
                  Save as draft
                </button>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => save(true)}
                >
                  {busy ? "Submitting…" : "Submit for approval"}{" "}
                  <ChevronRight size={16} />
                </button>
              </>
            ) : (
              <button className="primary" onClick={next}>
                Continue <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
function Admin({ meta, call, refresh, setError, setSuccess }) {
  const [tab, setTab] = useState("users");
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...form };
      if (tab === "users" && body.assignedAreaIds)
        body.assignedAreaIds = body.assignedAreaIds
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
      await call(`/meta/${tab}`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setForm({});
      setSuccess("Record created successfully");
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SYSTEM SETTINGS</div>
          <h1>Administration</h1>
          <p>Manage the reference data used by permits.</p>
        </div>
      </div>
      <div className="admin-tabs">
        {["users", "plants", "areas", "equipment"].map((x) => (
          <button
            className={tab === x ? "active" : ""}
            onClick={() => setTab(x)}
            key={x}
          >
            {x[0].toUpperCase() + x.slice(1)}
          </button>
        ))}
      </div>
      <div className="admin-layout">
        <div className="panel admin-list">
          <h3>{tab[0].toUpperCase() + tab.slice(1)} directory</h3>
          {(meta[tab] || []).map((x) => (
            <div className="directory-row" key={x._id}>
              <div className="directory-icon">
                {tab === "users" ? (
                  <UserRound />
                ) : tab === "plants" ? (
                  <Activity />
                ) : tab === "areas" ? (
                  <LayoutDashboard />
                ) : (
                  <Zap />
                )}
              </div>
              <div>
                <b>{x.name}</b>
                <span>
                  {x.email || x.code || x.tag || x.role || x.description || ""}
                </span>
              </div>
              {x.role && <Status status={x.role} />}
            </div>
          ))}
        </div>
        <form className="panel admin-form" onSubmit={submit}>
          <h3>Add {tab.slice(0, -1)}</h3>
          {tab === "users" ? (
            <>
              <label>
                Full name
                <input
                  required
                  value={form.name || ""}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={form.email || ""}
                  onChange={(e) => update("email", e.target.value)}
                />
              </label>
              <label>
                Temporary password
                <input
                  type="password"
                  required
                  value={form.password || ""}
                  onChange={(e) => update("password", e.target.value)}
                />
              </label>
              <label>
                Role
                <select
                  required
                  value={form.role || "REQUESTER"}
                  onChange={(e) => update("role", e.target.value)}
                >
                  {["REQUESTER", "AREA_OWNER", "SAFETY_OFFICER", "ADMIN"].map(
                    (x) => (
                      <option>{x}</option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Assigned area IDs (comma separated)
                <input
                  value={form.assignedAreaIds || ""}
                  onChange={(e) => update("assignedAreaIds", e.target.value)}
                  placeholder="Required for Area Owner"
                />
              </label>
            </>
          ) : tab === "plants" ? (
            <>
              <label>
                Name
                <input
                  required
                  value={form.name || ""}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Code
                <input
                  required
                  value={form.code || ""}
                  onChange={(e) => update("code", e.target.value)}
                />
              </label>
              <label>
                Location
                <input
                  value={form.location || ""}
                  onChange={(e) => update("location", e.target.value)}
                />
              </label>
            </>
          ) : tab === "areas" ? (
            <>
              <label>
                Name
                <input
                  required
                  value={form.name || ""}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Code
                <input
                  value={form.code || ""}
                  onChange={(e) => update("code", e.target.value)}
                />
              </label>
              <label>
                Plant
                <select
                  required
                  value={form.plantId || ""}
                  onChange={(e) => update("plantId", e.target.value)}
                >
                  <option value="">Select plant</option>
                  {meta.plants.map((x) => (
                    <option value={x._id}>{x.name}</option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                Name
                <input
                  required
                  value={form.name || ""}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>
              <label>
                Equipment tag
                <input
                  required
                  value={form.tag || ""}
                  onChange={(e) => update("tag", e.target.value)}
                />
              </label>
              <label>
                Area
                <select
                  required
                  value={form.areaId || ""}
                  onChange={(e) => update("areaId", e.target.value)}
                >
                  <option value="">Select area</option>
                  {meta.areas.map((x) => (
                    <option value={x._id}>{x.name}</option>
                  ))}
                </select>
              </label>
              <label>
                Description
                <input
                  value={form.description || ""}
                  onChange={(e) => update("description", e.target.value)}
                />
              </label>
            </>
          )}
          <button className="primary full" disabled={busy}>
            {busy ? "Saving…" : "Create record"} <Plus size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
export default App;
