/** Public browser settings are read at request time and never compiled into assets. */
export function clientConfigPlugin() {
  const install = (server) => {
    server.middlewares.use((req, res, next) => {
      const path = String(req.url || '').split('?')[0];
      const panel = path === '/panel/client-config.json';
      if (!panel && path !== '/api/client-config') {
        next();
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      const prefix = panel ? 'PANEL_' : '';
      const config = {
        googleApiKey: process.env[prefix + 'GOOGLE_MAPS_API_KEY'] || '',
        cesiumToken: process.env[prefix + 'CESIUM_ION_TOKEN'] || '',
        mapillaryToken: process.env[prefix + 'MAPILLARY_CLIENT_TOKEN'] || '',
      };
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(config));
    });
  };
  return {
    name: 'runtime-client-config',
    configureServer: install,
    configurePreviewServer: install,
  };
}
