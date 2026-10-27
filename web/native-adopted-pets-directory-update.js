// DirSpyTask::UpdateAdoptedPets 41c510. A change the game itself announced
// (watcher+15 set by Adopt Now/live save before SetEvent) takes only the short
// path: clear the byte, retire both empty scratch vectors, return. The full
// rescan of a foreign change (41c5c4..41d452) remains an explicit boundary.
export function createNativeAdoptedPetsDirectoryUpdate(world){
 const fail=n=>{throw Error(`Native adopted-pets directory update requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0;
 function update(owner,path){
  if(!(Number(owner?.flag15)&255))return call('rescanNativeAdoptedPets41c5c4',owner,path);
  const scan=call('allocateNativePetConstruction',0),scratch=call('allocateNativePetConstruction',0); //478420, then 463ff0(0)
  owner.flag15=0; //4098f0 diagnostic is RET
  if(!nil(scratch))call('freeNativePetConstruction',scratch); //519180 over an empty range, 406510
  if(!nil(scan))call('freeNativePetConstruction',scan); //478450
  return 0;
 }
 return{update};
}
