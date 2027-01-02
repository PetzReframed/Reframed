import {createNativeBreedLoadInfo} from './native-breed-load-info.js';

// Toy IDs are signed words in the catalog, but the File Manager shows
// the original unsigned value. Zero and the all-ones sentinel are reserved.
export function validNativeItemId(kind,id){
 return Number.isInteger(id)&&(kind==='toy'?(id>0&&id<15000||id>=32768&&id<65535):
  kind==='clothes'&&id>=15000&&id<=32767);
}

// These templates create one child in the same library, at selector one.
export const legacyToyChildren=new Map([
 ['Toyz/Coal Bag.toy','COAL_X1'],
 ['Toyz/Bacon Treat Box.toy','TREA_B2'],
 ['Toyz/Beef Treat Box.toy','TREA_B1'],
 ['Toyz/Bone Treat Box.toy','TREA_O1'],
 ['Toyz/Candy Hearts.toy','TREA_H1'],
 ['Toyz/Cheese.toy','CRUM_C1'],
 ['Toyz/Chicken Treat Box.toy','TREA_C1'],
 ['Toyz/Cotton Candy Treat Box.toy','TREA_C2'],
 ['Toyz/Fish Treat Box.toy','TREA_F1'],
 ['Toyz/Healthy Treat Box.toy','TREA_L1'],
 ['Toyz/Olive Treat Dish.toy','TREA_O2'],
 ['Toyz/Popcorn Treat Box.toy','TREA_P1'],
 ['Toyz/Spider Snacks Box.toy','TREA_S1'],
 ['Toyz/Flea Spray Bottle.toy','MIST_F1'],
 ['Toyz/Love Potion Bottle.toy','MIST_L1'],
 ['Toyz/Perfume Spray Bottle.toy','MIST_P1'],
 ['Toyz/Water Spray Bottle.toy','MIST_W1'],
 ['Toyz/Carrot Seeds.toy','SEED_C1'],
 ['Toyz/Carnation Seeds.toy','SEED_C2'],
 ['Toyz/Daisy Seeds.toy','SEED_D1'],
 ['Toyz/Rose Seeds.toy','SEED_R1'],
 ['Toyz/Tulip Seeds.toy','SEED_T1'],
 ['Toyz/Violet Seeds.toy','SEED_V1'],
 ['Toyz/Exotic Seeds I.toy','FLOWER_E1'],
 ['Toyz/Exotic Seeds II.toy','FLOWER_E2'],
 ['Toyz/Sunflower Seeds.toy','SEED_S1'],
 ['Toyz/Xmas Light Box.toy','XMAS_L1'],
 ['Toyz/Xmas Ornament Box.toy','XMAS_B1'],
 ['Toyz/Yellow Cat Dancer.toy','PPOM_Y1']
]);

const legacyToyChildSeriesCount=new Map([
 ['Toyz/Candy Hearts.toy',3],
 ['Toyz/Xmas Light Box.toy',4],
 ['Toyz/Xmas Ornament Box.toy',3]
]);

export function legacyToyChildSprites(templateId,childKey){
 const stockChild=legacyToyChildren.get(templateId);
 if(!stockChild||!childKey)return null;
 const count=legacyToyChildSeriesCount.get(templateId)??1;
 if(count===1)return [[stockChild,childKey.toUpperCase()]];
 const stockMatch=/^(.+?)(\d+)$/.exec(stockChild),candidateMatch=/^(.+?)(\d+)$/.exec(childKey.toUpperCase());
 if(!stockMatch||!candidateMatch)return null;
 const stockStart=Number(stockMatch[2]),candidateStart=Number(candidateMatch[2]);
 if(candidateStart+count-1>99)return null;
 return Array.from({length:count},(_,i)=>[stockMatch[1]+(stockStart+i),candidateMatch[1]+(candidateStart+i)]);
}

