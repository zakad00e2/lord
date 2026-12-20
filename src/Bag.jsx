import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorText } from './commerce-client.js';
import { ImageField } from './ImageField.jsx';
import { photo, productPath } from './catalog.js';
import { useStore } from './store.jsx';
import { EmptyState, PageHeading } from './ui.jsx';

export function Cart() {
  const { copy, cart, money, setQuantity, findProduct } = useStore();

  return (
    <main id="main-content" className="page-shell">
      <PageHeading title={copy('Your bag', 'سلة التسوّق')} />
      {cart.length ? (
        <div className="commerce-grid">
          <ul className="bag-items">
            {cart.map(({ slug, size, quantity }) => {
              const product = findProduct(slug);
              const name = copy(...product.name);
              const change = (next) => setQuantity(slug, size, next);

              return (
                <li className="bag-item" key={slug + ':' + size}>
                  <Link to={productPath(product)} className="bag-media"><img src={photo(product.image)} alt={name} /></Link>
                  <div className="bag-details">
                    <Link className="bag-name" to={productPath(product)}>{name}</Link>
                    <p>{copy(...product.color)} <span aria-hidden="true">/</span> <bdi>{size}</bdi></p>
                    <div className="bag-controls">
                      <div className="quantity" role="group" aria-label={copy('Quantity for ', 'كمية ') + name + ' ' + size}>
                        <button disabled={quantity === 1} type="button" onClick={() => change(quantity - 1)} aria-label={copy('Decrease quantity', 'تقليل الكمية')}>−</button>
                        <output>{quantity}</output>
                        <button disabled={quantity === 99} type="button" onClick={() => change(quantity + 1)} aria-label={copy('Increase quantity', 'زيادة الكمية')}>+</button>
                      </div>
                      <button type="button" className="text-link" onClick={() => change(0)}>{copy('Remove', 'إزالة')}</button>
                    </div>
                  </div>
                  <p className="bag-price"><bdi>{money(product.price * quantity)}</bdi></p>
                </li>
              );
            })}
          </ul>
          <OrderSummary />
        </div>
      ) : <EmptyBag />}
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
  return { quote, error, expired: quote === expired, refresh: () => setRevision(n => n + 1) };
}

function OrderSummary({ checkout = false, onSaved }) {
  const { cart, money, findProduct, regions, regionId, setRegionId, code, setCode } = useStore();
  const [draft, setDraft] = useState(code);
  const [image, setImage] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(null);
  const [problem, setProblem] = useState('');
  const [stale, setStale] = useState(false);
  const request = useMemo(() => ({ cart, regionId, code }), [cart, regionId, code]);
  const { quote, error, expired, refresh } = useQuote(request);
  const dirty = draft.trim() !== code;
  const locked = busy || !!retry;
  const ready = quote?.token && !dirty && !expired;

  async function submit(event) {
    event.preventDefault();
    if (busy || (!retry && (!ready || !image))) return;
    const payload = retry || {
      ...request, token: quote.token, total: quote.total, image,
      buyer: Object.fromEntries(new FormData(event.currentTarget)),
    };
    setBusy(true);
    setProblem('');
    try {
      onSaved(await api('store/orders', 'POST', payload));
    } catch (err) {
      if (err.message === 'stale_quote') {
        setRetry(null);
        setStale(true);
        refresh();
      } else if ((retry && !['invalid_image', 'invalid_input'].includes(err.message)) || !err.status || err.status >= 500 || err.status < 400 || err.status === 408) {
        setRetry(payload);
        setProblem('لم نتأكد من حفظ الطلب. لا تحوّل مرة أخرى. أعد إرسال الطلب نفسه من هنا دون تحديث الصفحة.');
      } else {
        setRetry(null);
        setProblem(errorText(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const summary = <aside className="order-summary">
    <h2>ملخص الطلب</h2>
    {checkout && <ul className="summary-items">
      {cart.map(({ slug, size, quantity }) => <li key={slug + ':' + size}>
        <span>{findProduct(slug).name[1]}</span><bdi>{size} × {quantity}</bdi>
      </li>)}
    </ul>}
    <div className="store-form quote-controls">
      <label>منطقة التوصيل
        <select value={regionId} disabled={locked} onChange={e => setRegionId(e.target.value)}>
          <option value="">اختر المنطقة</option>
          {regions.map(r => <option key={r.id} value={r.id}>{r.name} — {money(r.fee)}</option>)}
        </select>
      </label>
      <div className="coupon-line">
        <input aria-label="رمز الخصم" placeholder="رمز الخصم" disabled={locked} maxLength={32} value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); setCode(draft.trim()); } }} />
        <button type="button" disabled={locked || (!dirty && !code)} className="text-link"
          onClick={() => { if (dirty) setCode(draft.trim()); else { setCode(''); setDraft(''); } }}>
          {dirty || !code ? 'تطبيق' : 'إزالة'}
        </button>
      </div>
    </div>
    {dirty && <p>طبّق الرمز أو امسحه للمتابعة.</p>}
    {error ? <p role="alert">{errorText(error)} <button type="button" onClick={refresh} className="text-link">إعادة المحاولة</button></p>
      : !quote ? <p role="status">جارٍ حساب الإجمالي…</p>
      : <>
        <dl className="totals" aria-live="polite">
          <div><dt>المجموع الفرعي</dt><dd><bdi>{money(quote.subtotal)}</bdi></dd></div>
          <div><dt>الخصم <bdi>{quote.code}</bdi></dt><dd><bdi>{money(-quote.discount || 0)}</bdi></dd></div>
          <div><dt>التوصيل</dt><dd><bdi>{quote.shipping == null ? 'حسب المنطقة' : money(quote.shipping)}</bdi></dd></div>
          <div><dt>{regionId ? 'الإجمالي' : 'الإجمالي قبل التوصيل'}</dt><dd><bdi>{money(quote.total)}</bdi></dd></div>
        </dl>
        {!locked && (!regions.length || !quote.instructions ? <p>استقبال الطلبات غير متاح حاليًا.</p>
          : !regionId ? <p>اختر المنطقة لحساب التوصيل.</p>
          : !quote.total ? <p>يتطلب التحويل مبلغًا أكبر من صفر. تواصل مع المتجر.</p>
          : expired ? <p>انتهت صلاحية المبلغ. إذا حوّلت المبلغ، تواصل مع المتجر قبل أي تحويل آخر. <button type="button" className="text-link" onClick={refresh}>تحديث الإجمالي</button></p>
          : ready && !checkout && <Link to="/checkout" className="action full">إتمام الطلب</Link>)}
      </>}
    {!checkout && !ready && <button className="action full" disabled>إتمام الطلب</button>}
  </aside>;

  if (!checkout) return summary;
  return <form className="commerce-grid checkout-grid" onSubmit={submit}>
    <fieldset className="store-form buyer" disabled={locked}>
      <h2>التواصل والتوصيل</h2>
      <label>الاسم الكامل<input name="name" autoComplete="name" maxLength={254} required /></label>
      <label>رقم الهاتف<input name="phone" type="tel" autoComplete="tel" maxLength={254} required /></label>
      <label>عنوان التوصيل<input name="address" autoComplete="street-address" maxLength={1000} required /></label>
      <div className="field-pair">
        <label>المدينة<input name="city" autoComplete="address-level2" maxLength={254} required /></label>
        <label>البلد<input name="country" autoComplete="country-name" maxLength={254} required /></label>
      </div>
      <label>البريد الإلكتروني (اختياري)<input name="email" type="email" autoComplete="email" maxLength={254} /></label>
    </fieldset>
    <div className="store-form payment">
      {stale && <p role="alert">تغيّرت تفاصيل الطلب أو انتهت صلاحية المبلغ. راجع الملخص المحدّث وتواصل مع المتجر قبل أي تحويل آخر.</p>}
      {summary}
      {ready && !locked && <>
        <h2>{stale ? 'الإجمالي المحدّث' : 'حوّل'} <bdi>{money(quote.total)}</bdi></h2>
        <p className="transfer-copy" dir="auto">{quote.instructions}</p>
        <p>أرسل الإشعار قبل <bdi>{new Date(quote.expiresAt).toLocaleTimeString('ar', { hour:'numeric', minute:'2-digit' })}</bdi>. نراجع وصول الحوالة قبل تأكيد الطلب.</p>
      </>}
      <ImageField label="إشعار التحويل" image={image} onChange={setImage} disabled={!ready || locked} />
      {problem && <p role="alert">{problem}</p>}
      <button className="action full" disabled={busy || (!retry && (!ready || !image))}>
        {busy ? 'جارٍ الإرسال…' : retry ? 'إعادة إرسال الطلب نفسه' : 'إرسال الطلب للمراجعة'}
      </button>
    </div>
  </form>;
}

export function Checkout() {
  const { cart, clearCart } = useStore();
  const [placed, setPlaced] = useState(null);
  return <main id="main-content" className="page-shell">
    <PageHeading title="إتمام الطلب" />
    {placed ? <EmptyState title={{ pending:'طلبك قيد المراجعة', confirmed:'تم تأكيد الدفع', rejected:'رُفض إشعار التحويل' }[placed.status]}
      description={<>احتفظ برقم طلبك <bdi>{placed.id}</bdi></>}>
      <Link to="/shop" className="action">العودة للمتجر</Link>
    </EmptyState> : cart.length ? <OrderSummary checkout onSaved={result => { setPlaced(result); clearCart(); }} /> : <EmptyBag />}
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
