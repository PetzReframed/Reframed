// Identity registry for Sprite_Util roots: the EXE table 5bbe20 and the scene
// modules' subclasses that keep every Sprite_Util body except their deleting
// destructor (Back Yard.env 6b8c, the DistantDog stimulus). No imports, so the
// shared dispatch sites can test it without import cycles.
// The canonical EXE root object; native-pet-utility-sprites.js publishes it as
// NATIVE_UTILITY_SPRITE_VTABLES.root, and the predicate compares by identity.
export const NATIVE_UTILITY_SPRITE_ROOT=Object.freeze({address:0x5bbe20});
const subclasses=new WeakSet();
export function registerNativeUtilitySpriteSubclass(root){subclasses.add(root);return root;}
export const isNativeUtilitySpriteSubclass=table=>subclasses.has(table);
export const isNativeUtilitySpriteTable=table=>table===NATIVE_UTILITY_SPRITE_ROOT||subclasses.has(table);
