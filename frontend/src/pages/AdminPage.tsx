import { useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import StarRating from '../components/StarRating';
import StatusBadge from '../components/StatusBadge';
import Spinner from '../components/Spinner';
import ErrorMessage from '../components/ErrorMessage';

type Tab = 'users' | 'tools' | 'overdue';

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('users');
  const [actionError, setActionError] = useState<string | null>(null);

  const usersData = useAsync(() => admin.users(), []);
  const toolsData = useAsync(() => admin.tools(), []);
  const overdueData = useAsync(() => admin.overdue(), []);

  const toggleSuspend = async (userId: number, currentlySuspended: boolean) => {
    setActionError(null);
    try {
      await admin.setSuspended(userId, !currentlySuspended);
      usersData.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update suspension');
    }
  };

  const deleteTool = async (id: number, name: string) => {
    if (!confirm(`Remove tool "${name}"? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await admin.deleteTool(id);
      toolsData.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete tool');
    }
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <h1>Admin Dashboard</h1>
      </div>

      <ErrorMessage message={actionError} />

      <div className="tabs">
        <button className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          Users ({usersData.data?.users.length || 0})
        </button>
        <button className={`tab ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')}>
          Tools ({toolsData.data?.tools.length || 0})
        </button>
        <button
          className={`tab ${tab === 'overdue' ? 'active' : ''}`}
          onClick={() => setTab('overdue')}
        >
          Overdue ({overdueData.data?.requests.length || 0})
        </button>
      </div>

      {tab === 'users' && (
        <div className="admin-section">
          {usersData.loading && <Spinner />}
          <ErrorMessage message={usersData.error} />
          {usersData.data && (
            <div className="table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Neighborhood</th>
                    <th>Rating</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {usersData.data.users.map((u) => (
                    <tr key={u.id} className={u.is_suspended ? 'suspended-row' : ''}>
                      <td>
                        <Link to={`/profile/${u.id}`}>{u.name}</Link>
                      </td>
                      <td>{u.email}</td>
                      <td>{u.neighborhood}</td>
                      <td>
                        <StarRating value={u.avg_rating} count={u.rating_count} size="sm" />
                      </td>
                      <td>
                        <span className={`chip ${u.role === 'admin' ? 'chip-blue' : ''}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        {u.is_suspended ? (
                          <span className="badge badge-rejected">Suspended</span>
                        ) : (
                          <span className="badge badge-approved">Active</span>
                        )}
                      </td>
                      <td>
                        {u.role !== 'admin' && (
                          <button
                            className={`btn btn-sm ${u.is_suspended ? 'btn-primary' : 'btn-danger'}`}
                            onClick={() => toggleSuspend(u.id, u.is_suspended === 1)}
                          >
                            {u.is_suspended ? 'Unsuspend' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'tools' && (
        <div className="admin-section">
          {toolsData.loading && <Spinner />}
          <ErrorMessage message={toolsData.error} />
          {toolsData.data && (
            <div className="table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Owner</th>
                    <th>Category</th>
                    <th>Condition</th>
                    <th>Neighborhood</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {toolsData.data.tools.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <Link to={`/tools/${t.id}`}>{t.name}</Link>
                      </td>
                      <td>
                        <Link to={`/profile/${t.owner_id}`}>{t.owner_name}</Link>
                      </td>
                      <td>{t.category}</td>
                      <td>{t.condition}</td>
                      <td>{t.neighborhood}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => deleteTool(t.id, t.name)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'overdue' && (
        <div className="admin-section">
          {overdueData.loading && <Spinner />}
          <ErrorMessage message={overdueData.error} />
          {overdueData.data && overdueData.data.requests.length === 0 && (
            <div className="empty-state">
              <p>No overdue items. 🎉</p>
            </div>
          )}
          {overdueData.data && overdueData.data.requests.length > 0 && (
            <div className="table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Tool</th>
                    <th>Borrower</th>
                    <th>Owner</th>
                    <th>Due date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {overdueData.data.requests.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link to={`/tools/${r.tool_id}`}>{r.tool_name}</Link>
                      </td>
                      <td>
                        <Link to={`/profile/${r.borrower_id}`}>{r.borrower_name}</Link>
                      </td>
                      <td>
                        <Link to={`/profile/${r.owner_id}`}>{r.owner_name}</Link>
                      </td>
                      <td>{r.end_date}</td>
                      <td>
                        <StatusBadge status={r.status} isOverdue />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
