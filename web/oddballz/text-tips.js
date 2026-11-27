import {createOddballzSprite,setOddballzSpriteRect} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo,showOddballzPhysicalOwner,hideOddballzPhysicalOwner} from './physical-owner.js';
import {createOddballzSurface} from './playpen.js';

const s16=n=>n<<16>>16;

// 1140:2acb selects a font size from the signed stage width.
function textSize(width){
 width=s16(width);
 if(width<375)return 12;
 if(width>=800)return 24;
 return 12+Math.trunc((width-375)*12/425);
}

function measureStrip(owner,context){
 owner.field8087=textSize(context.stage.width);
 const height=context.measureTextHeight('foo',-owner.field8087,textFace(owner.field8087));
 if(!Number.isInteger(height)||height<0||height>32767)throw Error('Invalid TextTips font height.');
 return height+7;
}
const textFace=height=>height<=16?'MS Sans Serif':'Times New Roman';

// 1140:2e02..2f04. JNE +0 at 2eb2 falls through for both parities.
export function drawOddballzTextTips(owner,surface,{systemColorIndex,drawText}){
 if(!owner.shown)return;
 const {left,top,right,bottom}=owner.rect;
 if(left>=right||top>=bottom)return;
 const x0=Math.max(0,left),x1=Math.min(surface.width,right);
 const fill=(start,end,colour)=>{
  if(x0>=x1)return;
  for(let y=Math.max(0,start);y<Math.min(surface.height,end);y++)
   surface.pixels.fill(colour,y*surface.width+x0,y*surface.width+x1);
 };
 fill(top,top+3,systemColorIndex(0));
 fill(top+3,bottom,systemColorIndex(1));
 const background=systemColorIndex(1),foreground=systemColorIndex(8);
 const buffer=owner.tipBuffer,bytes=buffer?buffer.subarray(0,buffer.indexOf(0)):new Uint8Array(0);
 drawText(surface,bytes,{left,top:top+4,right,bottom},
  {height:-owner.field8087,face:textFace(owner.field8087),foreground,background,align:'center'});
}

// 1140:2fd6..31b3, when Cat +28 returns a holder. A selected tutorial
// entry consults +1fc's cooldown before replacing a directly requested tip.
const heldCatTutorial=new Map([
 [0x235c,[140,0x2366]],[0x2366,[280,0x2389]],[0x2389,[420,0x235a]],
 [0x235a,[560,0x235b]],[0x235b,[700,0x2368]],[0x2368,[840,0x2380]]
]);
// 1140:38bc. These requests bypass the 28-update cooldown.
const immediateTips=new Set([0x235d,0x235e,0x235f,0x2360,0x2361,0x2362,0x236a,0x236b,0x236c,
 0x236d,0x236e,0x236f,0x2370,0x2371,0x2387,0x2388,0x238a]);
function tutorialTip(owner,id){
 if((owner.field807f>>>0)>27||immediateTips.has(id)){owner.field807f=0;owner.showTip(id);}
}
export function tickOddballzHeldCatTextTips(owner){
 let next;
 if(owner.field8083===0x2380){
  next=0x235c;owner.field807f=1000;
 }else{
  const row=heldCatTutorial.get(owner.field8083);
  if(!row||(owner.field8077>>>0)<=row[0]){
   owner.field8077=(owner.field8077+1)>>>0;owner.field807f=(owner.field807f+1)>>>0;return;
  }
  next=row[1];
 }
 owner.field8083=next;
 if(next===0x2380){owner.field8077=0;return;}
 tutorialTip(owner,next);
}

// 1140:3263..38b9. Ordered entries advance at strict multiples of 210.
// Each pair contains the retail and starter program-string IDs.
const looseCatTutorial=[
 [0x2353,0x2353],[0x2397,0x2397],[0x2398,0x2398],[0x2399,0x2399],[0x2362,0x2371],
 [0x238e,0x238f],[0x235d,0x236a],[0x2390,0x2391],[0x236b,0x236b],[0x236c,0x236c],
 [0x235e,0x236d],[0x235f,0x236e],[0x2360,0x236f],[0x2361,0x2370],[0x2387,0x238a],
 [0x2366,0x2366],[0x235a,0x235a],[0x235b,0x235b],[0x2368,0x2368]
];

// 1118:22bc uses the row's position and fixed prefix width, independent
// of its spelling. 1098:0000 keeps LF, skips CR after each consumed byte.
function selectedEggTip(owner,world,selector){
 const target=owner.tipBuffer??=new Uint8Array(256);
 target[0]=0;
 const {eggTray,eggSlot}=world.shell;
 if(eggTray>=0&&eggSlot>=0){
  const egg=world.scene.eggs.find(e=>e.tray===eggTray&&e.slot===eggSlot+1);
  const bytes=egg&&world.scene.eggTipTables?.get(egg.code);
  if(bytes){
   let pos=0;
   const row=new Uint8Array(256);
   for(let n=0;n<=selector+1;n++){
    let length=0;const limit=Math.min(pos+256,bytes.length);
    while(pos<limit&&bytes[pos]){
     const byte=bytes[pos++];row[length++]=byte;
     if(bytes[pos]===13)pos++;
     if(byte===10)break;
    }
    if(n===selector+1){
     const start=selector<10?8:9;
     while(length>start&&(row[length-1]===32||(row[length-1]>=9&&row[length-1]<=13)))length--;
     const text=row.subarray(start,length);target.set(text);target[text.length]=0;
    }
   }
  }
 }
 owner.field7f75=4;
}

