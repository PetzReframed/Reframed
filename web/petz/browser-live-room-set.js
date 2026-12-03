// The first Petz 4 visit prepares the verified art while the game keeps running.
// Only the native scene transition needs a checkpoint and exclusive access.
export function createBrowserLiveRoomSet({world,heap,registry,uiConfiguration,registerExclusiveModules,onFatal,ready,runTask,atCheckpoint}) {
  let preparedRooms = world.restoredRoomSet;
  let changeRoom = null;
  let pending = false;

  return async function switchRoomSet(mode,data) {
    if (mode !== 'classic' && mode !== 'restored') throw Error('Unknown room set.');
    if (!ready() || pending) return false;
    if (mode === (world.restoredRoomSet ? 'restored' : 'classic')) return true;

    pending = true;
    try {
      const resources = await import('./native-texture-resources.js');
      if (mode === 'restored' && !preparedRooms) {
        await resources.prepareRestoredRoomSet(registry,data);
        preparedRooms = data;
      }
      const {createNativeRoomSetSwitch} = await import('./native-room-set-switch.js');
      changeRoom ??= createNativeRoomSetSwitch({
        world, heap, registerExclusiveModules, runTask, onFatal,
        setResourceProfile: profile => resources.setNativeRoomResourceProfile(registry,profile)
      });
      return await atCheckpoint(async () => {
        await changeRoom(mode,mode === 'restored' ? preparedRooms : null);
        uiConfiguration.roomSet = mode;
        return true;
      });
    } finally {
      pending = false;
    }
  };
}
