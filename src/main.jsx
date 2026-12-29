import { preload } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { campaignImages } from './campaign-images.js';
import { api } from './commerce-client.js';
import './juice.css';
import './storefront.css';

const root = createRoot(document.getElementById('root'));

async function showStore() {
  if (/^\/admin\/?$/.test(location.pathname)) {
    document.title = 'إدارة المتجر | لورد';
    const { Admin } = await import('./Admin.jsx');
    root.render(<Admin />);
    return;
  }
  if (location.pathname === '/') {
    const desktop = window.matchMedia(campaignImages.desktopMedia).matches;
    preload(desktop ? campaignImages.desktop : campaignImages.mobile, { as: 'image', fetchPriority: 'high' });
  }

  const initialCatalog = api('store/catalog').catch(() => null);
  const { Storefront } = await import('./Storefront.jsx');
  root.render(<Storefront initialCatalog={initialCatalog} />);
}

void showStore();
