import { Link } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useStore } from './store.jsx';
import { products } from './catalog.js';
import { ProductCard } from './ui.jsx';

const featured = products.filter((product) => product.category === 'hoodies');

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

      <section className="category-panels reveal-section" aria-label="التصنيفات">
        <Link to="/shop/hoodies" className="category-panel">
          <div className="category-panel-media">
            <img
              src="/assets/hoodie-category.png"
              alt="عارض يرتدي هودي زيتوني بتطريز فارس"
            />
          </div>
          <h2 className="category-title">{t("catHoodies")}</h2>
        </Link>

        <Link to="/shop/sweatshirts" className="category-panel">
          <div className="category-panel-media">
            <img
              src="/assets/sweatshirt-category.png"
              alt="عارض يرتدي سويت شيرت رمادي مطرز"
            />
          </div>
          <h2 className="category-title">{t("catSweatshirts")}</h2>
        </Link>
      </section>

      <section id="skims" className="skims-section" aria-label={t('skimsHeading')}>
        <h2 className="skims-heading">{t("skimsHeading")}</h2>

        <div className="skims-row reveal-section">
          {featured.map((product) => <ProductCard key={product.slug} product={product} />)}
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
        <img src="/assets/hero-embroidery-refined.png" alt={copy('Model in a sweatshirt standing in front of two horses', 'عارض يرتدي سويت شيرت أمام حصانين')} fetchPriority="high" />
      </div>
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-overlay">
        <h1 className="hero-kicker">
          <span className="hero-line-wrap"><span className="hero-line hero-line-1">{t('heroLine1')}</span></span>
          <span className="hero-line-wrap"><span className="hero-line hero-line-2">{t('heroLine2')}</span></span>
        </h1>
        <div className="hero-cta-wrap"><Link to="/shop" className="cta-link hero-cta">{t('shopNow')}</Link></div>
      </div>
    </section>
  );
}
