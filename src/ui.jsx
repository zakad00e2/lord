import { Link } from 'react-router-dom';
import { photo, productPath } from './catalog.js';
import { useStore } from './store.jsx';

export { Wordmark } from './Wordmark.jsx';

export function PolicyContent({ items, isReturns = false }) {
  const { copy } = useStore();
  if (!isReturns) return items.map((paragraph) => <p key={paragraph[0]}>{copy(...paragraph)}</p>);

  const [before, after] = items[0][1].split('3 أيام من تاريخ الاستلام');
  return <>
    <p>{copy(items[0][0], <>{before}<strong>3 أيام من تاريخ الاستلام</strong>{after}</>)}</p>
    <ul className="policy-conditions">{items.slice(1, -1).map((item) => <li key={item[0]}>{copy(...item)}</li>)}</ul>
    <p>{copy(...items[items.length - 1])}</p>
  </>;
}

export function ProductCard({ product }) {
  const { copy, money } = useStore();
  const name = copy(...product.name);
  return (
    <Link to={productPath(product)} className="product-card">
      <div className="product-media" data-category={product.category}>
        <img src={photo(product.image.replace(/\.png$/, '-card-soft.webp'))} alt={name} loading="lazy" />
      </div>
      <div className="product-info">
        <h3 className="product-name">{name}</h3>
        <p className="product-price"><bdi>{money(product.price)}</bdi></p>
      </div>
    </Link>
  );
}

export function PageHeading({ title, description, children }) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </header>
  );
}

export function EmptyState({ title, description, children }) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}

export function Chevron() {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
