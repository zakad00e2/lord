import { createRoot } from 'react-dom/client';
import { ComingSoon } from './ComingSoon.jsx';
import './juice.css';
import './storefront.css';
import './coming-soon.css';

const root = createRoot(document.getElementById('root'));

async function readLaunchStatus() {
  try {
    const response = await fetch('/api/launch-status', {
      cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    return response.ok && (await response.json()).open === true;
  } catch {
    return false;
  }
}

async function showStore() {
  if (/^\/admin\/?$/.test(location.pathname)) {
    document.title = 'إدارة المتجر | لورد';
    const { Admin } = await import('./Admin.jsx');
    root.render(<Admin />);
    return;
  }
  if (await readLaunchStatus()) {
    const { Storefront } = await import('./Storefront.jsx');
    root.render(<Storefront />);
    return;
  }

  document.title = 'قادمون قريبًا | لورد';
  root.render(<ComingSoon />);
}

void showStore();
