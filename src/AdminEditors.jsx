import { useState } from 'react';
import { categories, sizes, photo } from './catalog.js';
import { ImageField } from './ImageField.jsx';
import { money } from './commerce-client.js';

export const statuses = { pending: 'قيد المراجعة', confirmed: 'مؤكد', rejected: 'مرفوض' };
export const dateText = iso => new Date(iso).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });
const amount = number => Math.round(Number(number) * 100);
function fields(e) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}

function Save({ disabled }) {
  return <div className="save"><button className="primary" disabled={disabled}>حفظ التغييرات</button></div>;
}

function Toggle({ name = 'active', value = true, children }) {
  return <label className="check"><input type="checkbox" name={name} defaultChecked={value} />{children}</label>;
}

function Price({ value, name = 'price', min = 0.01 }) {
  return <input dir="ltr" type="number" min={min} step="0.01" max="1000000" name={name}
    defaultValue={value == null ? '' : value / 100} required />;
}

export function ProductEditor({ item, save }) {
  const [slug] = useState(() => item.slug || crypto.randomUUID());
  const [image, setImage] = useState(item.image || '');
  function submit(e) {
    const data = fields(e);
    const pair = key => {
      const value = data.get(key).trim();
      return item[key]?.[1] === value ? item[key] : [value, value];
    };
    const stock = {};
    const expectedStock = {};
    for (const size of sizes) {
      const value = data.get('stock-' + size);
      const previous = item.stock?.[size] ?? null;
      if (value !== '' && Number(value) !== previous) {
        stock[size] = Number(value);
        expectedStock[size] = previous;
      }
    }
    save('products/' + slug, {
      name: pair('name'), color: pair('color'), swatch: data.get('swatch'),
      category: data.get('category'), collection: data.get('collection'), image,
      description: data.get('description').trim(), price: amount(data.get('price')),
      sizes: data.getAll('size'), active: data.has('active'),
      stock, expectedStock,
    });
  }
  return <form onSubmit={submit}>
    <ImageField label="صورة المنتج" image={image} onChange={setImage} />
    <label>اسم المنتج<input name="name" defaultValue={item.name?.[1]} required maxLength={120} /></label>
    <div className="two">
      <label>السعر (₪)<Price value={item.price} /></label>
      <label>اللون<span className="color-field">
        <input name="color" defaultValue={item.color?.[1]} required maxLength={120} />
        <input type="color" aria-label="درجة اللون" name="swatch" defaultValue={item.swatch || '#222222'} />
      </span></label>
      <label>القسم<select name="category" defaultValue={item.category}>
        {Object.entries(categories).map(([id, c]) => <option value={id} key={id}>{c.name[1]}</option>)}
      </select></label>
      <label>التشكيلة<select name="collection" defaultValue={item.collection}>
        <option value="embroidered">مطرز</option><option value="basics">بيزكس</option>
      </select></label>
    </div>
    <div>المقاسات المتاحة
      <div className="size-checks" dir="ltr">{sizes.map(size => <label key={size}>
        <input name="size" type="checkbox" defaultChecked={(item.sizes || sizes).includes(size)} value={size} />
        {size}
      </label>)}</div>
    </div>
    <fieldset className="product-stock">
      <legend>الكمية المتاحة للبيع</legend>
      <p className="stock-hint">أدخل عدد القطع لكل مقاس. الصفر يعني نفاد الكمية، والخانة الفارغة تعني أن المخزون غير محدد لهذا المقاس.</p>
      <div className="stock-fields">{sizes.map(size => <label key={size}>
        <bdi>{size}</bdi>
        <input type="number" dir="ltr" aria-label={'كمية المقاس ' + size} name={'stock-' + size}
          min="0" max={Math.max(1000000, item.stock?.[size] ?? 0)} step="1"
          placeholder="غير محدد" defaultValue={item.stock?.[size] ?? (item.slug ? '' : 0)}
          required={!item.slug || item.stock?.[size] !== undefined} />
      </label>)}</div>
    </fieldset>
    <label>الوصف<textarea name="description" rows={3} maxLength={3000} defaultValue={item.description} /></label>
    <Toggle value={item.active}>ظاهر في المتجر</Toggle>
    <Save disabled={!image} />
  </form>;
}

function localTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function DiscountEditor({ item, save, data }) {
  const [type, setType] = useState(item.type || 'percent');
  const [duplicate, setDuplicate] = useState(false);
  function submit(e) {
    const form = fields(e);
    const code = form.get('code').toUpperCase();
    if (!item.code && data.discounts.some(d => d.code === code)) return setDuplicate(true);
    save('discounts/' + code, {
      type, value: type === 'fixed' ? amount(form.get('value')) : Number(form.get('value')),
      active: form.has('active'), expiresAt: form.get('end') ? new Date(form.get('end')).toISOString() : null,
    });
  }
  return <form onSubmit={submit}>
    <label>رمز الخصم<input dir="ltr" name="code" defaultValue={item.code} onChange={() => setDuplicate(false)}
      readOnly={!!item.code} required pattern="[A-Za-z0-9_\-]{1,32}" maxLength={32} />
      <small>حروف إنجليزية أو أرقام أو شرطة أو شرطة سفلية</small>
    </label>
    {duplicate && <p role="alert">الرمز موجود. اختر رمزًا جديدًا أو عدّل الرمز الحالي.</p>}
    <div className="two">
      <label>نوع الخصم<select value={type} onChange={e => setType(e.target.value)}>
        <option value="percent">نسبة مئوية</option><option value="fixed">مبلغ ثابت</option>
      </select></label>
      <label>القيمة ({type === 'percent' ? '%' : '₪'})
        {type === 'percent' ? <input dir="ltr" type="number" required min={1} max={100} name="value" defaultValue={item.type === type ? item.value : ''} />
          : <Price name="value" value={item.type === type ? item.value : null} />}
      </label>
    </div>
    <label>انتهاء الصلاحية بالتوقيت المحلي (اختياري)<input type="datetime-local" name="end" defaultValue={localTime(item.expiresAt)} /></label>
    <Toggle value={item.active}>الرمز مفعّل</Toggle>
    <Save />
  </form>;
}

