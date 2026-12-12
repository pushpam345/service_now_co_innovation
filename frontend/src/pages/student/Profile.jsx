import { useState } from 'react';
import { CheckCircle2, Mail, Save, ShieldCheck, UserRound } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../utils/format';

export default function Profile() {
  const { user, saveProfile } = useAuth();
  const [form, setForm] = useState(() => ({ name: user?.name || '', phone: user?.phone || '', programme: user?.programme || '', year: user?.year || '', studentId: user?.studentId || '' }));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSave = async (event) => {
    event.preventDefault();
    setError(''); setMessage('');
    if (!form.name.trim()) return setError('Please enter your name.');
    setSaving(true);
    try {
      await saveProfile({ ...form, name: form.name.trim() });
      setMessage('Your profile details have been saved.');
    } catch (err) {
      setError(err.message || 'We could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading eyebrow="YOUR DETAILS" title="Your profile" description="Keep your student details up to date so support teams can understand your context." />
      <div className="profile-layout">
        <aside className="profile-summary-card"><div className="profile-avatar">{initials(user?.name)}</div><h2>{user?.name}</h2><p>{user?.programme || 'Student profile'}</p><div className="profile-summary-divider" /><div className="profile-summary-line"><Mail size={15} /><span>{user?.email}</span></div><div className="profile-summary-line"><UserRound size={15} /><span>{user?.studentId || 'Student ID not added'}</span></div><div className="profile-verified"><ShieldCheck size={15} /> Student account</div></aside>
        <section className="profile-form-card"><div className="profile-form-heading"><div><p className="eyebrow">PERSONAL INFORMATION</p><h2>Basic details</h2><p>These details are stored locally in the demo workspace.</p></div><span className="profile-edit-icon"><UserRound size={18} /></span></div>
          {message && <Notice kind="success"><CheckCircle2 size={15} /> {message}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}
          <form onSubmit={handleSave}><div className="form-grid form-grid--two">
            <div className="form-field form-field--span"><label className="field-label" htmlFor="profile-name">Full name</label><input id="profile-name" className="text-input" value={form.name} onChange={update('name')} required /></div>
            <div className="form-field form-field--span"><label className="field-label" htmlFor="profile-email">Student email</label><input id="profile-email" className="text-input text-input--readonly" value={user?.email || ''} readOnly /><small className="field-help">Email is linked to your sign-in and cannot be changed here.</small></div>
            <div className="form-field"><label className="field-label" htmlFor="profile-id">Student ID</label><input id="profile-id" className="text-input" value={form.studentId} onChange={update('studentId')} /></div>
            <div className="form-field"><label className="field-label" htmlFor="profile-phone">Phone number</label><input id="profile-phone" className="text-input" type="tel" value={form.phone} onChange={update('phone')} placeholder="Optional" /></div>
            <div className="form-field form-field--span"><label className="field-label" htmlFor="profile-programme">Programme / department</label><input id="profile-programme" className="text-input" value={form.programme} onChange={update('programme')} /></div>
            <div className="form-field"><label className="field-label" htmlFor="profile-year">Year of study</label><select id="profile-year" className="text-input" value={form.year} onChange={update('year')}><option>1st year</option><option>2nd year</option><option>3rd year</option><option>4th year</option><option>Postgraduate</option><option>Year not provided</option></select></div>
          </div><div className="profile-form-actions"><span><ShieldCheck size={15} /> Your details are only used to support your requests.</span><button className="button button--primary" type="submit" disabled={saving}>{saving ? <span className="button-spinner" /> : <><Save size={16} /> Save changes</>}</button></div></form>
        </section>
      </div>
    </>
  );
}
