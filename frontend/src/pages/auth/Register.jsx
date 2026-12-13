import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import BrandMark from '../../components/common/BrandMark';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';

export default function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', studentId: '', programme: '', year: '3rd year', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Use a password with at least 8 characters.');
    if (form.password !== form.confirmPassword) return setError('The passwords do not match.');
    setLoading(true);
    try {
      await signUp(form);
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'We could not create the account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page auth-page--register">
      <section className="auth-story auth-story--register">
        <div className="auth-story__top"><BrandMark /></div>
        <div className="auth-story__content"><span className="story-kicker"><Sparkles size={14} /> YOUR CAMPUS, WITH YOU</span><h1>A little clarity<br />can make a<br /><em>big difference.</em></h1><p>Create your student account to submit concerns, review AI recommendations, and track university support requests.</p><div className="register-note"><span>✳</span><div><strong>You stay in control.</strong><small>Review every recommendation before a request is created.</small></div></div></div>
        <div className="auth-story__bottom"><span>CampusFlow · Student support</span><span>02 · CREATE ACCOUNT</span></div>
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap auth-form-wrap--wide">
          <div className="auth-mobile-brand"><BrandMark /></div>
          <Link to="/login" className="back-link"><ArrowLeft size={15} /> Back to sign in</Link>
          <div className="auth-heading"><p className="eyebrow">GET STARTED</p><h2>Create your student account.</h2><p>{USE_MOCK_API ? 'This creates a local demo profile in this browser.' : 'Register to submit and track your university support requests.'}</p></div>
          {error && <Notice kind="error">{error}</Notice>}
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-grid form-grid--two">
              <div className="form-field"><label className="field-label" htmlFor="name">Full name</label><input id="name" className="text-input" value={form.name} onChange={update('name')} required placeholder="Your name" /></div>
              <div className="form-field"><label className="field-label" htmlFor="student-id">Student ID</label><input id="student-id" className="text-input" value={form.studentId} onChange={update('studentId')} placeholder="Your ID (optional)" /></div>
              <div className="form-field form-field--span"><label className="field-label" htmlFor="reg-email">Student email</label><input id="reg-email" className="text-input" type="email" autoComplete="email" spellCheck={false} value={form.email} onChange={update('email')} required placeholder="you@university.edu" /></div>
              <div className="form-field"><label className="field-label" htmlFor="programme">Programme / department</label><input id="programme" className="text-input" value={form.programme} onChange={update('programme')} placeholder="e.g. B.E. Computer Science" /></div>
              <div className="form-field"><label className="field-label" htmlFor="year">Year of study</label><select id="year" className="text-input" value={form.year} onChange={update('year')}><option>1st year</option><option>2nd year</option><option>3rd year</option><option>4th year</option><option>Postgraduate</option></select></div>
              <div className="form-field"><label className="field-label" htmlFor="reg-password">Password</label><input id="reg-password" className="text-input" type="password" value={form.password} onChange={update('password')} required minLength={8} placeholder="At least 8 characters" /></div>
              <div className="form-field"><label className="field-label" htmlFor="confirm-password">Confirm password</label><input id="confirm-password" className="text-input" type="password" value={form.confirmPassword} onChange={update('confirmPassword')} required minLength={8} placeholder="Repeat password" /></div>
            </div>
            <button className="button button--primary button--wide" type="submit" disabled={loading}>{loading ? <span className="button-spinner" /> : <>{USE_MOCK_API ? 'Create demo account' : 'Create account'} <ArrowRight size={17} /></>}</button>
          </form>
          <p className="auth-switch">Already have an account? <Link to="/login">Sign in <ArrowRight size={14} /></Link></p>
          <div className="auth-security"><ShieldCheck size={15} /><span>{USE_MOCK_API ? 'Demo-only account storage in this browser. Do not enter real passwords.' : 'Your account is stored securely in the CampusFlow backend.'}</span></div>
        </div>
      </section>
    </main>
  );
}
