import { useState } from 'react';
import { Search, FileText, RotateCcw, GitBranch, Clock } from 'lucide-react';
import { formatPipelineDate, formatPipelineDuration, normalizePipelineSearch, pipelineStatus, resultLabels } from './pipelinePresentation';

export default function ExecutionsHistory({ runs, suites, onViewReport, onRerunSuite, initialQuery = '' }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [query, setQuery] = useState(initialQuery);
  const q = normalizePipelineSearch(query).replace(/^#/, '');
  const suitesById = new Map(suites.map((suite) => [suite.pipelineId, suite]));
  const filteredRuns = runs.filter((run) =>
    (!statusFilter || run.result === statusFilter) &&
    [String(run.runId), run.suiteName, run.environment, run.triggeredBy]
      .some((value) => normalizePipelineSearch(value).includes(q))
  );

  if (!runs.length && !initialQuery) return <div className="catalog-empty-state">Aún no hay ejecuciones finalizadas.</div>;

  return (
    <div className="history-view-container">
      <div className="catalog-toolbar">
        <div className="catalog-search-box">
          <Search size={16} className="catalog-search-icon" aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar en historial" placeholder="Filtrar por build, suite, ambiente o ejecutor…" />
        </div>
        <label className="pipeline-filter">Resultado
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Todos</option>
            {Object.entries(resultLabels).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="history-table-wrapper" tabIndex={0} role="region" aria-label="Historial de pipelines">
        <table className="executions-table">
          <thead><tr>
            <th scope="col">Build</th><th scope="col">Suite</th><th scope="col">Rama / Ambiente</th>
            <th scope="col">Resultado</th><th scope="col">Duración</th><th scope="col">Ejecutado por</th><th scope="col">Acciones</th>
          </tr></thead>
          <tbody>
            {filteredRuns.map((run) => {
              const [label, tone] = pipelineStatus(run);
              const suite = suitesById.get(run.pipelineId);
              return (
                <tr key={run.runId}>
                  <th scope="row"><code className="build-code">#{run.runId}</code></th>
                  <td><strong>{run.suiteName}</strong><div className="table-subtext">{formatPipelineDate(run.finishedAt ?? run.createdAt)}</div></td>
                  <td><div className="table-branch-cell"><GitBranch size={13} /> {run.branch || '—'}{run.environment && <span className="env-mini-badge">{run.environment}</span>}</div></td>
                  <td><span className={'status-pill ' + tone}>{label}</span></td>
                  <td><span className="table-duration"><Clock size={13} /> {formatPipelineDuration(run.durationSec)}</span></td>
                  <td>{run.triggeredBy || '—'}</td>
                  <td><div className="table-actions-cell">
                    <button type="button" className="btn-exec-secondary" onClick={() => onViewReport(run.runId)}
                      aria-label={'Ver reporte #' + run.runId}><FileText size={14} /> Reporte</button>
                    {suite && <button type="button" className="btn-exec-secondary" onClick={() => onRerunSuite(suite)}
                      aria-label={'Volver a ejecutar ' + suite.displayName}><RotateCcw size={14} /></button>}
                  </div></td>
                </tr>
              );
            })}
            {!filteredRuns.length && <tr><td colSpan={7} className="table-empty-cell">No hay ejecuciones que coincidan con los filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
