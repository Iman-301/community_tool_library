import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { requests, ratings } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import type { BorrowRequestDetailed } from '../types';
import StatusBadge from '../components/StatusBadge';
import StarRating, { StarInput } from '../components/StarRating';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

type Tab = 'incoming' | 'outgoing';

export default function RequestsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('incoming');
  const [actionError, setActionError] = useState<string | null>(null);

  const incoming = useAsync(() => requests.incoming(), []);
  const outgoing = useAsync(() => requests.outgoing(), []);

  const [ratingRequest, setRatingRequest] = useState<BorrowRequestDetailed | null>(null);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingError, setRatingError] = useState<string | null>(null);

  const reloadAll = () => {
    incoming.reload();
    outgoing.reload();
  };

  const doAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
      reloadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const openRating = (req: BorrowRequestDetailed) => {
    setRatingRequest(req);
    setStars(5);
    setComment('');
    setRatingError(null);
  };

  const submitRating = async (e: FormEvent) => {
    e.preventDefault();
    if (!ratingRequest) return;
    setRatingSaving(true);
    setRatingError(null);
    try {
      await ratings.create({
        request_id: ratingRequest.id,
        stars,
        comment: comment.trim() || null,
      });
      setRatingRequest(null);
      reloadAll();
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Failed to submit rating');
    } finally {
      setRatingSaving(false);
    }
  };

  const renderRequest = (req: BorrowRequestDetailed, perspective: Tab) => {
    const isIncoming = perspective === 'incoming';
    const otherPartyName = isIncoming ? req.borrower_name : req.owner_name;
    const otherPartyId = isIncoming ? req.borrower_id : req.owner_id;
    const otherPartyRating = isIncoming ? req.borrower_avg_rating : req.owner_avg_rating;
    const otherPartyCount = isIncoming ? req.borrower_rating_count : req.owner_rating_count;
    const iAmBorrower = user?.id === req.borrower_id;
    const iRated = iAmBorrower ? req.borrower_rated === 1 : req.owner_rated === 1;

    return (
      <div key={req.id} className="request-card card">
        <div className="request-header">
          <div className="request-tool">
            {req.tool_image_url ? (
              <img src={req.tool_image_url} alt="" className="request-thumb" />
            ) : (
              <div className="request-thumb placeholder">🔧</div>
            )}
            <div>
              <Link to={`/tools/${req.tool_id}`} className="request-tool-name">
                {req.tool_name}
              </Link>
              <div className="request-dates">
                {req.start_date} → {req.end_date}
              </div>
            </div>
          </div>
          <StatusBadge status={req.status} isOverdue={req.is_overdue === 1} />
        </div>

        <div className="request-party">
          <span className="muted">{isIncoming ? 'Borrower:' : 'Owner:'}</span>{' '}
          <Link to={`/profile/${otherPartyId}`}>{otherPartyName}</Link>
          <StarRating value={otherPartyRating} count={otherPartyCount} size="sm" />
        </div>

        {req.message && <div className="request-message">"{req.message}"</div>}

        <div className="request-actions">
          {isIncoming && req.status === 'pending' && (
            <>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => doAction(() => requests.approve(req.id))}
              >
                Approve
              </button>
              <button
                className="btn btn-sm btn-danger"
                onClick={() => doAction(() => requests.reject(req.id))}
              >
                Reject
              </button>
            </>
          )}

          {isIncoming && req.status === 'approved' && (
            <button
              className="btn btn-sm btn-primary"
              onClick={() => doAction(() => requests.markReturned(req.id))}
            >
              Mark as returned
            </button>
          )}

          {!isIncoming && req.status === 'pending' && (
            <button
              className="btn btn-sm"
              onClick={() => doAction(() => requests.cancel(req.id))}
            >
              Cancel request
            </button>
          )}

          {req.status === 'returned' && !iRated && (
            <button className="btn btn-sm btn-primary" onClick={() => openRating(req)}>
              Rate {isIncoming ? 'borrower' : 'owner'}
            </button>
          )}

          {req.status === 'returned' && iRated && (
            <span className="muted">✓ You rated this transaction</span>
          )}
        </div>
      </div>
    );
  };

  const activeData = tab === 'incoming' ? incoming : outgoing;
  const activeList = activeData.data?.requests || [];

  const overdueCount =
    (incoming.data?.requests.filter((r) => r.is_overdue).length || 0) +
    (outgoing.data?.requests.filter((r) => r.is_overdue).length || 0);

  return (
    <div className="requests-page">
      <div className="page-header">
        <h1>Borrow Requests</h1>
        {overdueCount > 0 && (
          <span className="badge badge-overdue">{overdueCount} overdue</span>
        )}
      </div>

      <ErrorMessage message={actionError} />

      <div className="tabs">
        <button
          className={`tab ${tab === 'incoming' ? 'active' : ''}`}
          onClick={() => setTab('incoming')}
        >
          Incoming ({incoming.data?.requests.length || 0})
        </button>
        <button
          className={`tab ${tab === 'outgoing' ? 'active' : ''}`}
          onClick={() => setTab('outgoing')}
        >
          Outgoing ({outgoing.data?.requests.length || 0})
        </button>
      </div>

      {activeData.loading && <Spinner />}
      <ErrorMessage message={activeData.error} />

      {!activeData.loading && activeList.length === 0 && (
        <div className="empty-state">
          <p>
            {tab === 'incoming'
              ? 'No one has requested your tools yet.'
              : "You haven't requested any tools yet."}
          </p>
        </div>
      )}

      <div className="request-list">
        {activeList.map((req) => renderRequest(req, tab))}
      </div>

      <Modal
        isOpen={ratingRequest !== null}
        onClose={() => setRatingRequest(null)}
        title="Rate transaction"
      >
        {ratingRequest && (
          <form onSubmit={submitRating}>
            <ErrorMessage message={ratingError} />

            <p className="muted">
              How was your experience with{' '}
              <strong>
                {user?.id === ratingRequest.borrower_id
                  ? ratingRequest.owner_name
                  : ratingRequest.borrower_name}
              </strong>
              ?
            </p>

            <div className="form-group">
              <label>Rating</label>
              <StarInput value={stars} onChange={setStars} />
            </div>

            <div className="form-group">
              <label htmlFor="rating-comment">Comment (optional)</label>
              <textarea
                id="rating-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setRatingRequest(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={ratingSaving}>
                {ratingSaving ? 'Submitting…' : 'Submit rating'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
