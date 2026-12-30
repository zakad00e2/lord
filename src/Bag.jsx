import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, Clock3, Copy, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText, pendingKey, quantityLimit, rememberSubmission, forgetSubmission } from './commerce-client.js';
import { ImageField } from './ImageField.jsx';
import { paymentMethods } from './payment-methods.js';
import { photo, productPath, productPhoto } from './catalog.js';
import { useStore } from './store.jsx';
import { EmptyState, PageHeading } from './ui.jsx';

function readPending() {
  try { return localStorage.getItem(pendingKey); }
  catch { return null; }
}

export function Cart() {
  const [pending] = useState(readPending);
  return pending ? <Checkout /> : <CartContents />;
}

function CartContents() {
  const { copy, cart, money, setQuantity, findProduct } = useStore();

  return (
    <main id="main-content" className="page-shell cart-page">
      <PageHeading title={copy('Your bag', 'سلة التسوّق')} />
      <AnimatePresence mode="wait" initial={false}>
      {cart.length ? (
        <motion.div className="commerce-grid" key="filled" exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <ul className="bag-items">
            <AnimatePresence initial={false}>
            {cart.map(({ slug, size, quantity }) => {
              const product = findProduct(slug);
              const name = copy(...product.name);
              const change = (next) => setQuantity(slug, size, next);

              return (
                <motion.li className="bag-item" key={slug + ':' + size}
                  layout initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.2 }}>
                  <Link to={productPath(product)} className="bag-media"><img src={productPhoto(product.image)} alt={name} decoding="async" /></Link>
                  <div className="bag-details">
                    <Link className="bag-name" to={productPath(product)}>{name}</Link>
                    <p>{copy(...product.color)} <span aria-hidden="true">/</span> <bdi>{size}</bdi></p>
                    <div className="bag-controls">
                      <div className="quantity" role="group" aria-label={copy('Quantity for ', 'كمية ') + name + ' ' + size}>
                        <button disabled={quantity === 1} type="button" onClick={() => change(quantity - 1)} aria-label={copy('Decrease quantity', 'تقليل الكمية')}>−</button>
                        <output aria-live="polite"><motion.span key={quantity} className="quantity-value" initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>{quantity}</motion.span></output>
                        <button disabled={quantity >= quantityLimit(product, size)} type="button" onClick={() => change(quantity + 1)} aria-label={copy('Increase quantity', 'زيادة الكمية')}>+</button>
                      </div>
                      <button type="button" className="text-link" onClick={() => change(0)}>{copy('Remove', 'إزالة')}</button>
                    </div>
                  </div>
                  <p className="bag-price"><bdi>{money(product.price * quantity)}</bdi></p>
                </motion.li>
              );
            })}
            </AnimatePresence>
          </ul>
          <OrderSummary />
        </motion.div>
      ) : <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><EmptyBag /></motion.div>}
      </AnimatePresence>
    </main>
  );
}

function EmptyBag() {
  const { copy } = useStore();
  return (
    <EmptyState title={copy('Your bag is empty', 'سلتك فارغة')}>
      <Link to="/shop" className="action">{copy('Explore the collection', 'استكشف التشكيلة')}</Link>
    </EmptyState>
  );
}

