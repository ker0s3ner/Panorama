import test from 'node:test';
import assert from 'node:assert/strict';
import { clientConfigPlugin } from '../../server/standalone/client-config.js';
import { loadClientConfig } from './clientConfig.js';

function request(path, method = 'GET', preview = false) {
  let middleware;
  const server = {
    middlewares: {
      use: (fn) => {
        middleware = fn;
      },
    },
  };
  const plugin = clientConfigPlugin();
  (preview ? plugin.configurePreviewServer : plugin.configureServer)(server);
  const response = {
    writeHead(status, headers) {
      this.status = status;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    },
  };
  middleware({ url: path, method }, response, () => {
    response.next = true;
  });
  return response;
}

test('runtime settings expose only the selected public keys for each surface', () => {
  const values = {
    GOOGLE_MAPS_API_KEY: 'app-browser',
    GOOGLE_MAPS_SERVER_API_KEY: 'server-only',
    CESIUM_ION_TOKEN: 'app-ion',
    MAPILLARY_CLIENT_TOKEN: 'app-map',
    PANEL_GOOGLE_MAPS_API_KEY: 'panel-browser',
    PANEL_CESIUM_ION_TOKEN: 'panel-ion',
    PANEL_MAPILLARY_CLIENT_TOKEN: 'panel-map',
  };
  const saved = Object.fromEntries(
    Object.keys(values).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, values);
  try {
    for (const preview of [false, true]) {
      const app = request('/api/client-config', 'GET', preview);
      assert.equal(app.headers['Cache-Control'], 'no-store');
      assert.deepEqual(JSON.parse(app.body), {
        googleApiKey: 'app-browser',
        cesiumToken: 'app-ion',
        mapillaryToken: 'app-map',
      });
      const panel = request('/panel/client-config.json', 'GET', preview);
      assert.deepEqual(JSON.parse(panel.body), {
        googleApiKey: 'panel-browser',
        cesiumToken: 'panel-ion',
        mapillaryToken: 'panel-map',
      });
      assert.equal(request('/api/client-config', 'POST', preview).status, 405);
      assert.equal(
        request('/api/client-config', 'HEAD', preview).body,
        undefined,
      );
      assert.equal(request('/other', 'GET', preview).next, true);
    }
    delete process.env.PANEL_GOOGLE_MAPS_API_KEY;
    assert.equal(
      JSON.parse(request('/panel/client-config.json').body).googleApiKey,
      '',
    );
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('client startup tolerates missing or malformed runtime settings', async () => {
  assert.deepEqual(
    await loadClientConfig(async () => {
      throw new Error('offline');
    }),
    {},
  );
  assert.deepEqual(await loadClientConfig(async () => ({ ok: false })), {});
  const result = await loadClientConfig(async (path, options) => {
    assert.equal(path, '/panel/client-config.json');
    assert.equal(options.cache, 'no-store');
    return {
      ok: true,
      json: async () => ({
        googleApiKey: 123,
        cesiumToken: 'public',
        extra: 'ignored',
      }),
    };
  }, '/panel/client-config.json');
  assert.deepEqual(result, {
    googleApiKey: '',
    cesiumToken: 'public',
    mapillaryToken: '',
  });
});
