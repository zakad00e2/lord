import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom';
import { categories, deliveryInformation, productPath, productPhoto } from './catalog.js';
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
    <main id="main-content" className="page-shell catalog-page shop-page">
      <PageHeading title={title} description={collection ? copy(...collection.description) : undefined} />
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
      {visible.length ? <div className="catalog-grid">
        {visible.map((product) => <ProductCard key={product.slug} product={product} reorder />)}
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
        <motion.span key={words.length ? matches.length : 'all'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
          {words.length ? resultCount(matches.length, 'results') : copy('Explore all pieces', 'استكشف جميع القطع')}
        </motion.span>
      </p>
      <AnimatePresence mode="wait" initial={false}>
        {matches.length ? (
          <motion.div key="results" className="catalog-grid" exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
            <AnimatePresence initial={false}>
              {matches.map((product) => <motion.div key={product.slug} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}><ProductCard product={product} /></motion.div>)}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div key="empty" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <EmptyState title={copy('No pieces found', 'لم نجد قطعًا مطابقة')} description={copy('Try a different color or style.', 'جرّب لونًا أو نوعًا آخر.')}>
              <button className="action secondary" type="button" onClick={() => setParams({})}>{copy('Clear search', 'مسح البحث')}</button>
            </EmptyState>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export function Product() {
  const { findProduct } = useStore();
  const product = findProduct(useParams().slug);
  return product ? <ProductDetails key={product.slug} product={product} /> : <NotFound />;
}

function ProductDetails({ product }) {
  const { copy, money, addItem, products, cart } = useStore();
  const [size, setSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState('');
  const [openNotes, setOpenNotes] = useState({});
  const name = copy(...product.name);
  const collection = categories[product.category];
  const variants = products.filter((item) => item.category === product.category && item.collection === product.collection);
  const siblings = variants.filter((item) => item.slug !== product.slug);
  const inStock = product.sizes.some(option => quantityLimit(product, option) > 0);
  const available = size
    ? Math.max(0, quantityLimit(product, size) - (cart.find(item => item.slug === product.slug && item.size === size)?.quantity ?? 0))
    : 99;
  const selectedQuantity = Math.min(quantity, Math.max(1, available));

  return (
    <main id="main-content" className="page-shell product-page">
      <nav className="breadcrumbs" aria-label={copy('Breadcrumbs', 'مسار الصفحة')}>
        <Link to="/shop">{copy('Shop', 'المتجر')}</Link>
        <span aria-hidden="true">/</span>
        <Link to={'/shop/' + product.category}>{copy(...collection.name)}</Link>
      </nav>
      <div className="product-layout">
        <div className="detail-media" data-category={product.category}>
          <motion.img src={productPhoto(product.image, 'detail')} alt={name} fetchPriority="high"
            initial={{ opacity: 0.65, scale: 1.025 }}
            animate={{ opacity: 1, scale: 1 }} />
        </div>
        <div className="detail-content">
          <motion.h1 initial={{ opacity: 0.65, y: 8 }}
            animate={{ opacity: 1, y: 0 }}>{name}</motion.h1>
          <p className="detail-price"><bdi>{money(product.price)}</bdi></p>
          <p className="detail-description">{product.description || (product.category === 'hoodies'
            ? product.collection === 'embroidered'
              ? copy(collection.description[0], <>هودي بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، ضد الوبرة والانكماش. يتميّز بتطريز متقن لرسمة الفارس، نُفّذت بـ <strong>75 ألف غرزة</strong> لتظهر تفاصيلها بوضوح ودقّة.</>)
              : copy('A heavyweight cotton fleece hoodie with a soft, comfortable feel, resistant to pilling and shrinkage.', 'هودي بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، ضد الوبرة والانكماش.')
            : product.category === 'sweatshirts' && product.collection === 'embroidered'
              ? copy('A heavyweight cotton fleece sweatshirt with a soft, comfortable feel, resistant to pilling and shrinkage. Its knight design is carefully embroidered with 75,000 stitches for clear, precise detail.', <>سويت شيرت بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، ضد الوبرة والانكماش. يتميّز بتطريز متقن لرسمة الفارس، نُفّذت بـ <strong>75 ألف غرزة</strong> لتظهر تفاصيلها بوضوح ودقّة.</>)
              : product.category === 'sweatshirts'
                ? copy('A heavyweight cotton fleece sweatshirt with a soft, comfortable feel, resistant to pilling and shrinkage.', 'سويت شيرت بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، ضد الوبرة والانكماش.')
                : copy(...collection.description))}</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!size) {
              setStatus('size');
              event.currentTarget.querySelector('input:not(:disabled)')?.focus();
              return;
            }
            if (addItem(product.slug, size, selectedQuantity)) {
              setQuantity(1);
              setStatus('added');
            } else {
              setStatus('limit');
            }
          }}>
            <fieldset className="variant-block">
              <legend>{copy('Size', 'المقاس')}</legend>
              <div className="size-options" data-invalid={status === 'size'}>
                {product.sizes.map((option) => (
                  <label key={option}>
                    <input type="radio" name="size" value={option} checked={option === size}
                      disabled={!quantityLimit(product, option)} onChange={() => {
                      setSize(option);
                      setQuantity(1);
                      setStatus('');
                    }} />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="product-quantity">
              <span id="product-quantity-label">{copy('Quantity', 'الكمية')}</span>
              <div className="quantity" role="group" aria-labelledby="product-quantity-label">
                <button type="button" disabled={selectedQuantity <= 1 || !inStock}
                  aria-label={copy('Decrease quantity', 'تقليل الكمية')}
                  onClick={() => { setQuantity(selectedQuantity - 1); setStatus(''); }}>−</button>
                <output aria-live="polite">{selectedQuantity}</output>
                <button type="button" disabled={selectedQuantity >= available || !inStock}
                  aria-label={copy('Increase quantity', 'زيادة الكمية')}
                  onClick={() => { setQuantity(selectedQuantity + 1); setStatus(''); }}>+</button>
              </div>
            </div>
            <motion.button className="action full" type="submit" disabled={!inStock}
              whileTap={inStock ? { scale: 0.985 } : undefined}
              transition={{ duration: 0.15 }}>{inStock ? 'أضف إلى السلة' : 'نفدت الكمية'}</motion.button>
            <p className="form-status" role="status">
              {status === 'size' && <span className="form-error">{copy('Choose a size to continue.', 'اختر المقاس للمتابعة.')}</span>}
              {status === 'limit' && <span className="form-error">وصلت إلى الحد المتاح لهذا المقاس في السلة.</span>}
              {status === 'added' && (
                <motion.span className="add-to-cart-feedback"
                  initial={{ opacity: 0.6, y: 5 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}>
                  <span className="success-check" aria-hidden="true">✓</span> <span className="add-to-cart-message">{copy('Added to your bag.', 'أضفنا القطعة إلى سلتك.')}</span> <Link className="text-link" to="/cart">{copy('View bag', 'عرض السلة')}</Link>
                </motion.span>
              )}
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
                  {label}<span className="detail-note-icon" data-open={Boolean(openNotes[key])} aria-hidden="true">+</span>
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
        <div className="catalog-grid">{siblings.map((item, index) => <ProductCard key={item.slug} product={item} revealDelay={Math.min(index, 4) * 0.06} />)}</div>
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
