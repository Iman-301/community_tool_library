import { useParams } from 'react-router-dom';
import { users } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../contexts/AuthContext';
import StarRating from '../components/StarRating';
import ToolCard from '../components/ToolCard';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const userId = parseInt(id || '0', 10);
  const { user: currentUser } = useAuth();

  const { data, loading, error } = useAsync(() => users.profile(userId), [userId]);

  if (loading) return <Spinner />;
  if (error) return <ErrorMessage message={error} />;
  if (!data) return <ErrorMessage message="User not found" />;

  const { user, ratings, tools } = data;
  const isOwnProfile = currentUser?.id === user.id;

  return (
    <div className="profile-page">
      <div className="profile-header card">
        <div className="profile-avatar">{user.name.charAt(0).toUpperCase()}</div>
        <div className="profile-info">
          <h1>
            {user.name}
            {isOwnProfile && <span className="muted"> (you)</span>}
          </h1>
          <p className="muted">{user.neighborhood}</p>
          {user.is_suspended === 1 && (
            <span className="badge badge-rejected">Suspended</span>
          )}
          <StarRating value={user.avg_rating} count={user.rating_count} size="lg" />
          <p className="muted">Member since {new Date(user.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      <section className="profile-section">
        <h2>Tools ({tools.length})</h2>
        {tools.length === 0 ? (
          <p className="muted">No tools listed.</p>
        ) : (
          <div className="tool-grid">
            {tools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} showOwner={false} />
            ))}
          </div>
        )}
      </section>

      <section className="profile-section">
        <h2>Reviews ({ratings.length})</h2>
        {ratings.length === 0 ? (
          <p className="muted">No reviews yet.</p>
        ) : (
          <div className="review-list">
            {ratings.map((r) => (
              <div key={r.id} className="review-card card">
                <div className="review-header">
                  <strong>{r.rater_name}</strong>
                  <StarRating value={r.stars} size="sm" />
                </div>
                {r.comment && <p className="review-comment">{r.comment}</p>}
                <small className="muted">
                  {new Date(r.created_at).toLocaleDateString()}
                </small>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
