import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {nativeSurpriseTables,NATIVE_SURPRISE_KINDS} from '../../web/petz/native-surprise.js';

// Every root table each Family toy module builds (the toy, its EXE-parent base, the treat it
// dispenses; Surprise its present, lid, Bubble Maker and bubble), with root slot 0x27c read from
// the original module: the AlpoSprite::GetSpeed 420b50 import (jmp [IAT], ordinal 4905) or an own
// `fld qword [k]; ret` and its constant. Modules not installed under PETZ_GAME_DIR (Petz 3/4) have no pin here.
export const GAME=process.env.PETZ_GAME_DIR??'';
export function originalGetSpeed(row,rva){
 if(!GAME)return null;
 const path=`${GAME}/Resource/${row.container}`;if(!existsSync(path))return null;const b=readFileSync(path);assert.equal(createHash('sha256').update(b).digest('hex'),row.sha256);
 const pe=b.readUInt32LE(0x3c),base=b.readUInt32LE(pe+0x34),sections=pe+0x18+b.readUInt16LE(pe+0x14),at=r=>{for(let i=0;i<b.readUInt16LE(pe+6);i++){const s=sections+i*40,va=b.readUInt32LE(s+12);if(r>=va&&r<va+b.readUInt32LE(s+16))return r-va+b.readUInt32LE(s+20);}throw Error(`rva 0x${r.toString(16)}`);};
 const code=at(b.readUInt32LE(at(rva+0x27c))-base);
 if(b[code]===0xff&&b[code+1]===0x25){assert.equal(b.readUInt32LE(at(b.readUInt32LE(code+2)-base)),0x80000000+4905);return 'inherited';}
 assert.deepEqual([b[code],b[code+1],b[code+6]],[0xdd,0x05,0xc3]);return b.readDoubleLE(at(b.readUInt32LE(code+2)-base));
}
export function familyToyRoots(row){
 const module={container:row.container,sha256:row.sha256};if(row.container==='Toyz/Surprise.toy')return NATIVE_SURPRISE_KINDS.map(kind=>nativeSurpriseTables(module)[kind].root);
 const outer=nativeFamilyRoomToyTables(module);let treat=null;try{treat=nativeFamilyRoomToyTables(module,true);}catch(error){assert.match(error.message,/verified original module/);}
 return [outer.root,outer.base?.root,treat?.root].filter(Boolean);
}
export const familyToyRows=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.filter(x=>!x.container.includes('Picture Frame'));

// The butterfly, Red Toy Car and bubble have constant-speed overrides in their module tables.
export const constantToySpeeds=new Map([
 ['Toyz/Flowers.toy:5580',1],
 ['Toyz/Red Toy Car.toy:54f8',10],
 ['Toyz/Surprise.toy:4598',1],
]);
export function expectedToySpeed(row,rva){
 return constantToySpeeds.get(row.container+':'+rva.toString(16))??'inherited';
}