function useQuote(request) {
  const [result, setResult] = useState({});
  const [revision, setRevision] = useState(0);
  const [expired, setExpired] = useState(null);
  useEffect(() => {
    let current = true;
    api('store/quote', 'POST', request)
      .then(quote => { if (current) setResult({ request, revision, quote }); })
      .catch(error => { if (current) setResult({ request, revision, error }); });
    return () => { current = false; };
  }, [request, revision]);
  const { quote, error } = result.request === request && result.revision === revision ? result : {};
  useEffect(() => {
    if (!quote?.expiresAt) return;
    const timer = setTimeout(() => setExpired(quote), Math.max(0, Date.parse(quote.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [quote]);
  const displayedQuote = result.quote;
  return {
    quote, error, displayedQuote, displayedRegionId: result.request?.regionId,
    expired: quote === expired, refresh: () => setRevision(n => n + 1),
  };
}

function OrderSummary({ checkout = false, onSaved, recovered }) {
  const { cart, money, findProduct, refreshCatalog, regions, regionId, setRegionId, code, setCode } = useStore();
  const [draft, setDraft] = useState(code);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(null);
  const [problem, setProblem] = useState('');
  const [previous, setPrevious] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [updateFailed, setUpdateFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const request = useMemo(() => ({ cart, regionId, code }), [cart, regionId, code]);
  const { quote, error, displayedQuote, displayedRegionId, expired, refresh } = useQuote(request);
  const showTotals = Boolean(displayedQuote && !error && !updateFailed);
  const refreshingTotals = showTotals && (updating || !quote);
  const dirty = draft.trim() !== code;
  const locked = busy || updating || !!retry;
  const ready = quote?.token && !dirty && !expired && !updating && !updateFailed;
  const paymentReady = ready && Boolean(paymentMethod);
  const transferInstructions = quote?.instructions
    ?.split(/\r?\n/)
    .filter(line => !/^[أا]رسل\s+ال[إا]شعار[.!]?$/.test(line.trim()))
    .join('\n')
    .trim();
  useEffect(() => {
    if (expired) setPrevious(old => old || quote);
  }, [expired, quote]);
  const stale = previous || recovered;
  const changed = previous && quote && (previous.total !== quote.total
    || previous.instructions !== quote.instructions || previous.shipping !== quote.shipping);

  async function renew() {
    setPrevious(old => old || quote);
    setUpdating(true);
    setUpdateFailed(false);
    try {
      await refreshCatalog(() => mounted.current);
      refresh();
    } catch {
      setUpdateFailed(true);
    } finally {
      setUpdating(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || (!retry && (!paymentReady || !image))) return;
    const { paymentMethod: selectedMethod, ...buyer } = Object.fromEntries(new FormData(event.currentTarget));
    const payload = retry || {
      ...request, token: quote.token, total: quote.total, image, buyer, paymentMethod: selectedMethod,
    };
    try {
      if (!rememberSubmission(localStorage, payload.token)) {
        setProblem('لديك طلب سابق. افتح السلة للتحقق من حالته قبل المتابعة.');
        return;
      }
    } catch {
      setProblem('فعّل تخزين الموقع في المتصفح لحماية طلبك من التكرار.');
      return;
    }
    setBusy(true);
    setProblem('');
    try {
      const saved = await api('store/orders', 'POST', payload);
      if (!mounted.current) return;
      forgetSubmission(localStorage, payload.token);
      onSaved(saved);
    } catch (err) {
      if (!mounted.current) return;
      if (err.message === 'stale_quote') {
        setRetry(null);
        forgetSubmission(localStorage, payload.token);
        await renew();
      } else if ((retry && !['invalid_image', 'invalid_input'].includes(err.message)) || !err.status || err.status >= 500 || err.status < 400 || err.status === 408) {
        setRetry(payload);
        setProblem('لم نتأكد من حفظ الطلب. لا تحوّل مرة أخرى. أعد إرسال الطلب نفسه من هنا دون تحديث الصفحة.');
      } else {
        setRetry(null);
        forgetSubmission(localStorage, payload.token);
        setProblem(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const regionControl = <label className="delivery-region">منطقة التوصيل
    <span className="delivery-region-control">
      <select value={regionId} disabled={locked} onChange={e => setRegionId(e.target.value)}>
        <option value="">اختر المنطقة</option>
        {regions.map(r => <option key={r.id} value={r.id}>{r.name} — {money(r.fee)}</option>)}
      </select>
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  </label>;

  const summary = <aside className="order-summary" aria-labelledby="order-summary-title">
    <div className="order-summary-heading">
      <h2 id="order-summary-title">ملخص الطلب</h2>
      <span role="status">{refreshingTotals ? 'جارٍ تحديث الإجمالي…' : ''}</span>
    </div>
    {checkout && <ul className="summary-items">
      {cart.map(({ slug, size, quantity }) => {
        const product = findProduct(slug);
        return <li key={slug + ':' + size}>
          <img className="summary-image" src={productPhoto(product.image)} alt="" width="56" height="64" decoding="async" />
          <div className="summary-item-details">
            <p>{product.name[1]}</p>
            <p>المقاس <bdi>{size}</bdi><span aria-hidden="true"> · </span>الكمية <bdi>{quantity}</bdi></p>
          </div>
          <bdi className="summary-item-price">{money(product.price * quantity)}</bdi>
        </li>;
      })}
    </ul>}
    <div className="store-form quote-controls">
      {!checkout && regionControl}
      <div className="coupon-line">
        <input aria-label="رمز الخصم" placeholder="رمز الخصم" disabled={locked} maxLength={32} value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setCode(draft.trim()); } }} />
        <button type="button" disabled={locked || (!dirty && !code)} className="coupon-action" data-remove={!dirty && Boolean(code)}
          onClick={() => { if (dirty) setCode(draft.trim()); else { setCode(''); setDraft(''); } }}>
          {dirty || !code ? 'تطبيق' : 'إزالة'}
        </button>
      </div>
    </div>
    {dirty && <p>طبّق الرمز أو امسحه للمتابعة.</p>}
    {updating && !showTotals ? <p role="status">جارٍ تحديث التفاصيل…</p>
      : updateFailed ? <p role="alert">تعذّر تحديث التفاصيل. <button type="button" className="text-link" onClick={renew}>إعادة المحاولة</button></p>
      : error ? <p role="alert">{errorText(error)} <button type="button" onClick={renew} className="text-link">تحديث السلة</button></p>
      : !showTotals ? <p role="status">جارٍ حساب الإجمالي…</p>
      : <>
        <dl className="totals" aria-live="polite" aria-busy={refreshingTotals}>
          <div><dt>المجموع الفرعي</dt><dd><bdi>{money(displayedQuote.subtotal)}</bdi></dd></div>
          {(!checkout || displayedQuote.code || displayedQuote.discount > 0) && <div><dt>الخصم <bdi>{displayedQuote.code}</bdi></dt><dd><bdi>{money(-displayedQuote.discount || 0)}</bdi></dd></div>}
          <div><dt>التوصيل</dt><dd><bdi>{displayedQuote.shipping == null ? 'حسب المنطقة' : money(displayedQuote.shipping)}</bdi></dd></div>
          <div><dt>{displayedRegionId ? 'الإجمالي' : 'الإجمالي قبل التوصيل'}</dt><dd><bdi>{money(displayedQuote.total)}</bdi></dd></div>
        </dl>
        {!locked && (!regions.length || !displayedQuote.instructions ? <p>استقبال الطلبات غير متاح حاليًا.</p>
          : !displayedRegionId ? <p>اختر المنطقة لحساب التوصيل.</p>
          : !displayedQuote.total ? <p>يتطلب التحويل مبلغًا أكبر من صفر. تواصل مع المتجر.</p>
          : expired && <p>انتهت صلاحية المبلغ. إذا حوّلت المبلغ، تواصل مع المتجر قبل أي تحويل آخر. <button type="button" className="text-link" onClick={renew}>تحديث الإجمالي</button></p>)}
      </>}
    {!checkout && (ready && !locked && regions.length > 0 && quote.instructions && regionId && quote.total
      ? <Link to="/checkout" className="action full">إتمام الطلب</Link>
      : <button type="button" className="action full" disabled>إتمام الطلب</button>)}
  </aside>;

  if (!checkout) return summary;
  return <form className="checkout-grid" onSubmit={submit}>
    <section className="checkout-delivery" aria-labelledby="checkout-delivery-title">
      <h2 id="checkout-delivery-title">بيانات التوصيل</h2>
      <fieldset className="store-form buyer" aria-labelledby="checkout-delivery-title" disabled={locked}>
        {regionControl}
        <div className="field-pair">
          <label>الاسم الكامل<input name="name" autoComplete="name" maxLength={254} required /></label>
          <label>رقم الهاتف<input name="phone" type="tel" autoComplete="tel" maxLength={254} required /></label>
        </div>
        <label>عنوان التوصيل<input name="address" autoComplete="street-address" maxLength={1000} required /></label>
      </fieldset>
    </section>
    {summary}
    <section className="store-form payment" aria-labelledby="checkout-payment-title">
      <h2 id="checkout-payment-title">التحويل وإشعار الدفع</h2>
      <fieldset className="payment-methods" disabled={locked}>
        <legend>طريقة الدفع</legend>
        {paymentMethods.map(({ id, label, number }) => (
          <label className="payment-method" key={id}>
            <input type="radio" name="paymentMethod" value={id} required
              checked={paymentMethod === id} onChange={() => setPaymentMethod(id)} />
            <span>{label}</span>
            <bdi dir="ltr">{number}</bdi>
          </label>
        ))}
      </fieldset>
      {stale && <p className="checkout-message" role="alert">
        {changed ? 'تغيّر المبلغ أو رسوم التوصيل أو تعليمات التحويل.' : recovered ? 'لم يُحفظ الطلب السابق.' : 'تغيّرت تفاصيل الطلب أو انتهت صلاحية المبلغ.'}
        {' '}راجع الملخص المحدّث وتواصل مع المتجر قبل أي تحويل آخر.
      </p>}
      {ready && !locked && <div className="checkout-transfer">
        <p>{stale ? 'الإجمالي المحدّث' : 'المبلغ المطلوب تحويله'} <strong><bdi>{money(quote.total)}</bdi></strong></p>
        {transferInstructions && <p className="transfer-copy" dir="auto">{transferInstructions}</p>}
        <p className="checkout-payment-note">نراجع وصول الحوالة قبل تأكيد الطلب.</p>
      </div>}
      <ImageField label="إشعار التحويل" image={image} onChange={setImage} disabled={!paymentReady || locked} />
      {problem && <p className="checkout-message" role="alert">{problem}</p>}
      <button type="submit" className="action full checkout-submit" aria-busy={busy} disabled={busy || (!retry && (!paymentReady || !image))}>
        {busy && <span className="checkout-spinner" aria-hidden="true" />}
        <span>{busy ? 'جارٍ الإرسال…' : retry ? 'إعادة إرسال الطلب نفسه' : 'إرسال الطلب للمراجعة'}</span>
      </button>
    </section>
  </form>;
}

function OrderReference({ reference }) {
  const field = useRef(null);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(null);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setMessage('تم نسخ رقم الطلب.');
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => { setCopied(false); setMessage(''); }, 2000);
    } catch {
      clearTimeout(copyTimer.current);
      setCopied(false);
      field.current?.focus();
      field.current?.select();
      setMessage('تم تحديد الرقم. انسخه يدويًا.');
    }
  }

  return <div className="order-reference">
    <div className="order-reference-controls">
      <label className="order-reference-label" htmlFor="order-reference">
        رقم الطلب
        <input ref={field} id="order-reference" readOnly dir="ltr" value={reference} />
      </label>
      <button type="button" className="copy-reference" onClick={copyReference}>
        <span aria-hidden="true" key={copied ? 'copied' : 'copy'} className="copy-reference-icon">{copied ? <Check size={16} /> : <Copy size={16} />}</span>
        {copied ? 'تم النسخ' : 'نسخ الرقم'}
      </button>
    </div>
    <p className="order-reference-message" data-copied={copied} role="status">{message}</p>
  </div>;
}

const orderStatuses = {
  pending: {
    title: 'طلبك قيد المراجعة',
    description: 'استلمنا طلبك وإشعار التحويل. سنراجع الحوالة قبل تأكيد الطلب.',
    Icon: Clock3,
  },
  confirmed: {
    title: 'تم تأكيد الدفع',
    description: 'تم التحقق من حوالتك وتأكيد طلبك. احتفظ برقم الطلب للرجوع إليه.',
    Icon: Check,
  },
  rejected: {
    title: 'رُفض إشعار التحويل',
    description: 'استخدم رقم الطلب عند التواصل معنا للاستفسار عن الحوالة.',
    Icon: X,
  },
};

function OrderResult({ order }) {
  const heading = useRef(null);
  const { title, description, Icon } = orderStatuses[order.status];

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return <main id="main-content" className="page-shell order-result-page">
    <motion.section className="order-result" data-status={order.status} aria-labelledby="order-result-title"
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header className="order-result-heading">
        <span className="order-result-icon"><Icon size={26} strokeWidth={1.7} aria-hidden="true" /></span>
        <h1 id="order-result-title" ref={heading} tabIndex={-1}>{title}</h1>
        <p>{description}</p>
      </header>
      <OrderReference reference={order.reference ?? order.id} />
      <Link to="/shop" className="action order-result-action">
        العودة إلى المتجر
        <ArrowLeft size={18} strokeWidth={1.7} aria-hidden="true" />
      </Link>
    </motion.section>
  </main>;
}

export function Checkout() {
  const { cart, clearCart } = useStore();
  const [placed, setPlaced] = useState(null);
  const [pending] = useState(readPending);
  const [recovering, setRecovering] = useState(!!pending);
  const [failed, setFailed] = useState(false);
  const [started] = useState(cart.length > 0);

  useEffect(() => {
    if (!pending) return;
    let active = true;
    api('store/recover', 'POST', { token: pending }).then(result => {
      if (!active) return;
      if (!result.id && result.status !== 'cancelled') throw new Error('unknown recovery');
      forgetSubmission(localStorage, pending);
      if (result.id) {
        setPlaced(result);
        clearCart();
      }
      setRecovering(false);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [pending]);

  if (recovering) return <main id="main-content" className="page-shell checkout-page" role="status">
    {failed ? <>تعذّر التحقق من الطلب السابق. لا تحوّل مرة أخرى. <button className="text-link" onClick={() => location.reload()}>إعادة المحاولة</button></> : 'جارٍ التحقق من الطلب السابق…'}
  </main>;
  if (placed) return <OrderResult order={placed} />;

  return <main id="main-content" className="page-shell checkout-page">
    <div className="checkout-heading">
      <PageHeading title="إتمام الطلب" />
      {started && <Link to="/cart" className="text-link">العودة إلى السلة</Link>}
    </div>
    {started ? <OrderSummary checkout recovered={!!pending} onSaved={result => { setPlaced(result); clearCart(); }} /> : <EmptyBag />}
  </main>;
}

export function Account() {
  const { copy, t } = useStore();
  const [message, setMessage] = useState(false);

  return (
    <main id="main-content" className="page-shell account-page">
      <div className="account-media"><img src={photo(14)} alt="" /></div>
      <div className="account-content">
        <PageHeading title={copy('Your account', 'حسابك')} />
        <form className="store-form" onSubmit={(event) => {
          event.preventDefault();
          setMessage(true);
        }}>
          <p className="preview-note">{copy('Account access is unavailable in this preview.', 'تسجيل الدخول غير متاح في النسخة التجريبية.')}</p>
          <label>{copy('Email address', 'البريد الإلكتروني')}<input name="email" type="email" autoComplete="email" onChange={() => setMessage(false)} required /></label>
          <button className="action full" type="submit">{t('navLogin')}</button>
          <p role="status">{message && copy('Sign-in will be available when accounts are connected.', 'سيصبح تسجيل الدخول متاحًا بعد ربط خدمة الحسابات.')}</p>
        </form>
      </div>
    </main>
  );
}
