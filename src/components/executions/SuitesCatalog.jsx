// frontend/src/components/executions/SuitesCatalog.jsx
import React, { useState, useMemo } from 'react';
import {
  Search,
  Play,
  GitBranch,
  Clock,
  Cpu,
  CheckCircle2,
  XCircle,
  Tag,
} from 'lucide-react';
import {Can} from '../Can';

const CATEGORIES = ['Todas', 'API', 'Web E2E', 'Core Bancario', 'Desktop / Legacy'];

export default function SuitesCatalog({ suites = [], onLaunchSuite }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');

  const filteredSuites = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return suites.filter((suite) => {
      const matchesCategory =
        selectedCategory === 'Todas' || suite.category === selectedCategory;

      if (!matchesCategory) return false;
      if (!query) return true;

      const inName = suite.name?.toLowerCase().includes(query);
      const inRunner = suite.runner?.toLowerCase().includes(query);
      const inFramework = suite.framework?.toLowerCase().includes(query);
      const inTags = suite.tags?.some((t) => t.toLowerCase().includes(query));

      return inName || inRunner || inFramework || inTags;
    });
  }, [suites, searchQuery, selectedCategory]);

  return (
    <div className="suites-catalog">
      {/* Barra de búsqueda y filtros */}
      <div className="catalog-toolbar">
        <div className="catalog-search-box">
          <Search size={16} className="catalog-search-icon" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar suite, runner, framework o @tag..."
            aria-label="Buscar suite de pruebas"
          />
        </div>

        <div className="catalog-category-pills" role="group" aria-label="Filtrar por categoría">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`category-pill-btn ${selectedCategory === category ? 'active' : ''}`}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Suites */}
      {filteredSuites.length === 0 ? (
        <div className="catalog-empty-state">
          <p>No se encontraron suites que coincidan con los filtros aplicados.</p>
          <button
            type="button"
            className="btn-exec-secondary"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('Todas');
            }}
          >
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="suites-cards-grid">
          {filteredSuites.map((suite) => {
            const isSucceeded = suite.lastStatus === 'succeeded';

            return (
              <article key={suite.id} className="suite-item-card">
                <div className="suite-card-top">
                  <span className="suite-category-tag">{suite.category}</span>

                  <span className={`status-pill ${isSucceeded ? 'succeeded' : 'failed'}`}>
                    {isSucceeded ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                    <span>{isSucceeded ? 'Última OK' : 'Con fallos'}</span>
                  </span>
                </div>

                <div className="suite-card-body">
                  <h3>{suite.name}</h3>
                  <p className="suite-framework">{suite.framework}</p>
                  <p className="suite-description">{suite.description}</p>

                  <div className="suite-meta-list">
                    <div className="suite-meta-row" title="Runner o entrada principal">
                      <Cpu size={14} />
                      <code>{suite.runner}</code>
                    </div>

                    <div className="suite-meta-row">
                      <GitBranch size={14} />
                      <span>
                        Rama base: <strong>{suite.defaultBranch}</strong> • Amb:{' '}
                        <strong>{suite.defaultEnv}</strong>
                      </span>
                    </div>

                    <div className="suite-meta-row">
                      <Clock size={14} />
                      <span>
                        Duración est.: {suite.estimatedDuration} • Éxito:{' '}
                        <strong>{suite.passRate}%</strong>
                      </span>
                    </div>
                  </div>

                  {Array.isArray(suite.tags) && suite.tags.length > 0 && (
                    <div className="suite-tags-row">
                      {suite.tags.map((tag) => (
                        <span key={tag} className="suite-mini-tag">
                          <Tag size={11} />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="suite-card-footer">
                  <span className="suite-pool-label">Pool: {suite.pool}</span>

                  <Can permission="executions.run">
                    <button
                      type="button"
                      className="btn-exec-primary"
                      onClick={() => onLaunchSuite(suite)}
                    >
                      <Play size={14} />
                      <span>Configurar y Ejecutar</span>
                    </button>
                  </Can>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}