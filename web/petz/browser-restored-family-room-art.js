import {browserPictureJxlUnpackTurns, loadBrowserPictureJxl} from '../shared/browser-picture-jxl.js';
import {decodeNativeBase64} from './native-base64.js';
import {validateRestoredFamilyRoomArt} from './native-restored-family-room-art.js';

function resourceBytes(encoded) {
  if (typeof encoded === 'string') {
    const bytes = decodeNativeBase64(encoded);
    if (bytes instanceof Uint8Array) return bytes;
  }
  throw Error('Invalid restored Family Room art encoding.');
}

export async function loadRestoredFamilyRoomArt(fetchResource) {
  const response = await fetchResource('/api/restored-family-room-art');
  if (!response.ok) throw Error('Restored Family Room art is unavailable (HTTP ' + response.status + ').');
  const {backdrop, films} = await response.json();
  if (!backdrop || !Array.isArray(films) || films.length !== 10) throw Error('Incomplete restored Family Room art.');
  const rows = films.map(({type, name, encoded}) => ({type, name, bytes:resourceBytes(encoded)}));
  await loadBrowserPictureJxl();
  const bytes = await browserPictureJxlUnpackTurns({recipe:backdrop.recipe, jxl:resourceBytes(backdrop.image)});
  rows.push({type:'BMP', name:'FAMILYROOM', bytes});
  await validateRestoredFamilyRoomArt(rows);
  return rows;
}
