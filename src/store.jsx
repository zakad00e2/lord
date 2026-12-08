import { createContext, useContext, useEffect, useState } from 'react';
import { findProduct, sizes } from './catalog.js';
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

function validCart(cart) {
  return Array.isArray(cart) && cart.every((item) =>
    item && findProduct(item.slug) && sizes.includes(item.size) &&
    Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 99
  );
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useLocalState('lord-cart', [], validCart);
  const t = (key) => originalCopy.ar[key];
  const copy = (english, arabic) => arabic;
  const money = (price) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);

  function addItem(slug, size) {
    setCart((items) => {
      const existing = items.find((item) => item.slug === slug && item.size === size);
      if (!existing) return [...items, { slug, size, quantity: 1 }];
      return items.map((item) => item === existing ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item);
    });
  }

  function setQuantity(slug, size, quantity) {
    setCart((items) => items.flatMap((item) => {
      if (item.slug !== slug || item.size !== size) return [item];
      return quantity <= 0 ? [] : [{ ...item, quantity: Math.min(99, quantity) }];
    }));
  }

  const count = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce((total, item) => total + findProduct(item.slug).price * item.quantity, 0);

  return (
    <StoreContext.Provider value={{
      t, copy, money, cart, count, subtotal, addItem, setQuantity,
      clearCart: () => setCart([]),
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