function tickLooseCatTextTips(owner,world){
 const before=owner.field8077>>>0;
 if(before<561){
  if(before===140||before===350)owner.showEggTip(world,(before===140?2:4)+(world.retail?0:1));
  owner.field8077=(before+1)>>>0;owner.field807f=(owner.field807f+1)>>>0;return;
 }
 const index=looseCatTutorial.findIndex(pair=>pair.includes(owner.field8085));
 if(owner.field8085===0x2380||(index>=0&&(owner.field807b>>>0)>(index+1)*210)){
  const row=looseCatTutorial[index+1];
  if(row){owner.field8085=row[world.retail?0:1];tutorialTip(owner,owner.field8085);}
  else{owner.field8085=0x2380;owner.field807b=0;}
  return;
 }
 owner.field807b=(owner.field807b+1)>>>0;owner.field807f=(owner.field807f+1)>>>0;
}

// Port addition: the shared tutorial follows the first creature out, else the first unit.
function tutorialUnit(world){
 const units=world.allUnits;
 return units?.length>1?units.find(unit=>unit.cat.holder===null)??units[0]:world;
}

// 1140:2c7e..2e01, after +200. The four updates request repaints; the
// text buffer is still displayed after the fourth. A browser repainting
// the entire stage can omit the native dirty-region notification.
export function finishOddballzTextTipsUpdate(owner,context,invalidate){
 if(owner.shown!==s16(owner.field7f73)){
  if(owner.field7f73)showOddballzPhysicalOwner(owner);
  else hideOddballzPhysicalOwner(owner);
 }
 const {width,height}=context.stage,stripHeight=measureStrip(owner,context);
 const rect={left:0,top:s16(height-stripHeight),right:s16(width),bottom:s16(height)};
 const previous=owner.rect;
 const publish=()=>{
  setOddballzSpriteRect(owner,rect,context.stage);
  invalidate?.(rect);
 };
 if(previous.left!==rect.left||previous.top!==rect.top||previous.right!==rect.right||previous.bottom!==rect.bottom){
  owner.fieldab=createOddballzSurface(width,stripHeight);owner.fielda7=1;
  publish();
 }
 if(s16(owner.field7f75)>0){publish();owner.field7f75=s16(owner.field7f75-1);}
}

// 1140:29dc/2b81. The text buffer at +7f77 is first written by LoadString.
export function createOddballzTextTips(resources,context){
 const owner=createOddballzSprite(30);
 owner.field7f73=0;owner.field7f75=0;owner.field8077=0;owner.field8083=0x2380;
 owner.field807b=0;owner.field8085=0x2380;owner.field807f=1000;owner.field8087=0;
 // +1f4 (1140:2f2e) reads the selected egg's STB only while tips are enabled.
 owner.showEggTip=(world,selector)=>{
  if(s16(owner.field7f73)!==0)selectedEggTip(owner,world,selector);
 };
 owner.beginEggTutorial=world=>{
  if(tutorialUnit(world).cat!==world.cat)return;
  owner.showEggTip(world,world.retail?0:1);
  owner.field8077=0;
 };
 owner.showTip=id=>{
  // 1140:2f6d. The disabled branch does not consult the resource module.
  if(s16(owner.field7f73)===0)return;
  const value=resources.tipStrings.get(id&0xffff);
  if(!value)throw Error('Missing TextTips string resource '+(id&0xffff)+'.');
  owner.tipBuffer??=new Uint8Array(256);
  owner.tipBuffer.set(value);owner.tipBuffer[value.length]=0;
  owner.field7f75=4;
 };
 owner.tick=(world,invalidate)=>{
  if(s16(owner.field7f73)!==0){
   const unit=tutorialUnit(world);
   if(unit.cat.holder!==null)tickOddballzHeldCatTextTips(owner);
   else tickLooseCatTextTips(owner,unit);
  }
  finishOddballzTextTipsUpdate(owner,context,invalidate);
 };
 initializeOddballzNamedPhysicalOwner(owner,30,'Text',context.soundContext?resources:null,context);
 owner.fieldaf=1;
 // +54 allocates an 8-bit offscreen at the local origin for the bottom strip.
 owner.fieldab=createOddballzSurface(context.stage.width,measureStrip(owner,context));
 owner.fielda7=1;
 putOddballzPhysicalInLimbo(owner,1,context);
 return owner;
}
