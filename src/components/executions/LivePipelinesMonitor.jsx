import { Activity, GitBranch, Server, Square } from 'lucide-react';
import { pipelineStatus } from './pipelinePresentation';
import '../../styles/ExecutionsViews.css';

export function RunStages({ stages }) {
  if (!stages.length) return <p className="table-subtext">Azure DevOps aún no publicó etapas.</p>;
  const completed = stages.filter(({ state }) => state === 'completed').length;

  return (
    <div className="live-progress-section">
      <div className="live-progress-labels"><span>Progreso por etapas</span><strong>{completed} de {stages.length} etapas completadas</strong></div>
      <progress className="pipeline-progress" aria-label="Etapas completadas" value={completed} max={stages.length} />
      <ol className="live-stages-grid pipeline-stages">
        {stages.map((stage, index) => {
          const [label, tone] = pipelineStatus(stage);
          return (
            <li key={stage.name + ':' + index} className="stage-step">
              <span>{stage.name}</span><span className={'status-pill ' + tone}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function LivePipelinesMonitor({ activeRuns, onCancelRun, onViewReport, cancellationRequested }) {
  if (!activeRuns.length) return (
    <div className="monitor-empty-state">
      <div className="monitor-empty-icon"><Activity size={28} /></div>
      <h3>No hay pipelines activos en este momento</h3>
    </div>
  );

  return (
    <div className="live-runs-list">
      {activeRuns.map((run) => {
        const [label, tone] = pipelineStatus(run);
        const canCancel = run.state === 'queued' || run.state === 'inProgress';
        return (
          <article key={run.runId} className="live-run-card">
            <div className="live-run-header">
              <div>
                <div className="live-run-title-row">
                  <span className="build-number-badge">Build #{run.runId}</span>
                  <h3>{run.suiteName}</h3>
                  <span className={'status-pill ' + tone}>{label}</span>
                </div>
                <p className="live-run-sub">Iniciado por <strong>{run.triggeredBy || '—'}</strong></p>
              </div>
              <div className="live-run-actions">
                <button type="button" className="btn-exec-secondary" onClick={() => onViewReport(run.runId)}>Ver detalle</button>
                {canCancel && (cancellationRequested.has(run.runId)
                  ? <span className="status-pill queued">Cancelación solicitada</span>
                  : <button type="button" className="btn-exec-danger" onClick={() => onCancelRun(run)}>
                      <Square size={14} /> Cancelar ejecución
                    </button>
                )}
              </div>
            </div>
            <div className="live-run-meta-bar">
              <span><GitBranch size={14} /> Rama: <strong>{run.branch || '—'}</strong></span>
              <span><Server size={14} /> Ambiente: <strong>{run.environment || '—'}</strong></span>
              {run.suiteTag && <span>Tag: <strong>{run.suiteTag}</strong></span>}
            </div>
            <RunStages stages={run.stages} />
          </article>
        );
      })}
    </div>
  );
}
