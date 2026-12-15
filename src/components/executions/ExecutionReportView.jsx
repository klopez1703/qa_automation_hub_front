import { ArrowLeft, Download, ExternalLink, GitBranch, Server, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RunStages } from './LivePipelinesMonitor';
import { formatPipelineDate, formatPipelineDuration, pipelineHttpsLink, pipelineStatus } from './pipelinePresentation';
import PipelineRequestState from './PipelineRequestState';
import PipelineLogsSection from './PipelineLogsSection';

const outcomes = {
  Passed: ['Aprobado', 'succeeded', 'case-ok'],
  Failed: ['Fallido', 'failed', 'case-fail'],
  Skipped: ['Omitido', 'canceled', ''],
  Inconclusive: ['Inconcluso', 'queued', ''],
};

export default function ExecutionReportView({ resource, onBack, backLabel, azureLink, token, canDownloadEvidence }) {
  const report = resource.data;
  const azureHref = report && pipelineHttpsLink(azureLink);
  const passedPercent = report?.summary.total ? Math.round(report.summary.passed * 100 / report.summary.total) : null;
  const [status, tone] = report ? pipelineStatus(report) : [];
  const active = report && report.state !== 'completed';
  const showPipelineLogs = report?.state === 'completed' &&
    (report.result === 'failed' || report.result === 'partiallySucceeded');
  const artifactLinks = report?.artifacts.flatMap(({ name, downloadUrl }) => {
    const href = pipelineHttpsLink(downloadUrl);
    return href ? [{ name, href }] : [];
  });

  if (resource.errorStatus === 403 || resource.errorStatus === 404) {
    return (
      <section className="report-meta-card report-view-container">
        <h3 role="status">La ejecución no está disponible</h3>
        <div><Link className="btn-exec-secondary" to="/pipelines/history"><ArrowLeft size={15} /> Volver al historial</Link></div>
      </section>
    );
  }

  return (
    <div className="report-view-container">
      <div className="report-top-bar">
        <button type="button" className="btn-exec-secondary" onClick={onBack}><ArrowLeft size={15} /> {backLabel}</button>
        {azureHref && <a href={azureHref} target="_blank" rel="noopener noreferrer" className="btn-exec-secondary">
          <ExternalLink size={15} /> Ver en Azure DevOps
        </a>}
      </div>
      <PipelineRequestState resource={resource} title="No se pudo cargar el detalle." />
      {report && (
        <>
          <div className="report-summary-grid">
            <div className="report-donut-card">
              <div className="report-donut-chart" style={{ background: passedPercent === null
                ? 'var(--surface-hover)'
                : 'conic-gradient(var(--pass) ' + passedPercent + '%, var(--surface-hover) 0)' }}>
                <div className="report-donut-hole"><strong>{passedPercent === null ? '—' : passedPercent + '%'}</strong><span>Aprobados</span></div>
              </div>
              <div className="report-donut-legend">
                <div>Aprobados: <strong>{report.summary.passed}</strong></div>
                <div>Fallidos: <strong>{report.summary.failed}</strong></div>
                <div>Omitidos: <strong>{report.summary.skipped}</strong></div>
                <div>Total: <strong>{report.summary.total}</strong></div>
              </div>
            </div>
            <div className="report-meta-card">
              <div className="report-meta-header">
                <span className="build-number-badge">Build #{report.runId}</span>
                <span className={'status-pill ' + tone}>{status}</span>
                <h2>{report.suiteName}</h2>
              </div>
              <div className="report-params-grid">
                <div><span className="param-label"><GitBranch size={13} /> Rama</span><strong>{report.branch || '—'}</strong></div>
                <div><span className="param-label"><Server size={13} /> Ambiente</span><strong>{report.environment || '—'}</strong></div>
                <div><span className="param-label"><Clock size={13} /> Duración</span><strong>{formatPipelineDuration(report.durationSec)}</strong></div>
                <div><span className="param-label">Ejecutado por</span><strong>{report.triggeredBy || '—'}</strong></div>
                <div><span className="param-label">Tag</span><strong>{report.suiteTag || '—'}</strong></div>
                <div><span className="param-label">{report.finishedAt ? 'Finalizó' : 'Inicio'}</span><strong>{formatPipelineDate(report.finishedAt ?? report.createdAt)}</strong></div>
              </div>
            </div>
          </div>
          <section className="report-meta-card">
            <h3>Etapas del pipeline</h3>
            <RunStages stages={report.stages} />
          </section>
          {showPipelineLogs && <PipelineLogsSection runId={report.runId} token={token}
            canDownloadEvidence={canDownloadEvidence} revalidateReport={resource.refresh} />}
          <section className="report-cases-section">
            <h3>Detalle de escenarios ejecutados</h3>
            <div className="report-cases-list">
              {report.testResults.map((test, index) => {
                const [label, badge, tone] = outcomes[test.outcome] ?? ['Sin clasificación', 'canceled', ''];
                return (
                  <article key={(test.testCaseId ?? test.title) + ':' + index} className={'report-case-item ' + tone}>
                    <div className="report-case-header">
                      <div className="report-case-title">
                        {test.testCaseId && <code className="build-code">{test.testCaseId}</code>}
                        <strong>{test.title}</strong><span className={'status-pill ' + badge}>{label}</span>
                      </div>
                      <span className="table-subtext">{test.durationMs} ms</span>
                    </div>
                    {(test.errorMessage || test.stackTrace) && <div className="report-case-error-box">
                      {test.errorMessage && <p>{test.errorMessage}</p>}
                      {test.stackTrace && <details><summary>Ver traza</summary><pre className="error-stack-pre">{test.stackTrace}</pre></details>}
                    </div>}
                  </article>
                );
              })}
            </div>
            {!report.testResults.length && <p>{active ? 'Los resultados se mostrarán cuando Azure DevOps los publique.' : 'Esta ejecución finalizó sin casos publicados.'}</p>}
          </section>
          <section className="report-cases-section">
            <h3>Reportes y evidencias</h3>
            {artifactLinks.length ? (
              <div className="report-export-actions">
                {artifactLinks.map(({ name, href }, index) => <a key={href + ':' + index} className="btn-exec-secondary"
                  href={href} target="_blank" rel="noopener noreferrer"><Download size={15} /> {name}</a>)}
              </div>
            ) : <p>No hay evidencias disponibles para esta sesión.</p>}
          </section>
        </>
      )}
    </div>
  );
}
