// The game's files as the asset tree (resources/petz/) makes them, by their paths under source/ ("Resource/Toyz/Ball.toy"),
// for tests that read a module or file of the game: one Python process (tools/petz/assets/source.py game_file) answers all
// the files asked at once, their pictures decoded together first (Source.warm); ask for every file a test needs in
// one call.
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../..',import.meta.url));
export const python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
// The tree is in this checkout (it is not in CI's asset-free one) and so is the Python that reads it.
export const gameFilesAvailable=existsSync(`${root}/resources/petz/index.json`)&&existsSync(python);
const SCRIPT='import base64,json,sys;from tools.petz.assets.source import game_file;names=sys.argv[1:];game_file().source.warm(names);'+
  'print(json.dumps({n:base64.b64encode(game_file(n).read_bytes()).decode() for n in names}))';

export function gameFiles(...names){
  const result=spawnSync(python,['-c',SCRIPT,...names],{cwd:root,encoding:'utf8',maxBuffer:1024*1024*1024});
  if(result.status!==0)throw new Error(`game files ${names.join(', ')}: ${result.stderr||result.error}`);
  const found=JSON.parse(result.stdout);
  return names.map(name=>new Uint8Array(Buffer.from(found[name],'base64')));
}

export const gameFile=name=>gameFiles(name)[0];
