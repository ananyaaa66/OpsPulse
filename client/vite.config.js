import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function apiPreconnectPlugin(rawApiUrl) {
  let apiOrigin = null;
  if (typeof rawApiUrl === 'string' && /^https?:\/\//i.test(rawApiUrl.trim())) {
    try {
      apiOrigin = new URL(rawApiUrl.trim()).origin;
    } catch {
      apiOrigin = null;
    }
  }

  return {
    name: 'opspulse-api-preconnect',
    transformIndexHtml() {
      if (!apiOrigin) return [];
      return [
        {
          tag: 'link',
          attrs: { rel: 'dns-prefetch', href: apiOrigin },
          injectTo: 'head',
        },
        {
          tag: 'link',
          attrs: { rel: 'preconnect', href: apiOrigin, crossorigin: '' },
          injectTo: 'head',
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), apiPreconnectPlugin(env.VITE_API_BASE_URL)],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
              return 'charts-vendor';
            }
            if (id.includes('lucide-react')) {
              return 'icons-vendor';
            }
            if (
              id.includes('react-hook-form') ||
              id.includes('@hookform/resolvers') ||
              id.includes('/zod/') ||
              id.includes('\\zod\\')
            ) {
              return 'forms-vendor';
            }
            if (id.includes('@tanstack/react-query') || id.includes('axios')) {
              return 'query-vendor';
            }
            if (
              id.includes('react-dom') ||
              id.includes('react-router') ||
              id.includes('/react/') ||
              id.includes('\\react\\')
            ) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/tests/setup.js'],
      css: false,
    },
  };
});
