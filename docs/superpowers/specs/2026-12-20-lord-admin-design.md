# LORD store administration and payment review

## Goal

The owner can run the catalog and issue discount codes without editing source files. A customer transfers the amount shown at checkout and attaches a payment notification image to a real order. The owner verifies the transfer independently. Uploading a screenshot never marks an order paid.

## Approaches

The owner chose the existing Vercel frontend with a new Railway backend in the selected shared workspace. This retains the current public site and requires two deployments. A single Railway service for both would simplify deployment but require moving the frontend. A local-only build would leave real orders unavailable.

## Proposed experience

Use the storefront's Arabic typography, right-to-left flow and currency (ILS). Make the password-protected /admin route available during the waitlist. On desktop use a right navigation column and a searchable list with an editor. On phones use compact navigation, stacked rows and a full-width editor.

| Section | List | Action |
| --- | --- | --- |
| Products | Photo, name, price, sizes and visibility | Add, edit, hide and restore |
| Discounts | Code, value, expiry, status | Create, edit or disable |
| Orders | Reference, date, buyer, total, payment status | Inspect items, delivery details and private receipt, then confirm or reject |
| Settings | Customer payment instructions and delivery regions | Edit instructions, region names, fees and availability |

Seed the 12 current products once, including local additions. Preserve product URLs, existing images, category and collection filters. Allow editing the Arabic name, description, image, color, category, collection, price and available sizes. Availability is manual per size. Hidden items disappear from the public storefront. Reconcile stale carts and alert buyers to unavailable items. No automatic inventory deductions or permanent product removal.

One active code per order, case-insensitive, with a percentage or fixed ILS discount on products only, optional expiration and manual deactivation. Recalculate for quantity changes and show subtotal, discount, shipping and total in cart and checkout. Server uses integer agorot, rounds percentage discounts to nearest agora and prevents negative totals. Keep a positive payment amount for receipt orders. No discount stacking, usage limits or customer accounts.

The owner requested fees per delivery region. Customers choose one enabled region before payment. The server looks up its fee, adds it after discounts and saves the region and fee on the order. The owner enters public transfer instructions in settings. Disable checkout until instructions and an enabled region exist. Never invent a payment destination or shipping fee.

Collect name, phone, delivery address, city, country and optional email. Show the final server quote before transfer. Require one JPEG, PNG or WebP receipt up to 5 MB, preview and allow replacement before submission. Show the reference and pending review only after durable save. Keep the cart and form on error. On changed terms, do not silently replace an amount the customer has paid. Show the updated details and direct them to contact the store before any further transfer. Replace demo checkout and inaccurate privacy and delivery copy. No payment gateway, automatic bank verification or customer notifications.

## Architecture and boundaries

Keep launch status and waitlist endpoints on Vercel, preserving current signup behavior and public launch state. Route /api/store/* and /api/admin/* through same-origin Vercel external rewrites before the SPA fallback. Use a dedicated Express entry point on Railway that serves commerce endpoints and a health check only. Mount the same routers in local development and preview using isolated local data. Keep private server data outside all static roots. Never start a launch email worker in the Railway API.

Use a single Railway service with a private persistent volume for SQLite and images. Store orders with immutable item, price, discount, delivery and buyer snapshots. Obtain a short-lived server quote before transfer, bind it to the cart and settings and protect retries against duplicate orders. Revalidate availability and pricing on submit. Save receipt and order atomically. Payment review starts pending, with explicit admin actions for confirmed or rejected. The reviewer compares the receipt and actual incoming transfer manually.

Use a server-only admin secret, rate-limited login, expiring opaque HttpOnly secure sessions, logout, trusted-origin checks for mutations and no public registration. Check authorization for every admin operation including image reads. Disable caching for private responses. Validate image bytes and dimensions, strip metadata, reject unsafe files and limit request frequency and size. Keep receipts private. Public product images have separate identifiers and routes. Do not log secrets, order bodies or receipts. Workspace administrators with infrastructure access may be able to read stored data.

## Delivery and checks

Target a new LORD service in the selected workspace. Leave other services, DNS, existing launch configuration and waitlist data untouched. Verify the API and persistent volume before routing the frontend. Keep a preview for safe testing while the public store remains in its current state. Configure secrets outside source control. Deployment depends on workspace permissions and access to the Vercel project. No plan upgrades.

Verify login and authorization failures, catalog persistence and filtering, coupon arithmetic and expiry, invalid uploads, changed carts, duplicate submissions, receipt isolation, status transitions, and restart persistence. Run existing waitlist tests and the frontend production build. Check Arabic layouts on mobile and desktop, and exercise a sample order through review using synthetic data only.

The builder chooses schema, component boundaries, upload library and visual details. The proposed defaults above are design choices for review.
