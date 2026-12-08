import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Wordmark } from './ui.jsx';
import { useStore } from './store.jsx';

const primaryLinks = [
  ['navHome', '/'],
  ['navProducts', '/shop'],
  ['navBrand', '/about'],
];

const megaMenus = {
  navProducts: {
    heading: 'التصنيفات',
    links: [
      ['جميع المنتجات', '/shop'],
      ['هوديز', '/shop/hoodies'],
      ['سويت شيرت', '/shop/sweatshirts'],
    ],
    features: [
      ['هوديز', '/shop/hoodies', '/assets/1.jpg'],
      ['سويت شيرت', '/shop/sweatshirts', '/assets/2.jpg'],
    ],
  },
  navBrand: {
    heading: 'البراند',
    links: [
      ['قصتنا', '/about'],
      ['الحرفية والتطريز', '/about/craftsmanship'],
      ['الاستدامة', '/about/sustainability'],
      ['الوظائف', '/about/careers'],
    ],
    features: [
      ['قصتنا', '/about', '/assets/14.jpg'],
      ['الحرفية والتطريز', '/about/craftsmanship', '/assets/13.jpg'],
    ],
  },
};

const footerGroups = [
  ['colSupport', [
    ['linkContact', '/support/contact'],
    ['linkShipping', '/support/shipping'],
    ['linkReturns', '/support/returns'],
    ['linkSizeGuide', '/support/size-guide'],
  ]],
  ['colCompany', [
    ['linkStory', '/about'],
    ['linkCraft', '/about/craftsmanship'],
    ['linkSustainability', '/about/sustainability'],
    ['linkCareers', '/about/careers'],
  ]],
  ['colLegal', [
    ['privacyPolicy', '/legal/privacy'],
    ['linkTerms', '/legal/terms'],
    ['linkCookies', '/legal/cookies'],
  ]],
];

