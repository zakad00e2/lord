import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useStore } from './store.jsx';
import { products } from './catalog.js';
import { ProductCard } from './ui.jsx';

const featured = [...products, ...products.slice(0, Math.max(0, 8 - products.length))].slice(0, 8);

export function Home() {
  const { t } = useStore();
  const home = useRef(null);

  useEffect(() => {
    const sections = home.current.querySelectorAll('.reveal-section');
    if (!('IntersectionObserver' in window)) {
      sections.forEach((section) => section.classList.add('in-view'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (isIntersecting) {
          target.classList.add('in-view');
          observer.unobserve(target);
        }
      }
    }, { threshold: 0.14 });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <main id="main-content" ref={home}>

      <CampaignHero />

      <section className="brand-intro" aria-label="طابع لورد">
        <img className="brand-intro-ornament" src="/assets/golden-sun.png" alt="" />
        <p>
          في عالمٍ يتسابق فيه الجميع على التشابه، اخترنا أن نصنع لأنفسنا
          <br className="brand-intro-break" />
          {' '}طابعًـــا لا يُشبــه أحـــدًا.
        </p>
      </section>

      <section id="skims" className="skims-section" aria-label={t('skimsHeading')}>
        <h2 className="skims-heading">{t("skimsHeading")}</h2>

        <div className="skims-row reveal-section">
          {featured.map((product, index) => <ProductCard key={`${product.slug}-${index}`} product={product} />)}
        </div>

        <div className="skims-intro">
          <Link to="/shop" className="cta-link skims-shop-all">
            <span>{t("shopAll")}</span><span className="skims-count">({products.length})</span>
          </Link>
        </div>
      </section>

    </main>
  );
}

function CampaignHero() {
  const { t, copy } = useStore();

  return (
    <section className="hero" aria-label={copy('Campaign', 'الحملة')}>
      <div className="hero-media">
        <picture>
          <source media="(min-width: 761px)" srcSet="/assets/lord-hero-wide.webp" />
          <img src="/assets/lord-hero-4k.webp" alt={copy('Model wearing an embroidered sweatshirt in a garden', 'عارض يرتدي سويت شيرت مطرزًا في حديقة')} fetchPriority="high" />
        </picture>
      </div>
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-overlay">
        <div className="hero-cta-wrap"><Link to="/shop" className="cta-link hero-cta">{t('shopNow')}</Link></div>
      </div>
    </section>
  );
}
