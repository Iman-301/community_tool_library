import { FormEvent, useState } from 'react';
import { tools, ToolInput } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import type { Tool, ToolCondition } from '../types';
import ToolCard from '../components/ToolCard';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

const CATEGORIES = [
  'Power Tools',
  'Hand Tools',
  'Outdoor',
  'Ladders & Scaffolding',
  'Cleaning',
  'Automotive',
  'Painting',
  'Plumbing',
  'Electrical',
  'Other',
];

const CONDITIONS: ToolCondition[] = ['excellent', 'good', 'fair', 'poor'];

interface ToolFormData {
  name: string;
  description: string;
  category: string;
  condition: ToolCondition;
  neighborhood: string;
  deposit: string;
  image_url: string;
  is_available: boolean;
}

function emptyForm(neighborhood: string): ToolFormData {
  return {
    name: '',
    description: '',
    category: CATEGORIES[0],
    condition: 'good',
    neighborhood,
    deposit: '',
    image_url: '',
    is_available: true,
  };
}

function toolToForm(tool: Tool): ToolFormData {
  return {
    name: tool.name,
    description: tool.description || '',
    category: tool.category,
    condition: tool.condition,
    neighborhood: tool.neighborhood,
    deposit: tool.deposit !== null ? String(tool.deposit) : '',
    image_url: tool.image_url || '',
    is_available: tool.is_available === 1,
  };
}

function formToInput(form: ToolFormData): ToolInput {
  return {
    name: form.name.trim(),
    description: form.description.trim() || null,
    category: form.category,
    condition: form.condition,
    neighborhood: form.neighborhood.trim(),
    deposit: form.deposit ? parseFloat(form.deposit) : null,
    image_url: form.image_url.trim() || null,
    is_available: form.is_available,
  };
}

export default function MyToolsPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useAsync(() => tools.mine(), []);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<ToolFormData>(() => emptyForm(user?.neighborhood || ''));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm(user?.neighborhood || ''));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (tool: Tool) => {
    setEditingId(tool.id);
    setForm(toolToForm(tool));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const input = formToInput(form);
      if (editingId) {
        await tools.update(editingId, input);
      } else {
        await tools.create(input);
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tool: Tool) => {
    if (!confirm(`Delete "${tool.name}"? This cannot be undone.`)) return;
    try {
      await tools.delete(tool.id);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const update = <K extends keyof ToolFormData>(field: K, value: ToolFormData[K]) =>
    setForm((f) => ({ ...f, [field]: value }));

  return (
    <div className="my-tools-page">
      <div className="page-header">
        <div>
          <h1>My Tools</h1>
          <p className="muted">Tools you're sharing with the community</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add tool
        </button>
      </div>

      {loading && <Spinner />}
      <ErrorMessage message={error} />

      {data && data.tools.length === 0 && (
        <div className="empty-state">
          <p>You haven't added any tools yet.</p>
          <button className="btn btn-primary" onClick={openCreate}>
            Add your first tool
          </button>
        </div>
      )}

      {data && data.tools.length > 0 && (
        <div className="tool-grid">
          {data.tools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              showOwner={false}
              actions={
                <>
                  <button className="btn btn-sm" onClick={() => openEdit(tool)}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(tool)}>
                    Delete
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit tool' : 'Add tool'}
      >
        <form onSubmit={handleSubmit}>
          <ErrorMessage message={formError} />

          <div className="form-group">
            <label htmlFor="tool-name">Name *</label>
            <input
              id="tool-name"
              type="text"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              required
              maxLength={200}
            />
          </div>

          <div className="form-group">
            <label htmlFor="tool-desc">Description</label>
            <textarea
              id="tool-desc"
              rows={3}
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              maxLength={2000}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="tool-category">Category *</label>
              <select
                id="tool-category"
                value={form.category}
                onChange={(e) => update('category', e.target.value)}
                required
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="tool-condition">Condition *</label>
              <select
                id="tool-condition"
                value={form.condition}
                onChange={(e) => update('condition', e.target.value as ToolCondition)}
                required
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="tool-neighborhood">Neighborhood *</label>
              <input
                id="tool-neighborhood"
                type="text"
                value={form.neighborhood}
                onChange={(e) => update('neighborhood', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="tool-deposit">Deposit ($)</label>
              <input
                id="tool-deposit"
                type="number"
                min="0"
                step="0.01"
                value={form.deposit}
                onChange={(e) => update('deposit', e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="tool-image">Image URL</label>
            <input
              id="tool-image"
              type="url"
              value={form.image_url}
              onChange={(e) => update('image_url', e.target.value)}
              placeholder="https://…"
            />
          </div>

          {editingId && (
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.is_available}
                onChange={(e) => update('is_available', e.target.checked)}
              />
              Available for borrowing
            </label>
          )}

          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add tool'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
