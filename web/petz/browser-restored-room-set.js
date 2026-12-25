import {loadBrowserPictureJxl,browserPictureJxlUnpackTurns} from '../shared/browser-picture-jxl.js';
import {unpackBrowserSound} from '../shared/browser-sound-flac.js';
import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {verifyRestoredRoomBytes} from './native-restored-room-set.js';

const DEFAULT_RETRY_DELAYS = [250, 750, 2000, 5000];

function retryableStatus(status) {
  return status === 408 || status === 429 || (typeof status === 'number' && status >= 500 && status < 600);
}

function retryableError(error) {
  return Boolean(error) && (retryableStatus(error.status) || error instanceof TypeError);
}

export async function loadRestoredRoomSet(fetchResource = globalThis.fetch, {retryDelays = DEFAULT_RETRY_DELAYS} = {}) {
  const rooms = {};
  for (const [name, inventory] of Object.entries(restoredRoomInventory)) {
    async function file(filename,pin) {
      const url = '/petz/restored-rooms/' + encodeURIComponent(name) + '/' + filename;
      for (let attempt = 0;; attempt++) {
        try {
          const response = await fetchResource(url);
          if (!response.ok) {
            throw Object.assign(Error('Restored room art unavailable: ' + name + '/' + filename + ' (HTTP ' + response.status + ')'), {status: response.status});
          }
          const bytes = new Uint8Array(await response.arrayBuffer());
          await verifyRestoredRoomBytes(bytes,pin,name + '/' + filename);
          return bytes;
        } catch (error) {
          if (!retryableError(error) || attempt >= retryDelays.length) throw error;
          const delay = retryDelays[attempt];
          if (delay > 0) await new Promise(resolve => { const timer = setTimeout(resolve, delay); timer?.unref?.(); });
        }
      }
    }
    const [image,recipeBytes] = await Promise.all([
      file(inventory.day + '.jxl',inventory.image), file(inventory.day + '.json',inventory.recipe)
    ]);
    await loadBrowserPictureJxl();
    const recipe = JSON.parse(new TextDecoder().decode(recipeBytes));
    const bytes = await browserPictureJxlUnpackTurns({recipe,jxl:image});
    await verifyRestoredRoomBytes(bytes,inventory.bitmap,name + '/' + inventory.day);
    const props = await Promise.all(Object.entries(inventory.props).map(async ([key,pin]) => {
      const [type,stem] = key.split(':');
      return {type,name:stem,bytes:await file(stem + '.' + type.toLowerCase(),pin)};
    }));
    const room = {day:{type:'BMP',name:inventory.day,bytes}, props};
    if (inventory.surface) {
      room.surface = {type:'SRF', name:inventory.day, bytes:await file(inventory.day + '.srf', inventory.surface)};
    }
    if (inventory.extra) {
      room.resources = await Promise.all(Object.entries(inventory.extra).map(async ([key,descriptor]) => {
        const [type, stem] = key.split(':');
        let bytes = await file(descriptor.file, descriptor.transport);
        if (descriptor.recipe) {
          const recipe = JSON.parse(new TextDecoder().decode(await file(stem + '.json', descriptor.recipe)));
          bytes = await browserPictureJxlUnpackTurns({jxl:bytes, recipe});
        } else if (descriptor.file.endsWith('.pzsf')) {
          bytes = unpackBrowserSound(bytes);
        }
        await verifyRestoredRoomBytes(bytes,descriptor.raw,name + '/' + key);
        return {type,name:stem,bytes};
      }));
    }
    rooms[name] = room;
  }
  return rooms;
}
