// frontend/src/pages/ExecutionsPipelenePage.jsx
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Play,
  Activity,
  History,
  Layers,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowRight,
  Zap,
  Star,
  Globe,
  Code2,
  GitBranch,
  Server,
} from "lucide-react";
import { azureDevopsApi } from "../api/azureDevopsApi";
import { useWorkspace } from "../context/WorkspaceContext";
import { useAuth } from "../context/AuthContext";
import SuitesCatalog from "../components/executions/SuitesCatalog";
import LivePipelinesMonitor from "../components/executions/LivePipelinesMonitor";
import ExecutionsHistory from "../components/executions/ExecutionsHistory";
import ExecutionReportView from "../components/executions/ExecutionReportView";
import LaunchPipelineDrawer from "../components/executions/LaunchPipelineDrawer";
import "../styles/ExecutionsPage.css";

const INITIAL_SUITES = [
  {
    id: "suite-banca-digital-web",
    workspaceId: "ficohsa-digital",
    pipelineId: 105,
    name: "Portal Clientes Web",
    framework: "Playwright • TypeScript",
    category: "Web E2E",
    runner: "interbanca_ach_suite",
    pool: "SUTs Automatizacion QA",
    defaultBranch: "main",
    defaultEnv: "QA",
    estimatedDuration: "8–12 min",
    lastStatus: "succeeded",
    passRate: 99.1,
    favorite: true,
    tags: ["Playwright", "TypeScript"],
    description:
      "Flujos críticos de banca en línea, acceso, transferencias ACH y validación OTP.",
  },
  {
    id: "suite-remesas-karate",
    workspaceId: "remesas-seguros",
    pipelineId: 101,
    name: "API Core Pagos & Remesas",
    framework: "Karate DSL • REST",
    category: "API",
    runner: "ConsultaRemesasV2Runner#testHN",
    pool: "SUTs Automatizacion QA",
    defaultBranch: "main",
    defaultEnv: "QA",
    estimatedDuration: "4–7 min",
    lastStatus: "succeeded",
    passRate: 98.5,
    favorite: true,
    tags: ["Karate", "REST"],
    description:
      "Validación de servicios de pagos, saldos, remesas y movimientos en core.",
  },
  {
    id: "suite-t24-ventanilla",
    workspaceId: "core-t24",
    pipelineId: 103,
    name: "Flujos Core Bancario T24",
    framework: "Screenplay • Java 17",
    category: "Core Bancario",
    runner: "CB_T24_1 (OpeVentanilla)",
    pool: "SUTs Automatizacion QA",
    defaultBranch: "main",
    defaultEnv: "UAT",
    estimatedDuration: "12–18 min",
    lastStatus: "failed",
    passRate: 91.2,
    favorite: true,
    tags: ["Screenplay", "Java"],
    description:
      "Pruebas de procesos de ventanilla TT/FT, depósitos masivos y gestión de solicitudes.",
  },
  {
    id: "suite-pos-screenplay",
    workspaceId: "adquirencia-pos",
    pipelineId: 102,
    name: "Portal de Lirica & POS Web E2E",
    framework: "Playwright • TypeScript",
    category: "Web E2E",
    runner: "pos_screenplay_framework",
    pool: "SUTs Automatizacion QA",
    defaultBranch: "develop",
    defaultEnv: "QA",
    estimatedDuration: "7m 45s",
    lastStatus: "succeeded",
    passRate: 96.0,
    favorite: false,
    tags: ["@smoke", "@pos", "@adquirencia"],
    description:
      "Flujos E2E bajo patrón Screenplay para comercios activos, boletas y cierres por terminal.",
  },
  {
    id: "suite-acselx-desktop",
    workspaceId: "remesas-seguros",
    pipelineId: 104,
    name: "AcselX Seguros — Emisión y Pólizas",
    framework: "Python • Behave + Pywinauto",
    category: "Desktop / Legacy",
    runner: "AcselX_QA_HN.jnlp",
    pool: "SUTs Automatizacion QA",
    defaultBranch: "main",
    defaultEnv: "FLINKQA",
    estimatedDuration: "6m 05s",
    lastStatus: "succeeded",
    passRate: 95.0,
    favorite: false,
    tags: ["@seguros", "@acselx", "@smoke"],
    description:
      "Interacción UIA sobre Oracle Fusion Middleware Forms y validación en FLINKQA.",
  },
];

