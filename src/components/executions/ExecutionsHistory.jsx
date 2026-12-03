// frontend/src/components/executions/ExecutionsHistory.jsx
import React, { useState, useMemo } from 'react';
import {
  Search,
  FileText,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Slash,
  GitBranch,
  Clock,
} from 'lucide-react';
import {Can} from '../Can';

// Datos iniciales de respaldo si aún no hay historial devuelto por el backend
const FALLBACK_HISTORY = [
  {
    id: 'run-9842',
    buildNumber: '20261124.2',
    suiteId: 'suite-remesas-karate',
    suiteName: 'Remesas API Regression',
    branch: 'main',
    environment: 'QA',
    result: 'succeeded',
    passed: 24,
    failed: 0,
    total: 24,
    duration: '4m 12s',
    executedBy: 'Schedule (09:30 AM)',
    finishedAt: '2026-11-24 09:34',
  },
  {
    id: 'run-9839',
    buildNumber: '20261124.1',
    suiteId: 'suite-pos-screenplay',
    suiteName: 'Portal de Lirica & POS Web E2E',
    branch: 'develop',
    environment: 'QA',
    result: 'succeeded',
    passed: 18,
    failed: 0,
    total: 18,
    duration: '7m 30s',
    executedBy: 'Kevin López',
    finishedAt: '2026-11-24 08:50',
  },
  {
    id: 'run-9831',
    buildNumber: '20261123.5',
    suiteId: 'suite-t24-ventanilla',
    suiteName: 'Core Bancario T24 — Ventanilla',
    branch: 'main',
    environment: 'UAT',
    result: 'failed',
    passed: 11,
    failed: 2,
    total: 13,
    duration: '11m 48s',
    executedBy: 'Kevin López',
    finishedAt: '2026-11-23 16:45',
  },
];

export default function ExecutionsHistory({
  runs = [],
  onViewReport,
  onRerunSuite,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const sourceRuns = runs.length > 0 ? runs : FALLBACK_HISTORY;

  const filteredRuns = useMemo(() => {
    const q = query.trim().toLowerCase();

    return sourceRuns.filter((item) => {
      if (statusFilter !== 'all' && item.result !== statusFilter) return false;
      if (!q) return true;

      return (
        item.suiteName?.toLowerCase().includes(q) ||
        item.buildNumber?.toLowerCase().includes(q) ||
        item.environment?.toLowerCase().includes(q) ||
        item.executedBy?.toLowerCase().includes(q)
      );
    });
  }, [sourceRuns, statusFilter, query]);

  const renderStatusBadge = (result) => {
    if (result === 'succeeded') {
      return (
        <span className="status-pill succeeded">
          <CheckCircle2 size={13} />
          <span>Exitoso</span>
        </span>
      );
    }
    if (result === 'failed') {
      return (
        <span className="status-pill failed">
          <XCircle size={13} />
          <span>Fallido</span>
        </span>
      );
    }
    return (
      <span className="status-pill canceled">
        <Slash size={13} />
        <span>Cancelado</span>
      </span>
    );
  };

  return (
    <div className="history-view-container">
      {/* Barra de filtros */}
      <div className="catalog-toolbar">
        <div className="catalog-search-box">
          <Search size={16} className="catalog-search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar por build, suite, ambiente o ejecutor..."
          />
        </div>

        <div className="catalog-category-pills">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'succeeded', label: 'Exitosos' },
            { id: 'failed', label: 'Fallidos' },
            { id: 'canceled', label: 'Cancelados' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`category-pill-btn ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla de resultados */}
      <div className="history-table-wrapper">
        <table className="executions-table">
          <thead>
            <tr>
              <th>Build</th>
              <th>Suite Automatizada</th>
              <th>Rama / Ambiente</th>
              <th>Estado</th>
              <th>Casos (OK / Fail)</th>
              <th>Duración</th>
              <th>Ejecutado por</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredRuns.length === 0 ? (
              <tr>
                <td colSpan="8" className="table-empty-cell">
                  No hay ejecuciones registradas con el filtro seleccionado.
                </td>
              </tr>
            ) : (
              filteredRuns.map((run) => (
                <tr key={run.id || run.buildNumber}>
                  <td>
                    <code className="build-code">#{run.buildNumber}</code>
                  </td>
                  <td>
                    <strong>{run.suiteName}</strong>
                    <div className="table-subtext">{run.finishedAt}</div>
                  </td>
                  <td>
                    <div className="table-branch-cell">
                      <GitBranch size={13} />
                      <span>{run.branch}</span>
                      <span className="env-mini-badge">{run.environment}</span>
                    </div>
                  </td>
                  <td>{renderStatusBadge(run.result)}</td>
                  <td>
                    <span className="cases-ratio">
                      <strong className="text-ok">{run.passed}</strong> /{' '}
                      <strong className={run.failed > 0 ? 'text-fail' : ''}>
                        {run.failed}
                      </strong>{' '}
                      <span className="table-subtext">({run.total} total)</span>
                    </span>
                  </td>
                  <td>
                    <span className="table-duration">
                      <Clock size={13} /> {run.duration}
                    </span>
                  </td>
                  <td>{run.executedBy}</td>
                  <td>
                    <div className="table-actions-cell">
                      <button
                        type="button"
                        className="btn-exec-secondary"
                        onClick={() => onViewReport(run.id || run.buildNumber)}
                        title="Ver detalle y evidencias"
                      >
                        <FileText size={14} />
                        <span>Reporte</span>
                      </button>

                      {run.suiteId && (
                        <Can permission="executions.run">
                          <button
                            type="button"
                            className="btn-exec-secondary"
                            onClick={() => onRerunSuite(run.suiteId)}
                            title="Volver a ejecutar suite"
                          >
                            <RotateCcw size={14} />
                          </button>
                        </Can>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}