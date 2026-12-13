import { useCallback, useEffect, useState } from 'react';
import { Building2, ClipboardList, Plus } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { createDepartment, fetchDepartments, updateDepartment } from '../../services/adminService';
import { USE_MOCK_API } from '../../services/config';

export default function ManageDepartments() {
  const { token } = useAuth();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [newKey, setNewKey] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newWaitDays, setNewWaitDays] = useState(1);
  const [creating, setCreating] = useState(false);

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadDepartments = useCallback(() => {
    setLoading(true);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetchDepartments(token, true)
      .then((list) => {
        if (active) {
          setDepartments(list);
          setError('');
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load departments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, reloadNonce]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setCreating(true);
    try {
      await createDepartment(
        {
          key: newKey.trim().toLowerCase().replace(/\s+/g, '_'),
          name: newName.trim(),
          category: newCategory.trim(),
          description: newDescription.trim(),
          wait_days: Number(newWaitDays) || 1,
        },
        token,
      );
      setNewKey('');
      setNewName('');
      setNewCategory('');
      setNewDescription('');
      setNewWaitDays(1);
      setSuccess('Department created.');
      await loadDepartments();
    } catch (err) {
      setError(err.message || 'Could not create department.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (department) => {
    setError('');
    setSuccess('');
    setSavingId(department.id);
    try {
      const updated = await updateDepartment(
        department.id,
        { is_active: !department.is_active },
        token,
      );
      setDepartments((prev) => prev.map((d) => (d.id === department.id ? { ...d, ...updated } : d)));
      setSuccess(`${department.name} is now ${updated.is_active ? 'active' : 'inactive'}.`);
    } catch (err) {
      setError(err.message || 'Could not update department status.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <>
      <PageHeading eyebrow="SUPPORT STRUCTURE" title="Departments and workload." description="Manage routing departments, active availability, and open-request counts from the database." />
      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={loadDepartments}>Retry</button>
        </Notice>
      )}
      {success && <Notice kind="success">{success}</Notice>}
      {USE_MOCK_API && <Notice kind="info">Prototype directory · read-only. Open counts are derived from the tickets in this browser.</Notice>}

      {!USE_MOCK_API && (
        <section className="ops-panel" style={{ marginBottom: '1.5rem' }}>
          <div className="ops-panel__heading">
            <div>
              <p className="eyebrow">NEW DEPARTMENT</p>
              <h2>Add a routing department</h2>
            </div>
          </div>
          <form onSubmit={handleCreate} style={{ display: 'grid', gap: '0.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            <input className="text-input" value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="Key (e.g. library_services)" required minLength={2} />
            <input className="text-input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Department name" required minLength={2} />
            <input className="text-input" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Category" required minLength={2} />
            <input className="text-input" type="number" min={0} max={90} value={newWaitDays} onChange={(e) => setNewWaitDays(e.target.value)} placeholder="Wait days" />
            <input className="text-input" value={newDescription} onChange={(e) => setNewDescription(e.target.value)} placeholder="Short description" />
            <button type="submit" className="button button--primary" disabled={creating}>
              <Plus size={16} /> {creating ? 'Adding...' : 'Add department'}
            </button>
          </form>
        </section>
      )}

      {loading ? (
        <div className="ops-loading"><span className="button-spinner" /> Loading departments...</div>
      ) : departments.length ? (
        <div className="ops-department-grid">
          {departments.map((department) => (
            <article className="ops-department-card" key={department.key}>
              <span className="ops-department-card__icon"><Building2 size={19} /></span>
              <p className="eyebrow">{department.key.replace(/_/g, ' ')}</p>
              <h2>{department.name}</h2>
              <p>{department.category} {department.is_active === false ? '· Inactive' : ''}</p>
              <div className="ops-department-card__count">
                <ClipboardList size={15} />
                <span><strong>{department.openTickets ?? 0}</strong> open requests</span>
              </div>
              {!USE_MOCK_API && department.id !== undefined && (
                <button
                  type="button"
                  className="button button--outline button--small"
                  style={{ marginTop: '0.75rem' }}
                  disabled={savingId === department.id}
                  onClick={() => handleToggleActive(department)}
                >
                  {savingId === department.id
                    ? 'Saving...'
                    : department.is_active === false
                      ? 'Activate department'
                      : 'Deactivate department'}
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="ops-empty"><h3>No departments found.</h3><p>Add a department above to begin routing student concerns.</p></div>
      )}
    </>
  );
}
