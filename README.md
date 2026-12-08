# LORD

## Preview the waitlist

Use Node.js 22.13 or later. Run `npm install` and `npm run dev`. The store starts in “Coming soon” mode across all routes. The form saves email addresses in `.data/launch-preview.sqlite`. To preview the open store locally, run Vite with `STORE_OPEN=true` in its environment. Vite development and preview never send launch emails.

## Publish and open the store

1. Deploy as a Node service with `npm run build` and `npm start`. Use one server instance and point `STORE_DB_PATH` at a file on a persistent, private volume before collecting addresses. Keep the same volume when reopening or updating the site. The default production database is `.data/launch.sqlite`.
2. Keep `STORE_OPEN=false` while gathering signups. Copy `.env.example` to `.env` for local production builds, or set the environment variables through your host. If using a reverse proxy, set `TRUST_PROXY_HOPS` to the actual hop count only when visitors cannot bypass the proxy.
3. Verify your sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction). Set `RESEND_API_KEY`, `LAUNCH_FROM` (for example, `LORD <hello@your-domain.com>`), and `STORE_URL` (the public HTTPS storefront URL). Store credentials on the server.
4. When the store is ready, set `STORE_OPEN=true` and restart the Node service. It opens the storefront and starts sending one announcement per saved address after the server starts listening. Failed sends remain queued for retry. The application records acceptance by the mail provider, which does not guarantee inbox delivery.

Run `npm test` to verify signup validation, persistence, duplicate handling, and email retry behavior without sending real messages.
