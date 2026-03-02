import { FormEvent, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { tools, requests } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import StarRating from '../components/StarRating';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

function today(): string {
  return new Date().toISOString().split('T')[0];
}

export default function ToolDetailPage() {
  const { id } = useParams<{ id: string }>();
  const toolId = parseInt(id || '0', 10);
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, loading, error } = useAsync(() => tools.get(toolId), [toolId]);

  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      await requests.create({
        tool_id: toolId,
        start_date: startDate,
        end_date: endDate,
        message: message.trim() || null,
      });
      setSuccess(true);
      setTimeout(() => navigate('/requests'), 1500);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to send request');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorMessage message={error} />;
  if (!data) return <ErrorMessage message="Tool not found" />;

  const tool = data.tool;
  const isOwner = user?.id === tool.owner_id;

  return (
    <div className="tool-detail">
      <Link to="/" className="back-link">
        ← Back to browse
      </Link>

      <div className="tool-detail-layout">
        <div className="tool-detail-main card">
          <div className="tool-detail-image">
            {tool.image_url ? (
              <img src={tool.image_url} alt={tool.name} />
            ) : (
              <div className="tool-card-placeholder large">🔧</div>
            )}
          </div>

          <div className="tool-detail-info">
            <h1>{tool.name}</h1>

            <div className="tool-card-meta">
              <span className={`chip chip-${tool.condition === 'excellent' ? 'green' : tool.condition === 'good' ? 'blue' : tool.condition === 'fair' ? 'orange' : 'gray'}`}>
                {tool.condition}
              </span>
              <span className="chip">{tool.category}</span>
              <span className="chip">{tool.neighborhood}</span>
              {!tool.is_available && <span className="chip chip-red">Currently borrowed</span>}
            </div>

            {tool.description && <p className="tool-description">{tool.description}</p>}

            {tool.deposit !== null && tool.deposit > 0 && (
              <div className="tool-deposit-detail">
                <strong>Deposit required:</strong> ${tool.deposit.toFixed(2)}
              </div>
            )}

            <div className="tool-owner-section">
              <h3>Owner</h3>
              <Link to={`/profile/${tool.owner_id}`} className="owner-link">
                <strong>{tool.owner_name}</strong>
              </Link>
              <StarRating value={tool.owner_avg_rating} count={tool.owner_rating_count} />
            </div>
          </div>
        </div>

        {!isOwner && (
          <div className="borrow-form card">
            <h2>Request to borrow</h2>

            {success ? (
              <div className="alert alert-success">
                Request sent! Redirecting to your requests…
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <ErrorMessage message={submitError} />

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="start">Start date</label>
                    <input
                      id="start"
                      type="date"
                      value={startDate}
                      min={today()}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="end">End date</label>
                    <input
                      id="end"
                      type="date"
                      value={endDate}
                      min={startDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="message">Message (optional)</label>
                  <textarea
                    id="message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell the owner what you'll use it for…"
                    maxLength={1000}
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                  {submitting ? 'Sending…' : 'Send request'}
                </button>
              </form>
            )}
          </div>
        )}

        {isOwner && (
          <div className="card">
            <p className="muted">This is your tool. Manage it from{' '}
              <Link to="/my-tools">My Tools</Link>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
