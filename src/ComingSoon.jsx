import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
        setMessage(response.status === 400
          ? 'أدخل بريدًا إلكترونيًا صحيحًا.'
          : 'تعذّر تسجيل بريدك. حاول مرة أخرى.');
        return;
      }

      if ((await response.json()).ok !== true) throw new Error('Signup was not saved');
      setStatus('success');
      setMessage('سجّلنا بريدك. سنراسلك عند افتتاح المتجر.');
    } catch {
      setStatus('error');
      setMessage('تعذّر تسجيل بريدك. تحقق من اتصالك وحاول مرة أخرى.');
    }
  }

  const disabled = status === 'sending' || status === 'success';

  return (
    <main className="launch-page" aria-labelledby="launch-title">
      <div className="launch-panel">
        <div className="launch-brand" role="img" aria-label="لورد"><Wordmark className="launch-wordmark" /></div>
        <div className="launch-content">
          <h1 id="launch-title">اقترب موعدنا</h1>
          <p className="launch-description">أدخل بريدك الإلكتروني لنخبرك عند افتتاح متجر لورد.</p>
          <form className="launch-form" onSubmit={subscribe}>
            <div className="launch-fields">
              <input id="launch-email" name="email" type="email" autoComplete="email" maxLength={254}
                dir="ltr" aria-label="البريد الإلكتروني" placeholder="name@example.com" disabled={disabled} required />
              <button type="submit" disabled={disabled} aria-label={status === 'sending' ? 'جارٍ التسجيل' : 'أخبرني عند الافتتاح'}>
                <ArrowRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>
          </form>
          <p className="launch-message" data-state={status} role="status">
            {message || 'سنستخدم بريدك لإبلاغك بالافتتاح فقط.'}
          </p>
        </div>
      </div>
    </main>
  );
}
