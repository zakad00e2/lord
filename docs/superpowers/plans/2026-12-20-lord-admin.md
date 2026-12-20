# LORD Administration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Manage products, discounts, regional fees and manually verified transfers in Arabic.

**Architecture:** Same-origin API routes on Vercel forward store and admin traffic to one Railway Express service. SQLite on a private volume holds the catalog, settings, orders and image bytes. Vite mounts the same API locally.

**Tech Stack:** React, Node 22.13+, Express, node:sqlite, sharp, node:test.

**Spec:** [Approved design](../specs/2026-12-20-lord-admin-design.md)

## Global Constraints

RTL, ILS, integer agorot on the server, initial 12 items, durable storage.
One JPEG, PNG or WebP receipt up to 5 MB, never public.
No opening the live storefront or sending launch notices. Keep waitlist endpoints.
Never publish private workspace names, credentials or payment data.

## Review Focus

1. Disabled region between quote and submit must block the old total.
2. A response lost after saving must not duplicate a payment review.
3. An image extension on unrelated bytes must fail.
4. Product removal must leave other cart lines intact.
5. A signed-out reviewer must lose access to receipt URLs.

### Task 1 — Admin and catalog API

Files: server/commerce.js, server/images.js, server/commerce.test.js, server/launch-server.js, package*.json.
Interface: createCommerce(env) returns {router,close} mounted at /api. GET /store/catalog returns {products,regions,instructions}. POST and DELETE /admin/session. GET /admin/data, PUT /admin/settings, /admin/products/:slug and /admin/discounts/:code.

- [ ] Test bootstrap, authorization, login, edit and reopen. Assert `assert.equal(catalog.products.length,12)` and `assert.equal(anonymous.status,401)`.
- [ ] Run `node --test server/commerce.test.js` and observe missing API.
- [ ] Add private SQLite tables and one-time seed, login limits and session checks, settings {instructions, regions:[{id,name,fee,active}]}, product images and discounts. Validate every write.
- [ ] Re-run suite expecting green, commit API files.

### Task 2 — Quote, order and review

Files: server/orders.js, server/commerce.js, server/commerce.test.js. Consume Task 1 catalog and sessions. POST /store/quote with {cart,regionId,code} returns amounts and quote token. POST /store/orders accepts these fields plus buyer, token and image. GET /admin/orders/:id/receipt and PATCH /admin/orders/:id handle review.

- [ ] Add tests for expiry, region switch and disable, mismatched totals, invalid image, duplicate, review and logout. For a 109 ILS item at 10% plus a 15 ILS fee assert `assert.equal(total,11310)`, `assert.equal(retry.id,order.id)`, `assert.equal(afterLogout.status,401)`.
- [ ] Run API tests and observe missing endpoints.
- [ ] Implement time-bound quote binding and atomic snapshot with receipt, pending review and authorized state updates. Reject stale quotes with 409 and invalid uploads with 400 or 413.
- [ ] Run `npm test` expecting all green and commit order logic.

### Task 3 — Store and dashboard

Files: src/main.jsx, src/Admin.jsx, src/admin.css, src/store.jsx, src/Shop.jsx, src/Bag.jsx, src/Home.jsx, src/ui.jsx, src/Editorial.jsx, src/catalog.js, src/storefront.css, src/commerce-client.js, server/cart.test.js. Consume Tasks 1 and 2. Expose reconcileCart(cart,products) and API helper.

- [ ] Assert `assert.deepEqual(reconcileCart([hidden,valid],products),[valid])` and check /admin missing on current preview.
- [ ] Run `node --test server/cart.test.js` expecting missing helper.
- [ ] Add admin login and responsive editors for products, discounts, orders and settings. Load live items and reconcile saved lines. Implement quote, region selection, upload preview, safe retry and confirmation. Align shipping and privacy text.
- [ ] Run `npm test` and `npm run build`. Exercise both layouts and a sample order through review. Commit UI and necessary storefront assets.

### Task 4 — Deployment

Files: server/commerce-start.js, vercel.json, .env.example, README.md, server/deployment.test.js.
Interface: production env STORE_DB_PATH, ADMIN_PASSWORD, STORE_ORIGINS and PORT, GET /health.

- [ ] Test routing order and isolated startup with `assert.equal(health.status,200)`. Run `node --test server/deployment.test.js` expecting missing startup.
- [ ] Add dedicated Railway entry, health check and persistent volume configuration. Deploy backend in approved workspace. Set the real external rewrite destination before the catch-all, document private configuration, preserve launch APIs.
- [ ] Run full suite and build, check deployed health, privacy and routing, then verify the Vercel preview. Keep DNS and launch state unchanged. Commit config and report any deployment limits.
