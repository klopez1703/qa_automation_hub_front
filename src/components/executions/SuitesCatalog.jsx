import { useState } from 'react';
import { Search, Play, Clock, GitBranch, Tag } from 'lucide-react';
import { formatPipelineDuration, normalizePipelineSearch, pipelineStatus } from './pipelinePresentation';

export default function SuitesCatalog({ suites, onLaunchSuite, featured = false }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('');
  const [technology, setTechnology] = useState('');
  const categories = [...new Set(suites.map((suite) => suite.category))].sort();
  const technologies = [...new Set(suites.flatMap((suite) => suite.stack))].sort();
  const selectedCategory = categories.includes(category) ? category : '';
  const selectedTechnology = technologies.includes(technology) ? technology : '';
  const query = normalizePipelineSearch(searchQuery);
  const filteredSuites = suites.filter((suite) =>
    (!selectedCategory || suite.category === selectedCategory) &&
    (!selectedTechnology || suite.stack.includes(selectedTechnology)) &&
    [suite.displayName, suite.pipelineName, suite.repositoryName, ...suite.stack,
      ...suite.testCases.flatMap(({ tags }) => tags)]
      .some((value) => normalizePipelineSearch(value).includes(query))
  );

  if (!suites.length) return <div className="catalog-empty-state">No hay suites de QA en el catálogo.</div>;

  return (
    <div className="suites-catalog">
      {!featured && (
        <>
          <div className="catalog-toolbar">
            <div className="catalog-search-box">
              <Search size={16} className="catalog-search-icon" aria-hidden="true" />
              <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar suite, repositorio, tecnología o tag…" aria-label="Buscar suite de pruebas" />
            </div>
            <label className="pipeline-filter">Tecnología
              <select value={selectedTechnology} onChange={(event) => setTechnology(event.target.value)}>
                <option value="">Todas</option>
                {technologies.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
          </div>
          <div className="catalog-category-pills" role="group" aria-label="Filtrar por categoría">
            {['', ...categories].map((item) => (
              <button key={item} type="button" aria-pressed={item === selectedCategory}
                className={'category-pill-btn' + (item === selectedCategory ? ' active' : '')}
                onClick={() => setCategory(item)}>{item || 'Todas las categorías'}</button>
            ))}
          </div>
        </>
      )}
      {filteredSuites.length === 0 ? (
        <div className="catalog-empty-state">
          <p>No se encontraron suites con los filtros aplicados.</p>
          <button type="button" className="btn-exec-secondary" onClick={() => {
            setSearchQuery(''); setCategory(''); setTechnology('');
          }}>Limpiar filtros</button>
        </div>
      ) : (
        <div className="suites-cards-grid">
          {filteredSuites.map((suite) => {
            const [label, tone] = suite.lastRun ? pipelineStatus(suite.lastRun) : ['Sin ejecuciones', 'canceled'];
            return (
              <article key={suite.pipelineId} className="suite-item-card">
                <div className="suite-card-top">
                  <span className="suite-category-tag">{suite.category}</span>
                  <span className={'status-pill ' + tone}>{suite.lastRun ? 'Último: ' : ''}{label}</span>
                </div>
                <div className="suite-card-body">
                  <h3>{suite.displayName}</h3>
                  {suite.description && <p className="suite-description">{suite.description}</p>}
                  <div className="suite-meta-list">
                    {suite.repositoryName && <div className="suite-meta-row"><GitBranch size={14} /> {suite.repositoryName}</div>}
                    <div className="suite-meta-row"><Clock size={14} /> Duración estimada: {suite.estimatedDurationMin > 0 ? formatPipelineDuration(suite.estimatedDurationMin * 60) : '—'}</div>
                  </div>
                  <div className="suite-tags-row">
                    {[...new Set(suite.stack)].map((item) => <span key={item} className="suite-mini-tag"><Tag size={11} />{item}</span>)}
                  </div>
                </div>
                <div className="suite-card-footer">
                  <span className="suite-pool-label">Pipeline #{suite.pipelineId}</span>
                  <button type="button" className="btn-exec-primary" aria-label={'Configurar y ejecutar ' + suite.displayName}
                    onClick={() => onLaunchSuite(suite)}><Play size={14} /> Configurar y ejecutar</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
