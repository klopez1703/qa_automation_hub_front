export default function PipelineRequestState({ resource, title }) {
  if (resource.error) {
    return (
      <div role="alert" className="pipeline-request-error">
        <span><strong>{title}</strong> {resource.error}{resource.data && ' Se muestran los últimos datos recibidos.'}</span>
        <button type="button" className="btn-exec-secondary" onClick={resource.refresh} disabled={resource.loading}>Reintentar</button>
      </div>
    );
  }
  return resource.loading && !resource.data ? <p role="status" className="table-subtext">Consultando Azure DevOps…</p> : null;
}
