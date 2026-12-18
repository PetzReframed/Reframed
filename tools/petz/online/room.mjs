// Export the native daylight Family Room in its original playfield coordinates.
import { webcrypto } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { openNativeApplicationBundle } from '../../../web/petz/native-application-loader.js';
import { createBrowserPictureKeeper } from '../../../web/shared/browser-picture-keep.js';
import { encodePhotoRgbPng, readPhotoDib } from '../../../web/shared/browser-photo-encoding.js';
import { folderSource } from '../pet_picture/bundle.mjs';

const directory = process.argv[2];
if (!directory || !isAbsolute(directory)) throw Error('Supply the absolute path to the native-application bundle.');
const bundle = await openNativeApplicationBundle({
  fetchImpl: folderSource(directory), cryptoImpl: webcrypto, cacheStorage: null,
  pictureKeeper: createBrowserPictureKeeper({ Worker: null }),
});
await bundle.loadModules(bundle.refers.family);
const family = bundle.payload({ partial: true }).family;
const bytes = family.modules[0].resources.find(row => row.type === 'BMP' && row.name === 'FAMILYROOM')?.encoded;
if (!(bytes instanceof Uint8Array)) throw Error('The Family Room backdrop is missing.');

// The BMP resource has a file header ahead of the 24-bit DIB used by Petz Photo.
const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
if (header.getUint16(0, true) !== 0x4d42 || header.getUint32(10, true) !== 54) {
  throw Error('Unexpected Family Room bitmap layout.');
}
const picture = readPhotoDib(bytes.subarray(14));
const png = Buffer.from(encodePhotoRgbPng(picture)).toString('base64');
process.stdout.write(JSON.stringify({ png, width: picture.width, height: picture.height }) + '\n');
