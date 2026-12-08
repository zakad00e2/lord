import { useState } from 'react';
import { Link } from 'react-router-dom';
import { findProduct, photo, productPath } from './catalog.js';
import { useStore } from './store.jsx';
import { EmptyState, PageHeading } from './ui.jsx';

export function Cart() {
  const { copy, cart, money, setQuantity } = useStore();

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
          <OrderSummary><Link to="/checkout" className="action full">{copy('Checkout', 'إتمام الطلب')}</Link></OrderSummary>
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

function OrderSummary({ children, showItems = false }) {
  const { copy, cart, subtotal, money } = useStore();
  return (
    <aside className="order-summary">
      <h2>{copy('Order summary', 'ملخص الطلب')}</h2>
      {showItems && (
        <ul className="summary-items">
          {cart.map(({ slug, size, quantity }) => {
            const product = findProduct(slug);
            return (
              <li key={slug + ':' + size}>
                <span>{copy(...product.name)} <bdi>{size} × {quantity}</bdi></span>
                <bdi>{money(product.price * quantity)}</bdi>
              </li>
            );
          })}
        </ul>
      )}
      <dl className="totals">
        <div><dt>{copy('Subtotal', 'المجموع الفرعي')}</dt><dd><bdi>{money(subtotal)}</bdi></dd></div>
        <div><dt>{copy('Shipping', 'الشحن')}</dt><dd>{copy('Free', 'مجاني')}</dd></div>
        <div><dt>{copy('Total', 'الإجمالي')}</dt><dd><bdi>{money(subtotal)}</bdi></dd></div>
      </dl>
      {children}
    </aside>
  );
}

export function Checkout() {
  const { copy, cart, clearCart } = useStore();
  const [placed, setPlaced] = useState(false);

  return (
    <main id="main-content" className="page-shell">
      <PageHeading title={copy('Checkout', 'إتمام الطلب')} />
      {placed ? (
        <EmptyState title={copy('Demo order complete', 'اكتمل الطلب التجريبي')}
          description={copy('No order was sent and no payment was taken.', 'لم يُرسل أي طلب ولم يُخصم أي مبلغ.')}>
          <Link to="/shop" className="action">{copy('Back to shop', 'العودة للمتجر')}</Link>
        </EmptyState>
      ) : cart.length ? (
        <div className="commerce-grid">
          <form className="store-form" id="checkout-form" onSubmit={(event) => {
            event.preventDefault();
            clearCart();
            setPlaced(true);
          }}>
            <p className="preview-note">{copy('Demo checkout. Use sample details for the preview.', 'صفحة تجريبية. استخدم بيانات تجريبية لإتمام الطلب.')}</p>
            <h2>{copy('Contact & delivery', 'التواصل والتوصيل')}</h2>
            <label>{copy('Email address', 'البريد الإلكتروني')}<input name="email" type="email" autoComplete="email" required /></label>
            <label>{copy('Full name', 'الاسم الكامل')}<input name="name" autoComplete="name" required /></label>
            <label>{copy('Street address', 'عنوان الشارع')}<input name="address" autoComplete="street-address" required /></label>
            <div className="field-pair">
              <label>{copy('City', 'المدينة')}<input name="city" autoComplete="address-level2" required /></label>
              <label>{copy('Country or region', 'البلد أو المنطقة')}<input name="country" autoComplete="country-name" required /></label>
            </div>
          </form>
          <OrderSummary showItems>
            <button className="action full" form="checkout-form" type="submit">{copy('Place demo order', 'إتمام الطلب التجريبي')}</button>
          </OrderSummary>
        </div>
      ) : <EmptyBag />}
    </main>
  );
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
