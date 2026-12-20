import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT || 3000);

const CLIENT_DIR = path.join(__dirname, '.output', 'public');
const NITRO_ENTRY = path.join(__dirname, '.output', 'server', 'index.mjs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function tryServeStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;

  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(CLIENT_DIR, safeRel);

  if (!filePath.startsWith(CLIENT_DIR)) return false;
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  const headers = { 'Content-Type': contentType };
  if (urlPath === '/admin-sw.js' || urlPath === '/admin.webmanifest') {
    headers['Cache-Control'] = 'no-cache, must-revalidate';
    if (urlPath === '/admin-sw.js') {
      headers['Service-Worker-Allowed'] = '/admin';
    }
  } else if (urlPath.startsWith('/assets/')) {
    headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
  } else {
    fs.createReadStream(filePath).pipe(res);
  }
  return true;
}

async function loadNitroHandler() {
  if (!fs.existsSync(NITRO_ENTRY)) {
    throw new Error(
      `Missing Nitro build output at ${NITRO_ENTRY}. Run "npm run build" first.`
    );
  }
  const mod = await import(NITRO_ENTRY);
  return mod.default || mod.fetch || mod;
}

function toWebRequest(req, hostHeader) {
  const origin = `http://${hostHeader || `${HOST}:${PORT}`}`;
  const url = new URL(req.url || '/', origin);
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }

  const init = {
    method: req.method || 'GET',
    headers,
  };

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = req;
    init.duplex = 'half';
  }

  return new Request(url.toString(), init);
}

async function main() {
  const nitroApp = await loadNitroHandler();
  const fetchHandler =
    typeof nitroApp === 'function'
      ? nitroApp
      : typeof nitroApp?.fetch === 'function'
        ? (req) => nitroApp.fetch(req)
        : null;

  if (!fetchHandler) {
    throw new Error('Nitro server entry did not export a compatible fetch handler.');
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (tryServeStatic(req, res)) return;

      const webRequest = toWebRequest(req, req.headers.host);
      const webResponse = await fetchHandler(webRequest);

      res.statusCode = webResponse.status;
      webResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'transfer-encoding') return;
        res.appendHeader(key, value);
      });

      if (!webResponse.body) {
        res.end();
        return;
      }

      const reader = webResponse.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      console.error('[server.js] Request error:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      }
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
  });

  server.listen(PORT, HOST, () => {
    console.log(`[CBE LOANS CREDIT] Server listening on http://${HOST}:${PORT}`);
  });
}

main().catch((err) => {
  console.error('[server.js] Fatal startup error:', err);
  process.exit(1);
});
