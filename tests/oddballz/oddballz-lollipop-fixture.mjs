import assert from 'node:assert/strict';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSoundSharedState} from '../../web/oddballz/sound-queue.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

export function lollipopFixture(retail){
 const shelf=createOddballzSprite(1),limbo=createOddballzSprite(4),events=[];
 const context={retail,shelf,stageRoot:'STAGE',stage:{width:640,height:480},
  resolveSprite(type){events.push(['resolve',type]);return type===1?shelf:limbo;},
  random:{next(){events.push('rand');return 37;}},
  soundContext:{shared:createOddballzSoundSharedState(),readTicks:()=>assert.fail('sound clock'),play:()=>assert.fail('playback'),onOverflow:()=>assert.fail('overflow')}};
 const model=emptyOddballzLnzModel();model.scale=113;model.ballScale=79;
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const label=new TextEncoder().encode(ODDBALLZ_SCRIPT_TEXT),pool=[4,OP.startPos,0,OP.endPos];
 const scripts=new Uint8Array(label.length+1+8+16+4+2*pool.length),v=new DataView(scripts.buffer);
 scripts.set(label);let at=label.length+1;
 for(const word of [2,1,0,1,1,1,1,0,0,0]){v.setInt16(at,word,true);at+=2;}
 at+=4;v.setUint32(at,pool.length,true);at+=4;for(const word of pool){v.setInt16(at,word,true);at+=2;}
 const resources={defaultSounds:new TextEncoder().encode('Sounds root path=Sounds\nfirst.wav\n\n'),
  lollipop:{model,header,animations:()=>assert.fail('setup requested a pose'),scripts}};
 return {shelf,limbo,context,resources,events};
}
