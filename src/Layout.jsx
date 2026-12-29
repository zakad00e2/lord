import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Chevron, Wordmark } from './ui.jsx';
import { useStore } from './store.jsx';

const primaryLinks = [
  ['navHome', '/'],
  ['navProducts', '/shop'],
];

const megaMenus = {
  navProducts: {
    heading: 'التصنيفات',
    links: [
      ['جميع المنتجات', '/shop'],
      ['هوديز', '/shop/hoodies'],
      ['سويت شيرت', '/shop/sweatshirts'],
      ['بناطيل', '/shop/pants'],
    ],
    features: [
      ['هوديز', '/shop/hoodies', '/assets/menu-grey-hoodie.webp'],
      ['سويت شيرت', '/shop/sweatshirts', '/assets/menu-black-sweatshirt.webp'],
    ],
  },
};

const footerGroups = [
  ['colCategories', [
    ['linkAllProducts', '/shop'],
    ['catHoodies', '/shop/hoodies'],
    ['catSweatshirts', '/shop/sweatshirts'],
    ['catPants', '/shop/pants'],
  ]],
  ['colContact', [
    ['linkContact', '/support/contact'],
    ['linkInstagram', 'https://www.instagram.com/lord_gza/'],
    ['linkWhatsApp', 'https://wa.me/972597986160'],
  ]],
];

function MobileSubmenu({ id, title, links, closeMenu }) {
  const [open, setOpen] = useState(false);
  return <div className="mobile-submenu">
    <button type="button" className="mobile-menu-item" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
      {title}<span className="mobile-submenu-icon" aria-hidden="true"><Chevron /></span>
    </button>
    <div id={id} className="mobile-submenu-panel" data-open={open} inert={!open}>
      <div><div className="mobile-submenu-links">{links.map(([label, path]) =>
        <NavLink key={path} end to={path} onClick={closeMenu}>{label}</NavLink>)}</div></div>
    </div>
  </div>;
}

