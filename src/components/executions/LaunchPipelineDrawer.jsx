// frontend/src/components/executions/LaunchPipelineDrawer.jsx
import React, { useState, useEffect } from 'react';
import {
  X,
  Play,
  GitBranch,
  Server,
  AlertTriangle,
  Tag,
  Cpu,
  Layers,
} from 'lucide-react';
import { azureDevopsApi } from '../../api/azureDevopsApi';
import '../../styles/LaunchPipelineDrawer.css';

const AVAILABLE_BRANCHES = ['main', 'develop', 'qa', 'release/2.4'];
const AVAILABLE_ENVIRONMENTS = [
  { id: 'QA', label: 'QA Integrado', shared: false },
  { id: 'FLINKQA', label: 'FLINKQA (Oracle / Seguros)', shared: false },
  { id: 'UAT', label: 'UAT Pre-Producción', shared: true },
  { id: 'ABANKSHNQA_BAU', label: 'ABANKSHNQA_BAU', shared: true },
];

export default function LaunchPipelineDrawer({
  suite,
  suites = [],
  onClose,
  onLaunched,
}) {
  const [selectedSuiteId, setSelectedSuiteId] = useState(suite?.id || '');
  const [branch, setBranch] = useState(suite?.defaultBranch || 'main');
  const [environment, setEnvironment] = useState(suite?.defaultEnv || 'QA');
  const [selectedTags, setSelectedTags] = useState(
    suite?.tags?.[0] ? [suite.tags[0]] : ['@smoke']
  );
  const [customTag, setCustomTag] = useState('');
  const [workers, setWorkers] = useState(2);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currentSuite =
    suites.find((item) => item.id === selectedSuiteId) || suite;

  useEffect(() => {
    if (!currentSuite) return;
    setBranch(currentSuite.defaultBranch || 'main');
    setEnvironment(currentSuite.defaultEnv || 'QA');
    setSelectedTags(
      currentSuite.tags?.length ? [currentSuite.tags[0]] : ['@smoke']
    );
    setErrorMsg('');
  }, [currentSuite]);

  const activeEnvObj = AVAILABLE_ENVIRONMENTS.find((e) => e.id === environment);

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = (e) => {
    e.preventDefault();
    const formatted = customTag.trim().startsWith('@')
      ? customTag.trim()
      : `@${customTag.trim()}`;

    if (formatted.length > 1 && !selectedTags.includes(formatted)) {
      setSelectedTags((prev) => [...prev, formatted]);
    }
    setCustomTag('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentSuite) return;

    setIsSubmitting(true);
    setErrorMsg('');

    const payload = {
      pipelineId: currentSuite.pipelineId,
      branch,
      environment,
      tags: selectedTags,
      workers: Number(workers),
    };

    try {
      const response = await azureDevopsApi.triggerPipeline(payload);

      onLaunched({
        buildId: response?.buildId || Math.floor(10000 + Math.random() * 90000),
        buildNumber:
          response?.buildNumber ||
          `20261124.${Math.floor(1 + Math.random() * 20)}`,
        suiteId: currentSuite.id,
        suiteName: currentSuite.name,
        framework: currentSuite.framework,
        branch,
        environment,
        tags: selectedTags,
        pool: currentSuite.pool,
        progress: 10,
        currentStage: 'Preparación del agente y checkout',
        passed: 0,
        failed: 0,
        total: 0,
        startedAt: new Date().toISOString(),
        triggeredBy: 'Kevin López',
      });
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.message ||
          'No se pudo conectar con Azure DevOps. Verifica la configuración del backend.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="launch-drawer-panel"
        onClick={(e) => e.stopPropagation()}
        aria-label="Configurar ejecución de pipeline"
      >
        <div className="drawer-header">
          <div>
            <h2>Lanzar Ejecución en Azure DevOps</h2>
            <p>Parametriza el pipeline antes de encolarlo en el agente</p>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Cerrar panel"
          >
            <X size={20} />
          </button>
        </div>

        <form className="drawer-body" onSubmit={handleSubmit}>
          {/* Selector de Suite */}
          <div className="drawer-field">
            <label htmlFor="suite-select">
              <Layers size={15} />
              <span>Suite Automatizada</span>
            </label>
            <select
              id="suite-select"
              value={selectedSuiteId}
              onChange={(e) => setSelectedSuiteId(e.target.value)}
            >
              {suites.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.framework})
                </option>
              ))}
            </select>
            {currentSuite && (
              <small className="drawer-hint">
                Pipeline ID: <strong>#{currentSuite.pipelineId}</strong> • Pool:{' '}
                <strong>{currentSuite.pool}</strong>
              </small>
            )}
          </div>

          {/* Rama Git */}
          <div className="drawer-field">
            <label htmlFor="branch-select">
              <GitBranch size={15} />
              <span>Rama de Origen (Azure Repos / Bitbucket)</span>
            </label>
            <select
              id="branch-select"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
            >
              {AVAILABLE_BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Ambiente */}
          <div className="drawer-field">
            <label>
              <Server size={15} />
              <span>Ambiente Destino</span>
            </label>
            <div className="env-options-grid">
              {AVAILABLE_ENVIRONMENTS.map((env) => (
                <button
                  key={env.id}
                  type="button"
                  className={`env-option-card ${environment === env.id ? 'selected' : ''}`}
                  onClick={() => setEnvironment(env.id)}
                >
                  <strong>{env.id}</strong>
                  <span>{env.label}</span>
                </button>
              ))}
            </div>

            {activeEnvObj?.shared && (
              <div className="drawer-warning-box" role="alert">
                <AlertTriangle size={16} />
                <span>
                  <strong>Ambiente compartido:</strong> {activeEnvObj.id} utiliza
                  datos transaccionales compartidos con otros equipos de certificación.
                </span>
              </div>
            )}
          </div>

          {/* Etiquetas de ejecución */}
          <div className="drawer-field">
            <label>
              <Tag size={15} />
              <span>Tags / Filtros de Escenarios</span>
            </label>
            <div className="drawer-tags-wrap">
              {(currentSuite?.tags || ['@smoke', '@regression']).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`drawer-tag-chip ${
                    selectedTags.includes(tag) ? 'active' : ''
                  }`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              ))}
              {selectedTags
                .filter((t) => !(currentSuite?.tags || []).includes(t))
                .map((custom) => (
                  <button
                    key={custom}
                    type="button"
                    className="drawer-tag-chip active"
                    onClick={() => toggleTag(custom)}
                  >
                    {custom} ×
                  </button>
                ))}
            </div>

            <div className="custom-tag-row">
              <input
                type="text"
                value={customTag}
                onChange={(e) => setCustomTag(e.target.value)}
                placeholder="Agregar tag personalizado (ej. @jira-1420)"
              />
              <button
                type="button"
                className="btn-exec-secondary"
                onClick={handleAddCustomTag}
              >
                Añadir
              </button>
            </div>
          </div>

          {/* Paralelismo / Workers */}
          <div className="drawer-field">
            <label htmlFor="workers-range">
              <Cpu size={15} />
              <span>Hilos / Workers Paralelos: {workers}</span>
            </label>
            <input
              id="workers-range"
              type="range"
              min="1"
              max="6"
              value={workers}
              onChange={(e) => setWorkers(e.target.value)}
            />
            <small className="drawer-hint">
              Recomendado: 2 workers para UI/Desktop y hasta 4 para pruebas API Karate.
            </small>
          </div>

          {errorMsg && <div className="drawer-error-box">{errorMsg}</div>}

          <div className="drawer-footer">
            <button
              type="button"
              className="btn-exec-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-exec-primary"
              disabled={isSubmitting}
            >
              <Play size={15} />
              <span>{isSubmitting ? 'Encolando pipeline...' : 'Ejecutar Pipeline'}</span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}