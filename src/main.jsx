import { createRoot } from 'react-dom/client';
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
  const { Storefront } = await import('./Storefront.jsx');
  root.render(<Storefront />);
}

void showStore();
