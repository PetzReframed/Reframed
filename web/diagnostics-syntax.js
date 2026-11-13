// The newest script syntax the game's served modules use (diagnostics.html loads this file to see whether the
// browser reads it): a class with a private static field and a static block, logical assignment, optional chaining,
// top-level await and a Unicode property escape. A browser that cannot read this file cannot read them. (The one
// JSON module import in the sources, browser-i18n.js, never reaches a browser: the server and the release build
// put the catalog into the module.)
class Probe{static #count=0;static{Probe.#count=1;}static get count(){return Probe.#count;}}
let value=null;value??=await Promise.resolve(Probe.count);
globalThis.petzSyntaxProbe=value===1&&/\p{L}/u.test('a')&&[1].at?.(-1)===1;
