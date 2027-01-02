// The species of the game, one row each. Every list of the port that names the species
// is read from this table; the server's copy is server/petz/species.py and the asset tree's is SPECIES of
// tools/petz/assets/tree.py (tests/petz/test_species_table.py keeps the three in step).
// key: the species' name: its Local Files folder (browser-local-files-types.js) and its asset folders.
// folder, extension: its run-time folder, \Resource\<folder>, and the ending of its breed files there.
// animal: what one pet of it is in the port's own code and text keys (cat, dog, pig, bunny).
// engine: the engine of the original program its breeds run on, cat or dog. The original has these two and no other:
//   a species whose animal is its engine is that engine's own, and ported routines that test "cat or dog" test the engine.
// breed: only for a species the original keeps as one hidden breed file in its engine's folder (Resource\Dogz\Pig.dog,
//   Resource\Catz\Bunny.cat; the port makes them adoptable, native-pigs-bunnies.js): that breed's name. Its run-time
//   file is <folder>\<breed><extension> while its animal is on, and the original file otherwise.
// The order is the order of the Local Files folders. A species added later is a row here and in the two other
// tables, with its asset folders, its engine-side code and its text (docs formats/asset-layout.md, Species folders).
export const PETZ_SPECIES=Object.freeze([
 {key:'catz',folder:'Catz',extension:'.cat',animal:'cat',engine:'cat'},
 {key:'dogz',folder:'Dogz',extension:'.dog',animal:'dog',engine:'dog'},
 {key:'pigz',folder:'Pigz',extension:'.pig',animal:'pig',engine:'dog',breed:'Pig'},
 {key:'bunnyz',folder:'Bunnyz',extension:'.bunny',animal:'bunny',engine:'cat',breed:'Bunny'},
 {key:'horsez',folder:'Horsez',extension:'.horse',animal:'horse',engine:'cat',port:true},
].map(Object.freeze));
// An engine's number in the original: LoadInfo +310 of a breed or pet file and DownloadInfo::LoadAll's ELoadType (4bbb70).
export const PETZ_ENGINE_TYPES=Object.freeze({cat:0,dog:1});
// The species with a breed of their own, each with where the original keeps it: host (its engine's species), type
// (its engine's number), original (the breed file's name there), originalPath and path (the file there and in its own folder).
export const PETZ_HOSTED_SPECIES=Object.freeze(PETZ_SPECIES.filter(s=>Boolean(s.breed)).map(s=>{
 const host=PETZ_SPECIES.find(e=>e.animal===s.engine),original=s.breed+host.extension;
 return Object.freeze({...s,host:host.key,type:PETZ_ENGINE_TYPES[s.engine],original,originalPath:'C:\\Petz\\Resource\\'+host.folder+'\\'+original,path:'C:\\Petz\\Resource\\'+s.folder+'\\'+s.breed+s.extension});
}));
// Multi-breed species introduced by this port (no hidden original breed file in Catz or Dogz).
export const PETZ_PORT_SPECIES=Object.freeze(PETZ_SPECIES.filter(s=>Boolean(s.port)).map(s=>{
 const host=PETZ_SPECIES.find(e=>e.animal===s.engine);
 return Object.freeze({...s,host:host.key,type:PETZ_ENGINE_TYPES[s.engine]});
}));
