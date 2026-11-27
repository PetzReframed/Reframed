//FoodSprite1108:0178/0719. Construction is separate from world11a0's
//later secondary-state1 start and periodic 11bb dispatch.
import {createOddballzSprite,moveOddballzSprite,updateOddballzSprite,oddballzEggOut,oddballzFunnelX,oddballzNearFunnel,openOddballzFunnel} from './egg.js';
import {setOddballzPhysicalHolder as holder,hideOddballzPhysicalOwner as hide,showOddballzPhysicalOwner as show,dirtyOddballzPhysicalOwner,playOddballzPhysicalSound} from './physical-owner.js';
import {applyOddballzBaseEffect,createOddballzStateMachine,setOddballzState,setOddballzGlobal,tickOddballzState,resetNullLook,queueOddballzEvent,targetPositionClass} from './states.js';
import {createOddballzBallz,resetOddballzPaint,oddballzAngleOf,oddballzWrapAngle,ODDBALLZ_COS,ODDBALLZ_SIN} from './ballz.js';
import {createOddballzMode1Owner,oddballzCreatureBallPoint} from './creature.js';
import {readOddballzScripts,loadOddballzScripts,stepOddballzScript,clearOddballzScript,playOddballzAction,oddballzLayerZeroHasFrame,playOddballzLayeredAction,pushOddballzScript,transitionOddballzScript,createOddballzThrowMotion,ODDBALLZ_OPCODES as OP} from './script.js';
import {createOddballzFoodSliderBank,initializeOddballzFoodSettings} from './food-settings.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {oddballzPressed} from './input.js';
import {x87Int,x87Double,x87Div,x87Round,x87Store} from './raster.js';
import {nearestOddballzToyContact,oddballzCreatureFor,tellOddballzCreatures} from './units.js';
const s16=value=>value<<16>>16,fail=message=>{throw Error(message);};
const contexts=new WeakMap();
// The global Cat a Food owner reads (DAT_11d8_82d8): the creature it concerns (units.js).
const catOf=(owner,world)=>oddballzCreatureFor(world,owner).cat;
function randomWord(context){
 const random=context?.random;
 if(typeof random?.next!=='function')fail('Food construction requires its live random source.');
 const value=random.next();if(!Number.isInteger(value))fail('Food random must return a synchronous integer.');
 return s16(value);
}
function resolve(context,type){
 if(typeof context?.resolveSprite!=='function')fail(`Food requires the actual type${type} owner.`);
 const owner=context.resolveSprite(type);
 if(!owner||typeof owner!=='object'||owner.type!==type)fail(`Food requires the actual type${type} owner.`);
 return owner;
}
// Port addition (units.js): with several creatures the Cat (type 8) a Food owner looks up is the creature it
// concerns, and the egg (type 14) that creature's; the stage's lookup would answer the first unit's.
function spriteOf(owner,context,world,type){
 if((type===8||type===14)&&world?.units?.length>1){const unit=oddballzCreatureFor(world,owner);return type===8?unit.cat:unit.egg;}
 return resolve(context,type);
}
function names(value,count){
 if(!Array.isArray(value)||value.length!==count||value.some(name=>typeof name!=='string'))fail(`Food requires the actual ${count} state names.`);
 return value.slice();
}

export function createOddballzFoodOwner(type,resources,context){
 if(!Number.isInteger(type)||type<9||type>13)fail('Food construction supports the native types9 through13.');
 //0178 initializes only these fields. In particular8235/8237, primary
 //counter8245 and request trailing bytes are not manufactured here.
 const owner=createOddballzSprite(type);
 owner.sm=createOddballzStateMachine();
 owner.sliders=createOddballzFoodSliderBank(context?.readTicks);
 owner.soundRequest={loop:0,pan:0,pitch:100,volume:100,id:0,filenameFlag:0};
 owner.behavior=null;owner.field8121=null;owner.model=null;owner.takeable=0;
 owner.friction=.65;owner.spread=0;
 owner.field7f45=x87Store(x87Round(x87Div(x87Int(randomWord(context)%5),x87Int(10))+x87Double(.7)));
 owner.field7f71=0;owner.field823b=0;owner.field8259=0;owner.field825b=0;owner.field825d=0;owner.field825f=0;
 //0719 allocates/reads a separate LNZ for every owner. The decoded bundle
 //is reusable input; paint and material realization mutate only this copy.
 owner.field65=1;owner.field67=1;
 const resource=resources?.foods?.get(type)??fail(`Food resources have no type${type}.`);
 if(resource.type!==type||!resource.model)fail('Food requires its own decoded model resource.');
 const model=structuredClone(resource.model);owner.model=model;
 owner.field7f71=type===9?7:type===10?11:type===11?5:0;
 const header=resources.header,ballz=createOddballzBallz(header,model);
 const scene={textures(index){
  //The loader resolves immutable pictures by its parsed texture-list index.
  //Indices/flags/paint are live owners; replacing a filename needs a resource
  //resolver with that new name, not silent reuse of the original image.
  if(model.textureList[index]?.name!==resource.model.textureList[index]?.name)fail('Food texture filename replacement requires a matching decoded resource.');
  return resource.textures(index);
 }};
 createOddballzMode1Owner({physicalOwner:owner,model,ballz,header,animations:resources.animations,
  random:context.random,stage:context.stage,scene,soundContext:context.soundContext});
 owner.body.resolveSprite=type=>resolve(context,type);
 const library=readOddballzScripts(resource.scripts);
 loadOddballzScripts(owner.sprite,library,owner.body);owner.library=library;
 owner.sprite.throwDeceleration=3;
 initializeOddballzFoodSettings(owner.sliders,{model,get sounds(){return resource.sounds;}},owner.sound,context);
 //Secondary0023 owns its food pointer and seven names before the early
 //controller setup. Primary names are loaded only after the geometry query.
 owner.behavior=createOddballzStateMachine();owner.behavior.owner=owner;
 owner.behavior.names=names(resources.behaviorStateNames,7);
 const banks=owner.sprite.fudgers;
 banks[1].configure(5000,3,90,0);banks[2].configure(5000,3,90,0);
 banks[1].setLimits(-40,40);banks[2].setLimits(-50,50);banks[1].configure(3000,3,90,0);
 banks[18].setNow(model.scale);banks[17].setNow(model.ballScale);
 holder(owner,resolve(context,3),context);hide(owner);
 //The existing physical stage is zero-origin. Native sums and halves are
 //WORD operations; +58 uses the drawn state, not working pending scales.
 const stage=context.stage,point={x:s16(Math.trunc(s16(stage.width)/2)),y:s16(Math.trunc(s16(stage.height)/2)-70)},rect={};
 owner.body.rectangleAtPoint(owner.drawn,point,rect);owner.body.publishRectangle(rect);
 owner.sm.names=names(resources.stateNames,13);
 banks[1].setLimits(-40,40);banks[2].setLimits(-50,50);banks[1].configure(3000,3,90,0);
 banks[0].setRate(5000);owner.field8235=0;owner.field8237=0;
 contexts.set(owner,context);
 return owner;
}

