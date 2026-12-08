import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Account, Cart, Checkout } from './Bag.jsx';
import { About, InfoPage } from './Editorial.jsx';
import { Home } from './Home.jsx';
import { Layout } from './Layout.jsx';
import { NotFound, Product, Search, Shop } from './Shop.jsx';
import { StoreProvider } from './store.jsx';

export function Storefront() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="shop/:category?" element={<Shop />} />
            <Route path="product/:slug" element={<Product />} />
            <Route path="search" element={<Search />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="account" element={<Account />} />
            <Route path="about/:section?" element={<About />} />
            <Route path="support/:section" element={<InfoPage />} />
            <Route path="legal/:section" element={<InfoPage isLegal />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
