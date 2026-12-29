import { useEffect, useRef, useState } from 'react';
import { api, errorText, money } from './commerce-client.js';
import { photo, categories } from './catalog.js';
import { Wordmark } from './Wordmark.jsx';
import { ProductEditor, DiscountEditor, Review, Settings, dateText, statuses } from './AdminEditors.jsx';
import './admin.css';

const sections = {
  products: { title: 'المنتجات', add: 'إضافة منتج', edit: 'تعديل المنتج', Editor: ProductEditor, key: 'slug', columns: ['المنتج', 'المقاسات', 'السعر', 'الحالة'] },
  discounts: { title: 'الخصومات', add: 'إضافة رمز', edit: 'تعديل الخصم', Editor: DiscountEditor, key: 'code', columns: ['الرمز', 'ينتهي في', 'الخصم', 'الحالة'] },
  orders: { title: 'الطلبات', edit: 'مراجعة الطلب', Editor: Review, key: 'id', columns: ['العميل ورقم الطلب', 'التاريخ', 'الإجمالي', 'طريقة الدفع', 'حالة الدفع', 'حالة التوصيل'] },
  settings: { title: 'الإعدادات' },
};

function Status({ active, children }) {
  return <span className="state" data-on={active}>{children}</span>;
}

function Row({ section, item }) {
  if (section === 'products') {
    const tracked = item.sizes.filter(size => item.stock?.[size] !== undefined);
    const count = tracked.reduce((total, size) => total + item.stock[size], 0);
    return <>
    <span className="identity"><img src={photo(item.image.replace(/\.png$/, '-card-soft.webp'))} alt="" />
      <span>{item.name[1]}<small>{categories[item.category].name[1]} · {item.color[1]}</small></span>
    </span>
    <span><bdi>{item.sizes.join(' · ') || 'لا توجد مقاسات مفعّلة'}</bdi>
      {!!item.sizes.length && <small>{tracked.length ? <>
        <bdi>{count}</bdi> {tracked.length === item.sizes.length ? 'قطعة متاحة' : 'قطعة في المقاسات المحددة'}
      </> : 'الكمية غير محددة'}</small>}
    </span>
    <bdi>{money(item.price)}</bdi>
    <Status active={item.active}>{item.active ? 'ظاهر' : 'مخفي'}</Status>
    </>;
  }
  if (section === 'discounts') {
    const expired = item.expiresAt && Date.parse(item.expiresAt) <= Date.now();
    return <>
      <bdi>{item.code}</bdi>
      <span>{item.expiresAt ? dateText(item.expiresAt) : 'دون انتهاء'}</span>
      <bdi>{item.type === 'fixed' ? money(item.value) : item.value + '%'}</bdi>
      <Status active={item.active && !expired}>{!item.active ? 'معطّل' : expired ? 'منتهٍ' : 'مفعّل'}</Status>
    </>;
  }
  return <>
    <span>{item.buyer.name}<small><bdi>{item.reference ?? item.id}</bdi></small></span>
    <span>{dateText(item.createdAt)}</span>
    <bdi>{money(item.total)}</bdi>
    <span>{item.paymentMethod?.label || 'غير محددة'}</span>
    <Status active={item.status === 'pending'}>{statuses[item.status]}</Status>
    <span>{item.status === 'confirmed' ? 'بانتظار التوصيل' : '—'}</span>
  </>;
}

function Drawer({ title, close, children, busy, error }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className="drawer-title">
      <h2>{title}</h2><button aria-label="إغلاق" disabled={busy} onClick={close}>×</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">جارٍ الحفظ…</p>}
    <fieldset disabled={busy}>{children}</fieldset>
  </dialog>;
}

