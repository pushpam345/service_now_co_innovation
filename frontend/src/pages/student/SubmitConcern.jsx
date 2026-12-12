import { useState } from 'react';
import { ArrowRight, FileText, Lightbulb, LockKeyhole, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { useAppData } from '../../context/AppDataContext';

const examples = [
  'I have not received my scholarship and my exam registration is blocked.',
  'I am having trouble getting a room change in the hostel.',
  'I need guidance about internship and placement opportunities.',
];

export default function SubmitConcern() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { runAnalysis } = useAppData();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const trimmed = message.trim();
    if (trimmed.length < 12) return setError('Add a little more detail so we can understand what is happening.');
    if (trimmed.length > 2000) return setError('Please keep your message under 2,000 characters.');
    setLoading(true);
    try {
      await runAnalysis(trimmed);
      navigate('/app/analysis');
    } catch (err) {
      setError(err.message || 'We could not review this concern. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageHeading eyebrow="START WITH YOUR STORY" title="What's happening?" description="You don't need to pick a department or find the perfect words. Just tell us what's going on." />
      <div className="submission-layout">
        <section className="submission-main">
          <div className="form-panel">
            <div className="form-panel__intro"><span className="form-step">01 <i /> YOUR CONCERN</span><span className="privacy-note"><LockKeyhole size={14} /> Local demo workspace</span></div>
            <h2>Start wherever you are.</h2>
            <p className="form-intro-copy">What happened? How is it affecting you? What kind of help would make a difference? Share as much or as little as you feel comfortable with.</p>
            {error && <Notice kind="error">{error}</Notice>}
            <form onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="concern-message">Describe your concern</label>
              <div className="textarea-wrap"><textarea id="concern-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="For example: I've been trying to complete my exam registration, but the portal says my account is blocked..." rows={8} required /><div className="textarea-footer"><span><FileText size={14} /> Your words are enough to get started.</span><span className={message.length > 1850 ? 'char-count char-count--near' : 'char-count'}>{message.length.toLocaleString('en-IN')} / 2,000</span></div></div>
              <div className="example-prompts"><span className="example-prompts__label"><Lightbulb size={14} /> Need a starting point?</span>{examples.map((example, index) => <button type="button" key={example} onClick={() => setMessage(example)} className="example-chip">{['Two concerns', 'Hostel support', 'Career guidance'][index]}</button>)}</div>
              <div className="submit-actions"><span className="submit-reassurance"><span className="reassurance-dot" /> You can review everything before a ticket is created.</span><button className="button button--primary" type="submit" disabled={loading || !message.trim()}>{loading ? <><span className="button-spinner" /> Preparing review</> : <>Review my concern <ArrowRight size={17} /></>}</button></div>
            </form>
          </div>
          <div className="submission-footnote"><Sparkles size={16} /><span>UniCare may suggest a category and support team. <strong>You decide</strong> whether to confirm and create a request.</span></div>
        </section>
        <aside className="submission-aside">
          <div className="aside-note-card"><span className="aside-note-icon"><Lightbulb size={19} /></span><p className="eyebrow">A SMALL NOTE</p><h3>There is no wrong way to ask for help.</h3><p>Use everyday language. Mention what you have already tried, any important dates, or what you need next. You can add context after the first review too.</p></div>
          <div className="process-mini"><p className="eyebrow">WHAT HAPPENS NEXT</p><div><span>1</span><p><strong>We organise</strong><small>Your message is reviewed for separate concerns.</small></p></div><div><span>2</span><p><strong>You confirm</strong><small>Nothing becomes a ticket until you approve it.</small></p></div><div><span>3</span><p><strong>You follow along</strong><small>Track updates from your requests page.</small></p></div></div>
        </aside>
      </div>
    </>
  );
}
