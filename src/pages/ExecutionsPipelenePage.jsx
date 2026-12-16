import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { Activity, ArrowRight, CheckCircle2, History, Layers, Play, RefreshCw, Server, Zap } from "lucide-react";
import { azureDevopsApi, RUN_LIMIT } from "../api/azureDevopsApi";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import ConfirmCancelModal from "../components/ConfirmCancelModal";
import SuitesCatalog from "../components/executions/SuitesCatalog";
import LivePipelinesMonitor from "../components/executions/LivePipelinesMonitor";
import ExecutionsHistory from "../components/executions/ExecutionsHistory";
import ExecutionReportView from "../components/executions/ExecutionReportView";
import LaunchPipelineDrawer from "../components/executions/LaunchPipelineDrawer";
import PipelineRequestState from "../components/executions/PipelineRequestState";
import { getPipelineMetrics } from "../components/executions/pipelinePresentation";
import { PIPELINE_POLL_MS, usePipelineQuery } from "../components/executions/usePipelineQuery";
import "../styles/ExecutionsPage.css";

const views = [
  { id: "catalog", path: "/pipelines/suites", label: "Catálogo de Suites", Icon: Layers },
  { id: "monitor", path: "/pipelines/monitor", label: "Monitor en Vivo", Icon: Activity },
  { id: "history", path: "/pipelines/history", label: "Historial y Reportes", Icon: History },
];

function hasFinished(run) {
  return run.state === "completed";
}

function PipelineReport({ runId, token, onBack, backLabel, azureLink, canDownloadEvidence }) {
  const loadResults = useCallback((signal) => azureDevopsApi.getRunReport(runId, token, signal), [runId, token]);
  const report = usePipelineQuery(loadResults, {
    interval: PIPELINE_POLL_MS, stopWhen: hasFinished, revalidateOnFocus: true,
  });
  const unavailable = report.errorStatus === 403 || report.errorStatus === 404;
  return (
    <>
      <div className="pipeline-section-heading">
        <h2>Detalle de ejecución #{runId}</h2>
        {!unavailable && <button type="button" className="btn-exec-secondary" onClick={report.refresh} disabled={report.loading}>
          <RefreshCw size={15} /> Actualizar detalle
        </button>}
      </div>
      <ExecutionReportView resource={report} onBack={onBack} backLabel={backLabel}
        azureLink={azureLink} token={token} canDownloadEvidence={canDownloadEvidence} />
    </>
  );
}

function PipelineMetrics({ runs, agents }) {
  const values = runs ? getPipelineMetrics(runs) : null;
  const recent = 'En las ejecuciones recientes';
  const items = [
    { label: "Ejecuciones hoy", value: values?.today ?? "—", hint: recent, Icon: Zap },
    { label: "Tasa de éxito", value: values?.successRate ?? "—", hint: recent, Icon: CheckCircle2 },
    { label: "Pipelines en curso", value: values?.inProgress ?? "—", hint: recent, Icon: Activity },
    { label: "Agentes disponibles", value: agents ? agents.available + " de " + agents.total : "—",
      hint: agents ? agents.busy + " ocupados" : "Sin datos de agentes", Icon: Server },
  ];
  return (
    <section className="executions-kpi-grid" aria-label="Indicadores de Azure DevOps">
      {items.map(({ label, value, hint, Icon }) => (
        <div key={label} className="exec-kpi-card">
          <div><div className="exec-kpi-label">{label}</div><div className="exec-kpi-value">{value}</div><div className="exec-kpi-sub">{hint}</div></div>
          <div className="exec-kpi-icon"><Icon size={20} aria-hidden="true" /></div>
        </div>
      ))}
    </section>
  );
}

export default function ExecutionsPipelenesPage({ initialView = "dashboard" }) {
  const { auth } = useAuth();
  const [session, setSession] = useState(() => ({ auth, version: 0 }));
  if (session.auth !== auth) {
    setSession({ auth, version: session.version + 1 });
    return null;
  }
  return <PipelineWorkspace key={session.version + ":" + initialView} auth={auth} initialView={initialView} />;
}

