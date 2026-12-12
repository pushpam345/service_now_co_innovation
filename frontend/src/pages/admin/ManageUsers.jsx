import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { fetchAdminUsers, fetchDepartments, updateAdminUser } from '../../services/adminService';
import { USE_MOCK_API } from '../../services/config';
import { normalizeRole } from '../../utils/roles';

export default function ManageUsers() {
  const { token, user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [savingId, setSavingId] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadDirectory = useCallback(() => {
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAdminUsers(token),
      fetchDepartments(token, false),
    ])
      .then(([userList, deptList]) => {
        if (active) {
          setUsers(userList);
          setDepartments(deptList);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load user directory.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, reloadNonce]);

  const filtered = useMemo(() => users.filter((u) => {
    const role = normalizeRole(u.role);
    if (roleFilter !== 'all' && role !== roleFilter) return false;
    return `${u.name} ${u.email} ${u.department} ${u.role}`.toLowerCase().includes(query.toLowerCase());
  }), [users, query, roleFilter]);

  const handlePatchUser = async (targetUser, patch) => {
    setError('');
    setSuccess('');
    setSavingId(targetUser.id);
    try {
      const updated = await updateAdminUser(targetUser.id, patch, token);
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? { ...u, ...updated } : u)));
      setSuccess(`Updated account for ${targetUser.name}.`);
    } catch (err) {
      setError(err.message || 'Could not update user.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <>
      <PageHeading eyebrow="DIRECTORY" title="Users and staff." description="Review accounts, department assignments, active staff workload, and access status." />
      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={loadDirectory}>Retry</button>
        </Notice>
      )}
      {success && <Notice kind="success">{success}</Notice>}
      {USE_MOCK_API && <Notice kind="info">Prototype directory · read-only. Connect the backend to manage roles and departments.</Notice>}

      <div className="ops-directory-summary">
        <span className="ops-directory-summary__icon"><Users size={20} /></span>
        <div>
          <strong>{users.length} accounts</strong>
          <p>{USE_MOCK_API ? 'Demo users stored in this browser.' : 'Persisted accounts in the UniCare database.'}</p>
        </div>
      </div>

      <section className="ops-filter-bar">
        <label className="ops-search ops-search--directory">
          <Search size={16} />
          <span className="sr-only">Search users</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, email, or department" />
        </label>
        <label className="ops-filter-select">
          <span className="sr-only">Filter by role</span>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="STUDENT">Student</option>
            <option value="STAFF">Staff</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>
      </section>

      {loading ? (
        <div className="ops-loading"><span className="button-spinner" /> Loading user directory...</div>
      ) : (
        <section className="ops-panel">
          <div className="ops-panel__heading"><div><p className="eyebrow">ACCOUNT DIRECTORY</p><h2>{filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}</h2></div></div>
          <div className="ops-table-wrap">
            <table className="ops-table ops-directory-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Active load</th>
                  {!USE_MOCK_API && <th>Status</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => {
                  const role = normalizeRole(user.role);
                  const isSelf = user.id === currentAdmin?.id;
                  return (
                    <tr key={user.id || user.email}>
                      <td><strong className="ops-table__id">{user.name || 'Unnamed account'}</strong></td>
                      <td>{user.email}</td>
                      <td>
                        {!USE_MOCK_API && !isSelf ? (
                          <select
                            className="text-input"
                            value={role}
                            disabled={savingId === user.id}
                            onChange={(e) => handlePatchUser(user, { role: e.target.value })}
                          >
                            <option value="STUDENT">STUDENT</option>
                            <option value="STAFF">STAFF</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        ) : (
                          <span className={`ops-role-pill ops-role-pill--${role.toLowerCase()}`}>{role}</span>
                        )}
                      </td>
                      <td>
                        {!USE_MOCK_API && role === 'STAFF' ? (
                          <select
                            className="text-input"
                            value={user.department_key || ''}
                            disabled={savingId === user.id}
                            onChange={(e) => handlePatchUser(user, { department_key: e.target.value || null })}
                          >
                            <option value="">Unassigned</option>
                            {departments.map((dept) => (
                              <option key={dept.key} value={dept.key}>{dept.name}</option>
                            ))}
                          </select>
                        ) : (
                          user.department || '—'
                        )}
                      </td>
                      <td>{role === 'STAFF' ? `${user.open_tickets ?? 0} open` : '—'}</td>
                      {!USE_MOCK_API && (
                        <td>
                          <button
                            type="button"
                            className="button button--outline button--small"
                            disabled={savingId === user.id || isSelf}
                            onClick={() => handlePatchUser(user, { is_active: !user.is_active })}
                          >
                            {user.is_active === false ? 'Inactive (Activate)' : 'Active'}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filtered.length && <div className="ops-empty"><h3>No matching accounts.</h3><p>Try a different search term or role filter.</p></div>}
          </div>
        </section>
      )}
    </>
  );
}
