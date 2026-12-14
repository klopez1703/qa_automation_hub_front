import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceContext";
import { formatRoleLabel } from "./ExecutorProfileModal";
import ThemeToggle from "./ThemeToggle";
import WorkspaceSelector from "./executions/WorkspaceSelector";
import { VscRunCompact, VscGitPullRequestCreate } from "react-icons/vsc";
import { TbListDetailsFilled, TbLogout } from "react-icons/tb";
import { GrCatalog } from "react-icons/gr";
import { BiSolidUserCircle } from "react-icons/bi";
import { IoTicket, IoNotificationsOutline, IoSearchOutline } from "react-icons/io5";
import { MdSpaceDashboard } from "react-icons/md";
import { Layers, Activity, History } from "lucide-react";

import "../styles/Layout.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "QA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function Layout({ children }) {
  const { auth, logout } = useAuth();
  const { isPipelinesWorkspace } = useWorkspace();
  const navigate = useNavigate();

  const [currentUser, setCurrentUser] = useState(() => {
    const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
    return saved?.user || auth?.user || null;
  });

  const [pendingTickets, setPendingTickets] = useState(0);
  const [ticketToast, setTicketToast] = useState(null);
  const lastSeenTicketId = useRef(null);

  // Notificaciones in-app (vencimiento préstamo, escalamiento tickets, delegación)
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifWrapRef = useRef(null);

  // Buscador global superior
  const [globalQuery, setGlobalQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);

  const rawRole =
    typeof currentUser?.role === "object"
      ? currentUser?.role?.name
      : currentUser?.role || "";

  const upperRole = rawRole.toUpperCase();
  const isSuperAdmin = upperRole === "ADMIN";
  const isSquadAdmin = upperRole === "ADMIN_SQUAD";
  const isAnyAdmin = isSuperAdmin || isSquadAdmin;

  const formattedRole = currentUser?.isDelegatedSquadAdmin
    ? "Admin Squad (Segundo Mando)"
    : formatRoleLabel(rawRole || "QA_FUNCIONAL");
  const initials = getInitials(currentUser?.name);

  const can = (permission) => {
    if (isSuperAdmin) return true;
    if (
      isSquadAdmin &&
      ["USUARIOS_GESTIONAR", "HISTORIAL_VER_SQUAD", "TICKETS_APROBAR_SQUAD"].includes(permission)
    ) {
      return true;
    }
    const perms = currentUser?.permissions || [];
    return perms.includes("*") || perms.includes(permission);
  };

  const canAny = (...perms) => isSuperAdmin || perms.some((p) => can(p));

  const quickRoutes = isPipelinesWorkspace
    ? [
        {
          label: "Dashboard Pipelines",
          sub: "Resumen ejecutivo, KPIs y acceso rápido a suites",
          path: "/pipelines",
          show: true,
        },
        {
          label: "Catálogo de Suites",
          sub: "Suites automatizadas en Azure DevOps (Playwright, Karate, T24)",
          path: "/pipelines/suites",
          show: true,
        },
        {
          label: "Monitor en Vivo",
          sub: "Pipelines actualmente en ejecución y logs en tiempo real",
          path: "/pipelines/monitor",
          show: true,
        },
        {
          label: "Historial y Reportes",
          sub: "Resultados históricos de builds y descarga de reportes",
          path: "/pipelines/history",
          show: true,
        },
        {
          label: "Mi Perfil",
          sub: "Editar datos personales y contraseña",
          path: "/profile",
          show: true,
        },
      ]
    : [
        {
          label: "Dashboard General",
          sub: "Métricas de ejecución y efectividad QA",
          path: "/",
          show: true,
        },
        {
          label: "Ejecutar Pruebas",
          sub: "Lanzar flujos en POS (ADB / Wi-Fi / Serial)",
          path: "/executescenario",
          show: can("PRUEBAS_EJECUTAR"),
        },
        {
          label: "Historial de Ejecuciones",
          sub: "Bitácora, logs y evidencias .xlsx",
          path: "/executions",
          show: canAny("HISTORIAL_VER_PROPIO", "HISTORIAL_VER_SQUAD", "HISTORIAL_VER_TODO"),
        },
        {
          label: "Generador de Matriz",
          sub: "Importar historias Azure DevOps y pasos FBQA",
          path: "/matrix",
          show: can("MATRIZ_VER"),
        },
        {
          label: "Gestión de Tickets",
          sub: "Solicitudes de permisos, VB y extensiones de préstamo",
          path: "/tickets",
          show: true,
        },
        {
          label: "Catálogo de Escenarios",
          sub: "Proyectos, módulos y submódulos",
          path: "/scenarios",
          show: can("CATALOGO_GESTIONAR"),
        },
        {
          label: "Usuarios y Squads",
          sub: "Administración de ejecutadores, préstamos y segundo mando",
          path: "/users",
          show: can("USUARIOS_GESTIONAR"),
        },
        {
          label: "Mi Perfil",
          sub: "Editar datos personales y contraseña",
          path: "/profile",
          show: true,
        },
      ].filter((r) => r.show);

  const filteredQuickRoutes = quickRoutes.filter(
    (r) =>
      r.label.toLowerCase().includes(globalQuery.toLowerCase()) ||
      r.sub.toLowerCase().includes(globalQuery.toLowerCase())
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };

    const onClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  // Sincronizar permisos, rol efectivo (incluyendo delegación) y notificaciones
  useEffect(() => {
    const syncUserAccess = async () => {
      const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
      const token = saved?.token || auth?.token;
      if (!token) return;

      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          logout();
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            const updated = { ...(saved || auth), token, user: data.user };
            localStorage.setItem("qa-hub-auth", JSON.stringify(updated));
            setCurrentUser(data.user);
            window.dispatchEvent(new Event("qa-auth-updated"));
          }
        }

        const notifRes = await fetch(`${API_BASE}/squad-governance/notifications`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (notifRes.ok) {
          const nData = await notifRes.json();
          setNotifications(nData.items || []);
          setUnreadNotifs(nData.unreadCount || 0);
        }
      } catch {
        // Silencioso
      }
    };

    const handleLocalUpdate = () => {
      const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
      if (saved?.user) setCurrentUser(saved.user);
    };

    syncUserAccess();
    const interval = setInterval(syncUserAccess, 30000);
    window.addEventListener("focus", syncUserAccess);
    window.addEventListener("qa-auth-updated", handleLocalUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", syncUserAccess);
      window.removeEventListener("qa-auth-updated", handleLocalUpdate);
    };
  }, [auth, logout]);

  // Monitoreo de tickets pendientes para ADMIN (Super Admin) y ADMIN_SQUAD
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
    const token = saved?.token || auth?.token;
    if (!isAnyAdmin || !token) return;

    const checkPendingTickets = async () => {
      try {
        const res = await fetch(`${API_BASE}/tickets/pending-count`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        setPendingTickets(data.pendingCount || 0);

        if (data.latestTicket) {
          if (
            lastSeenTicketId.current !== null &&
            data.latestTicket.id > lastSeenTicketId.current
          ) {
            setTicketToast(data.latestTicket);
          }
          lastSeenTicketId.current = data.latestTicket.id;
        } else if (lastSeenTicketId.current === null) {
          lastSeenTicketId.current = 0;
        }
      } catch {
        // Silencioso
      }
    };

    checkPendingTickets();
    const interval = setInterval(checkPendingTickets, 10000);
    return () => clearInterval(interval);
  }, [isAnyAdmin, auth?.token]);

  async function markAllNotificationsRead() {
    const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
    const token = saved?.token || auth?.token;
    setNotifications([]);
    setUnreadNotifs(0);
    if (!token) return;

    await fetch(`${API_BASE}/squad-governance/notifications/read-all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  async function handleNotificationClick(notif) {
    const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
    const token = saved?.token || auth?.token;

    setNotifications((prev) => prev.filter((item) => item.id !== notif.id));
    setUnreadNotifs((prev) => Math.max(0, prev - 1));
    setNotifOpen(false);

    if (token) {
      await fetch(`${API_BASE}/squad-governance/notifications/${notif.id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }

    if (notif.actionUrl) {
      navigate(notif.actionUrl);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <img
          src="/logoFicohsa-blanco.png"
          alt="Ficohsa"
          className="sidebar-logo"
        />
        <div className="brand">
          <span className="brand-mark">▍</span>
          {isPipelinesWorkspace ? "Self-Service Hub" : "Portal QA Automation"}
        </div>

        <WorkspaceSelector />

        {isPipelinesWorkspace ? (
          <nav className="nav-links">
            <NavLink
              to="/pipelines"
              end
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <MdSpaceDashboard className="icon" /> Dashboard
            </NavLink>

            <NavLink
              to="/pipelines/suites"
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <Layers className="icon" size={18} /> Catálogo de Suites
            </NavLink>

            <NavLink
              to="/pipelines/monitor"
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <Activity className="icon" size={18} /> Monitor en Vivo
            </NavLink>

            <NavLink
              to="/pipelines/history"
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <History className="icon" size={18} /> Historial y Reportes
            </NavLink>
          </nav>
        ) : (
          <nav className="nav-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <MdSpaceDashboard className="icon" /> Dashboard
            </NavLink>

            {can("PRUEBAS_EJECUTAR") && (
              <NavLink
                to="/executescenario"
                end
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <VscRunCompact className="icon" /> Ejecutar pruebas
              </NavLink>
            )}

            {canAny("HISTORIAL_VER_PROPIO", "HISTORIAL_VER_SQUAD", "HISTORIAL_VER_TODO") && (
              <NavLink
                to="/executions"
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <TbListDetailsFilled className="icon" /> Historial de ejecuciones
              </NavLink>
            )}

            {can("MATRIZ_VER") && (
              <NavLink
                to="/matrix"
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <VscGitPullRequestCreate className="icon" /> Generador de Matriz
              </NavLink>
            )}

            <NavLink
              to="/tickets"
              className={({ isActive }) =>
                `nav-link nav-link--tickets${isActive ? " active" : ""}`
              }
            >
              <IoTicket className="icon" /> Gestión de tickets
              {isAnyAdmin && pendingTickets > 0 && (
                <span className="nav-ticket-badge">{pendingTickets}</span>
              )}
            </NavLink>

            {can("CATALOGO_GESTIONAR") && (
              <NavLink
                to="/scenarios"
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <GrCatalog className="icon" /> Catálogo de escenarios
              </NavLink>
            )}

            {can("USUARIOS_GESTIONAR") && (
              <NavLink
                to="/users"
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <BiSolidUserCircle className="icon" />{" "}
                {isSquadAdmin ? "Mi Squad" : "Usuarios"}
              </NavLink>
            )}
          </nav>
        )}

        <div className="sidebar-footer sidebar-footer--centered">
          <div
            className="sidebar-profile-card"
            onClick={() => navigate("/profile")}
            title="Ver y editar mi perfil"
          >
            <div className="sidebar-profile-avatar">{initials}</div>
            <div className="sidebar-user-name">{currentUser?.name}</div>
            <div className="sidebar-user-role-sub">{formattedRole}</div>
          </div>

          {/* <div className="sidebar-theme-row">
            <ThemeToggle />
          </div> */}

          <div className="sidebar-logout-row">
            <button
              type="button"
              className="btn btn-ghost sidebar-logout-btn"
              onClick={logout}
            >
              <TbLogout className="icon" /> Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar-header">
          <div className="topbar-search-wrap" ref={searchWrapRef}>
            <IoSearchOutline className="topbar-search-icon" size={17} />
            <input
              ref={searchInputRef}
              type="text"
              className="topbar-search-input"
              placeholder={
                isPipelinesWorkspace
                  ? "Buscar suite, pipeline o #build..."
                  : "Buscar módulo, escenario o #ejecución..."
              }
              value={globalQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setGlobalQuery(e.target.value);
                setSearchOpen(true);
              }}
            />
            <kbd className="topbar-kbd">Ctrl K</kbd>

            {searchOpen && globalQuery.trim() !== "" && (
              <div className="topbar-search-dropdown">
                {filteredQuickRoutes.length > 0 ? (
                  filteredQuickRoutes.map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      className="topbar-search-item"
                      onClick={() => {
                        navigate(item.path);
                        setGlobalQuery("");
                        setSearchOpen(false);
                      }}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.sub}</span>
                    </button>
                  ))
                ) : (
                  <button
                    type="button"
                    className="topbar-search-item"
                    onClick={() => {
                      navigate(
                        isPipelinesWorkspace
                          ? `/pipelines/history?q=${encodeURIComponent(globalQuery.trim())}`
                          : `/executions?q=${encodeURIComponent(globalQuery.trim())}`
                      );
                      setGlobalQuery("");
                      setSearchOpen(false);
                    }}
                  >
                    <strong>
                      Buscar "{globalQuery}" en{" "}
                      {isPipelinesWorkspace ? "Historial de Builds" : "Historial"}
                    </strong>
                    <span>Filtrar registros por este término</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="topbar-right-group">
            {/* Aviso si el usuario está en modo Préstamo Temporal */}
            {currentUser?.isTemporary && currentUser?.accessExpiresAt && (
              <button
                type="button"
                className="pool-status-pill"
                style={{
                  background: "rgba(245, 158, 11, 0.14)",
                  borderColor: "rgba(245, 158, 11, 0.35)",
                  color: "#f59e0b",
                  cursor: "pointer",
                }}
                onClick={() => navigate("/tickets?type=EXTENSION_TEMPORAL")}
                title="Haz clic para solicitar extensión de tu préstamo al Admin de tu Squad"
              >
                <span>
                  ⏳ Préstamo vence:{" "}
                  {new Date(currentUser.accessExpiresAt).toLocaleDateString("es-HN")}
                </span>
              </button>
            )}

            {isPipelinesWorkspace && (
              <div className="pool-status-pill" title="Agentes conectados en Azure DevOps">
                <span className="pool-dot" />
                <span>Agentes Azure DevOps: Online</span>
              </div>
            )}

            {/* Campana de Notificaciones + Tickets */}
            <div style={{ position: "relative" }} ref={notifWrapRef}>
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                title="Notificaciones y alertas"
              >
                <IoNotificationsOutline size={19} />
                {(unreadNotifs + (isAnyAdmin ? pendingTickets : 0)) > 0 && (
                  <span className="topbar-icon-dot">
                    {unreadNotifs + (isAnyAdmin ? pendingTickets : 0)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="topbar-search-dropdown"
                  style={{
                    right: 0,
                    left: "auto",
                    width: "360px",
                    maxHeight: "420px",
                    overflowY: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "10px 14px",
                      borderBottom: "1px solid rgba(148,163,184,0.18)",
                    }}
                  >
                    <strong style={{ fontSize: "0.85rem" }}>Notificaciones</strong>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#3b82f6",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Marcar leídas
                      </button>
                    )}
                  </div>

                  {isAnyAdmin && pendingTickets > 0 && (
                    <button
                      type="button"
                      className="topbar-search-item"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/tickets");
                      }}
                    >
                      <strong>🎫 {pendingTickets} ticket(s) pendientes de gestión</strong>
                      <span>Haz clic para revisar, aprobar o escalar VB</span>
                    </button>
                  )}

                  {notifications.length === 0 && !(isAnyAdmin && pendingTickets > 0) ? (
                    <div
                      style={{
                        padding: "18px 14px",
                        textAlign: "center",
                        fontSize: "0.82rem",
                        color: "#94a3b8",
                      }}
                    >
                      No tienes notificaciones pendientes.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="topbar-search-item"
                        onClick={() => handleNotificationClick(n)}
                      >
                        <strong>{n.title}</strong>
                        <span>{n.message}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

          <div className="sidebar-theme-row">
            <ThemeToggle />
          </div>
          

            <button
              type="button"
              className="topbar-profile-pill"
              onClick={() => navigate("/profile")}
              title="Abrir Mi Perfil"
            >
              <div className="topbar-avatar">{initials}</div>
              <div className="topbar-user-info">
                <span className="topbar-user-name">{currentUser?.name}</span>
                <span className="topbar-user-role">{formattedRole}</span>
              </div>
            </button>
          </div>
        </header>

        <div className="main-page-content">{children}</div>
      </main>

      {isAnyAdmin && ticketToast && (
        <div className="admin-ticket-toast">
          <div className="admin-ticket-toast-header">
            <span>🔔 Nueva solicitud #{ticketToast.id}</span>
            <button
              type="button"
              onClick={() => setTicketToast(null)}
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              ✕
            </button>
          </div>
          <div className="admin-ticket-toast-body">
            <strong>{ticketToast.requester?.name}</strong> solicitó{" "}
            {ticketToast.permission?.action || ticketToast.project?.name || "extensión temporal"}.
          </div>
          <div className="admin-ticket-toast-actions">
            <button
              type="button"
              className="admin-ticket-toast-btn"
              onClick={() => {
                setTicketToast(null);
                navigate("/tickets");
              }}
            >
              Revisar ahora
            </button>
          </div>
        </div>
      )}
    </div>
  );
}