export function Admin() {
  const [data, setData] = useState(null);
  const [section, setSection] = useState('products');
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const { title, key, add, edit, columns, Editor } = sections[section];

  function reset() {
    setData(null);
    setEditing(null);
    setSection('products');
    setQuery('');
  }

  async function run(action, initial = false) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (err) {
      if (err.status === 401 && (data || initial)) {
        reset();
        if (!initial) setError('انتهت الجلسة. سجّل الدخول مجددًا.');
      } else setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { run(async () => setData(await api('admin/data')), true); }, []);

  if (!data) return <main className="admin login">
    <form onSubmit={e => {
      e.preventDefault();
      const password = new FormData(e.currentTarget).get('password');
      run(async () => {
        await api('admin/session', 'POST', { password });
        setData(await api('admin/data'));
      });
    }}>
      <Wordmark className="admin-mark" />
      <h1>إدارة المتجر</h1>
      <label>كلمة المرور<input type="password" name="password" autoComplete="current-password" required dir="ltr" /></label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'جارٍ التحقّق…' : 'تسجيل الدخول'}</button>
    </form>
    <img className="login-photo" src="/assets/lord-knight-hero.webp" alt="" />
  </main>;

  function navigate(next) {
    run(async () => {
      const fresh = await api(next === 'orders' ? 'admin/orders' : 'admin/data');
      setData({ ...data, ...fresh });
      setSection(next);
      setQuery('');
      window.scrollTo(0, 0);
    });
  }

  function save(path, values) {
    run(async () => {
      const review = section === 'orders';
      let saved;
      try {
        saved = await api('admin/' + path, review ? 'PATCH' : 'PUT', values);
      } catch (err) {
        if (err.message === 'stock_changed') {
          const fresh = await api('admin/data');
          setData({ ...data, ...fresh });
        }
        throw err;
      }
      if (section === 'settings') setData({ ...data, ...saved });
      else {
        const rows = data[section];
        const updated = rows.some(r => r[key] === saved[key])
          ? rows.map(r => r[key] === saved[key] ? { ...r, ...saved } : r)
          : [saved, ...rows];
        setData({ ...data, [section]: updated });
        if (!editing[key]) setQuery('');
      }
      setEditing(null);
      setNotice(review ? 'حالة الدفع الآن — ' + statuses[saved.status] : 'تم حفظ التغييرات');
    });
  }

  const visible = data[section]?.filter(row => {
    const values = [row.name, row.color, categories[row.category]?.name, row.code, row.id, row.reference, row.buyer?.name, row.buyer?.phone];
    return values.flat().join(' ').toLowerCase().includes(query.toLowerCase().trim());
  });
  function open(item) {
    setEditing(item);
    setError('');
    setNotice('');
  }
  return <div className="admin workspace">
    <aside>
      <Wordmark className="admin-mark" />
      <nav aria-label="إدارة المتجر">
        {Object.entries(sections).map(([id, s]) => <button key={id} disabled={busy}
          aria-current={id === section ? 'page' : undefined} onClick={() => navigate(id)}>{s.title}</button>)}
      </nav>
      <button className="logout" disabled={busy} onClick={() => run(async () => {
        await api('admin/session', 'DELETE');
        reset();
      })}>تسجيل الخروج</button>
    </aside>
    <main>
      <header><h1>{title}</h1>
        {add && <button className="primary" disabled={busy} onClick={() => open({})}>+ {add}</button>}
        {section === 'orders' && <button className="secondary" disabled={busy} onClick={() => navigate(section)}>تحديث الطلبات</button>}
      </header>
      {!editing && error && <p role="alert">{error}</p>}
      {!editing && (notice || busy) && <p role="status">{busy ? 'جارٍ التنفيذ…' : notice}</p>}
      {section === 'settings' ? <fieldset disabled={busy} key={JSON.stringify(data.regions)}>
        <Settings data={data} save={save} />
      </fieldset> : <>
        <div className="search-list">
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label={'بحث في ' + title}
            placeholder={{ products:'ابحث بالاسم أو اللون أو القسم', discounts:'ابحث برمز الخصم', orders:'ابحث بالاسم أو الهاتف أو رقم الطلب' }[section]} />
          <span>{visible.length} / {data[section].length}</span>
        </div>
        <div className={`admin-row headings ${section === 'orders' ? 'order-row' : ''}`}>{columns.map(text => <span key={text}>{text}</span>)}</div>
        {visible.map(row => <button className={`admin-row ${section === 'orders' ? 'order-row' : ''}`} key={row[key]} onClick={() => open(row)} disabled={busy}>
          <Row item={row} section={section} />
          <span className="row-link">{section === 'orders' ? 'عرض' : 'تعديل'}</span>
        </button>)}
        {!visible.length && <p className="blank">{query ? 'لا توجد نتائج مطابقة' : 'لا توجد سجلات بعد'}</p>}
      </>}
    </main>
    {editing && <Drawer title={editing[key] ? edit : add} close={() => open(null)} busy={busy} error={error}>
      <Editor item={editing} data={data} save={save} />
    </Drawer>}
  </div>;
}
