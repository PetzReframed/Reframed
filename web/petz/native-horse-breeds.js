// Shipped Horsez (.horse) breed packages loaded when Horsez support is enabled (port addition).
export const SHIPPED_HORSE_FILES = Object.freeze([
  Object.freeze({ fileName: 'Mustang.horse.zip', url: '/petz/horsez/Mustang.horse.zip' }),
  Object.freeze({ fileName: 'MBaySun.bmp', url: '/petz/horsez/MBaySun.bmp' }),
  Object.freeze({ fileName: 'MBayOak.bmp', url: '/petz/horsez/MBayOak.bmp' }),
]);

export async function loadShippedHorseBreedFiles(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return [];
  const results = await Promise.all(SHIPPED_HORSE_FILES.map(async entry => {
    const response = await fetchImpl(entry.url);
    if (!response?.ok) throw new Error(`Failed to fetch shipped horse asset: ${entry.fileName}`);
    return {
      fileName: entry.fileName,
      bytes: new Uint8Array(await response.arrayBuffer()),
    };
  }));
  return results;
}
