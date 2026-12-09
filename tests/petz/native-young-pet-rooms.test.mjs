import test from 'node:test';import assert from 'node:assert/strict';
import {isNativeYoungPetRoomName,nativeAreaAllowsYoungPets,nativeAreaIsNursery,isNativeFamilyPet} from '../../web/petz/native-young-pet-rooms.js';
import {wideRoomOffered} from '../../web/petz/wide-room-art.js';
// Port addition: a parent and its young may be in the Nursery and the indoor home rooms of both room sets.
test('the rooms for young pets are the Nursery and the indoor home rooms',()=>{
 for(const name of ['Nursery','Family Room','Kitchen','Salon','Clothes Closet','Toy Closet','kitchen'])assert.ok(isNativeYoungPetRoomName(name),name);
 for(const name of ['Back Yard','Playpen','Desktop','Fantasy Castle','Haunted Mansion','Beach','Adoption Center','Arabia','Snow Scene',''])assert.ok(!isNativeYoungPetRoomName(name),name);
});
test('an Area is read by its name, as text or as terminated bytes, and an unreadable one is no room for young pets',()=>{
 const bytes=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0,0x41));
 assert.ok(nativeAreaAllowsYoungPets({field32a:'Salon'}));assert.ok(nativeAreaAllowsYoungPets({field32a:bytes('Family Room')}));
 assert.ok(!nativeAreaAllowsYoungPets({field32a:'Back Yard'}));
 for(const area of [null,0,{},{field32a:Uint8Array.of(0x41,0x42)}])assert.ok(!nativeAreaAllowsYoungPets(area));
 assert.ok(nativeAreaIsNursery({field32a:bytes('Nursery')}));assert.ok(!nativeAreaIsNursery({field32a:'Kitchen'}));assert.ok(!nativeAreaIsNursery(null));
});
test('a family pet keeps a litter or still depends on a parent',()=>{
 const pet=(child,dependent)=>({execution:{field4b64:{field5bc10:child,flag5bbb2:dependent}}});
 assert.ok(isNativeFamilyPet(pet({},0)));assert.ok(isNativeFamilyPet(pet(null,1)));
 assert.ok(!isNativeFamilyPet(pet(null,0)));assert.ok(!isNativeFamilyPet(pet(0,0)));assert.ok(!isNativeFamilyPet({execution:{}}));
});
// The Nursery is the one stock room that opens the wider view: both room sets share it.
test('the wider view is offered for the Nursery by day and by night and for no other stock room',()=>{
 for(const key of ['nursery','nurseryn','p4-kitchen'])assert.ok(wideRoomOffered(key),key);
 for(const key of ['kitchen','salon','familyroom','backyardn','unknown'])assert.ok(!wideRoomOffered(key),key);
});
test('Parents And Babies In Every Room makes every room one for young pets',()=>{
 const on={nativeGameplay:{familiesInAllRooms:true}},off={nativeGameplay:{familiesInAllRooms:false}};
 for(const area of [{field32a:'Back Yard'},{field32a:'Playpen'},{}])assert.ok(nativeAreaAllowsYoungPets(area,on));
 assert.ok(!nativeAreaAllowsYoungPets({field32a:'Back Yard'},off));assert.ok(nativeAreaAllowsYoungPets({field32a:'Kitchen'},off));
});
