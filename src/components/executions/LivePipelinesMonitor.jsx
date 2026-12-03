// frontend/src/components/executions/LivePipelinesMonitor.jsx
import React from 'react';
import {
  Activity,
  GitBranch,
  Server,
  Square,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  ExternalLink,
} from 'lucide-react';
import {Can} from '../Can';
import '../../styles/ExecutionsViews.css';

const PIPELINE_STAGES = [
  { id: 'prep', label: 'Preparación y Checkout', threshold: 25 },
  { id: 'exec', label: 'Ejecución de Pruebas', threshold: 80 },
  { id: 'publish', label: 'Evidencias y Notificación Teams', threshold: 100 },
];

export default function LivePipelinesMonitor({
  activeRuns = [],
  onCancelRun,
  onViewReport,
}) {
  if (activeRuns.length === 0) {
    return (
      <div className="monitor-empty-state">
        <div className="monitor-empty-icon">
          <Activity size={28} />
        </div>
        <h3>No hay pipelines en ejecución en este momento</h3>
        <p>
          El pool <strong>SUTs Automatizacion QA</strong> está disponible para recibir
          nuevas ejecuciones desde el catálogo.
        </p>
      </div>
    );
  }

  return (
    <div className="live-monitor-container">
      <div className="monitor-banner-info">
        <span className="pulse-dot" />
        <span>
          Sincronizando estado en vivo con Azure DevOps cada 5 segundos ({activeRuns.length}{' '}
          {activeRuns.length === 1 ? 'pipeline activo' : 'pipelines activos'})
        </span>
      </div>

      <div className="live-runs-list">
        {activeRuns.map((run) => {
          const progress = Math.min(Math.max(run.progress ?? 15, 5), 100);

          return (
            <article key={run.buildId} className="live-run-card">
              <div className="live-run-header">
                <div>
                  <div className="live-run-title-row">
                    <span className="build-number-badge">Build #{run.buildNumber}</span>
                    <h3>{run.suiteName}</h3>
                    <span className="status-pill running">En ejecución</span>
                  </div>
                  <p className="live-run-sub">
                    {run.framework} • Disparado por <strong>{run.triggeredBy || 'Usuario QA'}</strong>
                  </p>
                </div>

                <div className="live-run-actions">
                  {run.azureUrl && (
                    <a
                      href={run.azureUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-exec-secondary"
                    >
                      <ExternalLink size={14} />
                      <span>Azure DevOps</span>
                    </a>
                  )}

                  <Can permission="executions.run">
                    <button
                      type="button"
                      className="btn-exec-danger"
                      onClick={() => onCancelRun(run.buildId)}
                    >
                      <Square size={14} />
                      <span>Cancelar</span>
                    </button>
                  </Can>
                </div>
              </div>

              {/* Metadatos de contexto */}
              <div className="live-run-meta-bar">
                <span>
                  <GitBranch size={14} /> Rama: <strong>{run.branch}</strong>
                </span>
                <span>
                  <Server size={14} /> Ambiente: <strong>{run.environment}</strong>
                </span>
                <span>
                  <Cpu size={14} /> Pool: <strong>{run.pool || 'SUTs Automatizacion QA'}</strong>
                </span>
                <span>
                  <Clock size={14} /> Etapa actual:{' '}
                  <strong>{run.currentStage || 'Ejecutando suite'}</strong>
                </span>
              </div>

              {/* Barra de progreso general */}
              <div className="live-progress-section">
                <div className="live-progress-labels">
                  <span>Progreso estimado del pipeline</span>
                  <strong>{progress}%</strong>
                </div>
                <div className="live-progress-track">
                  <div
                    className="live-progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                {/* Etapas */}
                <div className="live-stages-grid">
                  {PIPELINE_STAGES.map((stage, idx) => {
                    const prevThreshold = idx === 0 ? 0 : PIPELINE_STAGES[idx - 1].threshold;
                    const isCompleted = progress >= stage.threshold;
                    const isCurrent = progress > prevThreshold && progress < stage.threshold;

                    return (
                      <div
                        key={stage.id}
                        className={`stage-step ${isCompleted ? 'done' : ''} ${
                          isCurrent ? 'current' : ''
                        }`}
                      >
                        <span className="stage-indicator" />
                        <span>{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Contadores parciales de pruebas */}
              <div className="live-counters-footer">
                <div className="live-test-counters">
                  <span className="counter-chip passed">
                    <CheckCircle2 size={14} /> Aprobados: <strong>{run.passed ?? 0}</strong>
                  </span>
                  <span className="counter-chip failed">
                    <XCircle size={14} /> Fallidos: <strong>{run.failed ?? 0}</strong>
                  </span>
                  <span className="counter-chip total">
                    Total detectados: <strong>{run.total ?? 0}</strong>
                  </span>
                </div>

                {progress >= 100 && (
                  <button
                    type="button"
                    className="btn-exec-primary"
                    onClick={() => onViewReport(run.buildId)}
                  >
                    Ver Reporte Final
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}