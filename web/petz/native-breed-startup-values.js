import { randomSample } from "./goal-selection.js";

// Concrete shipped module virtual46c only. Module files import EXE ordinal6832
// rand2=490bc0 and guarded variants use their2b8 thunk to ordinal6830
// AlpoSprite::percentChance420b90. No abstract Pet/Cat/Dog fallback exists.
// A caller supplies actual module bytes and the module owner's identity, then
// explicitly installs this exact vtable identity on its constructed actor and
// registers initializePetStartupBreedValues as the world service. This does
// not reconstruct GetSprite or install the other module virtuals.
// DLL preferred addresses are not process identities: use {module,rva}, NEVER
// .address, so distinct modules with identical preferred bases stay distinct.
export const NATIVE_BREED_STARTUP_EVIDENCE = Object.freeze([
  {"name":"Alley Cat.cat","sha256":"b44016b5e06bae60d5df2c3b3b5ba4181df44d8f102f2ca3a529bc5292f809d7","getSpriteRva":5328,"vtableRva":15648,"bodyRva":5136,"bodySize":42,"bodySha256":"cd038c213c31f1ddb95329ef564f101bfb003b3d41a32ffbf082a182e73c317a","chanceRva":9152,"kind":"alley"},
  {"name":"B+W Shorthair.cat","sha256":"a6347932404e9b704170e2cfc06146a2cd9166c4ce596b1fb76f117c5f1f6fa9","getSpriteRva":5056,"vtableRva":15216,"bodyRva":4480,"bodySize":56,"bodySha256":"cdef81831cabbbf10a6bf5bd6186dc6530c04f7c14ec6b114e5dd126fbdb2f54","chanceRva":8880,"kind":"guarded"},
  {"name":"Bunny.cat","sha256":"8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a","getSpriteRva":7840,"vtableRva":19364,"bodyRva":7056,"bodySize":14,"bodySha256":"13a408fd5f75decaa94ac12a5a036f26451cb3a8f4d6b1d29562c699ff181e0c","chanceRva":11566,"kind":"bunny"},
  {"name":"Calico.cat","sha256":"c7f1e52fb3a67a7388667b59614c87ebb804228fddd84609f7f8f4f09a763d30","getSpriteRva":5184,"vtableRva":15232,"bodyRva":5488,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":9030,"kind":"noop"},
  {"name":"Chinchilla Persian.cat","sha256":"803b9436883fe2e97b048f9a77794139986fbd02cec475310acbf554ce6c46f8","getSpriteRva":5344,"vtableRva":15648,"bodyRva":5648,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":9184,"kind":"noop"},
  {"name":"Desert Lynx.cat","sha256":"cd0f152a3a9b63f0129b0382436cd31fc98fc8d820a5de5cb33b6aad91bf74b5","getSpriteRva":4848,"vtableRva":15632,"bodyRva":4528,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8636,"kind":"noop"},
  {"name":"Egyptian Mau.cat","sha256":"7120b241b710d9e7ee862e995f9cb15f26ec34c1a19a3bb31eaf788147a1fe7d","getSpriteRva":4832,"vtableRva":15632,"bodyRva":4528,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8620,"kind":"noop"},
  {"name":"Honey Bear.cat","sha256":"4825b3d8e41781d76ef88c9e6358e659d2af6e15bec6245e484984976527e1e2","getSpriteRva":4880,"vtableRva":15632,"bodyRva":4528,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8668,"kind":"noop"},
  {"name":"Japanese Bobtail.cat","sha256":"a8d1ce505d2ff553d66248c4042f988af96c887ba206c5299f1244db7e6dacf3","getSpriteRva":4880,"vtableRva":15632,"bodyRva":5184,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8690,"kind":"noop"},
  {"name":"Maine Coon.cat","sha256":"bde26aa1bf896764ff63daea4543fae50894b54f452d466c99554df10b260023","getSpriteRva":4848,"vtableRva":15632,"bodyRva":5152,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8658,"kind":"noop"},
  {"name":"Orange Shorthair.cat","sha256":"c2e105dd07aaf3ec2fccce1012c2196c7e7feb0367cb025accfe6158a2c40f91","getSpriteRva":5360,"vtableRva":15232,"bodyRva":4480,"bodySize":62,"bodySha256":"6de424310d2d46e14411d4f5e674a54b9292a31d6d040ee295d65b8f34c5faab","chanceRva":9196,"kind":"orange"},
  {"name":"Persian.cat","sha256":"bdbf8a96be135156bda6380f9092ab3fb47929f9a4d9b24e9ce3837045387253","getSpriteRva":5376,"vtableRva":15232,"bodyRva":4480,"bodySize":56,"bodySha256":"3c677bb6293a8b8048507ccfafa1edb8b7dcb9c5c152e0b42606092359c2bc5b","chanceRva":9212,"kind":"persian"},
  {"name":"Russian Blue.cat","sha256":"436e17561e20637f36fc4ba1804680787e11bdc98f41d65efac9f65c8b723a82","getSpriteRva":4800,"vtableRva":15632,"bodyRva":4528,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8588,"kind":"noop"},
  {"name":"Scottish Fold.cat","sha256":"8abb40ab80eaa328841648b6fe3ef778e83801e71fbdcefe4579357581d83fef","getSpriteRva":4848,"vtableRva":15632,"bodyRva":5152,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8658,"kind":"noop"},
  {"name":"Siamese.cat","sha256":"6e0a3b250f59450f0e93f41a88de0abde5cc6e8f5085ce21240e25e2a70c5223","getSpriteRva":5344,"vtableRva":15216,"bodyRva":4528,"bodySize":62,"bodySha256":"685b9f3a734c35ae5b234f572b217a7203174655d4813990facaa537411edfc6","chanceRva":9168,"kind":"siamese"},
  {"name":"Tabby.cat","sha256":"370925c854baabf9ee52d6e048a91f5f7f040e47cf1fedc2e6841d92b19d8ab2","getSpriteRva":4848,"vtableRva":15632,"bodyRva":5152,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8646,"kind":"noop"},
  {"name":"Bulldog.dog","sha256":"38465d4fa42aeebf72b96fc8ccdd52bddb97fc0a250928f18a00757e18077d33","getSpriteRva":5056,"vtableRva":15216,"bodyRva":4528,"bodySize":56,"bodySha256":"0d17823eddfe5d1eb2fd3d10a9b22c13ec470082331cfd5ffd5b1c9a7c514177","chanceRva":8874,"kind":"guarded"},
  {"name":"Chihuahua.dog","sha256":"01c5a7e7e2e7bfe275d68e38b2ac899cb63050ca007e17a946bdc2ef915bf983","getSpriteRva":4976,"vtableRva":15216,"bodyRva":4528,"bodySize":41,"bodySha256":"6cafa81914a1e688a04fed54cf7d5a1b38bb93e9aaf61de7e16effd5dd98b6d8","chanceRva":8800,"kind":"chihuahua"},
  {"name":"Dachshund.dog","sha256":"dfe66b2fce21ccd1928d7a960eb64e095077e6a0dd596f63b9e413b271316e62","getSpriteRva":4784,"vtableRva":15200,"bodyRva":5088,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8588,"kind":"noop"},
  {"name":"Dalmatian.dog","sha256":"2aac6975befc529dc82fc904a9ea6810276e6143da362f4484e2482c747ecd8f","getSpriteRva":4784,"vtableRva":15632,"bodyRva":5088,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8594,"kind":"noop"},
  {"name":"German Shepherd.dog","sha256":"65d5ee6877d92473ddfbe6bb387c7c123f0b941518d70f4e1b948bf9745508b3","getSpriteRva":5072,"vtableRva":15216,"bodyRva":4528,"bodySize":56,"bodySha256":"0d17823eddfe5d1eb2fd3d10a9b22c13ec470082331cfd5ffd5b1c9a7c514177","chanceRva":8890,"kind":"guarded"},
  {"name":"Golden Retriever.dog","sha256":"3ff27c32909845fc2e4885c2148357fd5311bde5d081f2d94729ca01ac535ac0","getSpriteRva":4816,"vtableRva":15632,"bodyRva":5120,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8626,"kind":"noop"},
  {"name":"Great Dane.dog","sha256":"498ca2a15f2bdb1095706bdfd37583269a10545cd41c736945345e3c90325621","getSpriteRva":4800,"vtableRva":15200,"bodyRva":5104,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8610,"kind":"noop"},
  {"name":"Jack Russell.dog","sha256":"169e1a438c0fd5b2a47d473104a4b406a9390838dc8285ae1ec494a67787cfdf","getSpriteRva":4816,"vtableRva":15200,"bodyRva":5120,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8620,"kind":"noop"},
  {"name":"Labrador.dog","sha256":"9b4d0974018b22354ce16e65eb7e533857a77b2cd21134f45f72cdf1e8006fbb","getSpriteRva":4768,"vtableRva":15632,"bodyRva":4480,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8588,"kind":"noop"},
  {"name":"Mutt.dog","sha256":"a4e7868a5acf7616f6b806ba72a4fa1f78c8310e5dea1714e6f04e229176ed53","getSpriteRva":4880,"vtableRva":15200,"bodyRva":5184,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8690,"kind":"noop"},
  {"name":"Papillon.dog","sha256":"6f5057ca4ad8d57ebdbc53dd561f05579d5caf0233e8e33e247fdeeeddf25789","getSpriteRva":5088,"vtableRva":15216,"bodyRva":4528,"bodySize":56,"bodySha256":"0d17823eddfe5d1eb2fd3d10a9b22c13ec470082331cfd5ffd5b1c9a7c514177","chanceRva":8906,"kind":"guarded"},
  {"name":"Pig.dog","sha256":"be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8","getSpriteRva":21808,"vtableRva":36500,"bodyRva":8768,"bodySize":84,"bodySha256":"ef5d627773876d7c98fe2ca3f9c4b8ace3d770ebd69c1aac33c07666df94218e","chanceRva":26966,"kind":"pig"},
  {"name":"Poodle.dog","sha256":"64e12d29f447ba25ee199153a0070f09e15d91bb1616cb83aaf66253583e5727","getSpriteRva":5536,"vtableRva":15664,"bodyRva":5328,"bodySize":62,"bodySha256":"470d7557a896bafa5000d51f1fe335cd070d724ddb696a9830dd3a9c232ec119","chanceRva":9366,"kind":"siamese"},
  {"name":"Pug.dog","sha256":"6ef4b7357cca036e5139ee15d7df4bbe26495279d107504332e8c7971b3ee721","getSpriteRva":5056,"vtableRva":15216,"bodyRva":4528,"bodySize":56,"bodySha256":"0d17823eddfe5d1eb2fd3d10a9b22c13ec470082331cfd5ffd5b1c9a7c514177","chanceRva":8874,"kind":"guarded"},
  {"name":"Scottie.dog","sha256":"40ecba5a03be6592c7f96a7a5a044ce3e8d87efdb69c58f662bd26fecaa8262b","getSpriteRva":4704,"vtableRva":15200,"bodyRva":5008,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8514,"kind":"noop"},
  {"name":"Sheepdog.dog","sha256":"a431cb3e6241d6e37214777f3af5cad0eb51fddd44ce7212f15527fec70e09cc","getSpriteRva":4880,"vtableRva":15632,"bodyRva":5184,"bodySize":1,"bodySha256":"ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e","chanceRva":8684,"kind":"noop"}
].map(row => Object.freeze(row)));
const moduleTables = new WeakMap();
// Players' breed files (port addition; custom-breed-file.js, native-custom-breeds.js): a file whose program
// sections were proven equal to a shipped module's is that module's child, and resolves to its evidence.
// Only complete-file digests are held; the proof is the caller's, made before it admits the child.
const children = new Map();
export function admitNativeBreedChild(digest, parentDigest) {
  if (typeof digest !== "string" || !/^[0-9a-f]{64}$/.test(digest) || !NATIVE_BREED_STARTUP_EVIDENCE.some(row => row.sha256 === parentDigest)) fail("child and shipped parent digests");
  if (NATIVE_BREED_STARTUP_EVIDENCE.some(row => row.sha256 === digest) || (children.has(digest) && children.get(digest) !== parentDigest)) fail("unchanging child parentage");
  children.set(digest, parentDigest);
}
// The evidence row for a complete-file digest: the shipped module's own, or its admitted child's parent's.
export function nativeBreedEvidenceForDigest(digest) {
  return NATIVE_BREED_STARTUP_EVIDENCE.find(row => row.sha256 === digest) ?? (children.has(digest) ? NATIVE_BREED_STARTUP_EVIDENCE.find(row => row.sha256 === children.get(digest)) : null) ?? null;
}
export const isNativeBreedChildDigest = digest => children.has(digest);
// Identity only; equal preferred RVAs do not prove module provenance.
export function isNativeBreedVtable(value) {
  return Boolean(value?.module && moduleTables.get(value.module)?.vtable === value);
}
export function getNativeBreedVtableEvidence(value) {
  const binding = moduleTables.get(value?.module);
  return binding && binding.vtable === value ? binding.evidence : null;
}
const fail = detail => { throw new Error(`Native breed startup requires ${detail}.`); };

export async function createNativeBreedStartupValues(moduleOwner, moduleBytes, world) {
  if (!moduleOwner || typeof moduleOwner !== "object") fail("explicit module owner");
  if (!(moduleBytes instanceof Uint8Array)) fail("original module bytes");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", moduleBytes));
  const digest = Array.from(hash, value => value.toString(16).padStart(2, "0")).join("");
  const evidence = nativeBreedEvidenceForDigest(digest);
  if (!evidence) fail("verified shipped breed module");
  const prior = moduleTables.get(moduleOwner);
  if (prior && prior.digest !== digest) fail("unchanging module owner provenance");
  const vtable = prior?.vtable ?? Object.freeze({ module: moduleOwner, rva: evidence.vtableRva });
  if (!prior) moduleTables.set(moduleOwner, { digest, vtable, evidence });
  const draw = () => randomSample(() => {
    if (typeof world?.nextRandom !== "function") fail("nextRandom");
    return world.nextRandom();
  }) >> 2;
  const range = (first, last) => first + draw() % (last - first + 1);
  function receiver(actor) {
    const state = actor?.execution;
    if (!state || state.field0 !== vtable) fail("actor with this module-owned concrete vtable");
    return state;
  }
  // Every verified module2ec thunk imports GetPersonality4cfde0.
  const getPetStartupPersonality = actor => receiver(actor).field3d44;
  function initializePetStartupBreedValues(actor) {
    const state = receiver(actor);
    const info = () => {
      const value = state.field4b64;
      if (!value || typeof value !== "object") fail("live PetzInfo");
      return value;
    };
    const kind = evidence.kind;
    if (kind === "noop") return;
    if (kind === "bunny") { info().flag5bbb1 = 1; return; }
    if (kind === "alley") {
      const target = info(); target.field1c = range(60, 70);
      info().field28 = 101; return;
    }
    // The virtual's imported thunk is fixed by the verified module. It consumes
    // its own raw draw before the first PetzInfo pointer is captured.
    if (draw() % 100 < 90) {
      const ranges = { guarded: [50,70], pig: [50,70], orange: [30,50],
        persian: [10,30], siamese: [50,60], chihuahua: [30,40] };
      const target = info(), [first, last] = ranges[kind];
      target.field1c = range(first, last);
      if (kind === "orange" || kind === "siamese") {
        const next = info(); next.field28 = range(kind === "orange" ? 70 : 80, 100);
      } else if (kind !== "chihuahua") info().field28 = 100;
    }
    if (kind === "pig") info().flag5bbb1 = 1;
  }
  return Object.freeze({ vtable, evidence, initializePetStartupBreedValues, getPetStartupPersonality });
}
