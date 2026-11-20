// Original P4 identities are retained; compatible owners use the P5 ToySprite
// base, moving only the custom tail and smart head down eight bytes.
export const NATIVE_LEGACY_EASTER=Object.freeze({
 basket:Object.freeze({container:'Toyz/Easter Basket.toy',sha256:'00d9a19cbb441e49e642c6868f09e58de2c9b3f47866eeafb3d83509ac92f639',prefix:'Sprite_EBasket_X1',id:10193,sourceSize:0x3c8c,sourceHead:0x3c80,size:0x3c84,head:0x3c78,tables:Object.freeze([0x3448,0x3414,0x3404,0x33f4]),vb:Object.freeze([0x3740,0x3738]),auxiliary:0x374c}),
 egg:Object.freeze({container:'Toyz/Easter Egg.toy',sha256:'97c15252a6a6a5e171bc58d668e3e2fa6feb2753afbf25a1ef4ed727bf9fc0a3',prefix:'Sprite_Easter_Egg_X1',id:10192,sourceSize:0x3c8c,sourceHead:0x3c80,size:0x3c84,head:0x3c78,tables:Object.freeze([0x3480,0x344c,0x343c,0x342c]),vb:Object.freeze([0x3778,0x3770]),auxiliary:0x37c8}),
});
const films=new WeakMap();
export function nativeLegacyEasterEggFilmTables(module){const d=NATIVE_LEGACY_EASTER.egg;if(module?.container!==d.container||module.sha256!==d.sha256)throw Error('Legacy Easter Egg requires verified original module');if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:0x37bc}),texture:Object.freeze({module,rva:0x379c})}));return films.get(module);}
export const isNativeLegacyEasterEggFilmTable=table=>!!table?.module&&films.get(table.module)?.root===table;
