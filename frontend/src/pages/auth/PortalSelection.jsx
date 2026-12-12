import { ArrowRight, GraduationCap, ShieldCheck, UsersRound } from 'lucide-react';
import { Link } from 'react-router';
import BrandMark from '../../components/common/BrandMark';

const portals = [
  {
    to: '/login',
    role: 'STUDENT PORTAL',
    title: 'Student',
    description: 'Share a concern, review suggestions, and follow your support requests.',
    icon: GraduationCap,
    tone: 'student',
  },
  {
    to: '/staff/login',
    role: 'STAFF PORTAL',
    title: 'Staff',
    description: 'Review your department queue and help students move forward.',
    icon: UsersRound,
    tone: 'staff',
  },
  {
    to: '/admin/login',
    role: 'ADMINISTRATOR PORTAL',
    title: 'Administrator',
    description: 'Monitor support operations, workload, and service trends.',
    icon: ShieldCheck,
    tone: 'admin',
  },
];

export default function PortalSelection() {
  return (
    <main className="portal-select">
      <header className="portal-select__header"><BrandMark /><span><ShieldCheck size={15} /> Secure role-based access</span></header>
      <section className="portal-select__content">
        <p className="eyebrow">UNICARE AI · CAMPUS SUPPORT</p>
        <h1>Choose your workspace.</h1>
        <p className="portal-select__intro">Select the portal that matches your role. You’ll be taken to the correct sign-in page.</p>
        <div className="portal-select__grid">
          {portals.map(({ to, role, title, description, icon: Icon, tone }) => (
            <Link to={to} className={`portal-card portal-card--${tone}`} key={to}>
              <span className="portal-card__icon"><Icon size={22} strokeWidth={1.8} /></span>
              <span className="portal-card__role">{role}</span>
              <strong>{title}</strong>
              <span className="portal-card__description">{description}</span>
              <span className="portal-card__action">Continue to sign in <ArrowRight size={16} /></span>
            </Link>
          ))}
        </div>
        <p className="portal-select__note">Your account role determines which workspace and information you can access.</p>
      </section>
      <footer className="portal-select__footer"><span>UniCare AI</span><span>Thoughtful support. One connected campus.</span></footer>
    </main>
  );
}
