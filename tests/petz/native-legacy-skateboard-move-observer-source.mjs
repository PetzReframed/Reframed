export function observedSource(source){
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error('Skateboard observer source drift: '+a);source=source.replace(a,b);};
 replace('if(rect.field8<left||rect.field0>bounds.field8){','const observedMove=globalThis.__skateMoveProbe?.before(actor,world,rect,screen,speed(actor));if(rect.field8<left||rect.field0>bounds.field8){');
 replace('v(actor,0x38,out,x,y);const n=rand();','v(actor,0x38,out,x,y);globalThis.__skateMoveProbe?.returned(observedMove);const n=rand();');
 replace("push(s.field3c24,s.flag3c8c?'MoveL':'MoveR');","push(s.field3c24,s.flag3c8c?'MoveL':'MoveR');globalThis.__skateMoveProbe?.completed(observedMove);");
 return source;
}