function Header() {
  const { t, copy, count } = useStore();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const menuTrigger = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const [hasOpenedMenu, setHasOpenedMenu] = useState(false);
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
    setMobileMenuOpen(false);
    setOpenMenu(null);
  }, [location.key]);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setOpenMenu(null);
        closeMobileMenu();
      }
    }
    const mobile = window.matchMedia('(max-width: 760px)');
    function closeOnDesktop() {
      if (!mobile.matches) setMobileMenuOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    mobile.addEventListener('change', closeOnDesktop);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      mobile.removeEventListener('change', closeOnDesktop);
    };
  }, [mobileMenuOpen]);

  function closeMobileMenu() {
    if (!mobileMenuOpen) return;
    setMobileMenuOpen(false);
    menuTrigger.current?.focus();
  }

  function changeMenu(key) {
    setOpenMenu(key);
    if (key) setHasOpenedMenu(true);
  }

  return (
    <>
      <a className="skip-link" href="#main-content">{copy('Skip to content', 'تجاوز إلى المحتوى')}</a>
      <header className="site-nav" data-home={location.pathname === '/'} data-scrolled={scrolled}
        data-menu-open={Boolean(openMenu)} onMouseLeave={() => setOpenMenu(null)} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpenMenu(null);
          if (event.relatedTarget) setMobileMenuOpen(false);
        }
      }}>
        <nav className="nav-left" aria-label={copy('Primary', 'التنقل الرئيسي')}>
          {primaryLinks.map(([key, path]) => (
            <div key={key} className="nav-entry" onMouseEnter={() => changeMenu(megaMenus[key] ? key : null)}>
              <NavLink end to={path} className="hover-line" onFocus={() => changeMenu(megaMenus[key] ? key : null)}
                onClick={() => setOpenMenu(null)}>{t(key)}</NavLink>
              {megaMenus[key] && (
                <button type="button" className="nav-menu-toggle" aria-label={`فتح قائمة ${t(key)}`}
                  aria-expanded={openMenu === key} aria-controls={`mega-${key}`}
                  onClick={() => changeMenu(openMenu === key ? null : key)}>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </nav>
        <div className="mobile-menu" data-open={mobileMenuOpen}>
          <button type="button" ref={menuTrigger} className="mobile-menu-trigger"
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : t('navMenu')}
            aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation"
            onClick={() => setMobileMenuOpen(value => !value)}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path className="mobile-menu-line mobile-menu-line-top" d="M5 8h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path className="mobile-menu-line mobile-menu-line-bottom" d="M5 16h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <motion.nav id="mobile-navigation" className="mobile-menu-panel" inert={!mobileMenuOpen} aria-label={copy('Primary', 'التنقل الرئيسي')} data-lenis-prevent
            initial={false} animate={{ opacity: mobileMenuOpen ? 1 : 0, y: mobileMenuOpen ? 0 : -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}>
            <NavLink end to="/" className="mobile-menu-item" onClick={closeMobileMenu}>{t('navHome')}</NavLink>
            <MobileSubmenu key={location.key} id="mobile-categories" title={t('navProducts')}
              links={megaMenus.navProducts.links} closeMenu={closeMobileMenu} />
          </motion.nav>
        </div>
        <div className="nav-center">
          <Link to="/" aria-label={copy('LORD home', 'لورد، الصفحة الرئيسية')}><Wordmark className="nav-wordmark" /></Link>
        </div>
        <div className="nav-right">
          <Link to="/cart" className="hover-line nav-cart" aria-label={copy(`Cart, ${count} items`, `السلة، ${count} منتجات`)}>
            <span className="nav-cart-label">{copy('CART', 'السلة')}</span>
            <svg className="nav-cart-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M5 8h14l1 12H4L5 8Zm4 0V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <AnimatePresence initial={false}>
              {count > 0 && <motion.bdi key={count} className="nav-cart-count"
                initial={{ scale: 0.72, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 450, damping: 20 }}>{count}</motion.bdi>}
            </AnimatePresence>
          </Link>
        </div>
        {Object.entries(megaMenus).map(([key, content]) => (
          <motion.div className="mega-menu" id={`mega-${key}`} key={key}
            data-open={openMenu === key} inert={openMenu !== key} initial={false}
            animate={{ opacity: openMenu === key ? 1 : 0, y: openMenu === key ? 0 : -8, scaleY: openMenu === key ? 1 : 0.98 }}
            style={{ transformOrigin: 'top center' }}
            transition={{ duration: openMenu === key ? 0.24 : 0.16, ease: 'easeOut' }}>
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
                    {hasOpenedMenu && <img src={image} alt="" decoding="async" />}
                    <span>{label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        ))}
      </header>
      <div className="mega-backdrop" data-open={Boolean(openMenu)} aria-hidden="true"
        onMouseEnter={() => setOpenMenu(null)} />
      <div className="mobile-menu-backdrop" data-open={mobileMenuOpen} aria-hidden="true"
        data-lenis-prevent onClick={closeMobileMenu} />
    </>
  );
}

function Footer() {
  const { t, copy } = useStore();
  return (
    <footer id="footer" className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <Link to="/" className="footer-brand-link" aria-label={copy('LORD home', 'لورد، الصفحة الرئيسية')}>
            <Wordmark className="footer-brand-wordmark" />
          </Link>
          <p className="footer-brand-description">
            {copy(
              'At LORD, we design everyday clothing with attention to a comfortable fit and how the fabric feels. Our collection includes hoodies and sweatshirts with signature LORD embroidery, alongside simple pieces that are easy to style. Pick what suits your day and wear it your way.',
              'في لورد، نصمّم ملابس يومية نهتم فيها براحة القَصّة وملمس القماش. تجد في تشكيلتنا هوديز وسويت شيرتات بتطريزات تحمل طابع لورد، إلى جانب قطع سادة يسهل تنسيقها. اختر منها ما يناسب يومك وارتده بطريقتك.',
            )}
          </p>
        </div>
        <div className="footer-columns">
          {footerGroups.map(([label, links]) => <FooterGroup key={label} label={label} links={links} />)}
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
          <li key={path}>{path.startsWith('https://')
            ? <a href={path} className="hover-line" target="_blank" rel="noopener noreferrer">{t(key)}</a>
            : <Link to={path} className="hover-line">{key ? t(key) : copy('Social channels', 'حسابات التواصل')}</Link>}</li>
        ))}
      </ul>
    </div>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const [opening, setOpening] = useState(() =>
    pathname === '/' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches);
  const showOpening = opening && pathname === '/';

  useEffect(() => {
    if (!showOpening) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function finishIfReduced() {
      if (reducedMotion.matches) setOpening(false);
    }
    function skipOnEscape(event) {
      if (event.key === 'Escape') setOpening(false);
    }
    finishIfReduced();
    reducedMotion.addEventListener('change', finishIfReduced);
    window.addEventListener('keydown', skipOnEscape);
    return () => {
      reducedMotion.removeEventListener('change', finishIfReduced);
      window.removeEventListener('keydown', skipOnEscape);
    };
  }, [showOpening]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.add('is-loaded');
    return () => document.body.classList.remove('is-loaded');
  }, []);

  return (
    <>
      {showOpening && (
        <div className="store-opening" aria-hidden="true" data-lenis-prevent
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setOpening(false);
          }}>
          <Wordmark className="store-opening-logo" />
        </div>
      )}
      <div className="store-shell" inert={showOpening}>
        <Header />
        <Outlet />
        <Footer />
      </div>
    </>
  );
}
