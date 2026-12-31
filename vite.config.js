import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function devSlowNetworkPlugin() {
  return {
    name: 'dev-slow-network',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const referer = req.headers.referer || '';
        const reqUrl = req.url || '';
        const match =
          /[?&]slow=([^&]+)/i.exec(reqUrl) ||
          /[?&]slow=([^&]+)/i.exec(referer);

        if (!match) {
          next();
          return;
        }

        const raw = decodeURIComponent(match[1]).trim().toLowerCase();
        if (raw === '0' || raw === 'false' || raw === 'off') {
          next();
          return;
        }

        const parsed = Number(raw);
        const delayMs = Math.min(
          6000,
          Number.isFinite(parsed) && parsed >= 100 ? parsed : 2500
        );

        const isThrottleTarget =
          /\.(webp|png|jpe?g|gif|svg)(\?|$)/i.test(reqUrl) ||
          /\/src\/data\/projects\.(json|sample\.js)(\?|$)/i.test(reqUrl);

        if (!isThrottleTarget) {
          next();
          return;
        }

        setTimeout(() => next(), delayMs);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devSlowNetworkPlugin()],
  // Serve assets from /assets
  publicDir: 'public',
});