function Header() {
  const { t, copy, count } = useStore();
  const location = useLocation();
  const menu = useRef(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 4);

  useEffect(() => {
    function updateScroll() {
      setScrolled(window.scrollY > 4);
    }
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  useEffect(() => {
    if (menu.current) menu.current.open = false;
    setOpenMenu(null);
  }, [location.key]);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        if (menu.current) menu.current.open = false;
      }
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, []);

  const primaryItems = primaryLinks.map(([key, path]) => (
    <NavLink end to={path} key={path} className="hover-line" onClick={() => {
      if (menu.current) menu.current.open = false;
    }}>
      {t(key)}
    </NavLink>
  ));

  return (
    <>
      <a className="skip-link" href="#main-content">{copy('Skip to content', 'تجاوز إلى المحتوى')}</a>
      <header className="site-nav" data-home={location.pathname === '/'} data-scrolled={scrolled}
        data-menu-open={Boolean(openMenu)} onMouseLeave={() => setOpenMenu(null)} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpenMenu(null);
      }}>
        <nav className="nav-left" aria-label={copy('Primary', 'التنقل الرئيسي')}>
          {primaryLinks.map(([key, path]) => (
            <div key={key} className="nav-entry" onMouseEnter={() => setOpenMenu(megaMenus[key] ? key : null)}>
              <NavLink end to={path} className="hover-line" onFocus={() => setOpenMenu(megaMenus[key] ? key : null)}
                onClick={() => setOpenMenu(null)}>{t(key)}</NavLink>
              {megaMenus[key] && (
                <button type="button" className="nav-menu-toggle" aria-label={`فتح قائمة ${t(key)}`}
                  aria-expanded={openMenu === key} aria-controls={`mega-${key}`}
                  onClick={() => setOpenMenu((current) => current === key ? null : key)}>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </nav>
        <details className="mobile-menu" ref={menu}>
          <summary>{t('navMenu')}</summary>
          <nav className="mobile-menu-panel" aria-label={copy('Primary', 'التنقل الرئيسي')}>
            {primaryItems}
            <details className="mobile-submenu">
              <summary>التصنيفات</summary>
              {megaMenus.navProducts.links.map(([label, path]) => (
                <Link key={path} to={path} onClick={() => { menu.current.open = false; }}>{label}</Link>
              ))}
            </details>
            <details className="mobile-submenu">
              <summary>عن البراند</summary>
              {megaMenus.navBrand.links.map(([label, path]) => (
                <Link key={path} to={path} onClick={() => { menu.current.open = false; }}>{label}</Link>
              ))}
            </details>
            <Link to="/account" className="mobile-account">{t('navLogin')}</Link>
          </nav>
        </details>
        <div className="nav-center">
          <Link to="/" aria-label={copy('LORD home', 'لورد، الصفحة الرئيسية')}><Wordmark className="nav-wordmark" /></Link>
        </div>
        <div className="nav-right">
          <Link to="/cart" className="hover-line nav-cart">
            {copy('CART', 'السلة')} <bdi>({count})</bdi>
          </Link>
        </div>
        {Object.entries(megaMenus).map(([key, content]) => (
          <div className="mega-menu" id={`mega-${key}`} key={key}
            data-open={openMenu === key} inert={openMenu !== key}>
            <div className="mega-menu-content">
              <div className="mega-menu-links">
                <p>{content.heading}</p>
                {content.links.map(([label, path]) => (
                  <Link key={path} to={path} onClick={() => setOpenMenu(null)}>{label}</Link>
                ))}
              </div>
              <div className="mega-menu-features">
                {content.features.map(([label, path, image]) => (
                  <Link key={path} className="mega-feature" to={path} onClick={() => setOpenMenu(null)}>
                    <img src={image} alt="" />
                    <span>{label} <span aria-hidden="true">↗</span></span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </header>
      <div className="mega-backdrop" data-open={Boolean(openMenu)} aria-hidden="true"
        onMouseEnter={() => setOpenMenu(null)} />
    </>
  );
}

function Footer() {
  const { t, copy } = useStore();
  const [newsletterMessage, setNewsletterMessage] = useState(false);
  return (
    <footer id="footer" className="site-footer">
      <div className="footer-top">
        <div className="footer-newsletter">
          <label htmlFor="newsletter-email" className="newsletter-label">{t('newsletterTitle')}</label>
          <form className="newsletter-form" onSubmit={(event) => {
            event.preventDefault();
            setNewsletterMessage(true);
          }}>
            <input id="newsletter-email" type="email" className="newsletter-input" autoComplete="email"
              placeholder={t('newsletterPlaceholder')} onChange={() => setNewsletterMessage(false)} required />
            <button type="submit" className="newsletter-submit" aria-label={copy('Subscribe', 'اشتراك')}>→</button>
          </form>
          <p className="newsletter-note" role="status">
            {newsletterMessage
              ? copy('Newsletter signup is unavailable in this preview.', 'الاشتراك بالنشرة غير متاح في النسخة التجريبية.')
              : <>{t('newsletterNote')} <Link to="/legal/privacy">{t('privacyPolicy')}</Link>.</>}
          </p>
        </div>
        <div className="footer-columns">
          {footerGroups.slice(0, 2).map(([label, links]) => <FooterGroup key={label} label={label} links={links} />)}
          <FooterGroup label="colFollow" links={[[null, '/about/social']]} />
          <FooterGroup label={footerGroups[2][0]} links={footerGroups[2][1]} />
        </div>
      </div>
      <div className="footer-bottom">
        <div className="footer-meta">
          <p className="footer-copyright">{t('copyright')}</p>
        </div>
        <div className="footer-wordmark-wrap" aria-hidden="true"><Wordmark className="footer-wordmark" /></div>
      </div>
    </footer>
  );
}

function FooterGroup({ label, links }) {
  const { t, copy } = useStore();
  return (
    <div className="footer-col">
      <div className="footer-col-title">{t(label)}</div>
      <ul className="footer-links">
        {links.map(([key, path]) => (
          <li key={path}><Link to={path} className="hover-line">{key ? t(key) : copy('Social channels', 'حسابات التواصل')}</Link></li>
        ))}
      </ul>
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.add('is-loaded');
    return () => document.body.classList.remove('is-loaded');
  }, []);

  return (
    <>
      <Header />
      <Outlet />
      <Footer />
    </>
  );
}
