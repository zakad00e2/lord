import { defineConfig, loadEnv } from 'vite';
import { createLaunchApp } from './server/launch-server.js';

export default defineConfig(({ mode }) => ({
  esbuild: { jsx: 'automatic' },
  plugins: [{
    name: 'lord-launch-api',
    configureServer: (server) => mountLaunchApi(server, mode),
    configurePreviewServer: (server) => mountLaunchApi(server, mode),
  }],
  // Keep waitlist data and production settings outside Vite's file serving.
  server: {
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/server/**', '**/*.{sqlite,sqlite3,db}*'],
    },
  },
}));

function mountLaunchApi(server, mode) {
  const env = loadEnv(mode, process.cwd(), '');
  const { app, waitlist } = createLaunchApp({
    ...env,
    STORE_DB_PATH: env.STORE_DB_PATH || '.data/launch-preview.sqlite',
  });
  server.middlewares.use(app);
  server.httpServer?.once('close', () => waitlist.close());
}
