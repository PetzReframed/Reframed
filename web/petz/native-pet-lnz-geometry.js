import { createNativeLnzAverage } from "./native-lnz-average.js";
import { createNativeGeometryRebuild } from "./native-geometry-rebuild.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { createNativeBallzAppearance } from "./native-ballz-appearance.js";
import { nativePetzInfoTraits } from "./native-petz-info-storage.js";

// PetSprite virtual8f0 UpdateLinezFileStuff57da00..57db06. Reads the age
// biorhythm at PetzInfo.field9b0.field0[8], blends the owned root LnZ, changes
// both live Fudgers, reloads actual Ballz geometry, applies457870, then reads
// fresh PetzInfo scale fields. The original has no clamp on age or weight; here
// the age is taken within 0..200 (see reload), so the weight is -113..100. The
// 53-bit x87 multiplier/divider followed by _ftol is preserved.
//
// Synchronous actor-first world services when reached:
// getPetLnzAgeTrait(actor,trait) optional known5a95bc+c45b580 override;
// averagePetLnz(actor,root,adult,juvenile,weight) optional473500 override;
// reloadPetBallzGeometry(actor,ballz,root) optional4544b0 override, otherwise
// actual Ballz pointer enters createNativeGeometryRebuild. Optional legacy
// getPetLnzGeometryNodeKey(actor,ballz) retains callers using stable frame keys.
// Optional adjustPetLnzGeometry(actor,ballz,PetzInfo.field9c0) overrides457870;
// the default restores native colors, textures, overrides and bound clothing.
const fail=name=>{throw new Error(`Native pet LnZ geometry requires ${name}.`);};
const signed=value=>{
  if(!Number.isInteger(value)||value < -2147483648||value>2147483647)fail("signed DWORD");
  return value;
};
const record=value=>{
  if(!value||typeof value!=="object"||Array.isArray(value))fail("live receiver");
  return value;
};
export function createNativePetLnzGeometry(actor,world) {
  const state=()=>record(actor?.execution), info=()=>record(state().field4b64);
  const call=(name,...args)=>{
    if(typeof world?.[name]!=="function")fail(name);
    const result=world[name].call(world,actor,...args);
    if(result&&typeof result.then==="function")fail(`synchronous ${name}`);
    return result;
  };
  function reload() {
    const trait=record(nativePetzInfoTraits(info().field9b0?.field0)?.[8]);
    let age;
    if(world?.getPetLnzAgeTrait!==undefined)age=call("getPetLnzAgeTrait",trait);
    else {
      if(trait.field0?.address!==0x5a95bc)fail("getPetLnzAgeTrait for unknown virtual+c");
      age=trait.field4;
    }
    // Port deviation (petz/engine/bugs/original/age-or-fatness-outside-0-to-100-shapes-the-pet.md): the blend takes the age within 0..200. A pet file can hold any
    // 32-bit value and the original blends with it unclamped: up to 200 the pet is drawn as the original draws it
    // (past the adult shape, as far again as a newborn is from it); beyond, and below 0, as the nearest end.
    age=Math.max(0,Math.min(200,signed(age)));
    let early=0, mature=0;
    if(age<12)early=Math.trunc(((12-age)|0)*2)|0;
    else mature=Math.trunc((((age-12)|0)*100)/88)|0;
    const root=record(info().field1414), weight=(100-mature)|0;
    if(world?.averagePetLnz!==undefined)call("averagePetLnz",root,root.field1e274,root.field3c4e8,weight);
    else createNativeLnzAverage(world).average(root,root.field1e274,root.field3c4e8,weight);
    const target=(-early)|0, fudgers=createNativeFudgerControls(actor,world);
    fudgers.setFudgerNow(0xed0,target);fudgers.setFudgerNow(0xe18,target);
    const liveRoot=record(info().field1414), ballz=state().field3080;
    if(world?.reloadPetBallzGeometry!==undefined)call("reloadPetBallzGeometry",ballz,liveRoot);
    else createNativeGeometryRebuild(actor,world).reload(
      world?.getPetLnzGeometryNodeKey === undefined ? ballz : call("getPetLnzGeometryNodeKey",ballz),liveRoot);
    const liveInfo=info();
    if(world?.adjustPetLnzGeometry!==undefined)call("adjustPetLnzGeometry",state().field3080,record(liveInfo.field9c0));
    else createNativeBallzAppearance(actor,world).adjust(state().field3080,record(liveInfo.field9c0));
    state().field31cc=signed(info().field12d10);
    state().field31f4=signed(info().field12d14);
  }
  return {reload};
}
