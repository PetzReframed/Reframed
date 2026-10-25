import {createNativePlanInBasket} from './native-plan-in-basket.js';
import {createNativePlanEmotional} from './native-plan-emotional.js';
import {createNativeGoalBatEyesExecution} from './native-goal-bat-eyes-execution.js';
import {createNativeGoalEmotionalExecution} from './native-goal-emotional-execution.js';
import {createNativeGoalPlaySpriteExecution} from './native-goal-play-sprite-execution.js';
import {createNativePlanEnterPetDoor} from './native-plan-enter-pet-door.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativeGoalCursorAffectionExecution} from './native-goal-cursor-affection-execution.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePlanSwatSprite} from './native-plan-swat-sprite.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePlanSocialApproach} from './native-plan-social-approach.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {createNativePlanStalkAttackSprite} from './native-plan-stalk-attack-sprite.js';
import {createNativePlanBeOnLedge} from './native-plan-be-on-ledge.js';
import {createNativePlanSharpenClaws} from './native-plan-sharpen-claws.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativePlanSSBringProp} from './native-plan-ss-bring-prop.js';
import {createNativePlanMarkTerritory} from './native-plan-mark-territory.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetActionRequest} from './native-pet-action-request.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { randomSample } from "./goal-selection.js";
import { clearNativeReferenceTarget, createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeActionResets } from "./native-action-resets.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativePetState } from "./native-pet-state.js";
import { getNativeGoalRegistry, getNativePlanRegistry } from "./native-behavior-registry.js";

