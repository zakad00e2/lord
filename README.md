# LORD

## Preview the waitlist

Use Node.js 22.13 or later. Run `npm install` and `npm run dev`. The store starts in “Coming soon” mode across all routes. The form saves email addresses in `.data/launch-preview.sqlite`. To preview the open store locally, run Vite with `STORE_OPEN=true` in its environment. Vite development and preview never send launch emails.

## Publish and open the store

1. Deploy as a Node service with `npm run build` and `npm start`. Use one server instance and point `STORE_DB_PATH` at a file on a persistent, private volume before collecting addresses. Keep the same volume when reopening or updating the site. The default production database is `.data/launch.sqlite`.
2. Keep `STORE_OPEN=false` while gathering signups. Copy `.env.example` to `.env` for local production builds, or set the environment variables through your host. If using a reverse proxy, set `TRUST_PROXY_HOPS` to the actual hop count only when visitors cannot bypass the proxy.
3. Verify your sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction). Set `RESEND_API_KEY`, `LAUNCH_FROM` (for example, `LORD <hello@your-domain.com>`), and `STORE_URL` (the public HTTPS storefront URL). Store credentials on the server.
4. When the store is ready, set `STORE_OPEN=true` and restart the Node service. It opens the storefront and starts sending one announcement per saved address after the server starts listening. Failed sends remain queued for retry. The application records acceptance by the mail provider, which does not guarantee inbox delivery.

Run `npm test` to verify signup validation, persistence, duplicate handling, and email retry behavior without sending real messages.

## Commerce deployment preparation (Vercel + Railway)

The standalone commerce API uses `node server/commerce-start.js` (Node 22.13+). `railway.toml` configures this start command, `/health` and one replica. Create a **private persistent volume mounted at `/data`** in the approved workspace; volumes cannot be provisioned by this file. Set `STORE_DB_PATH=/data/commerce.sqlite`, a random server-only `ADMIN_PASSWORD` of at least 16 characters, and `STORE_ORIGINS` to the exact comma-separated HTTPS storefront and approved preview origins. Railway provides `PORT`. The service refuses relative database paths and static-root storage. SQLite stores the catalog, orders and sanitized image bytes together. Back up the volume privately before updates and retain it across redeployments. Sessions are in memory, so restarting signs reviewers out.

Keep one replica attached to this volume. Do not attach any existing launch database, configure email credentials here, or use `npm start` for this service: that command starts the legacy storefront and can start launch notices. The commerce entry serves only `/health` and commerce APIs, with no static files or launch worker. Keep launch state, DNS and existing Vercel waitlist variables unchanged.

Vercel configuration has moved from `vercel.json` to `vercel.mjs`. Set **build-time** `COMMERCE_API_ORIGIN` to the Railway public HTTPS origin without a trailing slash, then create a preview deployment. The first two external rewrites proxy `/api/store/*` and `/api/admin/*` directly, allowing receipt requests above serverless function body limits. All other API paths remain available to the existing Vercel functions; only non-API paths use the SPA fallback. Without the variable, commerce returns a noncached 503 and the waitlist keeps working. Environment changes require a new deployment. See [Vercel programmatic configuration](https://vercel.com/docs/project-configuration/vercel-ts).

Before routing production, check Railway `/health`, signed-out admin and receipt rejection, catalog persistence after restarting, and a synthetic order through the same-origin Vercel preview. Test a valid 5 MB receipt over the real external rewrite (base64 JSON transport can approach 7 MB), logout receipt access, and Arabic mobile/desktop layouts. Configure preview origins explicitly. Do not set `STORE_OPEN=true` as part of this deployment. Private environment values belong in the hosting dashboards, never source control. No Railway service, volume, real external destination or Vercel deployment has been created by this preparation: workspace creation was denied. Live health, external upload transport and preview verification remain pending infrastructure access.

Local checks: `node --test server/deployment.test.js`, `npm test`, and `npm run build`. Deployment tests use a temporary database and synthetic credentials; they never send email.
