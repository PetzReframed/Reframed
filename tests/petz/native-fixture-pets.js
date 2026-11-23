import {existsSync,readFileSync,statSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The saved test pets for original-resource tests and gates. Playing the
// original game re-saves <PETZ_GAME_DIR>/Adopted Petz, so tests read a pinned
// copy in the git-ignored local/fixture-pets/<FIXTURE_PETS_PIN>/ by default:
// its bytes, and the live files' times recorded in its stat.json when pinned.
// PETZ_FIXTURE_PETS=live reads the live installation and its current times.
// tests/petz/fixture_pets.py is the Python counterpart and must name the same pin.
export const FIXTURE_PETS_PIN='2026-11-01';
const live=process.env.PETZ_FIXTURE_PETS==='live',here=dirname(fileURLToPath(import.meta.url));
// The nearest ancestor's local/ folder, so snapshot trees under local/ find the repository's pin.
function pinned(){for(let dir=here;;dir=dirname(dir)){const candidate=join(dir,'local','fixture-pets',FIXTURE_PETS_PIN);if(existsSync(candidate))return candidate;if(dirname(dir)===dir)return join(here,'..','local','fixture-pets',FIXTURE_PETS_PIN);}}
if(live&&!process.env.PETZ_GAME_DIR)throw Error('PETZ_FIXTURE_PETS=live needs PETZ_GAME_DIR, the original Petz 5 folder.');
export const fixturePetsDirectory=live?join(process.env.PETZ_GAME_DIR,'Adopted Petz'):pinned();
let recorded=null;
export const fixturePetPath=name=>join(fixturePetsDirectory,`${name}.pet`);
export const fixturePetBytes=name=>new Uint8Array(readFileSync(fixturePetPath(name)));
// {mtimeMs, ctimeMs} as Node's statSync reported them for the saved file.
export function fixturePetStat(name){
 if(live)return statSync(fixturePetPath(name));
 recorded??=JSON.parse(readFileSync(join(fixturePetsDirectory,'stat.json'),'utf8')).files;
 if(!recorded[name])throw Error(`${name}.pet has no recorded times in ${fixturePetsDirectory}/stat.json`);
 return recorded[name];
}
// Whole seconds, the fixtures' savedStat form.
export function fixturePetSavedStat(name){const stat=fixturePetStat(name);return {mtime:Math.floor(stat.mtimeMs/1000),ctime:Math.floor(stat.ctimeMs/1000)};}
