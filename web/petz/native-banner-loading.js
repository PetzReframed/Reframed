import {restoredCounterpartText} from './native-restored-counterpart-text.js';
import {isNativeEnchantedBoxBannerTable} from './native-enchanted-box-construction.js';
import {isNativeHauntedBoxGhostBannerTable} from './native-haunted-box-ghost.js';
import {isNativePictureFrameBannerTable} from './native-family-room-picture-frame.js';
import {isNativeFamilyRoomToyBannerTable} from './native-family-room-toy-construction.js';
import {isNativeAdoptionBallBannerTable} from './native-adoption-ball-construction.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeMemoryLoading } from './native-memory-loading.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { isNativeBreedBannerVtable } from './native-breed-construction.js';
import { createNativeBannerParser } from './native-banner-parser.js';
import { isNativeDownloadAreaBannerTable } from './native-download-area-construction.js';
import { isNativeStarterToyBannerTable } from './native-adoption-starter-toy-construction.js';

// BannerAble::GetBannerDataFromFile4b3af0..4b3b93. This loads banner TXT,
// not behavior bytecode. Captured virtual8 selects this body; it then reloads
// the member's live table for virtual4 (420910, actor+4 resource libraries).
// The output is a native 12-byte vector at actor+3650. No vector clearing is
// performed here. Failed XLoad only logs; a reached parser error retains its
// writes and native ErrorType unwinds the constructed temporary XMemory.
export function createNativeBannerLoading(world) {
  const fail = name => { throw new Error(`Native banner loading requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name](...args);
    if (result?.then) fail(`synchronous ${name}`);
    return result;
  };
  const known = table => isNativeEnchantedBoxBannerTable(table) || isNativeHauntedBoxGhostBannerTable(table) || isNativePictureFrameBannerTable(table) || isNativeFamilyRoomToyBannerTable(table) || isNativeBreedBannerVtable(table) || isNativeStarterToyBannerTable(table) || isNativeAdoptionBallBannerTable(table) ||
    [0x5b54cc, 0x5b605c, 0x5b7604, 0x5b7de4, 0x5b887c, 0x5b9294].includes(table?.address);
  function loadNativeBreedBanner(actor, member, capturedTable, path, output) {
    if (!known(capturedTable)) return call('invokeUnknownNativeBannerVirtual', actor, member, capturedTable, 8, path, output);
    const heap = nativeRuntimeMemoryFor(actor);
    if (!heap || nativeRuntimeMemoryFor(member) !== heap) fail('shared actor/member heap');
    const actorBytes = heap.bytes(actor), memberBytes = heap.bytes(member);
    if (memberBytes.byteOffset !== actorBytes.byteOffset + 0x364c) fail('actual embedded BannerAble receiver');
    const table = member.field0;
    const libraries = known(table) ? actor.execution.field4
      : call('invokeUnknownNativeBannerVirtual', actor, member, table, 4);
    return loadFile(heap, libraries, path, output);
  }
  function loadNativeDownloadAreaBanner(area, member, capturedTable, path, output) {
    if (!isNativeDownloadAreaBannerTable(capturedTable)) return call('invokeUnknownNativeBannerVirtual', area, member, capturedTable, 8, path, output);
    const heap = nativeRuntimeMemoryFor(area);
    if (!heap || nativeRuntimeMemoryFor(member) !== heap) fail('shared Area/member heap');
    if (heap.bytes(member).byteOffset !== heap.bytes(area).byteOffset + 0xc18) fail('actual DownloadArea BannerAble receiver');
    const table = member.field0;
    const restored=restoredCounterpartText(world,area);
    if(restored && isNativeDownloadAreaBannerTable(table)){
      const owner=heap.owner(output),offset=heap.bytes(output).byteOffset-heap.bytes(owner).byteOffset;
      const views=createNativeHeapRecordViews(heap,owner);views.pointers.add(offset);
      const input=Uint8Array.from(restored.banner+'\0',c=>c.charCodeAt(0));
      return createNativeBannerParser(world).parse(input,views.record(offset,12),true);
    }
    const libraries = isNativeDownloadAreaBannerTable(table) ? area.fieldaec
      : call('invokeUnknownNativeBannerVirtual', area, member, table, 4);
    return loadFile(heap, libraries, path, output);
  }
  function loadFile(heap, libraries, path, output) {
    const scratch = call('getNativeBannerLoadScratch', 32);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 32) fail('32-byte XMemory stack backing');
    const local = heap.registerStackStorage(scratch), raw = createNativeRawMemory(world);
    let constructed = false;
    try {
      raw.construct(local, libraries); constructed = true;
      const code = createNativeMemoryLoading(world).load(local, path, 'rt', 4, false);
      if (code !== 0) call('reportRawMemoryDiagnostic', 0x647f68);
      else {
        raw.lock(local, false, false);
        if (nativeRuntimeMemoryFor(output) !== heap || heap.bytes(output).length < 12) fail('shared banner vector backing');
        const owner = heap.owner(output), offset = heap.bytes(output).byteOffset - heap.bytes(owner).byteOffset;
        const views = createNativeHeapRecordViews(heap, owner); views.pointers.add(offset);
        const vector = views.record(offset, 12);
        if (world.parseNativeBannerText === undefined) createNativeBannerParser(world).parse(local.field4, vector);
        else call('parseNativeBannerText', local.field4, vector);
        raw.unlock(local);
      }
      constructed = false;
      createNativeMemoryDestruction(world).destroy(local);
      heap.releaseStackStorage(local);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (constructed) createNativeMemoryDestruction(world).destroy(local);
        heap.releaseStackStorage(local);
      }
      throw error;
    }
  }
  return { hostServices: { loadNativeBreedBanner }, loadNativeBreedBanner, loadNativeDownloadAreaBanner };
}
