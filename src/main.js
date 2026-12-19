import { createStandaloneApplication } from './standalone/application.js';
import { loadClientConfig } from './standalone/clientConfig.js';
import { createMapillarySource } from './layers/streetLevel/providers/mapillary/source.js';
import { describeError } from './standalone/errors.js';
import { t } from './i18n/index.js';

// The Vite boundary exposes only undefined, null, or a validated URL.
const photonSetting = import.meta.env.PHOTON_URL;
let application;

async function startApplication() {
  const configPath =
    import.meta.env.BASE_URL === '/panel/'
      ? '/panel/client-config.json'
      : '/api/client-config';
  const config = await loadClientConfig(globalThis.fetch, configPath);
  application = createStandaloneApplication({
    googleApiKey: config.googleApiKey,
    cesiumToken: config.cesiumToken,
    sources: {
      mapillary: createMapillarySource({ token: config.mapillaryToken || '' }),
    },
    geospatial:
      photonSetting === undefined
        ? {}
        : { endpoints: { photon: photonSetting } },
    allowQaRegistration: import.meta.env.DEV,
  });
  await application.start();
}

startApplication().catch((error) => {
  console.error('Panorama initialization failed:', error);
  const loaderStatus = document.querySelector('#loading-screen .loader-status');
  loaderStatus.textContent = t('Error: {message}', {
    message: describeError(error),
  });
  loaderStatus.style.color = '#ff4444';
});

export { application };
