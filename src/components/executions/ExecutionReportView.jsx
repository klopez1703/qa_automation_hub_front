// frontend/src/components/executions/ExecutionReportView.jsx
import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Download,
  CheckCircle2,
  XCircle,
  GitBranch,
  Server,
  Clock,
  FileSpreadsheet,
  AlertCircle,
} from 'lucide-react';
import { azureDevopsApi } from '../../api/azureDevopsApi';

const MOCK_REPORT = {
  id: 'run-9831',
  buildNumber: '20261123.5',
  suiteName: 'Core Bancario T24 — Ventanilla',
  framework: 'Serenity BDD • Java 17',
  branch: 'main',
  environment: 'UAT',
  pool: 'SUTs Automatizacion QA',
  duration: '11m 48s',
  executedBy: 'Kevin López',
  finishedAt: '2026-11-23 16:45',
  passed: 11,
  failed: 2,
  total: 13,
  excelReportUrl: null,
  testCases: [
    {
      id: 'TC-01',
      name: 'Depósito en efectivo cuenta de ahorro Lempiras (TT)',
      status: 'passed',
      duration: '42s',
    },
    {
      id: 'TC-02',
      name: 'Transferencia entre cuentas propias mismo titular (FT)',
      status: 'passed',
      duration: '51s',
    },
    {
      id: 'TC-03',
      name: 'Depósito masivo con validación de límite diario',
      status: 'failed',
      duration: '1m 18s',
      errorMessage:
        'AssertionError: El código de transacción FT26328XXXX no se reflejó en el comprobante dentro del timeout de 15000ms.',
      stackTrace:
        'at com.ficohsa.t24.tasks.ValidarComprobante.performAs(ValidarComprobante.java:64)\nat net.serenitybdd.screenplay.Actor.performTask(Actor.java:299)',
    },
    {
      id: 'TC-04',
      name: 'Reverso de operación de ventanilla por supervisor',
      status: 'failed',
      duration: '1m 05s',
      errorMessage:
        'ElementNotInteractableException: El botón Autorizar (ID: commitBtn) permaneció deshabilitado en ambiente UAT.',
      stackTrace:
        'at com.ficohsa.t24.interactions.AutorizarTransaccion.performAs(AutorizarTransaccion.java:41)',
    },
  ],
};

export default function ExecutionReportView({ runId, onBack }) {
  const [report, setReport] = useState(MOCK_REPORT);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!runId) return;

    let isMounted = true;
    setLoading(true);

    azureDevopsApi
      .getRunReport(runId)
      .then((data) => {
        if (isMounted && data) setReport(data);
      })
      .catch(() => {
        // Mantiene el reporte de respaldo si el endpoint aún no responde
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [runId]);

  const passPercentage =
    report.total > 0 ? Math.round((report.passed / report.total) * 100) : 0;

  const handleDownloadTrace = () => {
    const failedCases = (report.testCases || []).filter((tc) => tc.status === 'failed');
    const lines = [
      `REPORTE DE TRAZA QA - ${report.suiteName}`,
      `Build: #${report.buildNumber} | Rama: ${report.branch} | Ambiente: ${report.environment}`,
      `Fecha: ${report.finishedAt} | Ejecutor: ${report.executedBy}`,
      `Resultado: ${report.passed} aprobados, ${report.failed} fallidos de ${report.total} casos`,
      '====================================================================',
      '',
      ...failedCases.map(
        (fc) =>
          `[${fc.id}] ${fc.name}\nError: ${fc.errorMessage}\nTrace:\n${fc.stackTrace || 'N/A'}\n--------------------------------------------------------------------`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trace-${report.buildNumber}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="report-view-container">
      {/* Barra superior */}
      <div className="report-top-bar">
        <button type="button" className="btn-exec-secondary" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Volver al Historial</span>
        </button>

        <div className="report-export-actions">
          {report.excelReportUrl && (
            <a
              href={report.excelReportUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-exec-secondary"
            >
              <FileSpreadsheet size={15} />
              <span>Descargar Matriz Excel</span>
            </a>
          )}

          <button
            type="button"
            className="btn-exec-primary"
            onClick={handleDownloadTrace}
          >
            <Download size={15} />
            <span>Descargar Log (.txt)</span>
          </button>
        </div>
      </div>

      {loading && <p className="table-subtext">Cargando resultados de Azure DevOps...</p>}

      {/* Resumen superior + Dona */}
      <div className="report-summary-grid">
        <div className="report-donut-card">
          <div
            className="report-donut-chart"
            style={{
              background: `conic-gradient(#16a34a 0% ${passPercentage}%, #dc2626 ${passPercentage}% 100%)`,
            }}
          >
            <div className="report-donut-hole">
              <strong>{passPercentage}%</strong>
              <span>Éxito</span>
            </div>
          </div>

          <div className="report-donut-legend">
            <div>
              <span className="legend-dot ok" /> Aprobados: <strong>{report.passed}</strong>
            </div>
            <div>
              <span className="legend-dot fail" /> Fallidos: <strong>{report.failed}</strong>
            </div>
            <div>
              <span className="legend-dot total" /> Total: <strong>{report.total}</strong>
            </div>
          </div>
        </div>

        <div className="report-meta-card">
          <div className="report-meta-header">
            <span className="build-number-badge">Build #{report.buildNumber}</span>
            <h2>{report.suiteName}</h2>
            <p>{report.framework}</p>
          </div>

          <div className="report-params-grid">
            <div>
              <span className="param-label">
                <GitBranch size={13} /> Rama
              </span>
              <strong>{report.branch}</strong>
            </div>
            <div>
              <span className="param-label">
                <Server size={13} /> Ambiente
              </span>
              <strong>{report.environment}</strong>
            </div>
            <div>
              <span className="param-label">
                <Clock size={13} /> Duración
              </span>
              <strong>{report.duration}</strong>
            </div>
            <div>
              <span className="param-label">Ejecutado por</span>
              <strong>{report.executedBy}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Listado de escenarios */}
      <div className="report-cases-section">
        <h3>Detalle de Escenarios Ejecutados</h3>
        <div className="report-cases-list">
          {(report.testCases || []).map((tc) => {
            const isPassed = tc.status === 'passed';

            return (
              <div
                key={tc.id}
                className={`report-case-item ${isPassed ? 'case-ok' : 'case-fail'}`}
              >
                <div className="report-case-header">
                  <div className="report-case-title">
                    {isPassed ? (
                      <CheckCircle2 size={17} className="text-ok" />
                    ) : (
                      <XCircle size={17} className="text-fail" />
                    )}
                    <code className="build-code">{tc.id}</code>
                    <strong>{tc.name}</strong>
                  </div>
                  <span className="table-subtext">{tc.duration}</span>
                </div>

                {!isPassed && tc.errorMessage && (
                  <div className="report-case-error-box">
                    <div className="error-msg-line">
                      <AlertCircle size={15} />
                      <span>{tc.errorMessage}</span>
                    </div>
                    {tc.stackTrace && (
                      <pre className="error-stack-pre">{tc.stackTrace}</pre>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}