// 11a0:260d..29cb runs 0719 then 1080:1647(owner,null) for each food in turn.
export function registerOddballzFoodOwners(list,resources,context){
 for(let type=9;type<=13;type++){
  const owner=createOddballzFoodOwner(type,resources,context);
  list.unshift(owner);
  dirtyOddballzPhysicalOwner(owner);
 }
}

// 1090:1e8b signs each coordinate difference before the square root and WORD return.
function foodDistance(a,b){
 const dx=s16(a.x-b.x),dy=s16(a.y-b.y);
 return s16(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
}
// 1100:244a resolves the stage Cat for its point. Age, state and the saved
// dimensions are read from the global Cat only on the low-slider, nearby branch.
function catBlocksFoodTarget(owner,context,world){
 const distance=foodDistance(spriteOf(owner,context,world,8).middle,owner.middle);
 if(owner.type===12||owner.type===13)return false;
 const slider=owner.sliders[1];
 if(slider.value<50){
  if(distance>100)return false;
  const cat=catOf(owner,world),age=cat.sliders?.[14]?.value??fail('Food eligibility requires Cat age slider14.');
  if(age<30||cat.gs.state===9)return false;
  const size=cat.baseSize??fail('Food eligibility requires the captured Cat size.');
  if((size.width<100&&size.height<100)||cat.gs.state===8)return false;
 }
 if(slider.value<50)slider.setValue(randomWord(context)%50+50);
 return true;
}
// 1100:2379 checks +917b before resolving the Cursor. 1090:20ac
// interpolates between 100 and 150 using food slider 1 as a percentage.
function nearFoodTarget(owner,context,world,type){
 if(type===5){
  const flag=catOf(owner,world).field917b??fail('Food Cursor proximity requires Cat field917b.');
  if(flag!==0)return false;
 }
 const distance=foodDistance(spriteOf(owner,context,world,type).middle,owner.middle);
 return distance<100+Math.trunc(owner.sliders[1].value/2);
}
// 1100:2d41 picks the hidden owner's anchor. 2be3 tests the shell and Shelf
// after the move and slider increment. Both shell reads are short-circuited.
function foodAnchorType(owner,world){
 let type;
 if(owner.type===12||owner.type===13){
  const state=catOf(owner,world)?.sm?.state??fail('Food eye target requires the global Cat state.');
  type=state===0x54?14:8;
 }else{
  if(world.screenSaver===undefined)fail('Food target requires the screen-saver mode.');
  if(world.screenSaver)fail('Food screen-saver target requires the native type6 move.');
  type=15;
 }
 return type;
}
function moveToFoodAnchor(owner,context,world){
 const point=spriteOf(owner,context,world,foodAnchorType(owner,world)).middle;
 moveOddballzSprite(owner,point.x,point.y,context.stage);
}
function foodShelfAvailable(context,world){
 const shell=world.shell;
 if(shell.field438===undefined)fail('Food availability requires shell field438.');
 let available=true;
 if(shell.field438===0){
  if(shell.field436===undefined)fail('Food availability requires shell field436.');
  available=shell.field436===0;
 }
 if(available){
  const flag=resolve(context,1).field7f73;
  if(flag===undefined)fail('Food availability requires the Shelf field7f73.');
  available=flag!==0;
 }
 return available;
}
function hiddenTarget(owner,context,world){
 moveToFoodAnchor(owner,context,world);
 owner.sliders[0].add(5);
 if(!foodShelfAvailable(context,world)){
  if(world.screenSaver===undefined)fail('Food availability requires the screen-saver mode.');
  if(!world.screenSaver)return;
 }
 const toy=resolve(context,24).middle;
 if(foodDistance(toy,owner.middle)<100){
  if(isStageTarget(context,24)){
   owner.sliders[1].subtract(10);owner.sliders[2].subtract(5);
  }
 }
 if(randomWord(context)%101<100-owner.sliders[2].value)owner.field8239=24;
 else if(randomWord(context)%101<owner.sliders[3].value)owner.field8239=chooseFoodTarget(owner,context,world);
 else owner.field8239=0;
 if(!owner.field8239||catBlocksFoodTarget(owner,context,world))return;
 resolve(context,1); // 03ff..041c looks up the Shelf before asking for its first egg out.
 if(oddballzEggOut(world.crate)&&randomWord(context)%101<99)return;
 if(nearFoodTarget(owner,context,world,8)||nearFoodTarget(owner,context,world,5))return;
 if(owner.type>11||randomWord(context)%101>=owner.sliders[0].value)return;
 for(const type of [9,10,11])if(resolve(context,type).sm.state===2)return;
 if(owner.sliders[1].value>=50||randomWord(context)%101>=100-owner.sliders[1].value)return;
 setPrimary(owner,context,2,world);
 return true;
}
function hidden(owner,context,enter,leave,world){
 if(enter){
  owner.field8245=0;owner.field823b=0;owner.field823d=0;owner.field825b=0;
  owner.sound.clear();owner.sound.stop();
  holder(owner,resolve(context,3),context);hide(owner);
  resetOddballzPaint(owner.ballz,owner.model,owner.scene);
 }
 if(leave){owner.field8259=0;return;}
 if(owner.field8245>=20){
  owner.field8245=0;
  if(hiddenTarget(owner,context,world))return;
 }else owner.field8245=s16(owner.field8245+1);
 stepOddballzScript(owner.sprite,owner.body);owner.field8259=1;
}
// 1100:0601 queues the emerge and idle actions before the first ordinary
// update. Each update follows the live anchor even while the actions play.
function presented(owner,context,enter,leave,world){
 const {sprite,body}=owner;
 if(enter){
  clearOddballzScript(sprite,2,body);sprite.quiet=1;
  const [rotation,roll,tilt]=sprite.fudgers;
  rotation.setDrift(0);rotation.disableAim();rotation.setNow(0);tilt.setNow(0);roll.setNow(0);
  owner.field8245=0;owner.field8247=20;owner.field8243=0;owner.z=-1000;
  moveToFoodAnchor(owner,context,world);show(owner);holder(owner,null,context);
  playOddballzAction(sprite,23,-1,body);playOddballzAction(sprite,22,-1,body);
  owner.field8235=0;catOf(owner,world).field917f=0;
 }
 if(leave){owner.z=0;resetNullLook(sprite,body);return;}
 const result=stepOddballzScript(sprite,body);
 moveToFoodAnchor(owner,context,world);
 if(!foodShelfAvailable(context,world)){
  hide(owner);clearOddballzScript(sprite,2,body);setPrimary(owner,context,1,world);return;
 }
 if(owner.field8245>=owner.field8247){
  if(presentedTimer(owner,context,world))return;
 }else owner.field8245=s16(owner.field8245+1);
 if(result&1){owner.field8243=1;playOddballzAction(sprite,22,-1,body);stepOddballzScript(sprite,body);}
}
// 1100:08f7 checks Cat eligibility and proximity before the Cursor. Only a
// near Cursor asks whether Slime Food is held. Both transition paths return
// before the idle script can restart on this tick.
function presentedTimer(owner,context,world){
 if(catBlocksFoodTarget(owner,context,world)||nearFoodTarget(owner,context,world,8)||
    nearFoodTarget(owner,context,world,5)&&!slimeFoodHeld(context)){
  clearOddballzScript(owner.sprite,1,owner.body);setPrimary(owner,context,12,world);return true;
 }
 if(randomWord(context)%101<80&&owner.field8243!==0){
  if(owner.type>=9&&owner.type<=11)queueOddballzEvent(catOf(owner,world),22+(owner.type-9)*5);
  clearOddballzScript(owner.sprite,1,owner.body);setSecondary(owner,context,2,world);return true;
 }
 owner.field8245=0;owner.field8247=randomWord(context)%(owner.sliders[1].value+10);
 if(randomWord(context)%101<owner.sliders[3].value&&!oddballzLayerZeroHasFrame(owner.sprite))
  playOddballzLayeredAction(owner.sprite,21,-1,1,0,owner.body);
 return false;
}
function slimeFoodHeld(context){
 return resolve(context,24).field5b!==0&&resolve(context,24).held!==0;
}
function isStageTarget(context,type){
 return resolve(context,type).holder===null||resolve(context,type).holder!==resolve(context,1)&&resolve(context,type).holder!==resolve(context,3);
}
// 1100:29a8 samples with replacement, ten tries. A free toy must also have
// its stored point inside the inclusive stage rectangle. Cat uses its state.
const foodTargetRolls=[16,17,18,20,22,23,25,19,19,19,19,21,21,21,24,24,24,24];
function chooseFoodTarget(owner,context,world){
 for(let attempt=0;attempt<10;attempt++){
  const type=foodTargetRolls[randomWord(context)%20]??8;
  if(type===8){if(catOf(owner,world).sm.state!==0x54)return owner.type>11?1:8;}
  else if(isStageTarget(context,type)){
   const p=resolve(context,type).middle;
   if(p.x>=0&&p.x<=s16(context.stage.width)&&p.y>=0&&p.y<=s16(context.stage.height))return type;
  }
 }
 return 5;
}
// 1100:25d7 -> 1090:1e04. Each contribution is independently scaled in
// the original 256-unit sin/cos tables and truncated before accumulation.
function addFoodDirection(vector,owner,target,weight,sign){
 const dx=s16(sign*(target.x-owner.middle.x)),dy=s16(sign*(target.y-owner.middle.y));
 if(dx===0&&dy===0)return;
 const i=oddballzAngleOf(dy,dx)+128;
 vector.x=s16(vector.x+Math.trunc(ODDBALLZ_COS[i]*weight/256));
 vector.y=s16(vector.y+Math.trunc(ODDBALLZ_SIN[i]*weight/256));
}
function walking(owner,context,enter,leave,world){
 let facing=owner.state[9];
 if(enter)owner.field8245=0;
 if(leave)return;
 const done=stepOddballzScript(owner.sprite,owner.body)&1;
 let target=owner.field8239;
 if(target===7){
  // 1100:116a. Both eyes publish their own destination into Utility 7.
  const p=foodAnchorType(owner,world)===14?spriteOf(owner,context,world,14).middle:
   oddballzCreatureBallPoint(catOf(owner,world).being,owner.type===12?14:15);
  moveOddballzSprite(resolve(context,7),p.x,p.y,context.stage);
 }
 const towardAnchor=target===6||target===15;
 const attraction=target===7?100:towardAnchor?owner.sliders[1].value:target===24?100-owner.sliders[2].value:owner.sliders[3].value;
 const action=randomWord(context)%101<owner.field823b?7:towardAnchor||target===7?30:1;
 const fear=owner.sliders[1].value,vector={x:0,y:0},nearCat=nearFoodTarget(owner,context,world,8);
 if(nearCat)addFoodDirection(vector,owner,spriteOf(owner,context,world,8).middle,2*fear,-1);
 if(!nearCat||randomWord(context)%101<100-owner.sliders[1].value)
  addFoodDirection(vector,owner,spriteOf(owner,context,world,target).middle,attraction,1);
 if(vector.x||vector.y)facing=oddballzWrapAngle(oddballzAngleOf(vector.y,vector.x)-64);
 owner.sprite.fudgers[0].setTarget(facing);
 if(!done)return;
 if(owner.field8245>30&&action!==30){
  if(owner.sliders[3].value>=50){owner.field8239=chooseFoodTarget(owner,context,world);setPrimary(owner,context,5,world);return;}
  owner.field8239=foodAnchorType(owner,world);setPrimary(owner,context,3,world);return;
 }
 if(randomWord(context)%101<75&&!oddballzLayerZeroHasFrame(owner.sprite))
  playOddballzLayeredAction(owner.sprite,21,-1,1,0,owner.body);
 const tubePoint={...resolve(context,24).middle},foodPoint={...owner.middle};
 if((owner.type===12||owner.type===13)&&target!==7){
  // 1100:15b0..16ed tests the other eye, even when the long timeout is due.
  const other=resolve(context,owner.type===12?13:12);
  if(foodAnchorType(owner,world)===14||
     (owner.field8245>1&&randomWord(context)%101<2&&other.sm.state!==1&&other.field8239!==7)||
     owner.field823d>280)owner.field8239=target=7;
 }
 if(foodTouchesTarget(owner,context,world,target)){
  if(target===7){
   returnOddballzEye(owner,world);
   if(foodAnchorType(owner,world)!==14){
    const u=oddballzCreatureFor(world,owner),{cat}=u;
    clearOddballzScript(cat.being.sprite,1,cat.being.body);
    setOddballzGlobal(u,27);
   }
   return;
  }
  if(target===6||target===15){
   if(catOf(owner,world).sliders[14].value===0)owner.sliders[1].setValue(100);
   if(foodShelfAvailable(context,world)||world.screenSaver){
    clearOddballzScript(owner.sprite,1,owner.body);setPrimary(owner,context,12,world);return;
   }
  }
  if(!nearCat&&target!==1&&isStageTarget(context,target)){setPrimary(owner,context,4,world);return;}
 }else if(foodAnchorType(owner,world)!==target&&targetPositionClass(world,owner.type,context)!==3&&target!==7&&
          foodDistance(tubePoint,foodPoint)>100&&randomWord(context)%101<20){
  setPrimary(owner,context,5,world);return;
 }
 playOddballzAction(owner.sprite,action,-1,owner.body);owner.field8245=s16(owner.field8245+1);
 owner.sliders[0].subtract(1);stepOddballzScript(owner.sprite,owner.body);
}
// 1100:2702 calls 1068:4c87 with width and height 40 and divisor 4.
// trunc(sqrt(40²+40²))/4 truncates again to 14 before both LUT products.
function foodTouchesTarget(owner,context,world,type){
 const ball=oddballzCreatureBallPoint(owner,9);
 const tilt=oddballzWrapAngle(owner.state[10])+128,facing=oddballzWrapAngle(owner.state[9])+128;
 const x=ball.x-Math.trunc(ODDBALLZ_COS[tilt]*14*ODDBALLZ_SIN[facing]/65536);
 const y=ball.y-Math.trunc(ODDBALLZ_SIN[tilt]*14/256);
 let r;
 if(type===5||type===foodAnchorType(owner,world)||type===7){
  const actor=type!==5&&type!==7?foodAnchorType(owner,world):type;
  const p=spriteOf(owner,context,world,actor).middle,radius=type===5?15:5;
  r={left:s16(p.x-radius),right:s16(p.x+radius),top:s16(p.y-radius),bottom:s16(p.y+radius)};
 }else r=spriteOf(owner,context,world,type).rect;
 return Math.max(s16(x-20),r.left)<Math.min(s16(x+20),r.right)&&Math.max(s16(y-20),r.top)<Math.min(s16(y+20),r.bottom);
}
// 1100:1a25. While beside a target, action 7 loops. At the tube the
// feeding layer raises slider 2 before the freshly drawn satiety threshold.
function atFoodTarget(owner,context,enter,leave,world){
 const {sprite,body}=owner;
 if(enter)playOddballzAction(sprite,7,-1,body);
 if(leave)return;
 const done=stepOddballzScript(sprite,body)&1;
 if(nearFoodTarget(owner,context,world,8)||!foodTouchesTarget(owner,context,world,owner.field8239)){
  clearOddballzScript(sprite,1,body);setPrimary(owner,context,3,world);return;
 }
 if(!done)return;
 if(owner.field8239===24){
  if(randomWord(context)%101<50&&!oddballzLayerZeroHasFrame(sprite)){
   playOddballzLayeredAction(sprite,31,-1,1,0,body);owner.sliders[2].add(10);
  }
  if(owner.sliders[2].value>=randomWord(context)%30+70){
   owner.field8239=chooseFoodTarget(owner,context,world);setPrimary(owner,context,5,world);return;
  }
 }else{
  owner.sliders[0].subtract(5);
  if(randomWord(context)%101<20&&!oddballzLayerZeroHasFrame(sprite))playOddballzLayeredAction(sprite,21,-1,1,0,body);
  if(randomWord(context)%101<owner.sliders[3].value)owner.field8239=chooseFoodTarget(owner,context,world);
  if(randomWord(context)%101<20){setPrimary(owner,context,5,world);return;}
 }
 playOddballzAction(sprite,7,-1,body);stepOddballzScript(sprite,body);
}
function departing(owner,context,enter,leave,world){
 const {sprite,body}=owner;
 if(enter)playOddballzAction(sprite,29,-1,body);
 if(leave){resetNullLook(sprite,body);return;}
 const done=stepOddballzScript(sprite,body)&1;
 if(nearFoodTarget(owner,context,world,8)||nearFoodTarget(owner,context,world,5))clearOddballzScript(sprite,1,body);
 else{
  if(!done)return;
  if(randomWord(context)%101<30){playOddballzAction(sprite,32,-1,body);stepOddballzScript(sprite,body);return;}
 }
 setPrimary(owner,context,3,world);
}
// 1100:21da turns away and plays action 28. Completing the script restarts
// the secondary hidden state, whose entry owns the primary transition.
function retreat(owner,context,enter,leave,world){
 const {sprite,body}=owner,rotation=sprite.fudgers[0];
 if(enter){rotation.setRate(2000);rotation.setTarget(128);playOddballzAction(sprite,28,-1,body);}
 if(leave){rotation.reset();return;}
 const result=stepOddballzScript(sprite,body);
 if(!foodShelfAvailable(context,world)){hide(owner);clearOddballzScript(sprite,2,body);}
 else if(!(result&1)){moveToFoodAnchor(owner,context,world);return;}
 setSecondary(owner,context,1,world);
}
function setFoodHeld(owner,world,value){
 if(owner.held!==value)world.held=value;
 owner.held=value;
}
// Food +f0, 1108:10a2. The lifetime counter advances before either button
// edge is sampled, even when the pointer misses the walking Food.
export function pointOddballzFood(owner,world){
 if(owner.field8259!==0||world.held||owner.sm.state===1||owner.sm.state===11)return;
 owner.field823d=s16(owner.field823d+1);
 const shell=world.shell;
 if(!oddballzPressed(shell,'right')&&!oddballzPressed(shell,'left'))return;
 const r=owner.rect,x=shell.x[0],y=shell.y[0];
 if(x<r.left||x>r.right||y<r.top||y>r.bottom)return;
 world.held=1;owner.held=1;owner.hold.started=0;owner.field8235=5;
 clearOddballzScript(owner.sprite,2,owner.body);
 setPrimary(owner,contexts.get(owner),6,world);
}
// 1108:1490, secondary 6. The original transfers the global grab claim to
// this Food before publishing the target, sliders, event, layer and state.
function pulledFromJar(owner,context,world){
 const {sprite,body}=owner;
 setFoodHeld(owner,world,1);clearOddballzScript(sprite,2,body);
 owner.field8239=chooseFoodTarget(owner,context,world);owner.field8235=5;owner.z=0;
 show(owner);holder(owner,null,context);owner.sliders[1].setValue(0);
 for(const i of [2,3,0])owner.sliders[i].setValue(randomWord(context)%101);
 catOf(owner,world).field917f=0;queueOddballzEvent(catOf(owner,world),22+(owner.type-9)*5);
 playOddballzLayeredAction(sprite,randomWord(context)%2===1?21:10,-1,1,0,body);
 setPrimary(owner,context,6,world);
}
export function pullOddballzFoodFromJar(owner,world){
 const context=contexts.get(owner)??fail('GrubJar pickup requires a completed food owner.');
 setSecondary(owner,context,6,world);
}
function admitFunnelSound(owner,context,shell){
 const request=owner.soundRequest,defaults=owner.sound.requestDefaults;
 request.loop=s16(defaults.field3a);request.pan=defaults.field3c|0;
 request.pitch=defaults.field40|0;request.volume=defaults.field44|0;
 request.filenameFlag=0;request.id=147+Math.max(0,randomWord(context)%4);
 owner.sound.admit(request,shell);
}
// Another egg can keep the shared funnel open while this Grub is held elsewhere.
function danglingGrubAtFunnel(owner,shelf,world){
 return world.crate.funnel&&owner.type<=11&&
  (!(world.units?.length>1)||oddballzNearFunnel(shelf.rect,owner.middle.x,owner.middle.y));
}
// 1108:163b, primary 6, selector 5 (the pointer). The pose is translated
// after the script update so that ball 14 meets the current shell point.
function danglingFood(owner,context,enter,leave,world){
 const {sprite,body}=owner;
 if(enter){
  pushOddballzScript(sprite,[OP.enableSwing,owner.field8235],body);
  if(owner.field8235===8)owner.field8245=0;
  else{
   world.cursor(4,true);
   if(owner.behavior.state!==6)owner.sliders[1].add(45);
  }
  sprite.fudgers[0].enableAim();sprite.fudgers[0].setDrift(randomWord(context)%3-4);owner.z=5000;
  world.resolveSprite(30).showTip(0x2346);
 }
 if(leave){setFoodHeld(owner,world,0);sprite.swing=0;owner.z=0;return;}
 const shell=world.shell;
 const pointer=owner.field8235===5;
 if(pointer?!shell.left[0]&&!shell.right[0]:owner.field8235===0||catOf(owner,world).attachedType!==owner.type){
  if(!pointer)owner.field8235=0;
  clearOddballzScript(sprite,2,body);
  const shelf=resolve(context,1);
  const intoFunnel=danglingGrubAtFunnel(owner,shelf,world);
  setPrimary(owner,context,intoFunnel?8:7,world);return;
 }
 if(stepOddballzScript(sprite,body)&1){
  if(pointer)owner.sliders[1].add(5);
  else if(owner.field8235===8){
   if(owner.field8245>=randomWord(context)%3+2){setPrimary(owner,context,9,world);return;}
   owner.field8245=s16(owner.field8245+1);
  }
  const shelf=resolve(context,1);
  if(danglingGrubAtFunnel(owner,shelf,world)){
   playOddballzAction(sprite,40,-1,body);
   if(randomWord(context)%101<50)admitFunnelSound(owner,context,shell);
  }else{
   playOddballzAction(sprite,4,-1,body);
   if(randomWord(context)%101<50)playOddballzLayeredAction(sprite,21,-1,1,0,body);
  }
  stepOddballzScript(sprite,body);
 }
 const r={...owner.rect},p=oddballzCreatureBallPoint(owner,14),dx=s16(shell.x[0]-p.x),dy=s16(shell.y[0]-p.y);
 body.publishRectangle({left:s16(r.left+dx),right:s16(r.right+dx),top:s16(r.top+dy),bottom:s16(r.bottom+dy)});
}
// 1108:1b55, normal grub release. The original extends the Cat rectangle's
// right edge twice and leaves its bottom at the captured coordinate.
function releasedFood(owner,context,enter,leave,world){
 const {sprite,body}=owner;
 if(enter){
  if(owner.field8235===5)world.cursorGo(0);
  owner.field8235=0;sprite.fudgers[0].setDrift(0);sprite.fudgers[0].disableAim();
  const food=owner.rect;
  if(owner.type===12||owner.type===13){
   const u=oddballzCreatureFor(world,owner),cat=u.cat,r=cat.rect;
   if(Math.max(r.left,food.left)<Math.min(r.right,food.right)&&
      Math.max(s16(r.top-50),food.top)<Math.min(r.bottom,food.bottom)){
    returnOddballzEye(owner,world);
    const other=resolve(context,owner.type===12?13:12).sm.state;
    clearOddballzScript(cat.being.sprite,1,cat.being.body);
    setOddballzGlobal(u,other===1?5:27);return;
   }
  }else{
   const recipient=nearestOddballzToyContact(world,owner,({rect,sm})=>sm.state!==0x54&&sm.state!==0x63&&
    Math.max(s16(rect.left-100),food.left)<Math.min(s16(rect.right+200),food.right)&&
    Math.max(s16(rect.top-100),food.top)<Math.min(rect.bottom,food.bottom));
   if(recipient)reinforceOddballzCat(recipient.cat,1,recipient);
  }
  body.throwMotion??=createOddballzThrowMotion(sprite,world.physicalPointer);
  pushOddballzScript(sprite,[OP.throwMe],body);transitionOddballzScript(sprite,9,body);stepOddballzScript(sprite,body);
 }
 if(!leave&&(stepOddballzScript(sprite,body)&1))setSecondary(owner,context,2,world);
}
// 1108:1ef6. The fall advances before checking either the shelf's top or
// the open flag. Recovery tests the script result captured before the move.
function funnelFood(owner,context,enter,leave,world){
 const {sprite,body}=owner,rotation=sprite.fudgers[0];
 if(enter){
  resolve(context,1);world.crate.funnelBusy=1;
  if(owner.field8235===5)world.cursorGo(0);
  owner.field8235=0;rotation.enableAim();
  const positive=randomWord(context)%101<50,spin=randomWord(context)%10+10;
  rotation.setDrift(positive?spin:-spin);admitFunnelSound(owner,context,world.shell);
  for(let i=0;i<5;i++)playOddballzAction(sprite,40,-1,body);
  owner.z=-10400;owner.field824f=1;owner.field8243=0;
 }
 if(leave){
  resolve(context,1);openOddballzFunnel(world,0,owner);
  rotation.setDrift(0);rotation.disableAim();owner.z=0;return;
 }
 const done=stepOddballzScript(sprite,body)&1;
 if(owner.field8243===0){
  owner.field824f*=1.5;
  const speed=owner.field8257=s16(Math.trunc(owner.field824f)),point=owner.middle;
  const delta=s16(oddballzFunnelX(resolve(context,1).rect)-point.x);
  const across=delta>speed?speed:delta<s16(-speed)?s16(-speed):delta;
  moveOddballzSprite(owner,s16(point.x+across),s16(point.y+speed),context.stage);
  if(s16(resolve(context,1).rect.top+50)<owner.rect.top){
   clearOddballzScript(sprite,2,body);hide(owner);setSecondary(owner,context,1,world);return;
  }
  resolve(context,1);
  if(!world.crate.funnel){owner.field8243=1;clearOddballzScript(sprite,1,body);owner.z=0;}
 }
 if(done&&owner.field8243!==0)setSecondary(owner,context,2,world);
}
function primary(owner,context,state,enter,leave,world){
 if(state===0)return; //12fe jump table's1320 ->1471.
 if(state===1){hidden(owner,context,enter,leave,world);return;}
 if(state===2){presented(owner,context,enter,leave,world);return;}
 if(state===3){walking(owner,context,enter,leave,world);return;}
 if(state===4){atFoodTarget(owner,context,enter,leave,world);return;}
 if(state===5){departing(owner,context,enter,leave,world);return;}
 if(state===6){danglingFood(owner,context,enter,leave,world);return;}
 if(state===7){releasedFood(owner,context,enter,leave,world);return;}
 if(state===8){funnelFood(owner,context,enter,leave,world);return;}
 if(state===9){
  if(leave)return;
  const {sprite,body}=owner,result=stepOddballzScript(sprite,body);
  if(!owner.field8235)setPrimary(owner,context,7,world);
  else if(result&1){playOddballzAction(sprite,33,-1,body);stepOddballzScript(sprite,body);}
  return;
 }
 if(state===10||state===11){
  // 1100:1e49/2015, the Grub disappears after action 38. Cue bit 0 drives
  // the individual ball scale, which is restored on leaving the state.
  const {sprite,model,body}=owner,scale=sprite.fudgers[17];
  if(enter){
   owner.sliders[1].setValue(100);model.field7881=1;
   clearOddballzScript(sprite,2,body);playOddballzAction(sprite,38,-1,body);
  }
  if(leave){model.field7881=0;scale.setNow(model.ballScale);return;}
  const result=stepOddballzScript(sprite,body);
  if(sprite.cues&1){scale.configure(2000,1,90,0);scale.setTarget(-200);}
  if(result&1){
   if(owner.type>11&&state===11){returnOddballzEye(owner,world);return;}
   if(owner.type<=11)tellOddballzCreatures(world,26+5*(owner.type-9));
   hide(owner);setSecondary(owner,context,1,world);
  }
  return;
 }
 if(state===12){retreat(owner,context,enter,leave,world);return;}
 fail(`Food primary state${state} is not ported.`);
}
//1108:0fac performs this AFTER the complete primary transition/entry.
function setPrimary(owner,context,state,world){
 setOddballzState(owner.sm,state,(current,enter,leave)=>primary(owner,context,current,enter,leave,world));
 if(state===6||state===7||state===0x25)return;
 const words=owner.state,banks=owner.sprite.fudgers;
 if(words[10]===0&&words[11]===0)return;
 owner.sprite.swing=0;
 if(words[10]!==0){banks[2].saveAlignment(0);banks[2].startAlignment(5);}
 if(words[11]!==0){banks[1].saveAlignment(0);banks[1].startAlignment(5);}
}
function secondary(owner,context,state,enter,leave,world){
 if(state===0)return;
 if(state===1){if(enter)setPrimary(owner,context,1,world);return;}
 if(state===4){if(enter)setPrimary(owner,context,10,world);return;}
 if(state===5){if(enter)setPrimary(owner,context,11,world);return;}
 if(state===6){if(enter)pulledFromJar(owner,context,world);return;}
 if(state===3){
  // 1100:0af9 (decompiled.c 64518). +228 is 1100:31ae: zero for a Grub; for an eye it
  // ends in secondary 5 when the Shelf egg is in, the debug flag is set or the Cat is in
  // its egg. An eye then takes its stored point while +825b counts down, as in state 2;
  // only a Grub has the +823d limit. The Cat's +8235 claim takes precedence over looking
  // for the anchor again.
  if(leave)return;
  const {sprite,body}=owner;
  if(owner.type===12||owner.type===13){
   resolve(context,1);
   if(!oddballzEggOut(world.crate)||world.debugWord!==0||catOf(owner,world).sm.state===0x54){
    clearOddballzScript(sprite,2,body);setSecondary(owner,context,5,world);return;
   }
   if(owner.field825b>0){
    moveOddballzSprite(owner,owner.field825d,owner.field825f,context.stage);owner.field825b--;
   }
  }else if(owner.field823d>0x3138){clearOddballzScript(sprite,2,body);setSecondary(owner,context,5,world);return;}
  if([9,6,7,8].includes(owner.sm.state))return;
  const carried=owner.field8235===8;
  if(!carried){
   if(owner.field8239!==8&&catOf(owner,world).baseSize.width<100&&catOf(owner,world).baseSize.height<100&&catOf(owner,world).sm.state!==84){
    owner.sliders[1].setValue(0);owner.field8239=8;
    clearOddballzScript(sprite,1,body);setSecondary(owner,context,2,world);return;
   }
   if(foodAnchorType(owner,world)===owner.field8239)return;
  }
  clearOddballzScript(sprite,2,body);owner.sound.clear();owner.sound.stop();
  playOddballzLayeredAction(sprite,randomWord(context)%3===2?10:41,-1,1,0,body);
  if(!carried)owner.field8239=foodAnchorType(owner,world);
  setPrimary(owner,context,carried?6:3,world);return;
 }
 if(state===2){
  if(enter){setPrimary(owner,context,3,world);return;}
  if(leave)return;
  const eye=owner.type===12||owner.type===13;
  if(eye){
   // 1100:31ae checks the current Shelf egg, then the debug flag and Cat state.
   resolve(context,1);
   if(!oddballzEggOut(world.crate)||world.debugWord!==0||catOf(owner,world).sm.state===0x54){
    clearOddballzScript(owner.sprite,2,owner.body);setSecondary(owner,context,5,world);return;
   }
   if(owner.field825b>0){
    moveOddballzSprite(owner,owner.field825d,owner.field825f,context.stage);owner.field825b--;
   }
  }else if(owner.field823d>0x3138){
   clearOddballzScript(owner.sprite,2,owner.body);setSecondary(owner,context,5,world);return;
  }
  const tired=owner.sliders[0].value<10&&!eye;
  if(catBlocksFoodTarget(owner,context,world)){
   clearOddballzScript(owner.sprite,2,owner.body);setSecondary(owner,context,3,world);return;
  }
  if(owner.field8239!==8){
   const size=catOf(owner,world).baseSize;
   if(size.width<100&&size.height<100&&!tired&&catOf(owner,world).sm.state!==0x54){
    owner.sliders[1].setValue(0);owner.field8239=8;clearOddballzScript(owner.sprite,1,owner.body);return;
   }
  }
  if(tired&&foodAnchorType(owner,world)!==owner.field8239){
   owner.field8239=foodAnchorType(owner,world);setPrimary(owner,context,3,world);
  }else if(owner.field8239===8&&catOf(owner,world).sm.state===0x54){owner.field8239=chooseFoodTarget(owner,context,world);setPrimary(owner,context,3,world);}
  return;
 }
 fail(`Food secondary state${state} is not ported.`);
}
function setSecondary(owner,context,state,world){
 setOddballzState(owner.behavior,state,(current,enter,leave)=>secondary(owner,context,current,enter,leave,world));
}
// 1140:0aec..0b39 clears the hit grub's script before its secondary
// machine enters state 5. The food owns both the primary and secondary transitions.
export function hitOddballzFoodWithRay(owner,world){
 const context=contexts.get(owner);
 clearOddballzScript(owner.sprite,2,owner.body);
 setSecondary(owner,context,5,world);
}
// 1158:201f..2260 and 2a02..2c72 clear the Grub's playing script
// before immediately entering its crushed secondary state.
export function crushOddballzGrub(owner,world){
 clearOddballzScript(owner.sprite,2,owner.body);
 setSecondary(owner,contexts.get(owner),4,world);
}
// Local 7 cue 0 returns a captured regular Grub to its first secondary
// state. The transition immediately enters the Food's hidden primary state.
export function returnOddballzEatenGrub(owner,world){
 clearOddballzScript(owner.sprite,2,owner.body);
 setSecondary(owner,contexts.get(owner),1,world);
}
// Eye +220, 1100:2df7. The saved point and yaw come from the Cat's
// working BallState and its stage rectangle before the eye becomes visible.
export function ejectOddballzEye(owner,world,ball){
 const context=contexts.get(owner),cat=catOf(owner,world),{state,model}=cat.being;
 // Port addition (units.js): the eye is this creature's, also once it is back, until another creature loses one.
 owner.eyeCat=cat;
 const point=oddballzCreatureBallPoint(cat.being,ball,{...cat.rect});
 moveOddballzSprite(owner,point.x,point.y,context.stage);
 owner.field825b=2;owner.field825d=point.x;owner.field825f=point.y;
 owner.state[9]=state[9];show(owner);owner.field8235=0;
 for(const i of [0,2,3])owner.sliders[i].setValue(100);
 owner.sliders[1].setValue(0);owner.field8239=chooseFoodTarget(owner,context,world);
 const {sprite,body}=owner,banks=sprite.fudgers;
 banks[7].setTarget(0);banks[6].setTarget(0);
 const liveScale=state[0x16]<<16|state[0x15]&0xffff;
 if(!model.ballScale)fail('Eye ejection requires a nonzero Cat model ball scale.');
 banks[17].setNow(s16(Math.trunc(owner.model.ballScale*liveScale/model.ballScale)));
 owner.z=10000;holder(owner,null,context);
 clearOddballzScript(sprite,2,body);sprite.quiet=1;
 // +40(7) uses the general stage lookup, including its left-eye fallback.
 holder(world.resolveSprite(7),null,context);
 playOddballzLayeredAction(sprite,36,-1,1,0,body);
 setSecondary(owner,context,2,world);
}

// Eye +224 (1100:30b1) selects the Cat effect by the receiver's own type.
export function returnOddballzEye(owner,world){
 const context=contexts.get(owner),u=oddballzCreatureFor(world,owner),cat=u.cat,{sprite,model}=cat.being;
 holder(owner,resolve(context,3),context);hide(owner);
 applyOddballzBaseEffect(sprite,model,cat.sm.state,u.shapePercentages,owner.type===12?70:72,-100,-1,90,0);
 clearOddballzScript(owner.sprite,2,owner.body);
 playOddballzPhysicalSound(owner,67,world.shell);
 playOddballzLayeredAction(owner.sprite,37,-1,1,0,owner.body);
 setSecondary(owner,context,1,world);
}
// Port addition (units.js: the eyes): from here on the owner's routines look sprites up through resolveSprite. With
// several creatures an eye looks them up as the creature it belongs to does, and that creature can change.
export function rebindOddballzFoodLookup(owner,resolveSprite){
 const context={...(contexts.get(owner)??fail('Food lookup requires a completed food owner.')),resolveSprite};
 contexts.set(owner,context);owner.body.resolveSprite=type=>resolve(context,type);
}
export function startOddballzFood(owner){
 const context=contexts.get(owner)??fail('Food start requires a completed food owner.');
 setSecondary(owner,context,1);
}

// 1108:11bb skips all physical/controller work while the hidden counter is below 20.
export function tickOddballzFood(owner,world){
 const context=contexts.get(owner)??fail('Food update requires a completed food owner.');
 if(owner.field8259!==0&&owner.field8245<20){owner.field8245=s16(owner.field8245+1);return;}
 updateOddballzSprite(owner,world.shell,context.stage,context.random);
 for(const slider of owner.sliders)slider.update();
 if(owner.field823b>0&&randomWord(context)%101<5)owner.field823b=s16(owner.field823b-1);
 tickOddballzState(owner.behavior,(state,enter,leave)=>secondary(owner,context,state,enter,leave,world));
 tickOddballzState(owner.sm,(state,enter,leave)=>primary(owner,context,state,enter,leave,world));
 // 1188:1293 refreshes the debug Sliders dialog. +8121 is cleared by the constructor (decompiled.c 66214) and no
 // instruction in the program stores another value, so this never runs.
 if(owner.field8121!==null)fail('Food auxiliary 1188:1293 update is not ported.');
}
