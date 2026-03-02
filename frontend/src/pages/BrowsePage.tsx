import { useState, useEffect, useCallback } from 'react';
import { tools, ToolSearchParams } from '../api/client';
import type { ToolWithOwner } from '../types';
import ToolCard from '../components/ToolCard';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

const CONDITIONS = ['excellent', 'good', 'fair', 'poor'];
const PAGE_SIZE = 12;

export default function BrowsePage() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [condition, setCondition] = useState('');
  const [availableOnly, setAvailableOnly] = useState(true);

  // Debounced search term
  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Pagination state
  const [items, setItems] = useState<ToolWithOwner[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Meta for filter dropdowns
  const [categories, setCategories] = useState<string[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<string[]>([]);

  useEffect(() => {
    tools.meta().then((m) => {
      setCategories(m.categories);
      setNeighborhoods(m.neighborhoods);
    }).catch(() => { /* filters will just be empty */ });
  }, []);

  // Build current search params (without offset)
  const buildParams = useCallback(
    (offset: number): ToolSearchParams => ({
      q: debouncedQ || undefined,
      category: category || undefined,
      neighborhood: neighborhood || undefined,
      condition: condition || undefined,
      availableOnly,
      limit: PAGE_SIZE,
      offset,
    }),
    [debouncedQ, category, neighborhood, condition, availableOnly]
  );

  // Initial load + reset when filters change
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    tools.search(buildParams(0))
      .then((res) => {
        if (!cancelled) {
          setItems(res.tools);
          setTotal(res.total);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [buildParams]);

  // Load more handler
  const handleLoadMore = async () => {
    setLoadingMore(true);
    setError(null);
    try {
      const res = await tools.search(buildParams(items.length));
      setItems((prev) => [...prev, ...res.tools]);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const clearFilters = () => {
    setQ('');
    setCategory('');
    setNeighborhood('');
    setCondition('');
    setAvailableOnly(true);
  };

  const hasFilters = q || category || neighborhood || condition || !availableOnly;
  const hasMore = items.length < total;

  return (
    <div className="browse-page">
      <div className="page-header">
        <h1>Browse Tools</h1>
        <p className="muted">Find tools available in your community</p>
      </div>

      <div className="filters card">
        <div className="filter-row">
          <div className="form-group filter-search">
            <input
              type="search"
              placeholder="Search tools…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search tools"
            />
          </div>

          <div className="form-group">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <select
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              aria-label="Neighborhood"
            >
              <option value="">All neighborhoods</option>
              {neighborhoods.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              aria-label="Condition"
            >
              <option value="">Any condition</option>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            Available only
          </label>

          {hasFilters && (
            <button className="btn btn-ghost" onClick={clearFilters}>
              Clear
            </button>
          )}
        </div>
      </div>

      {loading && <Spinner />}
      <ErrorMessage message={error} />

      {!loading && items.length === 0 && (
        <div className="empty-state">
          <p>No tools found. Try adjusting your filters.</p>
        </div>
      )}

      {items.length > 0 && (
        <>
          <p className="results-count muted">
            Showing {items.length} of {total} tools
          </p>

          <div className="tool-grid">
            {items.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>

          {hasMore && (
            <div className="load-more">
              <button
                className="btn btn-primary"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