function PipelineWorkspace({ auth, initialView }) {
  const token = auth?.token;
  const role = typeof auth?.user?.role === "string" ? auth.user.role : auth?.user?.role?.name;
  const canDownloadEvidence = role?.toUpperCase() === "ADMIN" ||
    auth?.user?.permissions?.some((permission) => permission === "*" || permission === "EVIDENCIA_DESCARGAR");
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { runId: routeRunId } = useParams();
  const [drawerPipelineId, setDrawerPipelineId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [canceling, setCanceling] = useState(false);
  const [requestedCancellations, setRequestedCancellations] = useState(() => new Set());
  const cancellation = useRef(null);
  useLayoutEffect(() => () => cancellation.current?.abort(), []);

  const isReport = initialView === "report";
  const showRuns = initialView === "dashboard" || initialView === "history" || initialView === "monitor";
  const showCatalog = !isReport;
  const loadCatalog = useCallback((signal, refresh) => azureDevopsApi.getCatalog(token, { refresh, signal }), [token]);
  const loadRuns = useCallback((signal) => azureDevopsApi.getRuns(token, { signal }), [token]);
  const catalog = usePipelineQuery(loadCatalog, { enabled: showCatalog && Boolean(token) });
  const runs = usePipelineQuery(loadRuns, {
    enabled: showRuns && Boolean(token),
    interval: initialView === "monitor" ? PIPELINE_POLL_MS : undefined,
  });

  const suites = catalog.data?.suites ?? [];
  const noPipelines = Boolean(catalog.data && !suites.length);
  const drawerSuite = suites.find((suite) => suite.pipelineId === drawerPipelineId);
  const agents = catalog.data?.agentsStatus;
  const visibleRuns = catalog.data ? (noPipelines ? [] : runs.data) : null;
  const history = visibleRuns?.filter(hasFinished) ?? [];
  const active = visibleRuns?.filter((run) => !hasFinished(run)) ?? [];
  const runId = Number(routeRunId);
  const validRunId = /^\d+$/.test(routeRunId ?? "") && Number.isInteger(runId) && runId > 0 && runId <= 2147483647;
  const source = location.state?.from;
  const backRoute = source === "dashboard" ? "/pipelines" : source === "monitor" ? "/pipelines/monitor" : "/pipelines/history";
  const backLabel = source === "dashboard" ? "Volver al resumen" : source === "monitor" ? "Volver al monitor" : "Volver al historial";
  const historyQuery = new URLSearchParams(location.search).get("q") ?? "";
  const launch = location.state?.acceptedRun;
  const acceptedRun = initialView === "monitor" && launch &&
    visibleRuns?.some((run) => run.runId === launch.runId && run.pipelineId === launch.pipelineId) ? launch : null;
  const liveCancelTarget = active.find((run) => run.runId === cancelTarget?.runId);
  const canConfirmCancel = liveCancelTarget && ["queued", "inProgress"].includes(liveCancelTarget.state);

  function refreshWorkspace({ discard = false } = {}) {
    if (showCatalog) catalog.refresh({ discard });
    if (showRuns) runs.refresh({ discard });
  }

  function selectSuite(suite) {
    setDrawerPipelineId(suite.pipelineId);
  }

  function resourceUnavailable(message) {
    setDrawerPipelineId(null);
    setCancelTarget(null);
    toast.error(message);
    refreshWorkspace({ discard: true });
  }

  function openReport(id, webUrl) {
    navigate("/pipelines/runs/" + id, {
      state: { from: initialView, query: historyQuery, webUrl },
    });
  }

  function handleLaunched(run) {
    setDrawerPipelineId(null);
    navigate("/pipelines/monitor", { state: { acceptedRun: run } });
    if (initialView === "monitor") runs.refresh();
  }

  async function confirmCancellation() {
    if (!canConfirmCancel || cancellation.current) return;
    const request = new AbortController();
    const { signal } = request;
    cancellation.current = request;
    setCanceling(true);
    const id = liveCancelTarget.runId;
    try {
      const { success } = await azureDevopsApi.cancelRun(id, token, signal);
      if (signal.aborted) return;
      if (!success) throw new Error("Azure DevOps no confirmó la solicitud de cancelación.");
      setRequestedCancellations((previous) => new Set(previous).add(id));
      toast.success("Cancelación solicitada para la ejecución #" + id + ".");
      setCancelTarget(null);
      runs.refresh();
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 404) resourceUnavailable("La ejecución ya no está disponible.");
      else {
        toast.error(error.message, "No se pudo cancelar la ejecución");
        runs.refresh();
      }
    } finally {
      cancellation.current = null;
      if (!signal.aborted) setCanceling(false);
    }
  }

  return (
    <div className="executions-page">
      <header className="executions-header">
        <div className="executions-header-info">
          <h1>Workspace Pipelines Azure DevOps</h1>
          <p>Consulta suites, ejecuta pipelines y revisa sus resultados.</p>
        </div>
        {!isReport && (
          <div className="executions-header-actions">
            {agents && <div className="pool-status-pill">
              {agents.available > 0 && <span className="pool-dot" />}
              Agentes disponibles: {agents.available}/{agents.total}
            </div>}
            <button type="button" className="btn-exec-secondary" onClick={refreshWorkspace}
              disabled={(showCatalog && catalog.loading) || (showRuns && runs.loading)}>
              <RefreshCw size={15} /> Sincronizar Azure DevOps
            </button>
          </div>
        )}
      </header>

      {!isReport && (
        <div className="executions-tabs-bar">
          <nav className="executions-tabs" aria-label="Vistas de pipelines">
            {views.map(({ id, path, label, Icon }) => (
              <NavLink key={id} end to={path} className={({ isActive }) => "exec-tab-btn" + (isActive ? " active" : "")}>
                <Icon size={16} aria-hidden="true" /> {label}
                {id === "monitor" && active.length > 0 && <span className="exec-tab-badge">{active.length}</span>}
              </NavLink>
            ))}
          </nav>
          <button type="button" className="btn-exec-primary" onClick={() => selectSuite(suites[0])} disabled={!suites.length}>
            <Play size={15} /> Nueva ejecución
          </button>
        </div>
      )}

      {initialView === "dashboard" && <PipelineMetrics runs={visibleRuns} agents={agents} />}
      {showCatalog && <PipelineRequestState resource={catalog} title="No se pudo cargar el catálogo." />}
      {showRuns && <PipelineRequestState resource={runs} title="No se pudieron consultar las ejecuciones." />}
      {noPipelines && <div className="catalog-empty-state">No hay pipelines disponibles para tu squad</div>}

      {initialView === "dashboard" && !noPipelines && (
        <>
          {catalog.data && <section className="pipeline-summary-section">
            <div className="pipeline-section-heading">
              <h2>Acceso rápido</h2>
              <NavLink className="btn-exec-secondary" to="/pipelines/suites">Ver catálogo <ArrowRight size={15} /></NavLink>
            </div>
            <SuitesCatalog featured suites={suites.slice(0, 3)} onLaunchSuite={selectSuite} />
          </section>}
          {visibleRuns && <section className="pipeline-summary-section">
            <div className="pipeline-section-heading">
              <h2>Últimas ejecuciones</h2>
              <NavLink className="btn-exec-secondary" to="/pipelines/history">Ver historial <ArrowRight size={15} /></NavLink>
            </div>
            <ExecutionsHistory runs={history.slice(0, 5)} suites={suites} onViewReport={openReport} onRerunSuite={selectSuite} />
          </section>}
        </>
      )}

      {initialView === "catalog" && catalog.data && !noPipelines && <SuitesCatalog suites={suites} onLaunchSuite={selectSuite} />}

      {initialView === "monitor" && !noPipelines && (
        <>
          {acceptedRun && <div className="pipeline-section-heading" role="status">
            <span>Azure DevOps aceptó la ejecución #{acceptedRun.runId}.</span>
            <button type="button" className="btn-exec-secondary"
              onClick={() => openReport(acceptedRun.runId, acceptedRun.webUrl)}>Seguir ejecución #{acceptedRun.runId}</button>
          </div>}
          {visibleRuns && <LivePipelinesMonitor activeRuns={active} onCancelRun={setCancelTarget}
            cancellationRequested={requestedCancellations} onViewReport={openReport} />}
        </>
      )}

      {initialView === "history" && visibleRuns && !noPipelines && (
        <>
          <p className="table-subtext">Historial de las últimas {RUN_LIMIT} ejecuciones devueltas por el servicio.</p>
          <ExecutionsHistory key={historyQuery} initialQuery={historyQuery} runs={history} suites={suites}
            onViewReport={openReport} onRerunSuite={selectSuite} />
        </>
      )}

      {isReport && (validRunId ? <PipelineReport key={runId} token={token} runId={runId} azureLink={location.state?.webUrl}
        canDownloadEvidence={canDownloadEvidence}
        backLabel={backLabel} onBack={() => navigate(backRoute + (location.state?.query && backRoute.endsWith("history")
          ? "?q=" + encodeURIComponent(location.state.query) : ""))} />
        : <p role="alert">El identificador de la ejecución no es válido. <NavLink to="/pipelines/history">Volver al historial</NavLink></p>)}

      {drawerSuite && <LaunchPipelineDrawer suite={drawerSuite} suites={suites} token={token}
        onSelect={setDrawerPipelineId} onClose={() => setDrawerPipelineId(null)} onLaunched={handleLaunched}
        onUnavailable={() => resourceUnavailable("El pipeline ya no está disponible.")} />}
      {initialView === "monitor" && <ConfirmCancelModal isOpen={Boolean(liveCancelTarget)}
        title={"Cancelar ejecución #" + cancelTarget?.runId}
        description={canConfirmCancel ? "Se solicitará cancelar " + cancelTarget.suiteName + " en Azure DevOps."
          : "Esta ejecución cambió de estado y ya no se puede cancelar."}
        onClose={() => { if (!canceling) setCancelTarget(null); }}
        onConfirm={confirmCancellation} isCanceling={canceling} confirmDisabled={!canConfirmCancel} />}
    </div>
  );
}