// Root dispatch 551f90/56dd40 -> 50c130/50c160. GoalSSIdle54d510,
// PlanSSIdle56a9e0, and LocomoteToPoint4f4920. Registry slots are runtime
// indices, not class IDs: canonical goal95/class20097 selects plan91.
// Unknown owner/descriptor virtuals require synchronous host implementations.
// Later SSIdle phases require owner3b0/6e0/8a8 and manager0c/50/54/58;
// phase8 also requires getNativeCurrentPet (global66acf8, accessor4eace0).
export function createNativePetGoalDispatch(world) {
  const call = (name, ...args) => {
    if (name === "getNativeCurrentPet" && world[name] === undefined && "global66acf8" in world) return world.global66acf8;
    if (name === "getNativeCurrentPet" && world[name] === undefined && typeof world.getNativeNullSprite === "function") return world.getNativeNullSprite();
    if (typeof world?.[name] !== "function") throw new Error(`Native goal dispatch requires ${name}.`);
    const value = world[name](...args);
    if (value && typeof value.then === "function") throw new Error(`Native goal dispatch requires synchronous ${name}.`);
    return value;
  };
  const address = table => typeof table === "number" ? table : table?.address;
  const known = table => isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(address(table));
  function ownerVirtual(owner, table, slot, ...args) {
    if(slot===0x260&&world.callNativePetGoalOwnerVirtual===undefined)return createNativeGoalTargetTypes(world).invoke(owner,table,slot,...args);
    if(known(table)&&world.callNativePetGoalOwnerVirtual===undefined){
      if(slot===0x930)return owner.execution.flag3e14;
      if(slot===0x35c)return createNativePetTargetGate(world).invoke(owner,table,slot,...args);
      if(slot===0x358)return createNativePetAreaExit(world).invoke(owner,owner,table,slot,...args);
    }
    if (!known(table)) return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
    if(slot===0x18c&&world.callNativePetGoalOwnerVirtual===undefined)return createNativePetSocialObjects(world).actorVirtual(owner,table,slot,...args);
    if(slot===0x3a0&&world.callNativePetGoalOwnerVirtual===undefined)return createNativeScriptSpriteAttachment(world).invoke(owner,table,slot,...args);
    if(slot===0x380&&world.callNativePetGoalOwnerVirtual===undefined)return createNativePetCandidateSelection(world).select(...args);
    if (slot === 0x454 || slot === 0x458) return args[0]; //551fc0
    if (slot === 0x2e8 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetStateVirtuals(world).invoke(owner,table,slot,...args);
    if (slot === 0x3b0) return createNativePetStateVirtuals(world).invoke(owner, table, slot, ...args);
    if (slot === 0x6e0 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetActionRequest(world).invoke(owner,table,slot,...args);
    if (slot === 0x8a8 && world.callNativePetGoalOwnerVirtual===undefined) return createNativePetGoalNotification(world).invoke(owner,table,slot,...args);
    if (slot === 0x2e0 && world.callNativePetGoalOwnerVirtual===undefined) return createNativeGoalInsertion(owner,world).interruptGoal(owner);
    if(slot===0x690&&world.callNativePetGoalOwnerVirtual===undefined){ownerVirtual(owner,owner.execution.field0,0x84,0,5);return createNativePetState(owner,world).newState(11);}
    if (slot === 0x740) return createNativeActionResets(owner, world).resetLocomoteVariables();
    if (slot === 0x6b4) return locomoteToPoint(owner, ...args);
    if(slot===0x6bc){const captured=owner.execution.field0;owner.execution.field4b30=args[0];ownerVirtual(owner,captured,0x84,0,5);createNativePetState(owner,world).newState(35);return;}
    if (slot === 0x84) return world?.resetStack === undefined
      ? createNativeStackReset(owner, world).resetStack(...args) : call("resetStack", owner, ...args);
    return call("callNativePetGoalOwnerVirtual", owner, slot, ...args);
  }
  const managerVirtual = (owner, slot, ...args) => {
    const manager=owner.execution.field3d50;
    if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){
      if(slot===0xc)return manager.field14[0];
      if(slot===0x28)return createNativeGoalInsertion(owner,world).printGoals(manager);
      if(slot===0x14)return createNativePettingCleanup(owner,world).updateGoals(manager);
      if(slot===0x68)return createNativeGoalManagerPlanControl(world).jump(manager,...args);
      if(slot===0x54){
        const actor=manager.field10;ownerVirtual(actor,actor.execution.field0,0x2e0);
        manager.field14[0].field34=3;
        const table=manager.field0;
        if(table?.address===0x5bf1ec)return createNativePettingCleanup(owner,world).updateGoals(manager);
        return call("callNativePetManagerVirtual",manager,0x14);
      }
      if(slot===0x58)return createNativePlanCatMoment(world).managerVirtual(owner,manager,manager.field0,slot,...args);
      if(slot===0x50)return createNativePettingCleanup(owner,world).updatePlan(manager,...args);
    }
    return call("callNativePetManagerVirtual",manager,slot,...args);
  };
  function dispatchGoal(owner, id, token) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x454, id);
    const registry = world?.getNativeGoalRegistry === undefined ? getNativeGoalRegistry(world) : call("getNativeGoalRegistry");
    // Native goal lookup deliberately has no signed/count guard.
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native goal registry read outside initialized storage: ${mapped}.`);
    if(address(descriptor.field0)===0x5be3f8)return createNativeGoalBatEyesExecution(world).execute(owner,token);
    if(address(descriptor.field0)===0x5be560)return executeInBasketGoal(owner,token);
    if(address(descriptor.field0)===0x5be268)return createNativeGoalEmotionalExecution(world).execute(owner,token);
    if(address(descriptor.field0)===0x5be754)return createNativeGoalPlaySpriteExecution(world).execute(owner,token);
    if(address(descriptor.field0)===0x5be40c)return createNativeGoalCursorAffectionExecution(world).execute(owner,token);
    if(address(descriptor.field0)===0x5be218)return executeFollowSpriteGoal(token);
    if(address(descriptor.field0)===0x5be254)return executeEnterDoorGoal(owner,token);
    if(address(descriptor.field0)===0x5be5c4)return executeLonelyGoal(owner,token);
    if(address(descriptor.field0)===0x5be588)return executeInvestigateSpriteGoal(owner,token);
    if(address(descriptor.field0)===0x5be498)return createNativeGoalTugExecution(world).execute(owner,token);
    if(address(descriptor.field0)===0x5be3e4)return executeBeOnLedgeGoal(owner,token);
    if(address(descriptor.field0)===0x5be858){const status=token.field34;token.flag139=1;if(status===0){token.flag138=1;token.field44=78;}else if(status>2&&status<=4)token.field34=5;return;}
    // GoalStalkAttackSprite54dc30..54dc60 preserves flag138 and other plan fields.
    if(address(descriptor.field0)===0x5be95c){const status=token.field34;token.flag139=1;if(status===0)token.field44=92;else if(status>2&&status<=4)token.field34=5;return;}
    if (address(descriptor.field0) === 0x5be538) return executeIdleGoal(owner,token);
    if (address(descriptor.field0) === 0x5be4ac) return executeGreetUserGoal(owner,token);
    // Goal37, full53f860..53f8db. Drop precedes publication of Plan53/action404.
    if(address(descriptor.field0)===0x5be4c0){const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),state=token.field34;token.flag139=1;if(state===0){ownerVirtual(actor,actor.execution.field0,0x3a0,-1,666);token.flag138=1;token.field44=53;token.field68=404;token.field6c=0;token.field70=0;}else if(state>2&&state<=4)token.field34=5;return;}
    if(address(descriptor.field0)===0x5be5d8){const state=token.field34;token.flag139=1;if(state===0){token.flag138=1;token.field44=47;}else if(state>2&&state<=4)token.field34=5;return;}
    if (address(descriptor.field0) === 0x5be628) return executeMarkTerritoryGoal(owner,token);
    if (address(descriptor.field0) === 0x5be72c) return executePauseGoal(owner,token);
    if (address(descriptor.field0) === 0x5be934) return executeSSBringPropGoal(owner,token);
    if (address(descriptor.field0) === 0x5be948) return executeSSIdleGoal(owner, token);
    if(typeof world.executeNativeGoalVirtual!=="function")throw Error(`Native goal dispatch requires executeNativeGoalVirtual (id${mapped}, table0x${Number(address(descriptor.field0)).toString(16)}).`);
    return call("executeNativeGoalVirtual", descriptor, owner, token);
  }
  //GoalInBasket541460..541555. Rechecks target after the printed priority change.
  function executeInBasketGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=0;
    if(status===4){token.field34=5;return;}
    if(status===3){
      if(token.field3c!==0){token.field34=5;return;}
      managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);
    }
    if(status!==0)return;
    token.flag138=1;token.field38=98;managerVirtual(actor,0x28);
    const first=token.field14,table=actor.execution.field0;
    if(Number(ownerVirtual(actor,table,0x35c,first))&255){token.field34=5;return;}
    const target=token.field14,live=actor.execution.field0;
    token.field3c=(Number(ownerVirtual(actor,live,0x358,target))&255)?0:1;
    const phase=token.field3c;
    if(phase===0)token.field44=96;
    else if(phase===1){const action=token.field28;token.field44=40;token.field68=action;}
  }
  //GoalFollowSprite53d960..53da45. No RTTI or automatic frame: the
  //second target is captured across the Empty accessor and both assignments.
  function executeFollowSpriteGoal(token){
    const status=token.field34;token.flag139=1;
    if(status===0){
      token.field44=29;const target=token.field24,empty=call('getNativeCurrentPet');
      if(target!==empty){const links=createNativeReferenceLink(world);links.assign(token.field40.field8,target);links.assign(token.field8,target);}
      const distance=token.field28,action=token.field2c,mode=token.field30;
      token.field68=distance;token.field6c=action;token.field70=mode;
    }else if(status>2&&status<=4)token.field34=5;
  }
  //GoalEnterPetDoor53cc30..53cc9a reloads status after its screen gate.
  function executeEnterDoorGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
    token.flag139=0;
    if(Number(ownerVirtual(actor,actor.execution.field0,0x930))&255)token.field34=4;
    const status=token.field34;
    if(status===0){token.flag138=1;token.field44=26;}
    else if(status>2&&status<=4)token.field34=5;
  }
  //GoalLonely5422c0..542370: lonely action followed by one follow plan.
  function executeLonelyGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===4){token.field34=5;return;}
    if(status===3){const phase=token.field3c;if(phase>=1){token.field34=5;return;}token.field3c=(phase+1)|0;managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);}
    if(status!==0)return;
    const phase=token.field3c;token.flag138=1;
    if(phase===0)token.field44=46;
    else if(phase===1){token.field44=29;token.field68=actor.execution.field3e04;token.field6c=505;token.field70=0;}
  }
  //GoalInvestigateSprite541a40..541b33. Status is captured before flag139;
  //the retry arm resets the live first goal and reloads the owner manager.
  function executeInvestigateSpriteGoal(input,token){
    const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===4){token.field34=5;return;}
    if(status===3){if(token.field3c>=1){token.field34=5;return;}managerVirtual(actor,0xc).field34=0;return managerVirtual(actor,0x14);}
    if(status!==0)return;
    const low=value=>(Number(value)&255)!==0,v=(slot,...args)=>ownerVirtual(actor,actor.execution.field0,slot,...args),target=()=>{const peer=token.field14;return ownerVirtual(peer,peer.execution.field0,0x260);};
    if(low(v(0x35c,token.field14))&&!low(target())){token.field34=5;return;}
    token.field3c=low(v(0x358,token.field14))&&!low(target())?0:1;
    const phase=token.field3c;
    if(phase===0)token.field44=96;else if(phase===1)token.field44=42;
  }
  function dispatchPlan(owner, plan) {
    const mapped = ownerVirtual(owner, owner.execution.field0, 0x458, plan.field4);
    const registry = world?.getNativePlanRegistry === undefined ? getNativePlanRegistry(world) : call("getNativePlanRegistry");
    if (mapped < 0 || mapped >= registry.field4) return;
    const descriptor = registry.field0[mapped];
    if (descriptor === null) return;
    if (descriptor === undefined) throw new Error(`Native plan registry read outside initialized storage: ${mapped}.`);
    if(address(descriptor.field0)===0x5becc8)return createNativePlanInBasket(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bea98)return createNativePlanEmotional(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bea88)return createNativePlanEnterPetDoor(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bea58)return createNativePlanFollowSprite(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bed28)return createNativePlanLonely(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bf048)return createNativePlanSwatSprite(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bece8)return createNativePlanInvestigateSprite(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bea48)return createNativePlanSocialApproach(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5beb68) return createNativePlanCatMoment(world).execute(owner,plan);
    if(address(descriptor.field0)===0x5bed38)return executeLookAroundAtToysPlan(owner,plan);
    if (address(descriptor.field0) === 0x5bed78) return createNativePlanMarkTerritory(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5bed98) return executeMetascriptPlan(owner,plan);
    if (address(descriptor.field0) === 0x5bebd8) return createNativePlanBeOnLedge(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5bef28) return createNativePlanSharpenClaws(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5bee48) return createNativePlanPickUpSprite(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5bec68) return createNativePlanGoToSprite(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5befe8) return createNativePlanSSBringProp(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5bf008) return createNativePlanStalkAttackSprite(world).execute(owner,plan);
    if (address(descriptor.field0) === 0x5beff8) return executeSSIdlePlan(owner, plan);
    if(typeof world.executeNativePlanVirtual!=="function")throw Error(`Native goal dispatch requires executeNativePlanVirtual (id${mapped}, table0x${Number(address(descriptor.field0)).toString(16)}, phase${plan.field38}).`);
    return call("executeNativePlanVirtual", descriptor, owner, plan);
  }
  // GoalGreetUser53f420..53f54c: face the cursor, then one Metascript.
  // The embedded Plan starts at+40; its target reference is at+48.
  function executeGreetUserGoal(input,token){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;
    token.flag139=1;
    if(status===0){
      const iteration=token.field3c;token.flag138=1;
      if(iteration===0){
        token.field44=34;
        const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
        createNativeReferenceLink(world).assign(token.field40.field8,cursor===0?null:cursor);
        token.field68=0;token.field6c=owner.execution.field3e04;token.field70=1;
      }else if(iteration===1){
        token.field44=53;
        const shell=world.getShlGlobals===undefined?call('getScriptCallbackGlobals',owner):call('getShlGlobals'),mode=shell.field30;
        token.field6c=1;token.field70=1;token.field68=mode===null||mode===0?600:398;
      }
      return;
    }
    if(status<=2||status>4)return;
    const iteration=token.field3c;
    if(iteration<1){token.field3c=(iteration+1)|0;managerVirtual(owner,0xc).field34=0;managerVirtual(owner,0x14);}
    else token.field34=5;
  }
  // PlanLookAroundAtToys55eb10..55ebdc; owner6bc4f4a00..4f4a26.
  // GoalBeOnLedge537800..5378f5; retry only when the current plan phase is not3.
  function executeBeOnLedgeGoal(input,token){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),status=token.field34;token.flag139=0;
    if(status===0){token.flag138=1;token.field44=5;const target=token.field14;createNativeReferenceLink(world).assign(token.field40.field18,target===0?null:target);const value=token.field28;token.field6c=1;token.field68=value;return;}
    if(status===3){token.field34=5;return;}
    if(status!==4)return;
    if(managerVirtual(owner,0xc).field78===3){token.field34=5;return;}
    const iteration=(token.field134+1)|0;token.field134=iteration;
    if(iteration>3){token.field34=5;return;}
    managerVirtual(owner,0xc).field34=0;managerVirtual(owner,0x14);
  }
  function executeLookAroundAtToysPlan(input,plan){
    const owner=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),state=plan.field34,id=plan.field4;
    if(state===0)plan.field34=1;
    const phase=plan.field38;
    if(phase===0)ownerVirtual(owner,owner.execution.field0,0x6bc,1);
    else if(phase===4){const goal=managerVirtual(owner,0xc),target=goal.field14,table=owner.execution.field0,empty=call('getNativeCurrentPet');ownerVirtual(owner,table,0x8a8,target,empty,1,0);managerVirtual(owner,0x54);return;}
    if(id!==plan.field4)return;
    const remainder=plan.field38%4;
    if(remainder===2){plan.field34=5;managerVirtual(owner,0x50,plan);}else if(remainder===3)managerVirtual(owner,0x58);
  }
  // PlanMetascript5604e0..56067b, including native phase jump tables.
  function executeMetascriptPlan(owner,plan) {
    if(!known(owner.execution.field0))return call("executeNativeMetascriptPlanWithForeignOwner",owner,plan);
    const state=plan.field34,originalId=plan.field4;
    if(state===0){const mode=plan.field30;plan.field34=1;if(mode===1){managerVirtual(owner,0x68,plan,8);return;}}
    const phase=plan.field38;
    if(phase===0){
      const action=plan.field28,table=owner.execution.field0;
      if(action<100000){
        const second=plan.field24,first=plan.field14,flag=plan.field2c;
        ownerVirtual(owner,table,0x6e0,action,(flag&0xffffff00)|(flag!==0?1:0),first,second,1);
      }else{
        const species=ownerVirtual(owner,table,0x18c),second=plan.field24,first=plan.field14,nextTable=owner.execution.field0,flag=plan.field2c,liveAction=plan.field28;
        ownerVirtual(owner,nextTable,species===1?0x6d8:0x6d4,liveAction,(flag&0xffffff00)|(flag!==0?1:0),first,second,1);
      }
    }else if(phase===4){
      const goal=managerVirtual(owner,0xc),target=goal.field14,table=owner.execution.field0;
      const other=call("getNativeCurrentPet");ownerVirtual(owner,table,0x8a8,target,other,1,0);managerVirtual(owner,0x54);return;
    }else if(phase===8)ownerVirtual(owner,owner.execution.field0,0x690);
    else if(phase===10){managerVirtual(owner,0x68,plan,0);return;}
    if(originalId!==plan.field4)return;
    const remainder=plan.field38%4;
    if(remainder===2){plan.field34=5;managerVirtual(owner,0x50,plan);}
    else if(remainder===3)managerVirtual(owner,0x58);
  }
  // GoalPause545140..545278: RTTI-cast owner, then select the actual pause plan.
  function executePauseGoal(owner,token) {
    if(!known(owner.execution.field0)) return call("executeNativePauseGoalWithForeignOwner",owner,token);
    const state=token.field34;token.flag139=1;
    if(state===4){token.field34=5;return;}
    if(state===3){
      const limit=token.field28;
      if(limit===0){token.field34=5;return;}
      const iteration=token.field134;
      if(iteration>=limit){token.field34=5;return;}
      token.field34=0;token.field134=(iteration+1)|0;
      const manager=owner.execution.field3d50,table=manager.field0;
      if(table?.address===0x5bf1ec&&world.callNativePetManagerVirtual===undefined)createNativePettingCleanup(owner,world).updateGoals(manager);
      else call("callNativePetManagerVirtual",manager,0x14);
      return;
    }
    if(state!==0)return;
    token.flag138=1;
    ownerVirtual(owner,owner.execution.field0,0x84,1,5);
    token.field44=53;
    const emotion=id=>ownerVirtual(owner,owner.execution.field0,0x2e8,id);
    let action=489;
    if(emotion(6)>50||emotion(2)>50||emotion(10)>50)action=490;
    else if(emotion(4)>50||emotion(8)>50)action=491;
    token.field68=action;token.field6c=1;token.field70=0;
  }
  // GoalIdle540ca0..540dae. Its repeat branch finishes even after UpdateGoals.
  function executeIdleGoal(owner,token) {
    if(!known(owner?.execution?.field0))owner=call('castNativeGoalOwnerToPet',owner);
    const state=token.field34;token.flag139=1;
    if(state===3){
      const limit=token.field28;
      if(limit!==0){const iteration=token.field134;if(iteration<limit){token.field34=0;token.field134=(iteration+1)|0;const manager=owner.execution.field3d50,table=manager.field0;if(table?.address===0x5bf1ec&&world.callNativePetManagerVirtual===undefined)createNativePettingCleanup(owner,world).updateGoals(manager);else call('callNativePetManagerVirtual',manager,0x14);}}
      token.field34=5;return;
    }
    if(state===4){token.field34=5;return;}
    if(state!==0)return;
    token.flag138=1;token.field44=-1;
    if(ownerVirtual(owner,owner.execution.field0,0x18c,1)===0&&((randomSample(()=>call('nextRandom'))>>2)%100)<50)token.field44=12;
    if(token.field44!==-1)return;
    token.field44=53;const area=call('getShell').field30;
    token.field68=area===null||area===0?601:token.field28!==0?390:389;
    token.field6c=Number(token.field28===0);token.field70=0;
  }
  // GoalSSBringProp54d350..54d4bd. Plan and goal first-target references are
  // assigned in that order; the returned candidate remains captured across both.
  function executeSSBringPropGoal(owner,token) {
    if(!known(owner?.execution?.field0))owner=call('castNativeGoalOwnerToPet',owner);
    const status=token.field34;token.flag139=0;
    if(status===4){token.field34=5;return;}
    if(status===3){
      if(token.field3c!==0){token.field34=5;return;}
      managerVirtual(owner,0xc).field34=0;
      managerVirtual(owner,0x14);return;
    }
    if(status!==0)return;
    if(token.field28!==0)token.field3c=1;
    else{
      const target=ownerVirtual(owner,owner.execution.field0,0x380,owner,0,0,0,0,6,-1);
      const links=createNativeReferenceLink(world);
      links.assign(token.field40.field8,target);
      links.assign(token.field8,target);
      const live=token.field14;
      if(live===null||live===0){token.field34=5;return;}
      token.field3c=Number(owner.execution.field330c===live);
    }
    const step=token.field3c;
    if(step===1){const value=token.field28;token.field44=90;token.field68=value;}
    else if(step===0){token.field44=64;token.field68=0;token.field6c=0;}
  }
  function executeSSIdleGoal(owner, token) {
    const status = token.field34;
    token.flag139 = 0;
    if (status === 0) token.field44 = 91;
    else if (status > 2 && status <= 4) token.field34 = 5;
  }
  // GoalMarkTerritory542f90..542fc0: captures status before the flag write.
  function executeMarkTerritoryGoal(owner,token) {
    const status=token.field34;token.flag139=1;
    if(status===0)token.field44=51;
    else if(status>2&&status<=4)token.field34=5;
  }
  function locomoteToPoint(owner, x, y) {
    owner.execution.field3cc4 = x;
    owner.execution.field3cc8 = y;
    clearNativeReferenceTarget(owner.execution.field3dc8);
    ownerVirtual(owner, owner.execution.field0, 0x84, 0, 5);
    createNativePetState(owner, world).newState(3);
  }
  function executeSSIdlePlan(owner, plan) {
    // Original uses reference dynamic_cast to PetSprite (bad_cast on failure).
    if (!known(owner?.execution?.field0)) owner = call("castNativeGoalOwnerToPet", owner);
    const status = plan.field34;
    const originalId = plan.field4;
    if (status === 0) plan.field34 = 1;
    switch (plan.field38) {
      case 0: {
        ownerVirtual(owner, owner.execution.field0, 0x740);
        owner.execution.flag3d72 = 1;
        const first = call("getScriptCallbackGlobals", owner).field2ac;
        const second = call("getScriptCallbackGlobals", owner).field2ac;
        const third = call("getScriptCallbackGlobals", owner).field2ac;
        const width = (third.right - third.left) | 0;
        const fourth = call("getScriptCallbackGlobals", owner).field2ac;
        const table = owner.execution.field0; // captured before either RNG call
        const randomY = -100 + ((randomSample(() => call("nextRandom")) >> 2) % 201);
        const top = first.top, bottom = first.bottom, originY = second.top;
        const y = (randomY + Math.trunc(((bottom - top) | 0) / 2) + originY) | 0;
        const randomX = -200 + ((randomSample(() => call("nextRandom")) >> 2) % 401);
        const x = (randomX + Math.trunc(width / 2) + fourth.left) | 0;
        ownerVirtual(owner, table, 0x6b4, x, y);
        break;
      }
      case 1:
        ownerVirtual(owner, owner.execution.field0, 0x3b0);
        break;
      case 4: {
        const second = plan.field24, first = plan.field14, table = owner.execution.field0;
        const choice = ((randomSample(() => call("nextRandom")) >> 2) % 2) === 0 ? 0x1f9 : 0x1df;
        ownerVirtual(owner, table, 0x6e0, choice, 0, first, second, 1);
        break;
      }
      case 8: {
        const goal = managerVirtual(owner, 0xc);
        const first = goal.field14, table = owner.execution.field0;
        const currentPet = call("getNativeCurrentPet");
        ownerVirtual(owner, table, 0x8a8, first, currentPet, 1, 0);
        managerVirtual(owner, 0x54);
        return;
      }
    }
    if (originalId !== plan.field4) return;
    const remainder = plan.field38 % 4;
    if (remainder === 2) {
      plan.field34 = 5;
      managerVirtual(owner, 0x50, plan);
    } else if (remainder === 3) managerVirtual(owner, 0x58);
  }
  return Object.freeze({ dispatchGoal, dispatchPlan, dispatchPettingGoal: dispatchGoal,
    dispatchPettingPlan: dispatchPlan, executeMetascriptPlan, executePauseGoal, executeIdleGoal, executeMarkTerritoryGoal, executeSSBringPropGoal, executeSSIdleGoal, executeSSIdlePlan, locomoteToPoint });
}
