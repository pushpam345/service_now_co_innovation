
import { useState } from 'react';
import {
  CheckCircle2,
  Mail,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAuth } from '../../context/AuthContext';
import { USE_MOCK_API } from '../../services/config';
import { initials } from '../../utils/format';

const fieldVariants = {
  hidden: {
    opacity: 0,
    y: 16,
  },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.55,
      delay: 0.25 + index * 0.08,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

export default function Profile() {
  const { user, saveProfile } = useAuth();

  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    phone: user?.phone || '',
    programme: user?.programme || '',
    year: user?.year || '',
    studentId: user?.studentId || '',
  }));

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const update = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }));

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.name.trim()) {
      return setError('Please enter your name.');
    }

    setSaving(true);

    try {
      await saveProfile({
        ...form,
        name: form.name.trim(),
      });

      setMessage('Your profile details have been saved.');
    } catch (err) {
      setError(err.message || 'We could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Editorial heading */}
      <motion.div
        initial={{ clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0 0 0)' }}
        transition={{
          duration: 0.95,
          ease: [0.76, 0, 0.24, 1],
        }}
      >
        <PageHeading
          eyebrow="YOUR DETAILS"
          title="Your profile"
          description="Keep your student details up to date so support teams can understand your context."
        />
      </motion.div>

      <div className="profile-layout">

        {/* Profile summary card */}
        <motion.aside
          className="profile-summary-card"
          initial={{
            opacity: 0,
            y: 25,
            rotate: -1.5,
          }}
          animate={{
            opacity: 1,
            y: 0,
            rotate: 0,
          }}
          transition={{
            duration: 0.85,
            delay: 0.15,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <motion.div
            className="profile-avatar"
            initial={{
              opacity: 0,
              scale: 0.65,
              rotate: -20,
            }}
            animate={{
              opacity: 1,
              scale: 1,
              rotate: 0,
            }}
            transition={{
              duration: 0.75,
              delay: 0.35,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {initials(user?.name)}
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.5 }}
          >
            {user?.name}
          </motion.h2>

          <p>{user?.programme || 'Student profile'}</p>

          <motion.div
            className="profile-summary-divider"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: 0.7,
              delay: 0.5,
              ease: [0.76, 0, 0.24, 1],
            }}
            style={{ transformOrigin: 'left' }}
          />

          <motion.div
            className="profile-summary-line"
            custom={0}
            variants={fieldVariants}
            initial="hidden"
            animate="visible"
          >
            <Mail size={15} />
            <span>{user?.email}</span>
          </motion.div>

          <motion.div
            className="profile-summary-line"
            custom={1}
            variants={fieldVariants}
            initial="hidden"
            animate="visible"
          >
            <UserRound size={15} />
            <span>{user?.studentId || 'Student ID not added'}</span>
          </motion.div>

          <motion.div
            className="profile-verified"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.5 }}
          >
            <ShieldCheck size={15} />
            Student account
          </motion.div>
        </motion.aside>

        {/* Personal information form */}
        <motion.section
          className="profile-form-card"
          initial={{
            opacity: 0,
            y: 28,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: 0.85,
            delay: 0.25,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          <div className="profile-form-heading">
            <div>
              <p className="eyebrow">PERSONAL INFORMATION</p>
              <h2>Basic details</h2>
              <p>
                {USE_MOCK_API
                  ? 'These details are stored locally in the demo workspace.'
                  : 'Your profile details are synced with your CampusFlow account.'}
              </p>
            </div>

            <motion.span
              className="profile-edit-icon"
              initial={{ rotate: -25, scale: 0.7 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{
                duration: 0.6,
                delay: 0.45,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <UserRound size={18} />
            </motion.span>
          </div>

          {/* Animated notices */}
          <AnimatePresence mode="wait">
            {message && (
              <motion.div
                key="success"
                initial={{ opacity: 0, y: -10, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Notice kind="success">
                  <CheckCircle2 size={15} /> {message}
                </Notice>
              </motion.div>
            )}

            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: -10, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -8, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Notice kind="error">{error}</Notice>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSave}>
            <div className="form-grid form-grid--two">

              <motion.div
                className="form-field form-field--span"
                custom={0}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-name">
                  Full name
                </label>
                <input
                  id="profile-name"
                  className="text-input"
                  value={form.name}
                  onChange={update('name')}
                  required
                />
              </motion.div>

              <motion.div
                className="form-field form-field--span"
                custom={1}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-email">
                  Student email
                </label>
                <input
                  id="profile-email"
                  className="text-input text-input--readonly"
                  value={user?.email || ''}
                  readOnly
                />
                <small className="field-help">
                  Email is linked to your sign-in and cannot be changed here.
                </small>
              </motion.div>

              <motion.div
                className="form-field"
                custom={2}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-id">
                  Student ID
                </label>
                <input
                  id="profile-id"
                  className="text-input"
                  value={form.studentId}
                  onChange={update('studentId')}
                />
              </motion.div>

              <motion.div
                className="form-field"
                custom={3}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-phone">
                  Phone number
                </label>
                <input
                  id="profile-phone"
                  className="text-input"
                  type="tel"
                  value={form.phone}
                  onChange={update('phone')}
                  placeholder="Optional"
                />
              </motion.div>

              <motion.div
                className="form-field form-field--span"
                custom={4}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-programme">
                  Programme / department
                </label>
                <input
                  id="profile-programme"
                  className="text-input"
                  value={form.programme}
                  onChange={update('programme')}
                />
              </motion.div>

              <motion.div
                className="form-field"
                custom={5}
                variants={fieldVariants}
                initial="hidden"
                animate="visible"
              >
                <label className="field-label" htmlFor="profile-year">
                  Year of study
                </label>
                <select
                  id="profile-year"
                  className="text-input"
                  value={form.year}
                  onChange={update('year')}
                >
                  <option>1st year</option>
                  <option>2nd year</option>
                  <option>3rd year</option>
                  <option>4th year</option>
                  <option>Postgraduate</option>
                  <option>Year not provided</option>
                </select>
              </motion.div>
            </div>

            {/* Form actions */}
            <motion.div
              className="profile-form-actions"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.6,
                delay: 0.85,
              }}
            >
              <span>
                <ShieldCheck size={15} />
                Your details are only used to support your requests.
              </span>

              <motion.button
                className="button button--primary"
                type="submit"
                disabled={saving}
                whileHover={!saving ? { y: -3 } : {}}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.2 }}
              >
                {saving ? (
                  <span className="button-spinner" />
                ) : (
                  <>
                    <Save size={16} />
                    Save changes
                  </>
                )}
              </motion.button>
            </motion.div>
          </form>
        </motion.section>
      </div>
    </>
  );
}
