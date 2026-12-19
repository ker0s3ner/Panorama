/** Load only the public client settings supplied by the running server. */
export async function loadClientConfig(
  fetchConfig = globalThis.fetch,
  path = '/api/client-config',
) {
  try {
    const response = await fetchConfig(path, { cache: 'no-store' });
    if (!response.ok) return {};
    const config = await response.json();
    return {
      googleApiKey:
        typeof config.googleApiKey === 'string' ? config.googleApiKey : '',
      cesiumToken:
        typeof config.cesiumToken === 'string' ? config.cesiumToken : '',
      mapillaryToken:
        typeof config.mapillaryToken === 'string' ? config.mapillaryToken : '',
    };
  } catch {
    // A static host or unavailable endpoint can still use keyless features.
    return {};
  }
}
