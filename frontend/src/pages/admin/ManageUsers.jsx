import { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { adminDirectoryUnavailable, fetchDemoUsers } from '../../services/adminService';
import { normalizeRole } from '../../utils/roles';

export default function ManageUsers() {
  const [query, setQuery] = useState('');
  const unavailable = adminDirectoryUnavailable();
  const users = useMemo(() => unavailable ? [] : fetchDemoUsers(), [unavailable]);
  const filtered = useMemo(() => users.filter((user) => `${user.name} ${user.email} ${user.department} ${user.role}`.toLowerCase().includes(query.toLowerCase())), [users, query]);

  return (
    <>
      <PageHeading eyebrow="DIRECTORY" title="Users and staff." description="Review the accounts available in this workspace. Changes to roles and accounts require an authorized administration API." />
      {unavailable && <Notice kind="info">The current backend does not expose a documented administrator user-directory endpoint. No user-management request has been sent.</Notice>}
      {!unavailable && <Notice kind="info">Prototype directory · read-only. Role changes and account management are intentionally unavailable without an authorized backend endpoint.</Notice>}
      {!unavailable && (
        <>
          <div className="ops-directory-summary"><span className="ops-directory-summary__icon"><Users size={20} /></span><div><strong>{users.length} accounts</strong><p>Demo users and staff stored for this browser session.</p></div></div>
          <label className="ops-search ops-search--directory"><Search size={16} /><span className="sr-only">Search users</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, email, or department" /></label>
          <section className="ops-panel">
            <div className="ops-panel__heading"><div><p className="eyebrow">ACCOUNT DIRECTORY</p><h2>{filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}</h2></div></div>
            <div className="ops-table-wrap"><table className="ops-table ops-directory-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th></tr></thead><tbody>
              {filtered.map((user) => <tr key={user.id || user.email}><td><strong className="ops-table__id">{user.name || 'Unnamed account'}</strong></td><td>{user.email}</td><td><span className={`ops-role-pill ops-role-pill--${normalizeRole(user.role).toLowerCase()}`}>{normalizeRole(user.role)}</span></td><td>{user.department || '—'}</td></tr>)}
            </tbody></table>
              {!filtered.length && <div className="ops-empty"><h3>No matching accounts.</h3><p>Try a different search term.</p></div>}
            </div>
          </section>
        </>
      )}
    </>
  );
}
