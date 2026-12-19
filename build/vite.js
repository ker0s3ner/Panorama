import { fileURLToPath } from 'node:url';
import { applicationHtmlPlugin } from './application-html.js';
import cesium from 'vite-plugin-cesium';
import { DEFAULT_ALLOWED_HOSTS, hostCheckPlugin } from './allowedHosts.js';
import { embedFramingPlugin } from './embed-framing.js';
import { panelBuildPlugin } from './panel.js';

/**
 * Content-Security-Policy for every document the dev/preview server serves.
 * No inline script is permitted, and the only foreign script origins are the
 * three that the Bhote Koshi event's embedded media needs (YouTube, Facebook
 * and X), which frame-src matches for their players and posts. 'unsafe-eval' is
 * required: Knockout (bundled inside @cesium/widgets) resolves the global
 * object with `(0, eval)("this")` at module load, and without it the Cesium
 * widget never initializes (verified in headless Chrome). It also covers
 * Cesium's WASM decoders. `blob:` is required in the built app: Cesium's
 * bundled workers bootstrap through `importScripts(blob:...)`, which a worker
 * checks against script-src (the dev server loads them by URL instead).
 * Widen any other directive only for a real violation.
 */
export const BROWSER_CSP = [
  "default-src 'self'",
  // The Bhote Koshi event's embedded media: the YouTube player API, the
  // Facebook video SDK and X's post widget (src/data/bhoteKoshiEmbeddedMedia.js);
  // and the Maps JavaScript API that Street Level's Google Street View runs on.
  "script-src 'self' 'unsafe-eval' blob: https://www.youtube.com https://connect.facebook.net https://platform.twitter.com https://maps.googleapis.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' blob: data: https: wss: ws:",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  // The same media's players and posts, which load in frames.
  "frame-src 'self' blob: https://www.youtube-nocookie.com https://www.youtube.com https://www.facebook.com https://platform.twitter.com",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Response headers shared by the dev and preview servers. */
export const BROWSER_HEADERS = Object.freeze({
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': BROWSER_CSP,
  // Responses are only ever used as the type the server declares.
  'X-Content-Type-Options': 'nosniff',
});

export const API_RESPONSE_POLICY = "default-src 'none'; sandbox";

/** Apply a restrictive policy to API responses in both dev and preview. */
export function apiResponseHeadersPlugin() {
  const install = (server) => {
    server.middlewares.use((req, res, next) => {
      // Preserve the raw path so dot segments cannot evade the API policy.
      const target = String(req.url || '').replace(/^https?:\/\/[^/]+/i, '');
      if (!/^\/api(?:[/.?]|$)/i.test(target)) return next();

      const setHeader = res.setHeader;
      const removeHeader = res.removeHeader;
      const writeHead = res.writeHead;
      const isProtected = (name) =>
        ['content-security-policy', 'x-content-type-options'].includes(
          String(name).toLowerCase(),
        );
      const policy = (value) => {
        const text = Array.isArray(value) ? value.join(', ') : String(value);
        return text === API_RESPONSE_POLICY ||
          text.startsWith(API_RESPONSE_POLICY + ', ')
          ? text
          : API_RESPONSE_POLICY + ', ' + text;
      };
      res.setHeader = function (name, value) {
        const lower = String(name).toLowerCase();
        if (lower === 'content-security-policy') value = policy(value);
        if (lower === 'x-content-type-options') value = 'nosniff';
        return setHeader.call(this, name, value);
      };
      res.removeHeader = function (name) {
        if (!isProtected(name)) return removeHeader.call(this, name);
      };
      res.setHeader('Content-Security-Policy', API_RESPONSE_POLICY);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.writeHead = function (...args) {
        const index = typeof args[1] === 'string' ? 2 : 1;
        const headers = args[index];
        if (Array.isArray(headers)) {
          const remaining = [];
          for (let i = 0; i < headers.length; i += 2) {
            if (isProtected(headers[i]))
              this.setHeader(headers[i], headers[i + 1]);
            else remaining.push(headers[i], headers[i + 1]);
          }
          args[index] = remaining;
        } else if (headers && typeof headers === 'object') {
          const remaining = {};
          for (const [name, value] of Object.entries(headers)) {
            if (isProtected(name)) this.setHeader(name, value);
            else remaining[name] = value;
          }
          args[index] = remaining;
        }
        return writeHead.apply(this, args);
      };
      next();
    });
  };
  return {
    name: 'api-response-headers',
    enforce: 'pre',
    configureServer: install,
    configurePreviewServer: install,
  };
}

/** Escape a filesystem path for Vite's glob-based deny list. */
export function escapeFsDenyPath(value) {
  return String(value)
    .replaceAll('\\', '/')
    .replace(/([*?()[\]{}!+@])/g, '\\$1');
}

const checkoutRoot = fileURLToPath(new URL('../', import.meta.url)).replace(
  /[\\/]$/,
  '',
);

/** Only public HTTPS service URLs may be exposed to the browser. */
export function publicServiceUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Build browser assets with explicit inputs; never load environment or providers. */
export function createBrowserViteConfig({
  plugins = [],
  publicDir,
  photonUrl,
  host = 'localhost',
  port = 4173,
  allowedHosts = DEFAULT_ALLOWED_HOSTS,
  command,
} = {}) {
  return {
    plugins: [
      apiResponseHeadersPlugin(),
      // Check the Host before any provider route answers.
      hostCheckPlugin(),
      cesium(),
      applicationHtmlPlugin(),
      ...plugins,
      embedFramingPlugin(),
      panelBuildPlugin(),
    ],
    ...(publicDir === undefined ? {} : { publicDir }),
    // A production build must not clean the dependency cache a running dev
    // server is still serving optimized module URLs from.
    ...(command === 'build' ? { cacheDir: 'node_modules/.vite-build' } : {}),
    optimizeDeps: {
      // First reached through the SDR worker or a dynamic import. Pre-bundle
      // them at startup so first use cannot invalidate already-transformed
      // URLs with Vite's "Outdated Optimize Dep" 504 response.
      include: [
        '@jtarrio/signals/demod/demodulator.js',
        '@jtarrio/signals/demod/modes.js',
        '@jtarrio/webrtlsdr/rtlsdr.js',
        'egm96-universal',
        // Loaded on demand when the first street-level image opens.
        'mapillary-js',
      ],
    },
    server: {
      host: host || 'localhost',
      port: parseInt(port, 10) || 4173,
      // A wildcard bind only chooses interfaces; it never disables Vite's
      // Host-header check. LAN hostnames are added explicitly (see
      // build/allowedHosts.js); IP addresses are always accepted.
      allowedHosts: [...allowedHosts],
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/ENVIRONMENT',
          '**/.gev-logs/**',
          '**/.gev-cache/**',
          `${escapeFsDenyPath(checkoutRoot)}/dist/**`,
        ],
      },
      // These headers protect the document containing Provider Settings and
      // give the whole page a real Content-Security-Policy (BROWSER_CSP).
      // Embed-mode documents are framable instead: embed-framing.js rewrites
      // only the frame-ancestors directive and keeps the rest of the policy.
      headers: BROWSER_HEADERS,
    },
    // The preview server serves the same documents, so it carries the same
    // framing + CSP hardening (one constant, no drift).
    preview: { headers: BROWSER_HEADERS },
    ...(photonUrl === undefined
      ? {}
      : {
          define: {
            'import.meta.env.PHOTON_URL': JSON.stringify(
              publicServiceUrl(photonUrl),
            ),
          },
        }),
    build: { chunkSizeWarningLimit: 1500 },
  };
}
