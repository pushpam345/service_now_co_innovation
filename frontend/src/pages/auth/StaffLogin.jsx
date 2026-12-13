import { useState } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';
import BrandMark from '../../components/common/BrandMark';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import { DEMO_ADMIN_CREDENTIALS, DEMO_STAFF_CREDENTIALS } from '../../utils/constants';
import { homeForRole, normalizeRole } from '../../utils/roles';

export default function StaffLogin({ expectedRole = 'STAFF' }) {
  const { signIn, signOut, sessionNotice } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const roleLabel = expectedRole === 'ADMIN' ? 'administrator' : 'staff';
  const demoCredentials = expectedRole === 'ADMIN' ? DEMO_ADMIN_CREDENTIALS : DEMO_STAFF_CREDENTIALS;

  const completeSignIn = async (credentials) => {
    setError('');
    setLoading(true);
    try {
      const user = await signIn(credentials);
      const role = normalizeRole(user?.role);
      if (role !== expectedRole) {
        signOut();
        setError(`This account does not have the ${roleLabel} role. Choose the portal that matches your account.`);
        return;
      }
      const destination = location.state?.from?.pathname;
      const roleBase = expectedRole === 'ADMIN' ? '/admin' : '/staff';
      navigate(destination?.startsWith(roleBase) ? destination : homeForRole(role), { replace: true });
    } catch (signInError) {
      setError(signInError.message || 'We could not sign you in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your work email and password.');
      return;
    }
    completeSignIn({ email, password });
  };

  return (
    <main className="ops-login">
      <section className="ops-login__story">
        <BrandMark />
        <div>
          <p className="eyebrow">{expectedRole === 'ADMIN' ? 'ADMINISTRATOR PORTAL' : 'STAFF PORTAL'}</p>
          <h1>{expectedRole === 'ADMIN' ? 'See the whole support operation clearly.' : 'Every request deserves a thoughtful next step.'}</h1>
          <p>Review the student’s story, coordinate support, and keep each action clear and accountable.</p>
        </div>
        <div className="ops-login__assurance"><ShieldCheck size={17} /> Role-restricted workspace</div>
      </section>

      <section className="ops-login__form-side">
        <div className="ops-login__form">
          <div className="ops-login__mobile-brand"><BrandMark /></div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your workspace.</h2>
          <p className="ops-login__intro">Use your {roleLabel} account to continue.</p>
          {!error && sessionNotice && <Notice kind="info">{sessionNotice}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}

          <form className="ops-login__fields" onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="work-email">{expectedRole === 'ADMIN' ? 'Administrator email' : 'Staff email'}</label>
            <input id="work-email" className="text-input" type="email" autoComplete="username" spellCheck={false} placeholder={expectedRole === 'ADMIN' ? 'admin@unicare.edu' : 'staff@unicare.edu'} value={email} onChange={(event) => setEmail(event.target.value)} required />
            <label className="field-label" htmlFor="work-password">Password</label>
            <input id="work-password" className="text-input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="submit" className="button button--primary button--wide" disabled={loading}>
              {loading ? <span className="button-spinner" /> : <>Sign in securely <ArrowRight size={16} /></>}
            </button>
          </form>

          {USE_MOCK_API && (
            <div className="ops-login__demo">
              <p className="eyebrow">PROTOTYPE ACCESS</p>
              <p>Use a local prototype account for this role.</p>
              <div className="ops-login__demo-actions">
                <button type="button" className="button button--outline" disabled={loading} onClick={() => completeSignIn(demoCredentials)}>{expectedRole === 'ADMIN' ? 'Enter admin demo' : 'Enter staff demo'}</button>
              </div>
            </div>
          )}
          <p className="ops-login__switch">{expectedRole === 'ADMIN' ? 'Staff member?' : 'Administrator?'} <Link to={expectedRole === 'ADMIN' ? '/staff/login' : '/admin/login'}>Go to {expectedRole === 'ADMIN' ? 'staff' : 'administrator'} sign in <ArrowRight size={14} /></Link></p>
          <p className="ops-login__switch ops-login__switch--secondary"><Link to="/">Choose a different portal</Link></p>
          <p className="ops-login__switch ops-login__switch--student">Student? <Link to="/login">Go to student sign in</Link></p>
          <p className="ops-login__security"><ShieldCheck size={14} /> {USE_MOCK_API ? 'Demo credentials are for local prototype use only.' : 'Role permissions are enforced by the CampusFlow backend.'}</p>
        </div>
      </section>
    </main>
  );
}