// Compatibility IDs are a persistent save contract, never catalog-order IDs.
// Preserve original files and every stock ID. Only the five proven collisions
// move into 14000..14004; all selectors are verified against their source SHA.
// The complete preserved toy/clothing source census has no occupants in this
// range. Changing these mappings requires explicit save migration.
export const NATIVE_LEGACY_TOY_ID_VERSION=1;
export const NATIVE_LEGACY_TOY_LOAD_INFO=Object.freeze([
 Object.freeze({container:"Toyz/Dogbed.toy",sha256:"1dbd4854e90debee9b8e0b899f2334ea66e94ab73f0476503538552b179e1ecc",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Dogbed_X1",originalId:10183,id:14000})])}),
 Object.freeze({container:"Toyz/Easter Basket.toy",sha256:"00d9a19cbb441e49e642c6868f09e58de2c9b3f47866eeafb3d83509ac92f639",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_EBasket_X1",originalId:10193,id:10193})])}),
 Object.freeze({container:"Toyz/Easter Egg.toy",sha256:"97c15252a6a6a5e171bc58d668e3e2fa6feb2753afbf25a1ef4ed727bf9fc0a3",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Easter_Egg_X1",originalId:10192,id:10192})])}),
 Object.freeze({container:"Toyz/Exotic Seeds I.toy",sha256:"e38477c704ea428e6870988d4dce154ce6cae74f38efec9f560dbfdb4640e361",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_FlowerBox_E1",originalId:10185,id:14001}),Object.freeze({selector:1,internalName:"Sprite_Flower_E1",originalId:10186,id:10186})])}),
 Object.freeze({container:"Toyz/Exotic Seeds II.toy",sha256:"1163d97f3cd13855fd19b2ac1387842dfb2870bbaf2ad303c0c3fcb3220e7b57",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_FlowerBox_E2",originalId:10187,id:10187}),Object.freeze({selector:1,internalName:"Sprite_Flower_E2",originalId:10188,id:10188})])}),
 Object.freeze({container:"Toyz/Feeder.toy",sha256:"8125389f06340a0533c4b4072f9c525ba3d98492e45f0ee0069b963df521e40f",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Feeder_X1",originalId:10189,id:10189})])}),
 Object.freeze({container:"Toyz/Menorah.toy",sha256:"5b4b8c2318f876a63eba741494bc984a1994e039d44943cc1077dfe7bddf1271",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Hnka_M1",originalId:11002,id:11002})])}),
 Object.freeze({container:"Toyz/Skateboard.toy",sha256:"f1948be33c213bb1f250add9936f6b4c8c0e75bdd2a9eb19b82f6386248ea176",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Skateboard_X1",originalId:10178,id:14002})])}),
 Object.freeze({container:"Toyz/Snow Globe.toy",sha256:"a1237fc2ce9ff472d21d91585208c2011d2a4ae966a547ac5b0dc0f645de6284",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Snow_Globe_X1",originalId:10177,id:14003})])}),
 Object.freeze({container:"Toyz/Sunflower Seeds.toy",sha256:"fa160f56e8dcf935da7cfbbddca74a1c72a950427d64402e9dc3b7c2865191c2",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_SBox_S1",originalId:11013,id:11013}),Object.freeze({selector:1,internalName:"Sprite_Seed_S1",originalId:11012,id:11012})])}),
 Object.freeze({container:"Toyz/Vacuum.toy",sha256:"fb20c86c07901e1b927cf3512465e19516c98f6e2e2e0cebf2f50873921ad91e",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Vacuum_X1",originalId:10184,id:14004})])}),
 Object.freeze({container:"Toyz/Roach Motel.toy",sha256:"225e937434c952962f51012946dddd4c29aabbd4258e5c9ca918806d3f9e232b",records:Object.freeze([Object.freeze({selector:0,internalName:"Sprite_Bugs_X1",originalId:11000,id:11000})])}),
]);
function moduleRow(module){
 const row=NATIVE_LEGACY_TOY_LOAD_INFO.find(row=>row.container===module?.container&&row.sha256===module?.sha256);
 if(!row)throw Error('Legacy toy LoadInfo requires an exact reviewed module identity.');
 return row;
}
export function nativeLegacyToyLoadInfoRecord(module,selector){
 const row=moduleRow(module);
 if(!Number.isInteger(selector)||selector<0||selector>=row.records.length)throw Error('Legacy toy LoadInfo requires a reviewed selector.');
 return row.records[selector];
}
function name(value){
 if(typeof value==='string')return value;
 if(!(value instanceof Uint8Array))throw Error('Legacy toy LoadInfo requires original internal-name bytes.');
 const end=value.indexOf(0);if(end<0)throw Error('Legacy toy LoadInfo requires a terminated internal name.');
 return String.fromCharCode(...value.subarray(0,end));
}
export function nativeLegacyToyLoadInfoId(module,selector,internalName,originalId){
 const row=nativeLegacyToyLoadInfoRecord(module,selector);
 if(name(internalName)!==row.internalName||originalId!==row.originalId)throw Error('Legacy toy LoadInfo source record differs from its reviewed identity.');
 return row.id;
}
// No global mapper or session-ID hook: only this explicitly selected parser
// supplies the compatibility callback. Path, selector, category and all other
// descriptor bytes retain native parsing and persistence semantics.
export function createNativeLegacyToyLoadInfo(world,heap=null){
 return createNativeBreedLoadInfo(world,heap,nativeLegacyToyLoadInfoId);
}
