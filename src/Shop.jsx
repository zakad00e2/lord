import { useState } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom';
import { categories, deliveryInformation, photo, productPath } from './catalog.js';
import { quantityLimit } from './commerce-client.js';
import { useStore } from './store.jsx';
import { EmptyState, PageHeading, PolicyContent, ProductCard } from './ui.jsx';

const featuredCollections = {
  basics: { name: ['Basics', 'بيزكس'], description: ['Everyday essentials.', 'قطع أساسية لكل يوم.'], includes: (product) => product.collection === 'basics' },
  embroidered: { name: ['Embroidered', 'مطرز'], description: ['Pieces with embroidered details.', 'قطع بتفاصيل مطرزة.'], includes: (product) => product.collection === 'embroidered' },
};

function resultCount(count, type) {
  const forms = type === 'products'
    ? { zero: 'لا توجد قطع', one: 'قطعة واحدة', two: 'قطعتان', few: `${count} قطع`, many: `${count} قطعة`, other: `${count} قطعة` }
    : { zero: 'لا توجد نتائج', one: 'نتيجة واحدة', two: 'نتيجتان', few: `${count} نتائج`, many: `${count} نتيجة`, other: `${count} نتيجة` };
  return forms[new Intl.PluralRules('ar').select(count)];
}

export function Shop() {
  const { category } = useParams();
  const { copy, products } = useStore();
  const [params, setParams] = useSearchParams();
  const sort = params.get('sort') ?? 'featured';
  const collection = Object.hasOwn(categories, category) ? categories[category] :
    Object.hasOwn(featuredCollections, category) ? featuredCollections[category] : null;
  if (category && !collection) return <NotFound />;

  const visible = products.filter((product) => !category || (collection.includes ? collection.includes(product) : product.category === category));
  if (sort === 'price-low') visible.sort((a, b) => a.price - b.price);
  if (sort === 'price-high') visible.sort((a, b) => b.price - a.price);
  const title = collection ? copy(...collection.name) : copy('Shop all', 'جميع المنتجات');

  return (
    <main id="main-content" className="page-shell catalog-page">
      <PageHeading title={title} description={collection ? copy(...collection.description) :
        copy('Hoodies, sweatshirts and pants from LORD.', 'هوديز وسويت شيرت وبناطيل من لورد.')} />
      <div className="catalog-toolbar">
        <nav className="collection-nav" aria-label={copy('Collections', 'الأقسام')}>
          <NavLink end to="/shop">{copy('All', 'الكل')}</NavLink>
          {Object.entries(categories).map(([slug, { name }]) => <NavLink key={slug} to={'/shop/' + slug}>{copy(...name)}</NavLink>)}
        </nav>
        <label className="sort-label">
          <span>{copy('Sort by', 'الترتيب')}</span>
          <select value={sort} onChange={(event) => {
            const value = event.target.value;
            setParams(value === 'featured' ? {} : { sort: value }, { replace: true });
          }}>
            <option value="featured">{copy('Featured', 'المختارات')}</option>
            <option value="price-low">{copy('Price: low to high', 'السعر من الأقل للأعلى')}</option>
            <option value="price-high">{copy('Price: high to low', 'السعر من الأعلى للأقل')}</option>
          </select>
        </label>
      </div>
      <p className="result-count" role="status">{resultCount(visible.length, 'products')}</p>
      {visible.length ? <div className="catalog-grid">
        {visible.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div> : <EmptyState title={copy('No pieces available yet', 'لا توجد قطع متاحة حاليًا')} />}
    </main>
  );
}

export function Search() {
  const { copy, products } = useStore();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches = products.filter((product) => {
    const category = categories[product.category].name;
    const searchText = [...product.name, ...product.color, ...category].join(' ').toLowerCase();
    return words.every((word) => searchText.includes(word));
  });

  return (
    <main id="main-content" className="page-shell catalog-page">
      <PageHeading title={copy('Search', 'بحث')} />
      <form role="search" className="search-form" onSubmit={(event) => event.preventDefault()}>
        <input type="search" name="q" autoComplete="off" maxLength={100}
          aria-label={copy('Search the collection', 'ابحث في التشكيلة')}
          placeholder={copy('Try “black hoodie”', 'جرّب «هودي أسود»')}
          value={query} onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })} />
      </form>
      <p className="result-count" role="status">
        {words.length ? resultCount(matches.length, 'results') : copy('Explore all pieces', 'استكشف جميع القطع')}
      </p>
      {matches.length ? (
        <div className="catalog-grid">{matches.map((product) => <ProductCard key={product.slug} product={product} />)}</div>
      ) : (
        <EmptyState title={copy('No pieces found', 'لم نجد قطعًا مطابقة')} description={copy('Try a different color or style.', 'جرّب لونًا أو نوعًا آخر.')}>
          <button className="action secondary" type="button" onClick={() => setParams({})}>{copy('Clear search', 'مسح البحث')}</button>
        </EmptyState>
      )}
    </main>
  );
}

