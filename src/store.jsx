import { createContext, useContext, useEffect, useState } from 'react';
import { api, money, quantityLimit, reconcileCart } from './commerce-client.js';
import { originalCopy } from './original-copy.js';

const StoreContext = createContext(null);

function useLocalState(key, fallback, validate) {
  const [value, setValue] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      return validate(stored) ? stored : fallback;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Keep the current session usable when storage is unavailable.
    }
  }, [key, value]);

  return [value, setValue];
}

export function StoreProvider({ initialCatalog, children }) {
  const [cart, setCart] = useLocalState('lord-cart', [], Array.isArray);
  const [catalog, setCatalog] = useState(null);
  const [failed, setFailed] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [regionId, setRegionId] = useState('');
  const [code, setCode] = useState('');

  function applyCatalog(data) {
    const valid = reconcileCart(cart, data.products);
    setRemoved(valid.length !== cart.length || valid.some((line, i) => line !== cart[i]));
    setCart(valid);
    setRegionId(id => data.regions.some(region => region.id === id) ? id : '');
    setCatalog(data);
  }

  async function refreshCatalog(isCurrent = () => true) {
    const data = await api('store/catalog');
    if (isCurrent()) applyCatalog(data);
  }

  useEffect(() => {
    let current = true;
    initialCatalog
      .then((data) => {
        if (!current) return;
        if (data) applyCatalog(data);
        else setFailed(true);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => { current = false; };
  }, [initialCatalog]);

  if (!catalog) {
    if (!failed) return null;
    return (
      <main className="page-shell" role="status">
        تعذّر تحميل المتجر. <button className="text-link" onClick={() => location.reload()}>إعادة المحاولة</button>
      </main>
    );
  }

  const findProduct = slug => catalog.products.find(p => p.slug === slug);
  const t = (key) => originalCopy.ar[key];
  const copy = (english, arabic) => arabic;

  function addItem(slug, size, quantity = 1) {
    const limit = quantityLimit(findProduct(slug), size);
    const existingQuantity = cart.find(item => item.slug === slug && item.size === size)?.quantity ?? 0;
    if (!Number.isInteger(quantity) || quantity < 1 || existingQuantity + quantity > limit) return false;
    setCart((items) => {
      const existing = items.find((item) => item.slug === slug && item.size === size);
      if (!existing) return [...items, { slug, size, quantity }];
      return items.map((item) => item === existing ? { ...item, quantity: Math.min(limit, item.quantity + quantity) } : item);
    });
    return true;
  }

  function setQuantity(slug, size, quantity) {
    const next = Math.min(quantityLimit(findProduct(slug), size), quantity);
    setCart((items) => items.flatMap((item) => {
      if (item.slug !== slug || item.size !== size) return [item];
      return next <= 0 ? [] : [{ ...item, quantity: next }];
    }));
  }

  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + findProduct(item.slug).price * item.quantity, 0);

  return (
    <StoreContext.Provider value={{
      t, copy, money, cart, count, subtotal, addItem, setQuantity,
      ...catalog, refreshCatalog, findProduct, regionId, setRegionId, code, setCode,
      clearCart: () => { setCart([]); setCode(''); setRegionId(''); },
    }}>
      {removed && <div role="alert" className="cart-notice">حدّثنا سلتك حسب القطع والكميات المتاحة. <button className="text-link" onClick={() => setRemoved(false)}>إغلاق</button></div>}
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
