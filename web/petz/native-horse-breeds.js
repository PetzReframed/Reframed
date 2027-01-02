// Shipped Horsez (.horse) breed packages loaded when Horsez support is enabled (port addition).
import { decodeNativeBase64 } from './native-base64.js';

export const SHIPPED_HORSE_BREEDS_URL = '/api/petz/horsez/breeds.json';

function decodeBytes(encoded) {
  const raw = decodeNativeBase64(encoded);
  return typeof raw === 'string' ? Uint8Array.from(atob(encoded), c => c.charCodeAt(0)) : raw;
}

export async function loadShippedHorseBreedFiles(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return [];
  const response = await fetchImpl(SHIPPED_HORSE_BREEDS_URL);
  if (!response?.ok) throw new Error(`Failed to fetch shipped horse breeds packet: HTTP ${response?.status ?? 'error'}`);
  const packet = await response.json();
  if (packet?.format !== 'reframed-horsez-breeds-v1' || !Array.isArray(packet.files)) {
    throw new Error('Invalid shipped horse breeds packet.');
  }
  return packet.files.map(entry => {
    if (typeof entry?.fileName !== 'string' || typeof entry?.encoded !== 'string') {
      throw new Error('Invalid shipped horse breed entry.');
    }
    return {
      fileName: entry.fileName,
      bytes: decodeBytes(entry.encoded),
    };
  });
}
