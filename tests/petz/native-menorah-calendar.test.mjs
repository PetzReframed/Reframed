import test from 'node:test';
import assert from 'node:assert/strict';
import {menorahHolidayNight,createMenorahCalendarLighting} from '../../web/petz/native-menorah-calendar.js';
import {drawNativeAlpoSprite} from '../../web/petz/native-toy-drawing.js';
import {registerNativeExeFamilyRoomToy} from '../../web/petz/native-family-room-toy-construction.js';

test('Hanukkah follows the Hebrew calendar across short and long Kislev years',()=>{
 for(const [year,month,day] of [[2025,11,14],[2026,11,4],[2027,11,24],[2028,11,12]]){
  assert.equal(menorahHolidayNight(new Date(year,month,day,17,59)),0);
  for(let night=1;night<=8;night++){
   assert.equal(menorahHolidayNight(new Date(year,month,day+night-1,18)),night);
   assert.equal(menorahHolidayNight(new Date(year,month,day+night,12)),night);
  }
  assert.equal(menorahHolidayNight(new Date(year,month,day+8,18)),0);
 }
 assert.equal(menorahHolidayNight(new Date(2026,5,1,18)),0);
});

function fixture(index=17){
 const width=83,height=86,header=new Uint8Array(24),d=new DataView(header.buffer);
 d.setInt16(0,87,true);d.setInt16(2,17,true);d.setUint16(8,height,true);d.setUint16(10,width,true);d.setUint32(20,1,true);
 const stream=[0,0,0,0];
 for(let y=0;y<height;y++)stream.push(width,...Array.from({length:width},()=>y<2?y===0?251:161:100));
 const pixels=Uint8Array.from(stream);new DataView(pixels.buffer).setUint32(0,pixels.length,true);
 const sprite={field8:pixels,field14:index,field18:header,field1c:1};
 return{fieldc:1,field112:index,field148:{field84:[sprite],field88:1}};
}
function pixels(film){
 const data=film.field148.field84[0].field8,out=[];
 for(let p=4;p<data.length;){const control=data[p++],count=(control&127)||128;if(control&128)out.push(...Array(count).fill(null));else{out.push(...data.subarray(p,p+count));p+=count;}}
 return out;
}

test('only the nightly flames and shamash remain, with body pixels and crop preserved',()=>{
 let time=new Date(2026,11,4,18).getTime();const light=createMenorahCalendarLighting(()=>time),film=fixture();
 const first=light(film,17),shown=pixels(first);
 assert.equal(shown[94-87],null);
 assert.equal(shown[127-87],251);
 assert.equal(shown[160-87],251);
 assert.deepEqual(shown.slice(166),pixels(film).slice(166));
 assert.deepEqual(first.field148.field84[0].field18,film.field148.field84[0].field18);
 assert.equal(light(film,17),first);
 time=new Date(2026,11,5,18).getTime();const second=light(film,17);
 assert.notEqual(second,first);assert.equal(pixels(second)[152-87],251);
 time=new Date(2026,11,11,18).getTime();assert.equal(light(film,17),film);
 time=new Date(2026,11,12,18).getTime();assert.ok(pixels(light(film,17)).slice(0,166).every(value=>value===null));
 assert.equal(pixels(film)[0],251);
});

test('the Menorah draw path uses the world clock and leaves other toys untouched',()=>{
 const tables={root:{},host:{},member:{}};registerNativeExeFamilyRoomToy(tables,'menorah');
 const film=fixture(),actor={execution:{field0:tables.root,field3c24:film}};
 let drawn;const world={getNativeMenorahTime:()=>new Date(2026,5,1,12).getTime(),drawNativeBitmap:view=>{drawn=view;}};
 const rect={field0:0,field4:0,field8:83,fieldc:86};
 drawNativeAlpoSprite(world,actor,rect,rect,{});
 assert.ok(pixels(drawn).slice(0,166).every(value=>value===null));
 actor.execution.field0={};drawNativeAlpoSprite(world,actor,rect,rect,{});
 assert.equal(drawn,film);
});