export default function ExecutionsPipelenesPage({ initialView = "dashboard" }) {
  const { workspace } = useWorkspace();
  const { auth } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState(initialView);
  const [remoteSuites, setRemoteSuites] = useState(null);
  const [activeRuns, setActiveRuns] = useState([]);
  const [historyRuns, setHistoryRuns] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(null);
  const [drawerSuite, setDrawerSuite] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const firstName = useMemo(() => {
    const saved = JSON.parse(localStorage.getItem("qa-hub-auth") || "null");
    const fullName = saved?.user?.name || auth?.user?.name || "Ingeniero QA";
    return fullName.trim().split(/\s+/)[0];
  }, [auth]);

  useEffect(() => {
    setActiveTab(initialView);
  }, [initialView]);

  const suites = useMemo(() => {
    if (Array.isArray(remoteSuites) && remoteSuites.length > 0) {
      return remoteSuites;
    }
    return INITIAL_SUITES;
  }, [remoteSuites]);

  const featuredSuites = useMemo(() => {
    const favorites = suites.filter((s) => s.favorite);
    return (favorites.length > 0 ? favorites : suites).slice(0, 3);
  }, [suites]);

  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [suitesRes, activeRes, historyRes] = await Promise.allSettled([
        azureDevopsApi.getSuites(workspace.azureProject),
        azureDevopsApi.getActiveRuns(workspace.azureProject),
        azureDevopsApi.getHistory({ project: workspace.azureProject }),
      ]);

      if (suitesRes.status === "fulfilled" && Array.isArray(suitesRes.value)) {
        setRemoteSuites(suitesRes.value);
      } else {
        setRemoteSuites(null);
      }

      if (activeRes.status === "fulfilled" && Array.isArray(activeRes.value)) {
        setActiveRuns(activeRes.value);
      }
      if (historyRes.status === "fulfilled" && Array.isArray(historyRes.value)) {
        setHistoryRuns(historyRes.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, [workspace.azureProject]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Polling cada 5 segundos únicamente cuando existen pipelines en ejecución
  useEffect(() => {
    if (activeRuns.length === 0) return;

    const intervalId = setInterval(async () => {
      try {
        const updatedActive = await azureDevopsApi.getActiveRuns(
          workspace.azureProject
        );
        setActiveRuns(updatedActive || []);

        if ((updatedActive || []).length < activeRuns.length) {
          const updatedHistory = await azureDevopsApi.getHistory({
            project: workspace.azureProject,
          });
          setHistoryRuns(updatedHistory || []);
        }
      } catch (err) {
        console.error("Error sincronizando ejecuciones activas:", err);
      }
    }, 5000);

    return () => clearInterval(intervalId);
  }, [activeRuns.length, workspace.azureProject]);

  const handleOpenLaunchDrawer = (suite) => {
    setDrawerSuite(suite || suites[0]);
  };

  const handleTriggerSuccess = (newRun) => {
    setActiveRuns((prev) => [newRun, ...prev]);
    setDrawerSuite(null);
    setActiveTab("monitor");
    navigate("/pipelines/monitor");
  };

  const handleCancelRun = async (buildId) => {
    try {
      await azureDevopsApi.cancelRun(buildId, workspace.azureProject);
      setActiveRuns((prev) => prev.filter((r) => r.buildId !== buildId));
      loadDashboardData();
    } catch (err) {
      console.error("No se pudo cancelar el pipeline:", err);
    }
  };

  const handleOpenReport = (runId) => {
    setSelectedReportId(runId);
    setActiveTab("report");
  };

  const totalToday = historyRuns.length + activeRuns.length;
  const succeededCount = historyRuns.filter(
    (r) => r.result === "succeeded"
  ).length;
  const successRate =
    historyRuns.length > 0
      ? ((succeededCount / historyRuns.length) * 100).toFixed(1)
      : "96.8";

  const getSuiteCategoryIcon = (category = "") => {
    if (category.includes("API")) return <Code2 size={18} />;
    if (category.includes("Core")) return <GitBranch size={18} />;
    if (category.includes("Desktop")) return <Server size={18} />;
    return <Globe size={18} />;
  };

  return (
    <div className="executions-page">
      {/* ====================================================================
          VISTA 1: DASHBOARD SELF-SERVICE HUB (/pipelines)
          ==================================================================== */}
      {activeTab === "dashboard" && (
        <>
          {/* Hero Banner Azul Institucional */}
          <header className="executions-header">
            <div className="executions-header-info">
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#7dd3fc",
                  marginBottom: "0.45rem",
                }}
              >
                <span className="pool-dot" />
                <span>PLATAFORMA DE CALIDAD • {workspace.name}</span>
              </div>

              <h1 style={{ fontSize: "1.65rem", marginBottom: "0.35rem", color: "#ffffff" }}>
                Buenos días, {firstName} —
              </h1>
              <p>
                Todo listo para asegurar la calidad de tus entregas. ¿Qué vamos a
                probar hoy?
              </p>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  marginTop: "1.15rem",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  className="btn-exec-primary"
                  style={{
                    backgroundColor: "#009cde",
                    borderColor: "#009cde",
                    padding: "0.65rem 1.2rem",
                  }}
                  onClick={() => handleOpenLaunchDrawer(suites[0])}
                >
                  <Play size={15} />
                  <span>Nueva ejecución</span>
                  <ArrowRight size={15} />
                </button>

                <button
                  type="button"
                  className="btn-exec-secondary"
                  onClick={loadDashboardData}
                  disabled={isLoading}
                >
                  <RefreshCw size={15} className={isLoading ? "spin" : ""} />
                  <span>Sincronizar Azure DevOps</span>
                </button>
              </div>
            </div>

            <div className="executions-header-actions">
              <div
                className="pool-status-pill"
                title="Pipeline conectado en Azure DevOps • Pool: SUTs Automatizacion QA"
              >
                <span className="pool-dot" />
                <span>Pipeline conectado • Azure DevOps</span>
              </div>
            </div>
          </header>

          {/* 4 KPIs Principales */}
          <section className="executions-kpi-grid">
            <div className="exec-kpi-card">
              <div>
                <div className="exec-kpi-label">Ejecuciones hoy</div>
                <div className="exec-kpi-value">{totalToday || suites.length}</div>
                <div className="exec-kpi-sub">Pool: SUTs Automatizacion QA</div>
              </div>
              <div className="exec-kpi-icon">
                <Zap size={20} />
              </div>
            </div>

            <div className="exec-kpi-card">
              <div>
                <div className="exec-kpi-label">Tasa de éxito</div>
                <div className="exec-kpi-value">{successRate}%</div>
                <div className="exec-kpi-sub">Últimos 7 días</div>
              </div>
              <div className="exec-kpi-icon">
                <CheckCircle2 size={20} />
              </div>
            </div>

            <div className="exec-kpi-card">
              <div>
                <div className="exec-kpi-label">Pipelines en curso</div>
                <div className="exec-kpi-value">{activeRuns.length}</div>
                <div className="exec-kpi-sub">
                  {activeRuns.length > 0
                    ? `${activeRuns.length} activos ahora`
                    : "Cola disponible"}
                </div>
              </div>
              <div className="exec-kpi-icon">
                <Activity size={20} />
              </div>
            </div>

            <div className="exec-kpi-card">
              <div>
                <div className="exec-kpi-label">Tiempo promedio</div>
                <div className="exec-kpi-value">4m 32s</div>
                <div className="exec-kpi-sub">En el último mes</div>
              </div>
              <div className="exec-kpi-icon">
                <Clock size={20} />
              </div>
            </div>
          </section>

          {/* Sección: Acceso rápido a un clic */}
          <section style={{ marginTop: "0.5rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                marginBottom: "1rem",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary, #64748b)",
                  }}
                >
                  A UN CLIC
                </div>
                <h2 style={{ margin: "0.15rem 0 0", fontSize: "1.15rem" }}>
                  Acceso rápido
                </h2>
              </div>

              <button
                type="button"
                onClick={() => navigate("/pipelines/suites")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  background: "transparent",
                  border: "none",
                  color: "#0066cc",
                  fontWeight: 600,
                  fontSize: "0.86rem",
                  cursor: "pointer",
                }}
              >
                <span>Ver catálogo</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
                gap: "1rem",
              }}
            >
              {featuredSuites.map((suite) => (
                <article
                  key={suite.id}
                  className="exec-kpi-card"
                  style={{
                    flexDirection: "column",
                    alignItems: "stretch",
                    gap: "0.9rem",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div className="exec-kpi-icon">
                      {getSuiteCategoryIcon(suite.category)}
                    </div>

                    {suite.favorite && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          padding: "0.22rem 0.6rem",
                          borderRadius: "999px",
                          backgroundColor: "#fef3c7",
                          color: "#b45309",
                          fontSize: "0.74rem",
                          fontWeight: 600,
                        }}
                      >
                        <Star size={12} fill="#f59e0b" color="#f59e0b" />
                        Favorita
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 style={{ margin: "0 0 0.3rem", fontSize: "1.02rem", color: "var(--hub-text-main)" }}>
                        {suite.name}
                    </h3>
                    <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--hub-text-muted)", lineHeight: 1.45 }}>
                        {suite.description}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                    {(suite.tags || []).map((tag) => (
                      <span
                        key={tag}
                        style={{
                            padding: "0.18rem 0.55rem",
                            borderRadius: "6px",
                            backgroundColor: "var(--hub-tag-bg)",
                            color: "var(--hub-tag-text)",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                        }}
                        >
                        {tag}
                    </span>
                    ))}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.78rem",
                      color: "var(--text-secondary, #64748b)",
                      paddingTop: "0.45rem",
                      borderTop: "1px solid var(--border-color, #e2e8f0)",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                      <Clock size={13} /> {suite.estimatedDuration}
                    </span>

                    <span
                      style={{
                        fontWeight: 600,
                        color:
                          suite.lastStatus === "succeeded" ? "#16a34a" : "#dc2626",
                      }}
                    >
                      • Último:{" "}
                      {suite.lastStatus === "succeeded" ? "Exitoso" : "Fallido"}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="btn-exec-primary"
                    style={{
                      width: "100%",
                      justifyContent: "center",
                      backgroundColor: "#0088cc",
                      borderColor: "#0088cc",
                    }}
                    onClick={() => handleOpenLaunchDrawer(suite)}
                  >
                    <span>Ejecutar ahora</span>
                    <ArrowRight size={15} />
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* Sección: Últimas ejecuciones */}
          <section style={{ marginTop: "1.25rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                marginBottom: "0.85rem",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "var(--text-secondary, #64748b)",
                  }}
                >
                  ACTIVIDAD RECIENTE
                </div>
                <h2 style={{ margin: "0.15rem 0 0", fontSize: "1.15rem" }}>
                  Últimas ejecuciones
                </h2>
              </div>

              <button
                type="button"
                onClick={() => navigate("/pipelines/history")}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  background: "transparent",
                  border: "none",
                  color: "#0066cc",
                  fontWeight: 600,
                  fontSize: "0.86rem",
                  cursor: "pointer",
                }}
              >
                <span>Ver historial</span>
                <ArrowRight size={15} />
              </button>
            </div>

            <ExecutionsHistory
              runs={historyRuns.slice(0, 5)}
              onViewReport={handleOpenReport}
              onRerunSuite={(suiteId) => {
                const found = suites.find((s) => s.id === suiteId);
                if (found) handleOpenLaunchDrawer(found);
              }}
            />
          </section>
        </>
      )}

      {/* ====================================================================
          VISTAS SECUNDARIAS DEL WORKSPACE (/suites, /monitor, /history, /report)
          ==================================================================== */}
      {activeTab !== "dashboard" && (
        <>
          <header className="executions-header">
            <div className="executions-header-info">
              <h1>Orquestador de Ejecuciones QA</h1>
              <p>
                Gestión centralizada de pipelines automatizados en Azure DevOps •
                Pool: SUTs Automatizacion QA
              </p>
            </div>

            <div className="executions-header-actions">
              <div
                className="pool-status-pill"
                title="Agente conectado en servidor 172.23.174.24"
              >
                <span className="pool-dot" />
                <span>Agente QA Online</span>
              </div>

              <button
                type="button"
                className="btn-exec-secondary"
                onClick={loadDashboardData}
                disabled={isLoading}
              >
                <RefreshCw size={15} className={isLoading ? "spin" : ""} />
                <span>Sincronizar</span>
              </button>
            </div>
          </header>

          <div className="executions-tabs-bar">
            <nav className="executions-tabs" aria-label="Vistas de ejecuciones">
              <button
                type="button"
                className={`exec-tab-btn ${activeTab === "catalog" ? "active" : ""}`}
                onClick={() => navigate("/pipelines/suites")}
              >
                <Layers size={16} />
                <span>Catálogo de Suites</span>
                <span className="exec-tab-badge">{suites.length}</span>
              </button>

              <button
                type="button"
                className={`exec-tab-btn ${activeTab === "monitor" ? "active" : ""}`}
                onClick={() => navigate("/pipelines/monitor")}
              >
                <Activity size={16} />
                <span>Monitor en Vivo</span>
                {activeRuns.length > 0 && (
                  <span className="exec-tab-badge">{activeRuns.length}</span>
                )}
              </button>

              <button
                type="button"
                className={`exec-tab-btn ${activeTab === "history" ? "active" : ""}`}
                onClick={() => navigate("/pipelines/history")}
              >
                <History size={16} />
                <span>Historial y Reportes</span>
              </button>
            </nav>

            <button
              type="button"
              className="btn-exec-primary"
              onClick={() => handleOpenLaunchDrawer(suites[0])}
            >
              <Play size={15} />
              <span>Nueva Ejecución</span>
            </button>
          </div>

          <main className="executions-content-area">
            {activeTab === "catalog" && (
              <SuitesCatalog
                suites={suites}
                onLaunchSuite={handleOpenLaunchDrawer}
              />
            )}

            {activeTab === "monitor" && (
              <LivePipelinesMonitor
                activeRuns={activeRuns}
                onCancelRun={handleCancelRun}
                onViewReport={handleOpenReport}
              />
            )}

            {activeTab === "history" && (
              <ExecutionsHistory
                runs={historyRuns}
                onViewReport={handleOpenReport}
                onRerunSuite={(suiteId) => {
                  const found = suites.find((s) => s.id === suiteId);
                  if (found) handleOpenLaunchDrawer(found);
                }}
              />
            )}

            {activeTab === "report" && (
              <ExecutionReportView
                runId={selectedReportId}
                onBack={() => navigate("/pipelines/history")}
              />
            )}
          </main>
        </>
      )}

      {/* Drawer lateral para parametrizar y disparar el pipeline */}
      {drawerSuite && (
        <LaunchPipelineDrawer
          suite={drawerSuite}
          suites={suites}
          onClose={() => setDrawerSuite(null)}
          onLaunched={handleTriggerSuccess}
        />
      )}
    </div>
  );
}