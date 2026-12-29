import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { productPath, productPhoto } from './catalog.js';
import { useStore } from './store.jsx';

export { Wordmark } from './Wordmark.jsx';

export const MotionLink = motion.create(Link);
const productCard = { preview: { y: -3 } };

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

export function ProductCard({ product, revealDelay = 0, reorder = false }) {
  const { copy, money } = useStore();
  const name = copy(...product.name);
  return (
    <MotionLink to={productPath(product)} className="product-card"
      layout={reorder ? 'position' : false}
      initial={{ opacity: 0.65, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
      variants={productCard} whileHover="preview" whileFocus="preview"
      transition={{ duration: 0.38, delay: revealDelay, layout: { duration: 0.3, ease: 'easeOut' } }}>
      <div className="product-media" data-category={product.category}>
        <img src={productPhoto(product.image)} alt={name} loading="lazy" decoding="async" />
      </div>
      <div className="product-info">
        <h3 className="product-name">{name}</h3>
        <p className="product-price"><bdi>{money(product.price)}</bdi></p>
      </div>
    </MotionLink>
  );
}

export function PageHeading({ title, description, children }) {
  return (
    <header className="page-heading">
      <motion.div key={title} initial={{ opacity: 0.65, y: 8 }}
        animate={{ opacity: 1, y: 0 }}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </motion.div>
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
