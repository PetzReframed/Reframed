import { createNativeGenomeStartup, nativeGenomeValues } from "./native-genome-startup.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { adoptionBehaviorLevels } from "./native-adoption-variants.js";
import { randomSample } from "./goal-selection.js";

// Hash-verified module virtual450 bodies. Entries are [index, level, category].
// Species bits come from actual14/18 bodies/imports, never module filenames.
export const NATIVE_BREED_GENOME_EVIDENCE = Object.freeze([
  {"name":"Alley Cat.cat","rva":4528,"size":603,"sha256":"574fe63659bf99942b7eadf3f3a58228285b0a409e673d36a535cd06bb6073fd","ops":[[0,3,1],[1,1,1],[2,3,1],[3,3,1],[4,3,1],[5,3,1],[6,1,1],[7,1,1],[8,1,1],[10,6,1],[20,3,1],[11,5,1],[12,3,1],[14,1,1],[15,3,1],[15,3,0],[17,3,0],[19,3,0],[23,1,0],[31,1,0],[28,0,0],[32,3,0],[33,1,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"B+W Shorthair.cat","rva":4640,"size":357,"sha256":"6f005dfa96a2aca98d9eb023cddd3dfabfbb215da40d7a56cd91bcd1a592ee67","ops":[[0,3,1],[1,1,1],[2,3,1],[3,5,1],[4,1,1],[5,3,1],[6,1,1],[7,1,1],[14,3,1],[15,3,1],[31,1,0],[28,1,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"copyStates":[14,10]},
  {"name":"Bunny.cat","rva":6720,"size":335,"sha256":"02f5d0fa2fd625bf24c3ac5d474b6e65b637e6918af35279d62d90e05c12d54a","ops":[[0,1,1],[1,1,1],[2,1,1],[3,1,1],[4,1,1],[5,0,1],[6,3,1],[7,3,1],[14,2,1],[15,2,1],[31,1,0],[28,3,0]],"cat":0,"catTarget":4608,"dog":0,"dogTarget":4592,"copyStates":[]},
  {"name":"Calico.cat","rva":4480,"size":513,"sha256":"ebd67c55b7bc5d54bb5ca564e8bfa26fdbd183c7c641c6c3ae0e818c78887188","ops":[[0,3,1],[1,3,1],[2,1,1],[3,3,1],[4,1,1],[5,3,1],[6,3,1],[16,{"chance":25},1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"colorTail":10},
  {"name":"Chinchilla Persian.cat","rva":4544,"size":646,"sha256":"3b7b4e915770b602fb6763b98b2d30a162a6551293426066ac02a8aa1f851f8d","ops":[[0,2,1],[1,3,1],[2,1,1],[3,3,1],[4,1,1],[5,6,1],[6,2,1],[7,5,1],[12,6,1],[13,3,1],[18,3,0],[28,5,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"copyStates":[10],"colorTail":10},
  {"name":"Desert Lynx.cat","rva":4544,"size":170,"sha256":"64e504bb372aeb1fd61c30561fe29cf728b39ef7698e88ef7dbf4aa0ec2af762","ops":[[0,3,1],[1,3,1],[2,1,1],[3,3,1],[4,6,1],[5,3,1],[6,3,1],[7,5,1],[13,4,1],[16,1,1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Egyptian Mau.cat","rva":4544,"size":155,"sha256":"79cc6d213971af779007696d20e0af15f571974bf3bfa6118056675bdcc1c522","ops":[[0,3,1],[1,3,1],[2,1,1],[3,3,1],[4,6,1],[5,5,1],[8,5,1],[10,3,1],[6,3,1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Honey Bear.cat","rva":4544,"size":200,"sha256":"37daa84b8fff9104fe78bfa36e0b45b35603f0a9a96bb1c01af8d040d846dd7d","ops":[[0,1,1],[1,2,1],[2,1,1],[3,2,1],[4,1,1],[5,1,1],[6,3,1],[9,0,1],[10,0,1],[14,2,1],[15,1,1],[16,5,1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Japanese Bobtail.cat","rva":4480,"size":260,"sha256":"dc676b710d3a513f1d73a37a090098cc4a9abe82957e08b40c55e40926bb5e83","ops":[[0,3,1],[1,1,1],[2,1,1],[3,3,1],[4,1,1],[5,3,1],[6,3,1],[10,5,1],[14,3,1],[15,3,1],[16,3,1],[19,5,0],[32,3,0],[35,3,0],[15,5,0],[36,5,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Maine Coon.cat","rva":4480,"size":230,"sha256":"62fa6cfe9669900a6069453eab63ad8620a89b1a62c6fb866166ccc9465c57c4","ops":[[0,3,1],[1,1,1],[2,1,1],[3,3,1],[4,1,1],[5,3,1],[6,3,1],[10,5,1],[14,3,1],[15,3,1],[16,3,1],[19,3,0],[32,3,0],[35,3,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Orange Shorthair.cat","rva":4640,"size":670,"sha256":"51e731e7f2530073cab8968dbc0f9be25ab0de15d5311a85011a9d29e098685c","ops":[[0,3,1],[1,3,1],[2,1,1],[3,1,1],[4,1,1],[5,1,1],[6,3,1],[14,1,1],[15,3,1],[15,3,0],[18,3,0],[35,1,0],[36,1,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"copyStates":[4,6],"colorTail":10},
  {"name":"Persian.cat","rva":4640,"size":676,"sha256":"4ffadfe891337248504869c4f08b72e013bbba44ba783def846407931a09c776","ops":[[0,1,1],[1,3,1],[2,1,1],[3,2,1],[4,6,1],[5,1,1],[6,1,1],[15,1,1],[15,3,0],[17,3,0],[19,3,0],[27,1,0],[34,1,0],[35,1,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"copyStates":[6],"colorTail":20},
  {"name":"Russian Blue.cat","rva":4544,"size":125,"sha256":"a5bd6f9f1c19ee9ab19655d8b0d190d2e97d56d3dcabca0f522ede5369282ae6","ops":[[0,3,1],[1,3,1],[2,1,1],[3,3,1],[4,6,1],[5,6,1],[6,3,1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Scottish Fold.cat","rva":4448,"size":260,"sha256":"6539ee0a2b3e156329b6bc321c78ffe2ad3bb3f47a8f9e0da04a61049f01ed90","ops":[[0,2,1],[1,2,1],[2,1,1],[3,3,1],[4,1,1],[5,6,1],[6,2,1],[10,5,1],[14,3,1],[15,3,1],[16,3,1],[7,3,1],[20,1,1],[19,3,0],[32,3,0],[35,3,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Siamese.cat","rva":4592,"size":662,"sha256":"1fd1554f334afbe9e9460e4c4a5c8f052f227d4124e32ec6614b3dce3ee3a542","ops":[[0,1,1],[1,1,1],[2,3,1],[3,3,1],[4,6,1],[5,3,1],[6,1,1],[7,1,1],[8,1,1],[9,3,1],[10,3,1],[15,3,1],[15,1,0],[17,1,0],[29,3,0],[31,3,0],[34,1,0],[35,1,0],[36,1,0]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624,"colorTail":90},
  {"name":"Tabby.cat","rva":4528,"size":173,"sha256":"e8b356b09951c06e91dd5a6ff6cd16d5ae1a8b338ef47b6801a753da7916ae0b","ops":[[0,3,1],[1,5,1],[2,1,1],[3,3,1],[4,6,1],[5,6,1],[6,3,1],[15,3,1],[16,{"chance":50},1]],"cat":1,"catTarget":5220240,"dog":0,"dogTarget":4952624},
  {"name":"Bulldog.dog","rva":4688,"size":317,"sha256":"302da468f7f1384aea604774547001a4babdc5e0f52c95e0dd59596e0837b04b","ops":[[0,1,1],[1,1,1],[2,3,1],[3,5,1],[4,6,1],[5,1,1],[6,3,1],[10,6,1],[15,1,1],[28,3,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240,"copyStates":[11]},
  {"name":"Chihuahua.dog","rva":4576,"size":331,"sha256":"a29da9b4bd98839fc17b9b7951b56fdae212bfb819649bf7881e7bc847f664fd","ops":[[0,3,1],[1,3,1],[2,1,1],[3,2,1],[4,3,1],[5,2,1],[6,1,1],[7,6,1],[8,6,1],[15,3,1],[36,1,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240,"copyStates":[11]},
  {"name":"Dachshund.dog","rva":4528,"size":125,"sha256":"1ba1ac16f61bd8d619522125cd97375dc0c362fa3452e3c17d34df676ea1c50d","ops":[[0,3,1],[1,3,1],[2,2,1],[3,3,1],[4,1,1],[5,1,1],[6,1,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Dalmatian.dog","rva":4480,"size":170,"sha256":"121f3f8de1ae86cea7fb6c01706ea5456567c52fb7163bc184e5ae89c66b6de5","ops":[[0,3,1],[1,3,1],[2,1,1],[3,2,1],[4,6,1],[5,6,1],[6,2,1],[10,1,1],[14,1,1],[15,1,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"German Shepherd.dog","rva":4688,"size":331,"sha256":"19fe17e5437279e69c2e27964c1475f9aab4e888618ed242d1acb0de32dbc230","ops":[[0,2,1],[1,2,1],[2,1,1],[3,5,1],[4,6,1],[5,3,1],[6,3,1],[10,6,1],[15,1,1],[8,5,1],[28,3,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240,"copyStates":[11]},
  {"name":"Golden Retriever.dog","rva":4480,"size":200,"sha256":"da87d206a6abef405ce7ebd93e2ef009c6f854d60c1495480494b830efbe3945","ops":[[0,3,1],[1,5,1],[2,1,1],[3,5,1],[4,6,1],[5,6,1],[7,5,1],[10,3,1],[6,2,1],[10,1,1],[14,1,1],[15,1,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Great Dane.dog","rva":4480,"size":185,"sha256":"5198b121b4632f7faf631e8e91dfa27ec71dc57f8d6d67aa183729fa67f18dbd","ops":[[0,1,1],[1,3,1],[2,1,1],[3,2,1],[4,1,1],[5,1,1],[6,3,1],[10,1,1],[15,1,1],[32,1,0],[35,1,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Jack Russell.dog","rva":4528,"size":155,"sha256":"a0c3d272fd037619cce17d7917936ac419b9bae0e60e1f4aa1540de4c6dead56","ops":[[0,5,1],[1,3,1],[2,2,1],[3,3,1],[4,1,1],[5,5,1],[6,1,1],[11,3,1],[15,3,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Labrador.dog","rva":4496,"size":140,"sha256":"bfc9389d9af559bf6a34f1a8e5ba3aff3a3775c7150b7b5fa2b4c2cb79434eeb","ops":[[0,3,1],[1,3,1],[2,1,1],[3,3,1],[4,1,1],[5,3,1],[6,3,1],[10,5,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Mutt.dog","rva":4528,"size":185,"sha256":"4dbf094a534e381e28a4a7523ab9cbfbf102a6085b3613ffad939ebbc5ee727b","ops":[[0,3,1],[1,5,1],[2,1,1],[3,2,1],[4,1,1],[5,3,1],[6,3,1],[10,3,1],[15,1,0],[32,1,0],[28,5,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Papillon.dog","rva":4688,"size":347,"sha256":"c78411b41fe8527fd5f639fba045247db23b5fea661948f1d541f04ae61fc7fb","ops":[[0,1,1],[1,1,1],[2,3,1],[3,1,1],[4,6,1],[5,1,1],[6,3,1],[10,6,1],[15,1,1],[9,2,1],[16,2,1],[28,3,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240,"copyStates":[11]},
  {"name":"Pig.dog","rva":8336,"size":425,"sha256":"12b05572a3fbd5ac63c7b4793d02364c2a5ff3e0aa062265e300ff58be62e83c","ops":[[0,1,1],[1,2,1],[2,6,1],[3,6,1],[4,2,1],[5,0,1],[6,6,1],[10,3,1],[14,1,1],[15,1,1],[13,5,1],[20,3,1],[12,5,0],[11,5,0],[19,5,0]],"cat":0,"catTarget":8016,"dog":0,"dogTarget":8000,"copyStates":[11,8,9,12,27]},
  {"name":"Poodle.dog","rva":4480,"size":842,"sha256":"e68b024e6490a19af00ad8ba9c3b15702d9b891e8ff8ca18c7f2d6809a2eaa16","ops":[[0,1,1],[1,1,1],[2,3,1],[3,3,1],[4,6,1],[5,1,1],[6,1,1],[7,1,1],[9,3,1],[10,3,1],[19,1,0],[20,1,0],[24,3,0],[29,3,0],[31,3,0],[32,1,0],[34,1,0],[35,1,0],[36,1,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Pug.dog","rva":4688,"size":317,"sha256":"302da468f7f1384aea604774547001a4babdc5e0f52c95e0dd59596e0837b04b","ops":[[0,1,1],[1,1,1],[2,3,1],[3,5,1],[4,6,1],[5,1,1],[6,3,1],[10,6,1],[15,1,1],[28,3,0]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240,"copyStates":[11]},
  {"name":"Scottie.dog","rva":4496,"size":155,"sha256":"7a1e09a953f6d947b2e9b31bc2772e0c314881fc5bb540bd81487dcc3028261a","ops":[[0,5,1],[1,5,1],[2,3,1],[3,3,1],[4,3,1],[5,2,1],[6,6,1],[20,3,1],[14,3,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240},
  {"name":"Sheepdog.dog","rva":4672,"size":155,"sha256":"40a01fed03cd1c5507980c42d536342157cd623c4946ea3e6d1ffd425db431ca","ops":[[0,2,1],[1,3,1],[2,1,1],[3,2,1],[4,6,1],[5,0,1],[6,3,1],[10,0,1],[14,1,1]],"cat":0,"catTarget":4952624,"dog":1,"dogTarget":5220240}
].map(row => Object.freeze(row)));
const fail = detail => { throw new Error(`Native breed Genome requires ${detail}.`); };
const signed = value => { if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD'); return value; };
const truth = value => typeof value === 'boolean' ? value : (signed(value) & 255) !== 0;
const pointers = raw => nativeRuntimeMemoryFor(raw)?.pointerWords(raw) ?? raw;
function allele(genome, half, index) {
  return nativeGenomeValues(pointers(genome[half === 0 ? 'field0' : 'fieldc'])[0].field4)[index];
}
//4bdbe0 keeps field8 uninitialized for bitset alleles.4bdcb0 likewise
// preserves destination field8 when assigning them; byte13 is never touched.
function copy(source) {
  const result = { fieldc: source.fieldc, flag10: source.flag10, flag11: source.flag11,
    flag12: source.flag12, field0: 0x5b6888, field4: source.field4 };
  if (source.flag12 === 0) result.field8 = source.field8;
  return result;
}
function assign(destination, source) {
  destination.flag12 = source.flag12; destination.field4 = source.field4;
  if (source.flag12 === 0) destination.field8 = source.field8;
  destination.fieldc = source.fieldc; destination.flag10 = source.flag10; destination.flag11 = source.flag11;
}
function addState(value, state) { //4bdc40, x86 masks the shift count
  if (value.field4 === -1) value.field4 = 0;
  value.field4 |= 1 << state;
}
const mask = () => ({ field0: 0x5b6888, field4: -1, field8: 0, fieldc: 100, flag10: 1, flag11: 0, flag12: 1 });
const scalar = value => ({ field0: 0x5b6888, field4: value, field8: 0, fieldc: 100, flag10: 1, flag11: 0, flag12: 0 });
function temporary(value, body) {
  try { body(value); }
  catch (error) { if (Number.isInteger(error?.nativeCode)) value.field0 = 0x5b6888; throw error; }
  value.field0 = 0x5b6888; //4be1e0 has no allocation/free
}

export function createNativeBreedGenome(breed, world, captureBehaviorGene) {
  const evidence = NATIVE_BREED_GENOME_EVIDENCE.find(row => row.name === breed.evidence.name);
  if (!evidence) fail('verified module450 body');
  function call(name, actor, ...args) {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name].call(world, actor, ...args);
    if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
    return result;
  }
  const chance = (actor, percentage) => truth(call('percentChance', actor, percentage));
  const range = (first, last) => {
    if (typeof world?.nextRandom !== 'function') fail('nextRandom');
    return first + (randomSample(() => world.nextRandom()) >> 2) % (last - first + 1);
  };
  const both = (genome, index, value) => {
    assign(allele(genome, 0, index), value); assign(allele(genome, 1, index), value);
  };
  function genes(actor, genome, operations) {
    const levels = adoptionBehaviorLevels(actor, evidence.name);
    for (const [index, original, category] of operations) {
      const level = category === 1 ? levels?.[index] ?? original : original;
      const name = category === 0 ? 'setPetStartupSpriteGene' : 'setPetStartupBehaviorGene';
      if (typeof level === 'number') call(name, actor, genome, index, level);
      else {
        // Calico/Tabby retain the vtable across the chance call (EBX).
        const setter = world?.[name]; if (typeof setter !== 'function') fail(name);
        const captured = captureBehaviorGene ? captureBehaviorGene(actor, setter) :
          (...args) => setter.call(world, actor, ...args);
        const selected = chance(actor, level.chance) ? 5 : 0;
        const result = captured(genome, index, selected);
        if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
      }
    }
  }
  function color(actor, genome) {
    if (!chance(actor, evidence.colorTail)) return;
    const value = chance(actor, 50) ? 5 : range(10, 30);
    // Two independent scalar temporaries, each immediately destroyed.
    temporary(scalar(value), local => assign(allele(genome, 0, 40), local));
    temporary(scalar(value), local => assign(allele(genome, 1, 40), local));
    temporary(mask(), local => {
      addState(local, chance(actor, 90) ? 1 : range(1, 4)); both(genome, 39, local);
    });
  }
  function create(actor, genome) {
    if (actor?.execution?.field0 !== breed.vtable) fail('module-owned concrete root');
    createNativeGenomeStartup(actor, world).createBody(genome); //direct imported4bed10
    if (evidence.name === 'Poodle.dog') {
      genes(actor, genome, evidence.ops.slice(0, 10));
      temporary(mask(), a => {
        let value, state;
        if (chance(actor, 70)) { state = 1; value = chance(actor, 50) ? 5 : range(10, 30); }
        else if (chance(actor, 50)) { state = 3; value = range(5, 15); }
        else { state = 2; value = range(15, 30); }
        addState(a, state);
        temporary(scalar(value), local => assign(allele(genome, 0, 40), local));
        temporary(scalar(value), local => assign(allele(genome, 1, 40), local));
        both(genome, 39, a);
        genes(actor, genome, evidence.ops.slice(10));
        temporary(mask(), b => {
          addState(b, 7); both(genome, 6, b);
          temporary(mask(), c => { addState(c, 0); both(genome, 7, c); });
        });
      });
      return;
    }
    genes(actor, genome, evidence.ops);
    if (evidence.name === 'Alley Cat.cat') {
      temporary(mask(), a => {
        addState(a, 2); both(genome, 7, a);
        temporary(mask(), b => { addState(b, range(8, 24)); both(genome, 37, b); });
      });
    } else if (evidence.copyStates) {
      temporary(copy(allele(genome, 0, 7)), local => {
        for (const state of evidence.copyStates) addState(local, state);
        both(genome, 7, local);
        if (evidence.colorTail) color(actor, genome);
      });
    } else if (evidence.colorTail) color(actor, genome);
  }
  return { create, evidence };
}
