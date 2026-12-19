import {createNativeApplicationNotice} from './native-application-notice.js';

import {NATIVE_TOY_COLOR_COUNT,packToyPaint,paintIndexRgb,toyPaintIndex,toyPaintRgb} from './toy-paint-color.js';
export {NATIVE_TOY_COLOR_COUNT};

// Keep the full color with the target of this popup. WM_COMMAND still uses
// one of the existing 18 commands, including when a modal picker returns.
const choices=new WeakMap();
export function currentToyPaintRgb(world){
 const target=world.getShlGlobals().field510;
 return toyPaintRgb(world,choices.get(target)?.current??target?.execution?.field3c7c??7);
}
export function toyPaintPreview(world,rgb){
 return paintIndexRgb(world,toyPaintIndex(world,packToyPaint(rgb)));
}
export function customToyPaint(world,rgb){
 const target=world.getShlGlobals().field510,color=packToyPaint(rgb);
 const command=99+Math.trunc(toyPaintIndex(world,color)/10);
 choices.set(target,{command,color});
 return command;
}
export function takeToyPaint(actor,command){
 const choice=choices.get(actor);
 choices.delete(actor);
 return choice?.command===command?choice.color:command-100;
}

// Reuses the Paint Can's 76-byte click frame and application notice 9.
export function openNativeToyColorMenu(world,actor,dispatch,h,raw,views,current=actor.execution.field3c7c){
 const v=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 h.writePointer(raw,0,actor);
 const owner=world.getShlGlobals(),old=owner.field75c;if(old!==null&&old!==0)world.destroyMenu(old);const menu=world.createPopupMenu();owner.field75c=menu;
 const row=h.bytes(raw,32,44),d=new DataView(row.buffer,row.byteOffset,row.length);row.fill(0);
 for(let i=0;i<NATIVE_TOY_COLOR_COUNT;i++){for(const[o,n]of[[0,44],[4,0x13],[8,0x100],[12,0],[16,100+i],[20,0],[24,0],[28,0],[32,0],[36,0],[40,0]])d.setUint32(o,n,true);world.insertMenuItemA(menu,i,1,row);}
 const target=h.readPointer(raw,0),point=views.record(4,8);choices.set(target,{current});point.field0=(v(target,0x28).field8-3)|0;const bottomRect=v(target,0x28),topRect=v(target,0x28);point.field4=Math.trunc(((bottomRect.fieldc+topRect.field4)|0)/2);
 world.clientToScreen(world.getShlGlobals().field540,h.bytes(raw,4,8));const x=point.field0,y=point.field4;views.record(12,4).field0=9;const position=world.getShlGlobals();position.field504=x;position.field508=y;world.getShlGlobals().flag50c=0;world.getShlGlobals().field510=target;h.writePointer(raw,16,world.getShlGlobals().field75c);
 return world.queueNativeAreaNotice===undefined?createNativeApplicationNotice(world).queue(world.global6587e0,h.bytes(raw,12,20)):world.queueNativeAreaNotice(world.global6587e0,h.bytes(raw,12,20));
}
