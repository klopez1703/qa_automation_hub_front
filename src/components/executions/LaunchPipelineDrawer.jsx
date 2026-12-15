import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { GitBranch, Layers, Play, X } from 'lucide-react';
import { azureDevopsApi } from '../../api/azureDevopsApi';
import { useToast } from '../../context/ToastContext';
import { formatPipelineDuration, normalizePipelineSearch } from './pipelinePresentation';
import '../../styles/LaunchPipelineDrawer.css';

function getParameterDefault({ type, defaultValue, options }) {
  if (type === 'boolean') {
    const value = defaultValue.trim().toLowerCase();
    return value === 'true' || value === 'false' ? value : '';
  }
  if (type === 'select' && options && !options.includes(defaultValue)) return '';
  return defaultValue;
}

function ParameterField({ parameter, value, onChange }) {
  const id = useId();
  const { label, type, defaultValue, required } = parameter;
  const options = parameter.options ?? [defaultValue];

  return (
    <div className="drawer-field">
      <label htmlFor={id}>{label}{required && ' *'}</label>
      {type === 'boolean' ? (
        <select id={id} value={value} required={required} onChange={(event) => onChange(event.target.value)}>
          <option value="">{required ? 'Seleccionar' : 'Usar valor del pipeline'}</option>
          <option value="true">Sí</option>
          <option value="false">No</option>
        </select>
      ) : type === 'select' ? (
        <select id={id} value={value} required={required} onChange={(event) => onChange(event.target.value)}>
          {!options.includes('') && <option value="">{required ? 'Seleccionar' : 'Usar valor del pipeline'}</option>}
          {options.map((option) => <option key={option} value={option}>{option || 'Usar valor del pipeline'}</option>)}
        </select>
      ) : <input id={id} type="text" value={value} required={required} onChange={(event) => onChange(event.target.value)} />}
    </div>
  );
}

function TestInventory({ suite, values }) {
  const [query, setQuery] = useState('');
  const tagField = suite.parameters.find(({ name }) =>
    ['suitetag', 'tag', 'tags'].includes(name.toLowerCase().replace(/[-_]/g, ''))
  );
  const selectedTag = tagField ? normalizePipelineSearch(values[tagField.name] ?? '') : '';
  const included = suite.testCases.filter(({ tags }) =>
    !selectedTag || tags.some((tag) => normalizePipelineSearch(tag) === selectedTag)
  );
  const search = normalizePipelineSearch(query);
  const visible = included.filter(({ id, title }) => normalizePipelineSearch(id + ' ' + title).includes(search));
  const seconds = included.reduce((total, item) => total + item.avgDurationSec, 0);

  return (
    <section className="drawer-inventory" aria-labelledby="drawer-inventory-title">
      <h3 id="drawer-inventory-title">Casos de prueba incluidos</h3>
      {suite.testCases.length ? (
        <>
          <p role="status"><strong>{included.length} {included.length === 1 ? 'escenario' : 'escenarios'}</strong>
            {included.length > 0 && ' · Duración estimada acumulada: ' + formatPipelineDuration(seconds)}
          </p>
          <label className="drawer-field">Buscar por ID o nombre
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          {visible.length > 0 ? (
            <ul>{visible.map(({ id, file, title, avgDurationSec }) => (
              <li key={file + ':' + id}><strong>{id}</strong> {title} · {formatPipelineDuration(avgDurationSec)}</li>
            ))}</ul>
          ) : <p>{included.length ? 'Ningún caso coincide con la búsqueda.' : 'No hay casos para el tag seleccionado.'}</p>}
        </>
      ) : <p>La suite aún no tiene inventario publicado.</p>}
    </section>
  );
}

