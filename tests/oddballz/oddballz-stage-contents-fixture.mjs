import {existsSync,readFileSync} from 'node:fs';
import {readFoodResources} from './oddballz-food-stage-fixture.mjs';
import {readOddballzFilmstrip,readOddballzFrameTable} from '../../web/oddballz/art.js';
import {readOddballzBallzHeader} from '../../web/oddballz/ballz.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';

const read=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
function geometry(module,stem){
 const frames=readOddballzFrameTable(read('common/'+module+'/filmstrips/'+stem+'.json'));
 return {frames,named(name){const frame=frames.find(row=>row.name===name);
  if(!frame)throw Error('Unknown '+stem+' frame '+name);return frame;}};
}
function baseStrip(stem,flatSample){
 const flh=read('common/base/filmstrips/'+stem+'.json');
 const raw=new URL('../../local/oddballz/named/ODDZREZ.DLL/FLM/'+stem+'.flm',import.meta.url);
 const length=Math.max(...readOddballzFrameTable(flh).map(frame=>frame.offset+frame.stride*frame.height));
 return readOddballzFilmstrip(flh,existsSync(raw)?readFileSync(raw):new Uint8Array(length).fill(flatSample));
}
export function addTransformerFilmstrips(resources){
 for(const [name,pixel] of [['RGun',77],['RBul',78]])
  resources.shelf.filmstrips.set('\\art\\flmstrps\\'+name+'.flm',baseStrip(name.toUpperCase(),pixel));
}
// Original frame rectangles, models and scripts, with flat texture samples from the Food fixture.
export function readOddballzStageContentsFixture(){
 const food=readFoodResources(),filmstrips=new Map();
 for(const [module,names] of [['base',['RGun','View','Mole']],['retail',['Ball','Food','Magn','Jack','Wind','Fire','Drop']]]){
  for(const name of names)filmstrips.set('\\art\\flmstrps\\'+name+'.flm',geometry(module,name.toUpperCase()));
 }
 filmstrips.set('\\art\\flmstrps\\Qurk.flm',baseStrip('QURK',79));
 function retailModel(stem){
  const modelBytes=read('common/retail/lnz/'+stem+'.lnz'),padded=new Uint8Array(Math.ceil(modelBytes.length/512)*512);
  padded.set(modelBytes);
  return {model:readOddballzLnzModel(padded),header:readOddballzBallzHeader(read('common/retail/animations/'+stem+'.bhd')),
   scripts:read('common/retail/scripts/'+stem+'.json'),animations:n=>read('common/retail/animations/'+stem+n+'.bdt')};
 }
 const lollipop=retailModel('LOLP'),snow=retailModel('SNOW');
 const snowHair=new Uint8Array(128*64).fill(15);
 snow.textures=n=>{
  if(snow.model.textureList[n]?.name.toLowerCase()!=='\\art\\textures\\hair10.bmp')throw Error('Unknown Snow fixture material '+n);
  return snowHair;
 };
 // The seven RT_STRING blocks 564..570 are the program's TextTips range.
 const strings=JSON.parse(read('program/strings.json')),tipStrings=new Map();
 for(let id=(564-1)*16;id<570*16;id++){
  const value=strings[id]??'';
  tipStrings.set(id,typeof value==='string'?Buffer.from(value,'latin1'):Buffer.from(value.hex,'hex'));
 }
 const soundContext={shared:createOddballzSoundSharedState(),readTicks:()=>0,
  play(){throw Error('Unexpected fixture sound playback');},onOverflow(){throw Error('Fixture sound overflow');},stopBackend(){}};
 return {strip:geometry('base','SHLF'),resources:{shelf:{defaultSounds:food.defaultSounds,filmstrips,lollipop,snow},food,tipStrings},
  platform:{soundContext,measureTextHeight:()=>19}};
}
