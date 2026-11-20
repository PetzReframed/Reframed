import test from 'node:test';
import assert from 'node:assert/strict';
import {drawOddballzShelf} from '../../web/oddballz/playpen.js';
import {trayOneTextPlatform} from './oddballz-stage-pin-text.mjs';

test('legacy stage pins paint the supplied tray glyph only beside an available arrow',()=>{
 const frame={left:0,right:1,top:0,bottom:1,width:1,height:1,stride:1,pixels:Uint8Array.of(253)};
 const strip={named:()=>frame,frames:[frame]};
 const surface={width:142,height:69,pixels:new Uint8Array(142*69)};
 const options={place:{x:10,y:8},clear:253,toys:[],funnel:false,staticButtons:{entries:[],offsets:[]},
  ...trayOneTextPlatform([0,1,42,83])};
 const ink=()=>surface.pixels.reduce((out,p,i)=>{if(p){assert.equal(p,244);out.push(i);}return out;},[]);
 drawOddballzShelf(surface,strip,options);
 assert.deepEqual(ink(),[]);
 options.staticButtons.entries[10]={start:0};options.staticButtons.offsets[10]=0;
 drawOddballzShelf(surface,strip,options);
 // Source 1150:5bab paints tray 1 at shelf+(129,59). The last ink point
 // falls outside this stage; pixels beside the three visible points remain clear.
 assert.deepEqual(ink(),[67*142+139,67*142+140,68*142+141]);
 assert.throws(()=>trayOneTextPlatform([]),/glyph/);
});