function PipelineForm({ suite, suites, onSelect, onClose, onLaunched, onUnavailable, token, submitting, setSubmitting }) {
  const [branch, setBranch] = useState('');
  const [values, setValues] = useState(() => Object.fromEntries(
    suite.parameters.map((parameter) => [parameter.name, getParameterDefault(parameter)])
  ));
  const [error, setError] = useState('');
  const pending = useRef(null);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  const toast = useToast();

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const missing = suite.parameters.find(({ name, required }) => required && !values[name].trim());
    if (!branch.trim() || missing) {
      setError(!branch.trim() ? 'Ingresa la rama de origen.' : 'Completa el parámetro ' + missing.label + '.');
      return;
    }

    const templateParameters = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value.trim() !== '')
    );
    const request = new AbortController();
    const { signal } = request;
    pending.current = request;
    setSubmitting(true);
    setError('');
    try {
      const response = await azureDevopsApi.triggerPipeline({ pipelineId: suite.pipelineId, branch: branch.trim(), templateParameters }, token, signal);
      if (signal.aborted) return;
      toast.success('Azure DevOps aceptó la ejecución #' + response.runId + '.');
      onLaunched(response);
    } catch (failure) {
      if (signal.aborted) return;
      if (failure.status === 404) onUnavailable();
      else setError(failure.message);
    } finally {
      pending.current = null;
      if (!signal.aborted) setSubmitting(false);
    }
  }

  return (
    <form className="drawer-body" onSubmit={submit}>
      <fieldset className="drawer-parameters" disabled={submitting}>
        <div className="drawer-field">
          <label htmlFor="suite-select"><Layers size={15} /> Suite automatizada</label>
          <select id="suite-select" value={suite.pipelineId} onChange={(event) => onSelect(Number(event.target.value))}>
            {suites.map((item) => <option key={item.pipelineId} value={item.pipelineId}>{item.displayName}</option>)}
          </select>
          <small className="drawer-hint">Pipeline #{suite.pipelineId}{suite.repositoryName && ' · ' + suite.repositoryName}</small>
        </div>
        <div className="drawer-field">
          <label htmlFor="pipeline-branch"><GitBranch size={15} /> Rama de origen *</label>
          <input id="pipeline-branch" type="text" required value={branch} placeholder="main o refs/heads/main"
            onChange={(event) => setBranch(event.target.value)} />
        </div>
        {suite.parameters.map((parameter) => (
          <ParameterField key={parameter.name} parameter={parameter} value={values[parameter.name]}
            onChange={(value) => setValues((previous) => ({ ...previous, [parameter.name]: value }))} />
        ))}
        {!suite.parameters.length && <p className="drawer-hint">El pipeline utilizará los parámetros predeterminados del YAML.</p>}
      </fieldset>
      <TestInventory suite={suite} values={values} />
      {error && <div role="alert" className="drawer-error-box">{error}</div>}
      <div className="drawer-footer">
        <button type="button" className="btn-exec-secondary" onClick={onClose} disabled={submitting}>Volver</button>
        <button type="submit" className="btn-exec-primary" disabled={submitting}>
          <Play size={15} /> {submitting ? 'Encolando pipeline…' : 'Ejecutar pipeline'}
        </button>
      </div>
    </form>
  );
}

export default function LaunchPipelineDrawer({ suite, suites, token, onSelect, onClose, onLaunched, onUnavailable }) {
  const [submitting, setSubmitting] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    const panel = dialog.current;
    const opener = document.activeElement;
    panel.showModal();
    return () => {
      panel.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className="launch-drawer-panel" aria-labelledby="pipeline-drawer-title" onCancel={(event) => {
      event.preventDefault();
      if (!submitting) onClose();
    }}>
      <div className="drawer-header">
        <h2 id="pipeline-drawer-title">Configurar ejecución de pipeline</h2>
        <button type="button" className="drawer-close-btn" onClick={onClose} disabled={submitting} aria-label="Cerrar panel"><X size={20} /></button>
      </div>
      <PipelineForm key={suite.pipelineId} suite={suite} suites={suites} token={token} onSelect={onSelect}
        onClose={onClose} onLaunched={onLaunched} onUnavailable={onUnavailable} submitting={submitting} setSubmitting={setSubmitting} />
    </dialog>
  );
}
