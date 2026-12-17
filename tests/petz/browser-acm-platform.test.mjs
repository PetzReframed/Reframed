import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {acmResult,verifyStream,verifyImaWave} from './windows-acm-fixture.mjs';

const skipWindows=process.platform!=='win32'&&'Windows ACM is required';
const installed=Boolean(process.env.PETZ_GAME_DIR);
const folders={'Catz 5 Snd.dll':'catz','Dogz 5 Snd.dll':'dogz','Petz 5 Snd.dll':'common'};
const catalogs=new Map();

// ADPCM entries remain WAV files in the asset tree. Only an explicit
// installation comparison needs the original modules and pefile.
function catalog(module){
 if(!catalogs.has(module)){
  const root=new URL(`../../resources/petz/sounds/${folders[module]}/`,import.meta.url);
  const sounds=JSON.parse(readFileSync(new URL('sounds.json',root),'utf8'));
  catalogs.set(module,{root,sounds});
 }
 return catalogs.get(module);
}

function originalAcm(bits,module,name){
 if(installed)return acmResult('native_acm_oracle.py',[String(bits),module,name]);
 const {root,sounds}=catalog(module);
 const file=new URL(sounds[name].file,root);
 assert.ok(file.href.startsWith(new URL('sounds/',root).href)&&file.pathname.endsWith('.wav'),name);
 return acmResult('native_acm_oracle.py',[String(bits),'-'],readFileSync(file));
}

test('original kitten IMA WaveFile decodes all PCM and zero tail identically to Windows ACM',{skip:skipWindows},()=>{
 const oracle=originalAcm(16,'Catz 5 Snd.dll','KPLAY1');
 assert.equal(oracle.dstused,32544);
 verifyImaWave(oracle,'KPLAY1.WAV',34578,1568);
});

test('actual PCM8 IMA and Microsoft ADPCM resources match Windows stream bytes and status',{skip:skipWindows},()=>{
 for(const [bits,module,name]of [[8,'Catz 5 Snd.dll','KPLAY1'],[16,'Catz 5 Snd.dll','BW_HISSFIGHT01'],[8,'Catz 5 Snd.dll','CATSKID'],[16,'Petz 5 Snd.dll','CASETHUD01']]){
  verifyStream(bits,originalAcm(bits,module,name),name);
 }
});

const skipInventory=skipWindows||(installed&&!process.env.PETZ_ACM_FULL_INVENTORY&&'Set PETZ_ACM_FULL_INVENTORY to scan the installation');
test('complete original Microsoft ADPCM inventory matches Windows PCM16',{skip:skipInventory},()=>{
 const rows=installed?acmResult('native_acm_inventory.py'):Object.keys(folders).flatMap(module=>
  Object.entries(catalog(module).sounds).filter(([,row])=>row.format.startsWith('Microsoft ADPCM,')).map(([name])=>[module,name]));
 assert.equal(rows.length,104);
 for(const [module,name]of rows){
  const oracle=originalAcm(16,module,name);
  assert.equal(oracle.fmt.slice(0,4),'0200',name);
  verifyStream(16,oracle,name);
 }
});
