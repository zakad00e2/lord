import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { campaignImages } from './campaign-images.js';
import { useStore } from './store.jsx';
import { MotionLink, ProductCard } from './ui.jsx';

export function Home() {
  const { t, products } = useStore();
  const featured = products.slice(0, 8);

  return (
    <main id="main-content">
      <CampaignHero />

      <section className="brand-intro" aria-label="طابع لورد">
        <motion.img className="brand-intro-ornament" src="/assets/golden-sun.webp" alt=""
          width={192} height={192} loading="lazy" decoding="async"
          initial={{ opacity: 0.5, rotate: -14, scale: 0.9 }}
          whileInView={{ opacity: 1, rotate: 0, scale: 1 }} viewport={{ once: true }}
          transition={{ duration: 0.55 }} />
        <motion.p initial={{ opacity: 0.6, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}>
          في عالمٍ يتسابق فيه الجميع على التشابه، اخترنا أن نصنع لأنفسنا
          <br className="brand-intro-break" />
          {' '}طابعًـــا لا يُشبــه أحـــدًا.
        </motion.p>
      </section>

      <section id="skims" className="skims-section" aria-label={t('skimsHeading')}>
        <h2 className="skims-heading">{t("skimsHeading")}</h2>

        <div className="skims-row">
          {featured.map((product, index) => (
            <ProductCard key={product.slug} product={product} revealDelay={(index % 4) * 0.045} />
          ))}
        </div>

        <div className="skims-intro">
          <Link to="/shop" className="skims-shop-all">
            جميع المنتجات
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
          <source media={campaignImages.desktopMedia} srcSet={campaignImages.desktop} />
          <motion.img src={campaignImages.mobile} alt={copy('Model wearing an embroidered sweatshirt in a garden', 'عارض يرتدي سويت شيرت مطرزًا في حديقة')} fetchPriority="high"
            initial={{ scale: 1.045 }} animate={{ scale: 1 }}
            transition={{ duration: 0.85 }} />
        </picture>
      </div>
      <div className="hero-scrim" aria-hidden="true" />
      <div className="hero-overlay">
        <motion.div className="hero-cta-wrap"
          initial={{ opacity: 0.5, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12 }}>
          <MotionLink to="/shop" className="cta-link hero-cta"
            whileTap={{ scale: 0.97 }}
            transition={{ scale: { type: 'spring', stiffness: 550, damping: 30 } }}>
            {t('shopNow')}
          </MotionLink>
        </motion.div>
      </div>
    </section>
  );
}