export function Product() {
  const { findProduct } = useStore();
  const product = findProduct(useParams().slug);
  return product ? <ProductDetails key={product.slug} product={product} /> : <NotFound />;
}

function ProductDetails({ product }) {
  const { copy, money, addItem, products } = useStore();
  const [size, setSize] = useState('');
  const [status, setStatus] = useState('');
  const [openNotes, setOpenNotes] = useState({});
  const name = copy(...product.name);
  const collection = categories[product.category];
  const variants = products.filter((item) => item.category === product.category && item.collection === product.collection);
  const siblings = variants.filter((item) => item.slug !== product.slug);
  const inStock = product.sizes.some(option => quantityLimit(product, option) > 0);

  return (
    <main id="main-content" className="page-shell product-page">
      <nav className="breadcrumbs" aria-label={copy('Breadcrumbs', 'مسار الصفحة')}>
        <Link to="/shop">{copy('Shop', 'المتجر')}</Link>
        <span aria-hidden="true">/</span>
        <Link to={'/shop/' + product.category}>{copy(...collection.name)}</Link>
      </nav>
      <div className="product-layout">
        <div className="detail-media" data-category={product.category}><img src={photo(product.image)} alt={name} fetchPriority="high" /></div>
        <div className="detail-content">
          <h1>{name}</h1>
          <p className="detail-price"><bdi>{money(product.price)}</bdi></p>
          <p className="detail-description">{product.description || (product.category === 'hoodies' && !product.image.startsWith('/')
            ? copy(collection.description[0], <>هودي بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، وما بوبر. يتميّز بتطريز متقن لرسمة الفارس، نُفّذت بـ <strong>75 ألف غرزة</strong> لتظهر تفاصيلها بوضوح ودقّة.</>)
            : copy(...collection.description))}</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!size) {
              setStatus('size');
              event.currentTarget.querySelector('input:not(:disabled)')?.focus();
              return;
            }
            setStatus(addItem(product.slug, size) ? 'added' : 'limit');
          }}>
            <fieldset className="variant-block">
              <legend>{copy('Size', 'المقاس')}</legend>
              <div className="size-options">
                {product.sizes.map((option) => (
                  <label key={option}>
                    <input type="radio" name="size" value={option} checked={option === size}
                      disabled={!quantityLimit(product, option)} onChange={() => {
                      setSize(option);
                      setStatus('');
                    }} />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button className="action full" type="submit" disabled={!inStock}>{inStock ? 'أضف إلى السلة' : 'نفدت الكمية'}</button>
            <p className="form-status" role="status">
              {status === 'size' && copy('Choose a size to continue.', 'اختر المقاس للمتابعة.')}
              {status === 'limit' && 'وصلت إلى الحد المتاح لهذا المقاس في السلة.'}
              {status === 'added' && <>{copy('Added to your bag.', 'أضفنا القطعة إلى سلتك.')} <Link className="text-link" to="/cart">{copy('View bag', 'عرض السلة')}</Link></>}
            </p>
          </form>
          <div className="detail-notes">
            {[
              ['shipping', copy('Shipping & delivery', 'الشحن والتوصيل')],
              ['returns', copy('Returns & exchanges', 'الاسترجاع والاستبدال')],
            ].map(([key, label]) => (
              <div className="detail-note" key={key}>
                <button type="button" aria-expanded={Boolean(openNotes[key])} aria-controls={`detail-note-${key}`}
                  onClick={() => setOpenNotes((current) => ({ ...current, [key]: !current[key] }))}>
                  {label}<span aria-hidden="true">{openNotes[key] ? '−' : '+'}</span>
                </button>
                <div id={`detail-note-${key}`} className="detail-note-panel" data-open={Boolean(openNotes[key])} inert={!openNotes[key]}>
                  <div><div className="detail-note-copy"><PolicyContent items={deliveryInformation[key]} isReturns={key === 'returns'} /></div></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <section className="related-products">
        <h2>{copy('More from this collection', 'المزيد من التشكيلة')}</h2>
        <div className="catalog-grid">{siblings.map((item) => <ProductCard key={item.slug} product={item} />)}</div>
      </section>
    </main>
  );
}

export function NotFound() {
  const { copy, products } = useStore();
  return (
    <main id="main-content" className="page-shell">
      <PageHeading title={copy('Page not found', 'الصفحة غير موجودة')} />
      <EmptyState title={copy('Explore the LORD collection', 'استكشف تشكيلة لورد')}>
        <Link to="/shop" className="action">{copy('Back to shop', 'العودة للمتجر')}</Link>
      </EmptyState>
    </main>
  );
}
