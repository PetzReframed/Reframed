import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativeMouseAreaExit} from './native-mouse-area-exit.js';
import {createNativeMouseTarget} from './native-mouse-target.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {NATIVE_LAIR_TABLES,isNativeLairTable} from './native-family-room-lair.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Cats eat mice (port addition, deliberate deviation, off by default; General
// Options > Pets, PETZ_CATS_EAT_MICE). The original never lets a pet eat a
// Mouse: GoalEat::Filter 53c040 refuses it as food (adjective 12 at most 50,
// 53c1ad) and MeetFoodFinickinessRequirement 4fea20 has no rule for it. With
// the option on, those two tests accept a Mouse for a lively cat, and the
// original eating path does the rest: GoalEat::Execute 53c5f0 sends a cat to
// stalk and pounce (Plan 92), then to eat what it holds (Plan 23, State 36).
// Nothing is added to the goal registry, the plans, the states, the adjectives
// or a saved format.
// isMouseFoodFor reads the one flag (world.nativeCatsEatMice) before anything
// else: off, it answers false without another read, write or random draw.
export const NATIVE_CAT_MOUSE_LIVELINESS=90;
export function createNativeCatMouseFood(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native cat Mouse food requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native cat Mouse food requires synchronous ${name}.`);return r;},low=x=>(Number(x)&255)!==0;
 const isMouse=sprite=>sprite?.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root;
 // True only for: the option on; a Mouse, not a Cockroach (+3d5c), that the
 // cursor does not hold (+3c38); a cat (species adjective 1 is 0 and IsCat +14,
 // which leaves the Bunny out); not newborn (+47c), not an infant (+480) and
 // not paired with a newborn or its mother (+4900), the stalk goal's own
 // descriptor limits; Liveliness (trait 0, GetTraitValue2 +414) of 90 or more,
 // read as lureMouse reads Intelligence (542716).
 function isMouseFoodFor(cat,sprite){
  if(world.nativeCatsEatMice!==true)return false;
  if(!isMouse(sprite)||sprite.execution.flag3d5c!==0)return false;
  const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
  if(sprite.execution.field3c38===cursor)return false;
  const child=createNativeGoalGiftFilter(world).child,v=(slot,...args)=>child(cat,cat.execution.field0,slot,...args);
  if(v(0x18c,1)!==0||!low(v(0x14)))return false;
  if(low(v(0x47c))||low(v(0x480))||(cat.execution.field4900&65535)!==65535)return false;
  return v(0x414,cat,0)>=NATIVE_CAT_MOUSE_LIVELINESS;
 }
 // EventIngested 501f50 ends with the eaten sprite's +6c(1), its deletion. A
 // Mouse is one of the world's five MouseSprites (4f21e0), which the other
 // Mouse's idle state reads (+45c): deleted, the game would stop. An eaten
 // Mouse goes home instead, by the two calls a room change makes for it:
 // ResetMouse (+468, 4cc3a0; Area exit 4af3c0), then its home Lair's Host +14
 // (Area entry 4af9b0), the Lair numbered +3d60 that its own state 1 enters
 // (52ad70). A room without Lairs leaves it in state 1, as a room change does.
 // Keyed on the class, not the flag: only the option makes a Mouse food, and
 // one eaten after the option was switched off mid-meal must still not be
 // deleted. False for any other sprite, which keeps the original deletion.
 function eaten(sprite){
  if(!isMouse(sprite))return false;
  createNativeMouseAreaExit(world).exit(sprite);
  const hosts=createNativeMouseTarget(world).hosts(),index=sprite.execution.field3d60;
  if(hosts.field4>index){const lair=nativeRuntimeMemoryFor(hosts.field0).pointerWords(hosts.field0)[index];if(!isNativeLairTable(lair?.execution?.field0))throw Error('Native cat Mouse food requires a canonical Lair.');createNativeLairPhases(world).invokeHost(lair,NATIVE_LAIR_TABLES.host,0x14,sprite,0);}
  return true;
 }
 return{isMouseFoodFor,eaten};
}