export function Settings({ data, save }) {
  const [regions, setRegions] = useState(data.regions);
  function submit(e) {
    const form = fields(e);
    save('settings', {
      instructions: form.get('instructions'),
      regions: regions.map(({ id }) => ({
        id, name: form.get(id).trim(), fee: amount(form.get('fee-' + id)), active: form.has('active-' + id),
      })),
    });
  }
  return <form className="settings" onSubmit={submit}>
    <label>تعليمات التحويل
      <small>تظهر للعميل قبل الدفع. لاستقبال الطلبات، أدخل التعليمات وفعّل منطقة توصيل واحدة على الأقل.</small>
      <textarea rows={5} maxLength={4000} name="instructions" defaultValue={data.instructions} />
    </label>
    <h2>مناطق التوصيل</h2>
    {regions.map(r => <div className="region" key={r.id}>
      <label>اسم المنطقة<input name={r.id} defaultValue={r.name} maxLength={120} required /></label>
      <label>الرسوم (₪)<Price name={'fee-' + r.id} value={r.fee} min={0} /></label>
      {r.new ? <button type="button" onClick={() => setRegions(regions.filter(other => r !== other))}>إلغاء</button> : null}
      <Toggle name={'active-' + r.id} value={r.active}>مفعّلة</Toggle>
    </div>)}
    <button className="secondary" type="button" disabled={regions.length >= 100} onClick={() => setRegions([...regions, { id: crypto.randomUUID(), new: true }])}>+ إضافة منطقة</button>
    <Save />
  </form>;
}

export function Review({ item, save }) {
  const { buyer, id, status } = item;
  const [decision, setDecision] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  return <div className="review">
    <div><bdi>{item.reference ?? id}</bdi><p>{dateText(item.createdAt)} · {statuses[status]}</p></div>
    <div><h3>{buyer.name}</h3><p><bdi>{buyer.phone}</bdi>{buyer.email && <> · <bdi>{buyer.email}</bdi></>}</p>
      <p>{[buyer.address, buyer.city, buyer.country].filter(Boolean).join('، ')} · {item.region.name}</p></div>
    <div>{item.items.map(p => <div className="line" key={p.slug + p.size}>
      <img src={photo(p.image)} alt="" />
      <span>{p.name[1]} · {p.color[1]} <bdi>{p.size} × {p.quantity}</bdi></span>
      <bdi>{money(p.price * p.quantity)}</bdi>
    </div>)}</div>
    <dl className="totals">
      <div><dt>المجموع الفرعي</dt><dd><bdi>{money(item.subtotal)}</bdi></dd></div>
      <div><dt>الخصم <bdi>{item.code}</bdi></dt><dd><bdi>{money(item.discount)}</bdi></dd></div>
      <div><dt>التوصيل</dt><dd><bdi>{money(item.shipping)}</bdi></dd></div>
      <div><dt>الإجمالي</dt><dd><bdi>{money(item.total)}</bdi></dd></div>
    </dl>
    {item.paymentMethod && <p>طريقة الدفع · {item.paymentMethod.label} · <bdi dir="ltr">{item.paymentMethod.number}</bdi></p>}
    <details><summary>تعليمات التحويل عند الطلب</summary><p className="transfer-copy">{item.instructions}</p></details>
    <div><h3>إشعار التحويل</h3>
      {failed ? <p role="alert">تعذّر تحميل الإشعار. أعد فتح الطلب أو سجّل الدخول مجددًا.</p>
        : <button className="receipt" data-zoom={zoom} onClick={() => setZoom(!zoom)}>
          <img alt="إشعار التحويل" src={'/api/admin/orders/' + id + '/receipt'} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
          {zoom ? 'تصغير الصورة' : 'تكبير الصورة'}
        </button>}
    </div>
    {status === 'pending' && <div className="decision">
      <p>{decision ? 'القرار نهائي. هل تريد المتابعة؟' : 'تحقّق من وصول المبلغ إلى حسابك قبل تأكيد الدفع.'}</p>
      {decision ? <>
        <button className="primary" onClick={() => save('orders/' + id, { status: decision })}>{decision === 'confirmed' ? 'نعم، تأكيد الدفع' : 'نعم، رفض الإشعار'}</button>
        <button onClick={() => setDecision('')}>تراجع</button>
      </> : <>
        <button className="primary" disabled={!loaded} onClick={() => setDecision('confirmed')}>تأكيد الدفع</button>
        <button disabled={!loaded} onClick={() => setDecision('rejected')}>رفض الإشعار</button>
      </>}
    </div>}
  </div>;
}
