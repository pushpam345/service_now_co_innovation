import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Search, ShieldCheck, UserPlus, Users, X } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import {
  createStaffUser,
  fetchAdminUsers,
  fetchDepartments,
  updateAdminUser,
} from '../../services/adminService';
import { USE_MOCK_API } from '../../services/config';
import { normalizeRole } from '../../utils/roles';

const INITIAL_STAFF_FORM = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  role: 'STAFF',
  department_key: '',
  staff_title: 'Student Support Officer',
};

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

  const [modalOpen, setModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState(INITIAL_STAFF_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [submittingStaff, setSubmittingStaff] = useState(false);
  const [modalError, setModalError] = useState('');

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

  const roleCounts = useMemo(() => {
    const counts = { all: users.length, STAFF: 0, STUDENT: 0, ADMIN: 0 };
    users.forEach((u) => {
      const role = normalizeRole(u.role);
      if (Object.prototype.hasOwnProperty.call(counts, role)) {
        counts[role] += 1;
      }
    });
    return counts;
  }, [users]);

  const filtered = useMemo(() => users.filter((u) => {
    const role = normalizeRole(u.role);
    if (roleFilter !== 'all' && role !== roleFilter) return false;
    const searchable = `${u.name} ${u.email} ${u.department || ''} ${u.staffTitle || ''} ${u.studentId || ''} ${u.programme || ''} ${u.role}`.toLowerCase();
    return searchable.includes(query.toLowerCase());
  }), [users, query, roleFilter]);

  const openAddStaffModal = () => {
    setModalError('');
    setShowPassword(false);
    setStaffForm({
      ...INITIAL_STAFF_FORM,
      department_key: departments[0]?.key || '',
    });
    setModalOpen(true);
  };

  const closeAddStaffModal = () => {
    if (submittingStaff) return;
    setModalOpen(false);
    setModalError('');
  };

  const updateFormField = (field) => (event) => {
    const value = event.target.value;
    setStaffForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'role' && value === 'ADMIN'
        ? { staff_title: prev.staff_title === 'Student Support Officer' ? 'System Administrator' : prev.staff_title }
        : field === 'role' && value === 'STAFF'
          ? { staff_title: prev.staff_title === 'System Administrator' ? 'Student Support Officer' : prev.staff_title }
          : {}),
    }));
  };

  const handleCreateStaff = async (event) => {
    event.preventDefault();
    setModalError('');

    const name = staffForm.name.trim();
    const email = staffForm.email.trim().toLowerCase();
    if (!name) return setModalError('Enter the staff member’s full name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return setModalError('Enter a valid work email address.');
    }
    if (staffForm.password.length < 8) {
      return setModalError('Password must be at least 8 characters long.');
    }
    if (staffForm.password !== staffForm.confirmPassword) {
      return setModalError('Passwords do not match.');
    }
    if (staffForm.role === 'STAFF' && !staffForm.department_key) {
      return setModalError('Select a department for this staff member.');
    }

    setSubmittingStaff(true);
    try {
      const created = await createStaffUser(
        {
          name,
          email,
          password: staffForm.password,
          phone: staffForm.phone.trim(),
          role: staffForm.role,
          department_key: staffForm.role === 'STAFF'
            ? staffForm.department_key
            : (staffForm.department_key || null),
          staff_title: staffForm.staff_title.trim() || (
            staffForm.role === 'ADMIN' ? 'System Administrator' : 'Student Support Officer'
          ),
        },
        token,
      );
      setModalOpen(false);
      setSuccess(`Registered ${created.name} (${created.role}) — they can now sign in with ${created.email}.`);
      setRoleFilter(created.role === 'ADMIN' ? 'ADMIN' : 'STAFF');
      loadDirectory();
    } catch (err) {
      setModalError(err.message || 'Could not register staff account.');
    } finally {
      setSubmittingStaff(false);
    }
  };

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
      <PageHeading
        eyebrow="DIRECTORY"
        title="Users and staff."
        description="Register new staff members, manage department assignments, and oversee student and administrator accounts."
        action={
          !USE_MOCK_API ? (
            <button
              type="button"
              className="button button--primary"
              onClick={openAddStaffModal}
            >
              <UserPlus size={17} /> Add Staff
            </button>
          ) : null
        }
      />

      {error && (
        <Notice kind="error">
          {error}{' '}
          <button type="button" className="text-button" onClick={loadDirectory}>Retry</button>
        </Notice>
      )}
      {success && <Notice kind="success">{success}</Notice>}
      {USE_MOCK_API && <Notice kind="info">Prototype directory · read-only. Connect the backend to register staff and manage roles.</Notice>}

      <div className="ops-directory-summary">
        <span className="ops-directory-summary__icon"><Users size={20} /></span>
        <div>
          <strong>{users.length} accounts · {roleCounts.STAFF} staff · {roleCounts.STUDENT} students · {roleCounts.ADMIN} admins</strong>
          <p>{USE_MOCK_API ? 'Demo users stored in this browser.' : 'Persisted accounts in the CampusFlow database.'}</p>
        </div>
      </div>

      <div className="ops-queue-tabs" role="tablist" aria-label="Filter directory by role">
        {[
          { key: 'all', label: 'All members', count: roleCounts.all },
          { key: 'STAFF', label: 'Staff', count: roleCounts.STAFF },
          { key: 'STUDENT', label: 'Students', count: roleCounts.STUDENT },
          { key: 'ADMIN', label: 'Admins', count: roleCounts.ADMIN },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={roleFilter === tab.key}
            className={roleFilter === tab.key ? 'is-active' : ''}
            onClick={() => setRoleFilter(tab.key)}
          >
            {tab.label}
            <span>{tab.count}</span>
          </button>
        ))}
      </div>

      <section className="ops-filter-bar">
        <label className="ops-search ops-search--directory">
          <Search size={16} />
          <span className="sr-only">Search users</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, email, designation, ID, or department" />
        </label>
        <label className="ops-filter-select">
          <span className="sr-only">Filter by role</span>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="all">All roles</option>
            <option value="STAFF">Staff</option>
            <option value="STUDENT">Student</option>
            <option value="ADMIN">Admin</option>
          </select>
        </label>
      </section>

      {loading ? (
        <div className="ops-loading"><span className="button-spinner" /> Loading user directory...</div>
      ) : (
        <section className="ops-panel">
          <div className="ops-panel__heading">
            <div>
              <p className="eyebrow">ACCOUNT DIRECTORY</p>
              <h2>{filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}</h2>
            </div>
            {!USE_MOCK_API && (
              <button
                type="button"
                className="button button--outline button--small"
                onClick={openAddStaffModal}
              >
                <UserPlus size={15} /> Add Staff
              </button>
            )}
          </div>
          <div className="ops-table-wrap">
            <table className="ops-table ops-directory-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Details</th>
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
                        {role === 'STUDENT' ? (
                          <span style={{ fontSize: '0.85rem', color: '#5b6a64' }}>
                            {user.studentId || 'Student'}
                            {user.programme ? ` · ${user.programme}` : ''}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: '#5b6a64' }}>
                            {user.staffTitle || (role === 'ADMIN' ? 'Administrator' : 'Support Officer')}
                            {user.phone ? ` · ${user.phone}` : ''}
                          </span>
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

      {modalOpen && (
        <div
          className="cf-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAddStaffModal();
          }}
        >
          <section
            className="cf-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-staff-heading"
          >
            <header className="cf-modal__header">
              <div>
                <p className="eyebrow">STAFF REGISTRATION</p>
                <h2 id="add-staff-heading">Register a new staff member</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={closeAddStaffModal}
                aria-label="Close registration modal"
              >
                <X size={18} />
              </button>
            </header>

            {modalError && <Notice kind="error">{modalError}</Notice>}

            <form className="cf-modal__form" onSubmit={handleCreateStaff}>
              <div className="form-grid form-grid--two">
                <div className="form-field form-field--span">
                  <label className="field-label" htmlFor="staff-name">Full Name</label>
                  <input
                    id="staff-name"
                    className="text-input"
                    value={staffForm.name}
                    onChange={updateFormField('name')}
                    placeholder="e.g. Priya Sharma"
                    required
                  />
                </div>

                <div className="form-field form-field--span">
                  <label className="field-label" htmlFor="staff-email">Email Address</label>
                  <input
                    id="staff-email"
                    className="text-input"
                    type="email"
                    value={staffForm.email}
                    onChange={updateFormField('email')}
                    placeholder="priya.sharma@university.edu"
                    required
                  />
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-role">Account Role</label>
                  <select
                    id="staff-role"
                    className="text-input"
                    value={staffForm.role}
                    onChange={updateFormField('role')}
                  >
                    <option value="STAFF">Staff (Department Support)</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-title">Staff Designation</label>
                  <input
                    id="staff-title"
                    className="text-input"
                    value={staffForm.staff_title}
                    onChange={updateFormField('staff_title')}
                    placeholder="e.g. Student Support Officer"
                  />
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-dept">
                    Department {staffForm.role === 'STAFF' ? '*' : '(Optional)'}
                  </label>
                  <select
                    id="staff-dept"
                    className="text-input"
                    value={staffForm.department_key}
                    onChange={updateFormField('department_key')}
                    required={staffForm.role === 'STAFF'}
                  >
                    <option value="">
                      {staffForm.role === 'STAFF' ? 'Select department' : 'All / Student Services'}
                    </option>
                    {departments.map((dept) => (
                      <option key={dept.key} value={dept.key}>{dept.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-phone">Phone Number</label>
                  <input
                    id="staff-phone"
                    className="text-input"
                    type="tel"
                    value={staffForm.phone}
                    onChange={updateFormField('phone')}
                    placeholder="+91 98765 43210"
                    maxLength={40}
                  />
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-password">Password</label>
                  <div className="password-field">
                    <input
                      id="staff-password"
                      className="text-input"
                      type={showPassword ? 'text' : 'password'}
                      value={staffForm.password}
                      onChange={updateFormField('password')}
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="form-field">
                  <label className="field-label" htmlFor="staff-confirm">Confirm Password</label>
                  <input
                    id="staff-confirm"
                    className="text-input"
                    type={showPassword ? 'text' : 'password'}
                    value={staffForm.confirmPassword}
                    onChange={updateFormField('confirmPassword')}
                    placeholder="Repeat password"
                    minLength={8}
                    required
                  />
                </div>
              </div>

              <div className="cf-modal__footer">
                <span className="cf-modal__hint">
                  <ShieldCheck size={14} /> Password is encrypted with bcrypt before storage.
                </span>
                <div className="cf-modal__actions">
                  <button
                    type="button"
                    className="button button--outline"
                    onClick={closeAddStaffModal}
                    disabled={submittingStaff}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button button--primary"
                    disabled={submittingStaff}
                  >
                    {submittingStaff ? <span className="button-spinner" /> : 'Register Staff'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
