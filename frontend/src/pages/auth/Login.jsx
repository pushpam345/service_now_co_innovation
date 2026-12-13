import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import BrandMark from '../../components/common/BrandMark';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import { DEMO_CREDENTIALS } from '../../utils/constants';

export default function Login() {
  const { signIn, signOut, sessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(USE_MOCK_API ? DEMO_CREDENTIALS.email : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const finishLogin = (user) => {
    if (String(user?.role || '').toUpperCase() !== 'STUDENT') {
      signOut();
      setError('This portal is for student accounts. Use the staff or administrator portal to sign in.');
      return;
    }
    const destination = location.state?.from?.pathname || '/app/dashboard';
    navigate(destination.startsWith('/app') ? destination : '/app/dashboard', { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) return setError('Enter your student email and password.');
    setLoading(true);
    try {
      const user = await signIn({ email, password });
      finishLogin(user);
    } catch (err) {
      setError(err.message || 'We could not sign you in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await signIn(DEMO_CREDENTIALS);
      finishLogin(user);
    } catch (err) {
      setError(err.message || 'Demo sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story__top"><BrandMark /></div>
        <div className="auth-story__content">
          <span className="story-kicker"><Sparkles size={14} /> SUPPORT THAT STARTS WITH LISTENING</span>
          <h1>Campus life<br />is a lot.<br /><em>Getting support</em><br />shouldn't be.</h1>
          <p>One calm place to share what's happening, find the right support, and keep track of what comes next.</p>
          <div className="story-orbit" aria-hidden="true">
            <div className="orbit-ring orbit-ring--one" /><div className="orbit-ring orbit-ring--two" />
            <div className="orbit-core"><span className="orbit-core__spark">✳</span><span>Here<br />for you</span></div>
            <span className="orbit-note orbit-note--one">A place to be heard</span>
            <span className="orbit-note orbit-note--two">A clearer next step</span>
            <span className="orbit-dot orbit-dot--one" /><span className="orbit-dot orbit-dot--two" />
          </div>
        </div>
        <div className="auth-story__bottom"><span>Thoughtful support. One connected campus.</span><span>01 · STUDENT PORTAL</span></div>
      </section>

      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><BrandMark /></div>
          <div className="auth-heading">
            <p className="eyebrow">WELCOME BACK</p>
            <h2>Sign in to your space.</h2>
            <p>Your support journey stays together, right here.</p>
          </div>

          {!error && sessionNotice && <Notice kind="info">{sessionNotice}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}

          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="email">Student email</label>
            <input id="email" className="text-input" type="email" autoComplete="username" spellCheck={false} placeholder="you@university.edu" value={email} onChange={(event) => setEmail(event.target.value)} required />

            <div className="field-label-row">
              <label className="field-label" htmlFor="password">Password</label>
              {USE_MOCK_API && <span className="field-hint">Demo access</span>}
            </div>
            <div className="password-field">
              <input id="password" className="text-input" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </div>

            <button className="button button--primary button--wide auth-submit" type="submit" disabled={loading}>
              {loading ? <span className="button-spinner" /> : <>Continue to CampusFlow <ArrowRight size={17} /></>}
            </button>
          </form>

          {USE_MOCK_API && (
            <>
              <div className="auth-divider"><span>or use the prototype account</span></div>
              <button type="button" className="button button--outline button--wide" onClick={handleDemoLogin} disabled={loading}>Enter demo workspace <ArrowRight size={16} /></button>
              <div className="demo-credentials"><div><span>EMAIL</span><strong>{DEMO_CREDENTIALS.email}</strong></div><div><span>PASSWORD</span><strong>{DEMO_CREDENTIALS.password}</strong></div></div>
            </>
          )}

          <p className="auth-switch">New to the portal? <Link to="/register">{USE_MOCK_API ? 'Create a demo account' : 'Create a student account'} <ArrowRight size={14} /></Link></p>
          <p className="auth-switch auth-switch--staff">Staff or administrator? <Link to="/">Choose your portal <ArrowRight size={14} /></Link></p>
          <div className="auth-security"><ShieldCheck size={15} /><span>{USE_MOCK_API ? 'Prototype mode · Use demo details only, not a real password.' : 'Protected with encrypted JWT authentication.'}</span></div>
        </div>
      </section>
    </main>
  );
}
