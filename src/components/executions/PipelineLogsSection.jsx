import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { azureDevopsApi } from '../../api/azureDevopsApi';
import PipelineRequestState from './PipelineRequestState';
import { formatPipelineTime } from './pipelinePresentation';
import { usePipelineQuery } from './usePipelineQuery';

function saveLogFile(file, runId) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pipeline-' + runId + '.txt';
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function LogFailure({ failure, onSelectLog }) {
  const finishedAt = formatPipelineTime(failure.finishedAt);
  const metadata = [
    ['Etapa', failure.stage],
    ['Job', failure.job],
    ['Paso', failure.task],
    ['Intento', failure.attempt],
  ].filter(([, value]) => value !== undefined && value !== '');

  return (
    <article className="report-case-item case-fail">
      <div className="report-case-header pipeline-log-failure-heading">
        <strong>{failure.name}</strong>
        {onSelectLog && failure.logId !== undefined && (
          <button type="button" className="btn-exec-secondary" onClick={() => onSelectLog(failure.logId)}
            aria-label={'Ver log de ' + failure.name}>Ver log</button>
        )}
      </div>
      {metadata.length > 0 && <dl className="pipeline-log-metadata">
        {metadata.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>}
      <p className="table-subtext">
        {finishedAt ? <>El paso finalizó a las <time dateTime={failure.finishedAt}>{finishedAt}</time> (hora de Honduras).</>
          : 'Azure no informó la hora de finalización del paso.'}
      </p>
      {failure.messages.length > 0 && <ul className="pipeline-log-messages">
        {failure.messages.map((message, index) => <li key={index}>{message}</li>)}
      </ul>}
    </article>
  );
}

function LogPreview({ runId, logId, token, onForbidden, revalidateReport }) {
  const load = useCallback(async (signal) => {
    try {
      return await azureDevopsApi.getRunLogPreview(runId, logId, token, signal);
    } catch (error) {
      if (!signal.aborted && (error.status === 403 || error.status === 404)) {
        if (error.status === 403) onForbidden();
        revalidateReport();
      }
      throw error;
    }
  }, [runId, logId, token, onForbidden, revalidateReport]);
  const preview = usePipelineQuery(load);
  const log = preview.error ? null : preview.data;
  const errorAt = formatPipelineTime(log?.errorAt);

  return (
    <div className="pipeline-log-preview">
      {preview.errorStatus === 404
        ? <p role="status" className="table-subtext">La evidencia no está disponible.</p>
        : <PipelineRequestState resource={preview} title="No se pudo cargar el log." />}
      {log && <>
        <p className="table-subtext">
          <strong>Primer error registrado</strong>{errorAt
            ? <> · <time dateTime={log.errorAt}>{errorAt}</time> (hora de Honduras)</>
            : ' · Azure no informó la hora.'}
        </p>
        {log.truncated && <p className="table-subtext">Vista previa recortada.</p>}
        {log.text ? <pre className="error-stack-pre pipeline-log-text" tabIndex={0} aria-label={'Texto del log ' + logId}>{log.text}</pre>
          : <p className="table-subtext">Este log está vacío.</p>}
      </>}
    </div>
  );
}

export default function PipelineLogsSection({ runId, token, canDownloadEvidence, revalidateReport }) {
  const headingId = useId();
  const [selectedLogId, setSelectedLogId] = useState(null);
  const [accessRevoked, setAccessRevoked] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const downloadRequest = useRef(null);
  const loadIndex = useCallback(async (signal) => {
    try {
      return await azureDevopsApi.getRunLogs(runId, token, signal);
    } catch (error) {
      if (!signal.aborted && (error.status === 403 || error.status === 404)) revalidateReport();
      throw error;
    }
  }, [runId, token, revalidateReport]);
  const index = usePipelineQuery(loadIndex);
  const canUseEvidence = Boolean(canDownloadEvidence && !accessRevoked && index.data);
  const { logs = [], failures = [] } = index.data ?? {};
  const hasLogs = logs.length > 0 || failures.some(({ logId }) => logId !== undefined);

  useLayoutEffect(() => () => downloadRequest.current?.abort(), [runId, token, canUseEvidence]);

  const revokeAccess = useCallback(() => {
    downloadRequest.current?.abort();
    setAccessRevoked(true);
    setSelectedLogId(null);
    setDownloadError('');
  }, []);

  async function download() {
    if (!canUseEvidence || !hasLogs || downloadRequest.current) return;
    const request = new AbortController();
    const { signal } = request;
    downloadRequest.current = request;
    setDownloading(true);
    setDownloadError('');
    try {
      const file = await azureDevopsApi.downloadRunLogs(runId, token, signal);
      if (!signal.aborted) saveLogFile(file, runId);
    } catch (error) {
      if (!signal.aborted) {
        if (error.status === 403 || error.status === 404) {
          if (error.status === 403) revokeAccess();
          else setDownloadError('La evidencia no está disponible.');
          revalidateReport();
        } else {
          setDownloadError(error.message && !error.message.trimStart().startsWith('<')
            ? error.message : 'Intenta descargar los logs nuevamente.');
        }
      }
    } finally {
      downloadRequest.current = null;
      setDownloading(false);
    }
  }

  return (
    <section className="report-meta-card pipeline-logs-section" aria-labelledby={headingId}>
      <div className="pipeline-section-heading">
        <h3 id={headingId}>Logs del pipeline</h3>
        {canUseEvidence && <button type="button" className="btn-exec-secondary" onClick={download}
          disabled={downloading || !hasLogs}>
          <Download size={15} /> {downloading ? 'Descargando logs…' : 'Descargar logs (.txt)'}
        </button>}
      </div>
      <PipelineRequestState resource={index} title="No se pudo cargar el resumen de logs." />
      {accessRevoked && <p role="alert" className="table-subtext">Ya no tienes permiso para ver o descargar el texto de los logs.</p>}
      {canUseEvidence && downloadError && <p role="alert" className="table-subtext">No se pudo descargar el archivo. {downloadError}</p>}
      {index.data && <>
        {failures.length > 0 && <div className="report-cases-list">
          {failures.map((failure) => <LogFailure key={failure.id} failure={failure}
            onSelectLog={canUseEvidence ? setSelectedLogId : undefined} />)}
        </div>}
        {!hasLogs && <p className="table-subtext">Azure DevOps no informó logs para esta ejecución.</p>}
        {hasLogs && !canDownloadEvidence && <p className="table-subtext">Se requiere el permiso de descarga de evidencias para ver el texto de los logs.</p>}
        {hasLogs && canUseEvidence && <>
          <label className="pipeline-filter pipeline-log-picker">
            Log del pipeline
            <select value={selectedLogId ?? ''} onChange={(event) => {
              setSelectedLogId(event.target.value === '' ? null : Number(event.target.value));
            }}>
              <option value="">Selecciona un log</option>
              {selectedLogId !== null && !logs.some(({ logId }) => selectedLogId === logId) &&
                <option value={selectedLogId}>Log #{selectedLogId}</option>}
              {logs.map(({ logId, name, lineCount }) => <option key={logId} value={logId}>
                {name}{lineCount !== undefined ? ' · ' + lineCount + ' líneas' : ''}
              </option>)}
            </select>
          </label>
          {selectedLogId !== null && <LogPreview key={selectedLogId} runId={runId} logId={selectedLogId}
            token={token} onForbidden={revokeAccess} revalidateReport={revalidateReport} />}
        </>}
      </>}
    </section>
  );
}
