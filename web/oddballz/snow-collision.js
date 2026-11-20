import {applyOddballzBaseResponse} from './states.js';
import {resetOddballzPopBoxHead} from './pop-box.js';
import {x87Double,x87Mul,x87Round,x87Store} from './raster.js';

const word=n=>n<<16>>16;
const roll=w=>word(w.random.next());
const lookup=(w,type)=>w.list.find(owner=>owner.type===type)??w.secondarySprites.find(owner=>owner.type===type)??w.resolveSprite(12);

// 1140:2014..2199 snapshots Snow's rectangle once. Every holder is read,
// including excluded types. An eligible type is looked up again for its rect.
export function recordOddballzSnowContacts(snow,w){
 const {left,top,right,bottom}=snow.rect,flags=snow.contacts??=new Int16Array(38);
 for(let type=0;type<38;type++){
  const owner=lookup(w,type);
  if(owner.holder!==null||type<8||type>25||type===15||type===22||(type===8&&w.cat.z===-20000)){
   flags[type]=0;continue;
  }
  const r=lookup(w,type).rect;
  flags[type]=Number(Math.max(left,r.left)<Math.min(right,r.right)&&Math.max(top,r.top)<Math.min(bottom,r.bottom));
 }
 return flags;
}

// 1130:0de8/+194 accumulates two polar velocities in Cartesian coordinates.
// Speed and angle narrow to FLOAT before trig; +188 narrows the squared
// length to FLOAT. The native implementation clears fraction.x twice.
export function addPolarVelocity(owner,speed,angle){
 const oldSpeed=x87Double(Math.fround(owner.speed)),oldAngle=Math.fround(owner.angle);
 const newSpeed=x87Double(Math.fround(speed)),newAngle=Math.fround(angle);
 const component=trig=>{
  const old=x87Store(x87Mul(oldSpeed,x87Double(trig(oldAngle))));
  return x87Store(x87Round(x87Double(old)+x87Mul(newSpeed,x87Double(trig(newAngle)))));
 };
 const x=component(Math.cos),y=component(Math.sin);
 const square=v=>x87Mul(x87Double(v),x87Double(v));
 owner.speed=Math.sqrt(x87Store(x87Round(square(x)+square(y)),24));
 owner.angle=x===0&&y===0?0:Math.atan2(y,x);
 owner.fraction.x=0;
}

// 1140:28fd (+1f4). An eyeball instead receives the fixed speed at 23c0.
function scatter(w,type,fixedSpeed){
 const owner=lookup(w,type),angle=(roll(w)%789/1000+2.3562)*(roll(w)%2===0?-1:1);
 addPolarVelocity(owner,fixedSpeed??roll(w)%30+15,angle);
}

// 1140:21a2..25b7. Each actionable case terminates the response scan.
// Cat skips the generic event150 tail and enters the same impact animation.
export function applyOddballzSnowContact(snow,w,type){
 if(type===8){
  snow.field7fc5=word(snow.field7fc5+1);
  w.event(148);w.brain.recordEvent(148,-1);
  const banks=w.cat.being.sprite.fudgers;
  for(let i=49;i<=51;i++)if(banks[i].value!==100){
   applyOddballzBaseResponse(w,[22,undefined,36+i-49,100,-1,-2,undefined]);break;
  }
  scatter(w,type);
 }else{
  if(type>=9&&type<=13){
   const food=lookup(w,type);food.field823b=Math.min(100,word(food.field823b+30));
  }else if(type===16)lookup(w,type).field7e39=1;
  else if(type===18)lookup(w,type).field7f77=1;
  else if(type===21)lookup(w,type).field7f73=1;
  else if(type===25)lookup(w,type).sprite.fudgers[1].setNow(roll(w)%80-40);
  else if(type===19){
   lookup(w,type).speed=0.1;
   const variant=roll(w)%2;
   w.resolveSprite(28).activate(w,variant);
  }else if(type===20)resetOddballzPopBoxHead(lookup(w,type),w);
  else if(type!==14&&type!==17&&type!==23&&type!==24)throw Error('Unexpected Snow contact type '+type+'.');
  if(type!==19&&type!==21)scatter(w,type,type===12||type===13?50:undefined);
  w.event(150);w.brain.recordEvent(150,-1);
 }
 snow.field7f73=0;
}
