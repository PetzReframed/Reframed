"""Check served startup modules and original STBL loading in a fresh browser."""

import argparse

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context()
        try:
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(args.url.rstrip("/") + "/tests/renderer")
            result = page.evaluate(r"""async () => {
              const [namesModule, resourcesModule, memoryModule, stateModule, heapModule] = await Promise.all([
                import('/petz/native-pet-state-names.js'), import('/petz/native-state-name-resources.js'),
                import('/petz/native-memory-destruction.js'), import('/petz/native-pet-state.js'), import('/shared/native-runtime-memory.js'),
                import('/petz/native-pet-bootstrap.js'), import('/petz/native-breed-dispatch.js'),
                import('/petz/native-download-area-loading.js'), import('/petz/native-adoption-area-initialization.js'),
              ]);
              const check = (condition, message) => { if (!condition) throw new Error(message); };
              const provider = await resourcesModule.loadNativeStateNameResources();
              const progress = [];
              const heap = heapModule.createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
              const globals = { field518: provider.module };
              // The same size-agnostic heap owns both receiver bytes and global
              // handles. Production shell/world initialization remains separate.
              const world = {
                ...provider.hostServices,
                ...heap.hostServices,
                getShlGlobals: () => globals,
                updateInitGasGuage(value) { check(value === globals, 'progress owner'); progress.push(value); },
                freeRawMemoryObject: heap.hostServices.freeNativePetConstruction,
              };
              const outcomes = [];
              for (const [id, count] of [[3000, 2], [1000, 86]]) {
                const machine = stateModule.constructNativeStateMachine({});
                namesModule.createNativePetStateNames({}, world).load(machine, id, count);
                const names = heap.resolvePointer(machine.field38), indices = heap.resolvePointer(machine.field3c);
                check(names.fieldc === 0 && indices.fieldc === 0, 'balanced locks');
                check(names instanceof Uint8Array && indices instanceof Uint8Array, 'raw receiver allocations');
                const data = world.globalLock(names.field18), indexBytes = world.globalLock(indices.field18);
                const offsets = new DataView(indexBytes.buffer, indexBytes.byteOffset, indexBytes.byteLength);
                const name = index => {
                  const start = offsets.getUint32(index * 4, true), end = data.indexOf(0, start);
                  check(end >= start, 'terminated name');
                  return String.fromCharCode(...data.subarray(start, end));
                };
                outcomes.push({ id, count, bytes: data.length, first: name(0), last: name(count - 1) });
                world.globalUnlock(names.field18); world.globalUnlock(indices.field18);
                const destruction = memoryModule.createNativeMemoryDestruction(world);
                destruction.deleteMemory(names, 1); destruction.deleteMemory(indices, 1);
              }
              check(Object.values(heap.diagnostics()).every(value => value === 0), 'all shared heap owners released');
              check(progress.length === 4, 'four XMemory constructors');
              const banner = new Uint8Array(256).fill(0xa5);
              const bannerLength = world.loadStringA(provider.module, 449, banner, banner.length);
              check(bannerLength > 0 && banner[bannerLength] === 0, 'original application banner string');
              check(new TextDecoder().decode(banner.subarray(0, bannerLength)).startsWith('Alley Catz move in like they own the place'), 'application RT_STRING owner');
              const [actors, pets, managers, areas, utilities] = await Promise.all([
                import('/petz/native-actor-storage.js'), import('/petz/native-pet-construction.js'),
                import('/petz/native-oberon-construction.js'),
                import('/petz/native-area-construction.js'), import('/petz/native-pet-utility-sprites.js'),
                import('/petz/native-shell-construction.js'), import('/petz/native-stack-destruction.js'),
              ]);
              const runtimeWorld = { ...heap.hostServices, nextUnixTime: () => 123,
                nextRandom: () => 20, getNativeNullSprite: () => null, getPettingScene: () => null };
              const managerBytes = heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5));
              const manager = managers.createNativeOberonStorage(heap, managerBytes);
              managers.bindNativeOberonGlobals(runtimeWorld, manager);
              const managerOps = managers.createNativeOberonConstruction(runtimeWorld);
              managerOps.construct(manager);
              check(runtimeWorld.global66a820 === manager.field4.fieldc, 'current scene aliases manager');
              managerOps.destroy(manager);
              check(heap.diagnostics().heapAllocations === 0, 'manager releases four zero allocations');
              const actorBytes = runtimeWorld.allocateNativePetConstruction(0x4be4);
              const actor = actors.createNativeActorStorage(heap, actorBytes, 'pet');
              pets.createNativePetConstruction(actor, runtimeWorld).construct(1);
              const info = actor.execution.field4b64;
              check(info instanceof Uint8Array && info.length === 0x5bc88, 'native PetzInfo owner');
              check(heap.readPointer(actorBytes, 0x4b64) === info, 'actor resource pointer aliases bytes');
              check(info.field1414.field1e274.field118fc === 100, 'adult LnZ constructed and reset');
              check(info.field1414.field3c4e8.field11900 === 130, 'juvenile LnZ constructed and reset');
              const actorStorage = heap.diagnostics();
              managerOps.construct(manager);
              // Platform options and uninitialized native automatic storage are
              // explicit test inputs; all Crib/utility constructors are real.
              const shell = { field4fc: 3, field278: 0, flag2b: 0, field378: 0 };
              const options = new Map();
              Object.assign(runtimeWorld, {
                getScriptCallbackGlobals: () => shell,
                getNativeAreaConstructionScratch: () => new Uint8Array(0x34).fill(0x7d),
                readNativeHostOption(owner, key, cell) { if (options.has(key)) cell.field0 = options.get(key); },
                writeNativeHostOption(owner, key, cell) { options.set(key, cell.field0); },
                getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
                getAlpoInitializationRegistry: () => ({ get actors() { return manager.actors; },
                  get count() { return manager.actorCount; }, minimumId: 100 }),
                resolveReferenceLinkHead: (target, offset) => target.execution[`field${offset.toString(16)}`],
              });
              const crib = areas.createNativeAreaConstruction(runtimeWorld).createCrib();
              utilities.createNativePetUtilitySprites(actor, runtimeWorld).setup();
              check(manager.sceneReferences[0].fieldc === crib, 'constructed Crib registered');
              check(runtimeWorld.global66a820 === null, 'hidden Crib does not become current scene');
              check(manager.actorCount === 3, 'three actual utility actors');
              const utilityIds = manager.actors.slice(0, 3).map((utility, index) => {
                check(heap.pointerWords(crib.field110)[index] === utility, 'Crib holds same actor owner');
                check(actor.execution[`field${(0x4ad0 + index * 16).toString(16)}`].fieldc === utility,
                  'pet intrusive reference holds utility owner');
                return utility.execution.field3694;
              });
              check(heap.stackDiagnostics().frames === 0, 'native construction stack frames released');
              // Actor destruction remains separate work. This isolated browser
              // context ends with a live constructed actor, not simulated cleanup.
              const [startupResources, breedConstruction] = await Promise.all([
                import('/petz/native-texture-resources.js'), import('/petz/native-breed-construction.js'),
              ]);
              const startup = await startupResources.loadNativeStartupResources({breedId: 'cat-767cdc04a0d124a6'});
              const breedHeap = heapModule.createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0xa5)});
              const breedWorld = {...breedHeap.hostServices, ...startup.hostServices,
                nextUnixTime: () => 123, nextRandom: () => 0, getNativeNullSprite: () => null,
                resolveReferenceLinkHead: (owner, offset) => owner.execution[`field${offset.toString(16)}`],
              };
              const factory = await breedConstruction.createNativeBreedConstruction(startup.modules[0], startup.breedModuleBytes, breedHeap, breedWorld);
              Object.assign(breedWorld, factory.hostServices);
              const loadInfo = new Uint8Array(0x430);
              new DataView(loadInfo.buffer).setInt16(0, 1234, true);
              const concrete = factory.getSprite(loadInfo, startup.library);
              check(concrete.execution.field0 === factory.tables.root, 'concrete module root');
              check(concrete.execution.field3430.field0 === factory.tables.update, 'concrete Host table');
              check(concrete.execution.field3692 === 1234 && concrete.execution.field3694 === -1, 'native LoadInfo identity');
              for (const [owner, name, type] of [[1, 'CAT', 'BHD'], [1, 'CAT', 'SCP'], [0, 'ACSND', 'TXT']]) {
                const resource = startup.hostServices.findResource(startup.modules[owner], name, type);
                check(resource !== null, `startup ${type} owner`);
                const handle = startup.hostServices.loadResource(startup.modules[owner], resource);
                check(startup.hostServices.lockResource(handle).length === resource.size, `startup ${type} bytes`);
                startup.hostServices.freeResource(handle);
              }
              check(startup.diagnostics().outstandingLoads === 0, 'startup resource leases released');
              const [adoptionResources, filmstrips, filmFrames, adoptionSprites, adoptionDoors, adoptionGeometry] = await Promise.all([
                import('/petz/native-adoption-resources.js'), import('/petz/native-filmstrip-loading.js'),
                import('/petz/native-filmstrip-frames.js'), import('/petz/native-adoption-sprite-construction.js'),
                import('/petz/native-adoption-door.js'), import('/petz/native-adoption-geometry.js'),
                import('/petz/native-adoption-sprite-initialization.js'),
              ]);
              const common = startup.modules.find(module => module.container === 'Petz 5 Rez.dll');
              check(common !== undefined, 'original common module owner');
              const adoption = await adoptionResources.loadNativeAdoptionResources({moduleRegistry: startup.moduleRegistry});
              check(adoption.modules[1] === common, 'adoption preserves startup common owner');
              const toyResources = await import('/petz/native-toy-resources.js');
              const toys = await toyResources.loadNativeToyResources({moduleRegistry: startup.moduleRegistry});
              const toyNames = [];
              check(toys.modules[4] === common, 'toy models preserve canonical common owner');
              for (const owner of toys.modules.slice(0,4)) {
                const output = new Uint8Array(80), loadString = (await import('/petz/native-load-string.js')).createNativeLoadStringA(toys.hostServices);
                const count = loadString.loadStringA(owner, 1002, output, output.length);
                toyNames.push(new TextDecoder().decode(output.subarray(0, count)));
                const descriptor = toys.hostServices.findResource(owner, 1003, '10');
                const lease = toys.hostServices.loadResource(owner, descriptor);
                check(toys.hostServices.lockResource(lease).length === 76, 'original toy descriptor bytes');
                toys.hostServices.freeResource(lease);
              }
              check(toys.diagnostics().outstandingLoads === 0, 'toy resource leases released');
              const filmHeap = heapModule.createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(size).fill(0xa5)});
              const filmGlobals = {flag18: 0, field38: '', field518: common, field528: [], field52c: 0, field51c: [], field520: 0};
              const filmWorld = {...filmHeap.hostServices, ...adoption.hostServices,
                getShlGlobals: () => filmGlobals,
                getRawMemoryErrorState: () => ({code: 0, previousCode: 0, parameter: ''}),
                getNativeFilmstripStackBytes: size => new Uint8Array(size).fill(0xa5), updateInitGasGuage() {},
              };
              filmstrips.initializeNativeFilmstripCache(filmWorld, filmHeap);
              const loading = filmstrips.createNativeFilmstripLoading(filmWorld), frames = filmFrames.createNativeFilmstripFrames(filmWorld);
              const adoptionFrames = [], loadedStrips = [];
              for (const [file, group, expected] of [
                ['Adpt', 'SizeA', [87,0,644,360]],
                ['AdptIcon_CatF', 'NormA', [135,122,154,140]],
                ['AdptIcon_CatM', 'NormA', [135,122,154,140]],
                ['AdptIcon_DogF', 'NormA', [135,122,154,140]],
                ['AdptIcon_DogM', 'NormA', [135,122,154,140]],
                ['AdptDoor', 'DoorA', [315,238,434,351]],
              ]) {
                // Original Sprite_Adpt/Door leave their library null; XMemory
                // resolves these common resources through Shell globals.
                const strip = loading.construct(filmWorld.allocateNativePetConstruction(0x150), null);
                check(loading.load(strip, `\\Art\\Sprites\\Adpt\\${file}.spr`), `${file} loaded`);
                const index = frames.find(strip, group);
                check(index >= 0, `${file} named frame`);
                const rectangle = frames.rectangle(strip, {}, index);
                const actual = [rectangle.field0, rectangle.field4, rectangle.field8, rectangle.fieldc];
                check(JSON.stringify(actual) === JSON.stringify(expected), `${file} original bounds`);
                adoptionFrames.push({file, index, bounds: actual});
                loadedStrips.push(strip);
              }
              // Isolated geometry composition, not ENV Area or InitAdpt startup.
              const adpt = adoptionSprites.constructNativeAdoptionEnvironmentSprite(filmHeap,
                filmWorld.allocateNativePetConstruction(0x3d2c), filmWorld, adoption.modules[0]);
              for (const [index, field] of ['field3c24','field3d08','field3d0c','field3d10','field3d14'].entries())
                adpt.execution[field] = loadedStrips[index];
              const door = adoptionDoors.createNativeAdoptionDoor(filmWorld).construct(filmWorld.allocateNativePetConstruction(0x3ca4));
              door.execution.field3c24 = loadedStrips[5];
              door.execution.field3c24.field112 = frames.find(loadedStrips[5], 'DoorA');
              adpt.execution.field3d1c = door;
              adoptionGeometry.createNativeAdoptionGeometry(filmWorld).update(adpt, 0);
              const rectangle = (actor, offset) => [0,4,8,12].map(i => actor.execution[`field${(offset+i).toString(16)}`]);
              check(JSON.stringify(rectangle(adpt,0x3c60)) === '[183,253,303,285]', 'original adoption button geometry');
              check(JSON.stringify(rectangle(adpt,0x3cc4)) === '[188,258,207,276]', 'original first icon geometry');
              check(JSON.stringify(rectangle(adpt,0x3cd4)) === '[190,290,209,308]', 'original second icon geometry');
              check(JSON.stringify(rectangle(door,0x140)) === '[315,238,434,351]', 'original Door draw rectangle');
              check(JSON.stringify(rectangle(door,0x3c78)) === '[363,321,404,342]', 'original Door lock geometry');
              check(filmHeap.stackDiagnostics().frames === 0, 'filmstrip automatic storage released');
              check(filmHeap.diagnostics().globalLocks === 0, 'filmstrip raw locks released');
              check(adoption.diagnostics().outstandingLoads === 0, 'adoption resource leases released');
              check(filmstrips.getNativeFilmstripCache(filmWorld).field4 === 6, 'six original cached SPR resources');
              return { outcomes, resources: provider.diagnostics(), actorStorage, utilityIds, concreteBreed: factory.evidence.name,
                adoptionFrames, adoptionBytes: adoption.diagnostics().sourceBytes,
                toyNames, toyBytes: toys.diagnostics().sourceBytes };
            }""")
            assert result["outcomes"] == [
                {"id": 3000, "count": 2, "bytes": 1125,
                 "first": "++++++++++eCatGS_NOTASTATE", "last": "++++++++++eCatGS_attacking"},
                {"id": 1000, "count": 86, "bytes": 2249,
                 "first": "eCatState_NOTASTATE", "last": "eCatState_jumpInFunnel"},
            ], result
            assert result["resources"] == {
                "sourceBytes": 124346, "resources": 99, "loads": 3, "releases": 3, "outstandingLoads": 0,
            }, result
            assert result["actorStorage"] == {
                "heapAllocations": 1589, "globalAllocations": 0,
                "globalLocks": 0, "allocatedBytes": 403800,
            }, result
            assert result["utilityIds"] == [4000, 4001, 4002], result
            assert result["concreteBreed"] == "Alley Cat.cat", result
            assert len(result["adoptionFrames"]) == 6, result
            assert result["adoptionBytes"] == 14701611, result
            assert result["toyNames"] == ["Milk_X1", "Ball_Y1", "Bone_X1", "Ball_S1"], result
            assert result["toyBytes"] == 3978166, result
            assert not errors, "\n".join(errors)
            print("PASS: startup module graph, original STBL, shared memory, concrete Alley GetSprite, six original adoption Filmstrips and four starter-toy resource owners")
        finally:
            context.close()
            browser.close()


if __name__ == "__main__":
    main()
