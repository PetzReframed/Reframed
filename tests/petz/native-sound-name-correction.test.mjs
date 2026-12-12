import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeMemoryLoading} from '../../web/petz/native-memory-loading.js';
import {createNativeCatSoundFallback,nativeCorrectedSoundName} from '../../web/petz/native-sound-names.js';

// Reframed correction (engine/bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md): GetSoundName gives a
// forward slash in a sound's name as a backslash, and the Jack Russell's bark row with a time typed into its file name
// as the bark it means, so the raw memory loader asks for the recording's own name (DH_STRUGGLE01, PS_BARKHAPPY05).
test('a sound row with forward slashes names its file, and the bark with a typed time names its recording',()=>{
 assert.equal(nativeCorrectedSoundName('dh/sounds/dh_struggle01.wav'),'dh\\sounds\\dh_struggle01.wav');
 assert.equal(nativeCorrectedSoundName('\\Resource\\Dogz\\dh/sounds/dh_struggle07.wav'),'\\Resource\\Dogz\\dh\\sounds\\dh_struggle07.wav');
 assert.equal(nativeCorrectedSoundName('sharedsnd\\puppy\\ps_b5:53 PM 7/23/2002arkhappy05.WAV'),'sharedsnd\\puppy\\ps_barkhappy05.WAV');
});

test('every other name is kept as it is, the same string, and nothing past an explicit NUL changes',()=>{
 for(const name of ['sharedsnd\\high\\ch_snoreout05.WAV','sharedsnd\\high\\NONE.WAV','',' '])assert.equal(nativeCorrectedSoundName(name),name);
 assert.equal(nativeCorrectedSoundName('dh/sounds/dh_struggle03.wav\0old/bytes'),'dh\\sounds\\dh_struggle03.wav\0old/bytes');
 assert.equal(nativeCorrectedSoundName('sharedsnd\\all\\pbsuckl1.WAV\0left/over'),'sharedsnd\\all\\pbsuckl1.WAV\0left/over');
 for(const value of [null,undefined,7])assert.equal(nativeCorrectedSoundName(value),value);
});

test('cat voices resolve missing adult rows within their own sound folders',()=>{
 for(const [breed,from,to] of [
  ['dl','pick01','pick1'],['dl','pick02','pick2'],['dl','pick03','pick3'],
  ['em','anggry07','angry07'],['hb','tbGRUNT0','tbGRUNT2'],['hb','tbGRUNT1','tbGRUNT3'],
  ['sf','meow10','meowl0'],['sf','meowp0','meowl0'],['sf','meowp1','meowl2'],
  ['sf','meowp2','meowl3'],['sf','meowp5','meowl4'],['sf','meowp6','meowl5'],
  ['sf','meowp8','meowl0'],['sf','meowp9','meowl2'],
 ]){
  const prefix='ptzfiles\\cat\\'+breed+'\\sounds\\'+breed+'_';
  assert.equal(nativeCorrectedSoundName(prefix+from+'.WAV\0tail'),prefix+to+'.WAV\0tail');
 }
 for(const file of ['ac\\sounds\\ac_kittenmeow00.wav','sharedsnd\\kitten\\ks_infant01.WAV',
  'mod\\sounds\\sf_meowp0.wav','sf\\sounds\\sf_meowp0.wav.extra','sf\\sounds\\sf_meowl0.WAV']){
  assert.equal(nativeCorrectedSoundName(file),file);
 }
});

test('a purebred cat can play a recording named in another stock breed after normal lookup misses',()=>{
 const module=name=>({container:'Catz/'+name+'.cat'});
 const lynx=module('Desert Lynx'),blue=module('Russian Blue'),bobtail=module('Japanese Bobtail'),bw=module('B+W Shorthair');
 const breeds=[lynx,blue,bobtail,bw].map(m=>({provider:{modules:[m]}}));
 const shared={},voices=new Map([[blue,'RB_SIGH01'],[bw,'MDISG1']]);
 const loader=createNativeMemoryLoading({
  nativeCatSoundFallback:createNativeCatSoundFallback(breeds),
  getShlGlobals:()=>({field518:{},field52c:1,field528:[shared],field520:0}),getLastError:()=>0,
  findResource:(owner,name)=>voices.get(owner)===name.toUpperCase()?name:null,
 });
 function lookup(owners,path){
  const owner={},resource={};
  loader.findResource('ptzfiles\\cat\\'+path,owner,resource,[...owners,null]);
  return resource.value===null?null:owner.value;
 }
 const sigh='rb\\sounds\\rb_sigh01.wav',disgust='bw\\sounds\\Mdisg1.WAV';
 assert.equal(lookup([lynx],sigh),blue);
 assert.equal(lookup([bobtail],disgust),bw);
 assert.equal(lookup([bobtail],sigh),null);
 assert.equal(lookup([lynx],disgust),null);
 assert.equal(lookup([lynx],'rb\\sounds\\rb_sigh01.bmp'),null);
 assert.equal(lookup([module('Desert Lynx')],sigh),null);
 for(const replaced of [blue,lynx]){
  const resolve=createNativeCatSoundFallback(breeds.map(row=>({...row,custom:row.provider.modules[0]===replaced})));
  assert.ok(!resolve([lynx,null],sigh));
 }
 voices.set(shared,'RB_SIGH01');
 assert.equal(lookup([lynx],sigh),shared);
 voices.set(lynx,'RB_SIGH01');
 assert.equal(lookup([lynx],sigh),lynx);
});
