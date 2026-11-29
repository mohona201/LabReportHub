import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function loadServerEnvForDev() {
  for (const envName of ['.env.local', '.env']) {
    const filePath = path.resolve(process.cwd(), envName);
    if (!fs.existsSync(filePath)) continue;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

function localVercelApiPlugin() {
  const apiRoutes = {
    '/api/doctor': 'api/doctor/index.js',
    '/api/diagnostic-center': 'api/diagnostic-center/index.js',
    '/api/diagnostic-orders': 'api/diagnostic-orders/index.js',
    '/api/admin/doctors': 'api/admin/platform.js',
    '/api/admin/platform': 'api/admin/platform.js',
    '/api/connections': 'api/connections/index.js',
    '/api/prescriptions': 'api/prescriptions/index.js',
    '/api/referrals': 'api/referrals/index.js',
    '/api/files/signed-url': 'api/files/signed-url.js',
    '/api/share/verify': 'api/share/verify.js',
    '/api/user/delete-account': 'api/user/delete-account.js',
    '/api/cron/reminders': 'api/cron/reminders.js'
  };

  return {
    name: 'labreporthub-dev-api',
    configureServer(server) {
      loadServerEnvForDev();
      server.middlewares.use(async (req, res, next) => {
        const urlObj = new URL(req.url, 'http://localhost');
        const handlerRelPath = apiRoutes[urlObj.pathname];
        if (!handlerRelPath) return next();

        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const rawBody = Buffer.concat(chunks).toString('utf8');
          let parsedBody = {};
          if (rawBody) {
            try {
              parsedBody = JSON.parse(rawBody);
            } catch {
              parsedBody = {};
            }
          }

          req.body = parsedBody;
          req.query = Object.fromEntries(urlObj.searchParams.entries());
          if (urlObj.pathname === '/api/admin/doctors') {
            req.query.__scope = 'doctors';
          }

          const shimRes = {
            statusCode: 200,
            status(code) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(payload) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(payload));
            }
          };

          const fullHandlerPath = pathToFileURL(path.resolve(process.cwd(), handlerRelPath)).href;
          const mod = await import(`${fullHandlerPath}?t=${Date.now()}`);
          await mod.default(req, shimRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err.message || 'Local API middleware error.' }));
        }
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localVercelApiPlugin()],
  server: {
    port: 5188,
    strictPort: true,
    host: true
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
          ocr: ['tesseract.js']
        }
      }
    }
  }
});
