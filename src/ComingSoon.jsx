import { useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { SuccessRipple } from './SuccessRipple.jsx';
import { TextReveal } from './TextReveal.jsx';
import { Wordmark } from './Wordmark.jsx';

export function ComingSoon() {
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  async function subscribe(event) {
    event.preventDefault();
    if (status === 'sending' || status === 'success') return;

    const email = new FormData(event.currentTarget).get('email');
    setStatus('sending');
    setMessage('');
    try {
      const response = await fetch('/api/launch-waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(10_000),
      });

      if (response.status === 409) {
        window.location.reload();
        return;
      }
      if (!response.ok) {
        setStatus('error');
        setMessage(response.status === 422
          ? 'هذا البريد الإلكتروني مسجّل مسبقًا.'
          : response.status === 400
          ? 'أدخل بريدًا إلكترونيًا صحيحًا.'
          : 'تعذّر تسجيل بريدك. حاول مرة أخرى.');
        return;
      }

      if ((await response.json()).ok !== true) throw new Error('Signup was not saved');
      setStatus('success');
    } catch {
      setStatus('error');
      setMessage('تعذّر تسجيل بريدك. تحقق من اتصالك وحاول مرة أخرى.');
    }
  }

  const succeeded = status === 'success';
  const disabled = status === 'sending' || succeeded;

  return (
    <main className="launch-page" aria-labelledby="launch-title">
      <div className="launch-panel">
        <div className="launch-brand" role="img" aria-label="لورد"><Wordmark className="launch-wordmark" /></div>
        <div className="launch-content">
          <h1 id="launch-title">
            <TextReveal text="موعدنا قرّب" delay={0} stagger={0.12} slowdown={1.5} />
          </h1>
          <p className="launch-description">سجّل بريدك الإلكتروني لنخبرك اول م نطلق متجر لورد</p>
          <div className="launch-signup" data-state={status}>
            <div className="launch-signup-controls" inert={succeeded}>
              <form className="launch-form" onSubmit={subscribe}>
                <div className="launch-fields">
                  <input id="launch-email" name="email" type="email" autoComplete="email" maxLength={254}
                    dir="ltr" aria-label="البريد الإلكتروني" placeholder="name@example.com" disabled={disabled} required />
                  <button type="submit" disabled={disabled} aria-label={status === 'sending' ? 'جارٍ التسجيل' : 'أخبرني عند الإطلاق'}>
                    {status === 'sending'
                      ? <LoaderCircle className="launch-loader" size={18} strokeWidth={1.5} aria-hidden="true" />
                      : <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />}
                  </button>
                </div>
              </form>
              <p className="launch-message" data-state={status} role="status">
                {message || 'هنستخدم بريدك لإبلاغك بموعد الإطلاق بس.'}
              </p>
            </div>
            <div className="launch-confirmation">
              <div className="launch-confirmation-icon">
                {succeeded && <SuccessRipple />}
              </div>
              <p className="launch-confirmation-message" role="status">
                {succeeded && 'تم التسجيل! بنخبرك أول م نطلق المتجر .'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
