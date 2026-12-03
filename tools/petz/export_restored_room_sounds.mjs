// Convert one original-only room's staged PCM recordings to the game's FLAC packages.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,basename} from 'node:path';
import {packBrowserSound} from '../../web/shared/browser-sound-flac.js';

const [source,destination] = process.argv.slice(2), files = [];
for (const file of readdirSync(source).sort()) {
  const bytes = new Uint8Array(readFileSync(join(source,file)));
  const packed = packBrowserSound(bytes);
  const name = packed ? basename(file,'.wav') + '.pzsf' : file;
  writeFileSync(join(destination,name),packed ?? bytes);
  files.push(name);
}
process.stdout.write(JSON.stringify(files));
