import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {CLOTHES_CLOSET_CATEGORIES,clothesClosetRowClothing,clothesClosetCategory} from '../../web/petz/browser-clothes-closet-filter.js';
import {gameFiles,gameFilesAvailable} from './game-files.mjs';

const bytes=text=>Uint8Array.from([...text].map(c=>c.charCodeAt(0)));

// Every stock clothing module (all 187 files of \Resource\Clothes and the nine imported earlier-game
// garments) with the kind it lands in, read as the port reads it: the module's string 0x3ea names its
// CLZ resource. Hosts' garments are modules too; the closet lists the 189 with a thumbnail.
// The complete table: a change that moves any stock garment to another kind fails here.
const STOCK={
 hats:['Admiral Hat SouthHost','Antennae','Antlers','Arrow Hat','Black Cap','Blue Baseball Cap','Bowler Hat','Bunny Ears','Clown Hat','Cowboy Hat WestHost','Coyboy Hat','Crown','Daredevil Hat','Desert Camouflage Cap','Devil Horns','Earmuffs SnowHost','Easter Hat','Elephant Ears','Feather Hat','Fedora Hat','Fez','Flower Hat','Flowered Kerchief','Giraffe Hat','Golf Hat','Grey Beret','Halo','Hat SnowHost','Jones Hat ArabHost','Jughead Hat CircHost','Jungle Camouflage Cap','Knight Helmet','Knit Cap','Lion Mane','Mate Hat','Mohawk','Orange Hat','Outlaw Hat','Party Hat','Pilgrim Hat','Pink Bow','Pirate Hat SouthHost','Pirate Hat','Pith Hat','Princess Hat','Red Kerchief','RingMaster Hat CircHost','Santa Hat','Scout Hat','Sheriff Hat','Sombrero WestHost','Sombrero','Sorcerer Hat','Sphinx Hat ArabHost','Tie Dye Hat','Top Hat','Turban','Uncle Sam Hat','Viking Helmet','Wedding Veil','White Fedora','Witch Hat','Zebra Mane','Elf Hat','Winter Earmuffs'],
 glasses:['Blue Ski Goggles','Dark Ski Goggles','Eye Patch','Funky Glasses','Glasses SnowHost','Glasses','Red Ski Goggles','Sunglasses','Yellow Ski Goggles'],
 face:['Clown Nose','Elephant Nose','Mustache WestHost','Santa Beard','Sphinx Beard ArabHost','Uncle Sam Beard'],
 shirts:['Admiral Shirt SouthHost','Argyle Sweater','Black Sweater','Blue Vest','Circus Sweater','Clown Shirt','Clown Sweater CircHost','Clown Sweater','Cowboy Vest WestHost','Daredevil Sweater','Duck PJ Sweater','Easter Sweater','Elephant Sweater','Explorer Sweater','Flower Shirt','Giraffe Sweater','Golf Sweater','Gray Sweater','Hawaiian Shirt','Heart Sweater','Jones Shirt ArabHost','Lion Sweater','Maroon Sweater','Mexican Shirt WestHost','Orange Sweater','Pilgrim Sweater','Pink Sweater','Pirate Shirt SouthHost','Pirate Shirt','Plaid Sweater','Princess Shirt','Red Sweater','Red Vest','Reindeer Sweater','RingMaster Sweater CircHost','Santa Sweater','Sheriff Vest','Ski Sweater','Sorcerer Shirt','Sweater Pink SnowHost','Sweater Plaid SnowHost','TieDye Sweater','Tiger Sweater','Uncle Sam Sweater','Witch Sweater','Zebra Sweater','Bunny Sweater','Desert Camouflage Sweater','Elf Sweater','Jungle Camouflage Sweater','Winter Sweater'],
 pants:['Ameoba Pants','Buckskin Pants','Bunny Pants','Chainmail Pants','Chaps','Circus Pants','Clown Pants CircHost','Clown Pants','Daredevil Pants','Denim Pants','Desert Camouflage Pants','Duck PJ Pants','Easter Pants','Elephant Pants','Explorer Pants','Giraffe Pants','Golf Pants','Heart Pants','Jones Pants ArabHost','Jungle Camouflage Pants','Leather Pants','Leopard Pants','Lion Pants','Pilgrim Pants','Plaid Pants','Princess Pants','Reindeer Pants','Ripped Pants','Santa Pants','Ski Pants','Sorcerer Pants','Sphinx Pants ArabHost','TieDye Pants','Tiger Pants','Witch Pants','Wrap Pants','Zebra Pants','Elf Pants','Winter Pants'],
 socks:['Blue Mittens','Blue Socks','Camping Socks','Chainmail Sock','Cotton Socks','Cowboy Boots WestHost','Desert Camouflage Sock','Green Mittens','Jungle Camouflage Sock','Pink Socks','Plaid Socks','Red Mittens','Red Socks','Red Winter Socks','Sox Dark CircHost','Sox Dark SnowHost','Sox Preppy SnowHost','Tan Rib Mittens','White Socks'],
 accessories:['Epaulets Left SouthHost','Epaulets Right SouthHost','Jones Knife ArabHost','Sheriff Badge','Sherrif Star WestHost','Spur Left WestHost','Spur Right WestHost'],
 other:[],
};
test('every stock clothing module lands in exactly one kind by its own clothing text',context=>{
 if(!gameFilesAvailable){context.skip('Imported original clothing modules required');return;}
 assert.equal(NATIVE_GARMENT_RESOURCE_INVENTORY.length,196);
 const expected=new Map();for(const [kind,names]of Object.entries(STOCK))for(const name of names){assert.ok(!expected.has(name),name);expected.set(name,kind);}
 assert.equal(expected.size,196);assert.deepEqual(Object.keys(STOCK),CLOTHES_CLOSET_CATEGORIES);
 const datas=gameFiles(...NATIVE_GARMENT_RESOURCE_INVENTORY.map(m=>'Resource/'+m.container)),files=new Map(NATIVE_GARMENT_RESOURCE_INVENTORY.map((m,i)=>[m.container.slice(8).toLowerCase(),{...m,data:datas[i]}]));
 const slice=(m,r)=>new Uint8Array(m.data.buffer,m.data.byteOffset+r.offset,r.size);
 let leases=0,loads=0;
 const world={getShlGlobals:()=>({field38:'C:\\Petz'}),getNativeModulePathBuffer:()=>new Uint8Array(260),
  loadLibraryA(path){assert.match(path,/^C:\\Petz\\Resource\\Clothes\\/);loads++;return files.get(path.slice(path.lastIndexOf('\\')+1).toLowerCase())??null;},freeLibrary(){loads--;return true;},
  findResource(m,name,type){const kind=String(type).toUpperCase(),key=String(name).toUpperCase();return m.resources.find(r=>r.type===kind&&r.name.toUpperCase()===key)??null;},
  loadResource(m,r){leases++;return slice(m,r);},lockResource:lease=>lease,freeResource(){leases--;return true;}};
 const landed=Object.fromEntries(CLOTHES_CLOSET_CATEGORIES.map(kind=>[kind,[]])),listed={...Object.fromEntries(CLOTHES_CLOSET_CATEGORIES.map(kind=>[kind,0]))};
 for(const m of files.values()){
  const name=m.container.slice(8,-4),rows=clothesClosetRowClothing(world,{field202:bytes(`\\Resource\\Clothes\\${name}.clo\0`)});
  assert.ok(rows.length>0,name);const kind=clothesClosetCategory(rows);landed[kind].push(name);assert.equal(kind,expected.get(name),`${name}: ${JSON.stringify(rows)}`);
  // Every added row names a base ball for both species; no flat row has one.
  const added=m.resources.some(r=>r.type==='CLZ'&&new TextDecoder('latin1').decode(slice(m,r)).includes('[Add Clothing]'));for(const row of rows)assert.equal(row.dog!==undefined&&row.cat!==undefined,added,name);
  // The game's own category of the garment's first clothing row (ClothingInfo +4) is the first line of the section it keeps: the first row's slot.
  for(const r of m.resources.filter(r=>r.type==='CLZ')){const lines=new TextDecoder('latin1').decode(slice(m,r)).split('\n').map(l=>l.split(';')[0].trim()),at=lines.findIndex(l=>l==='[Add Clothing]')>=0?lines.findIndex(l=>l==='[Add Clothing]'):lines.findIndex(l=>l==='[Flat Clothing]');
   assert.ok(at>=0,name);assert.equal(lines.slice(at+1).find(l=>l!==''),rows[0].slot,name);}
  // The closet lists the modules with a thumbnail: bit 2 of LoadInfo +314 and an ID of 15000 or more (4c9130), from resource 10/1003.
  const info=m.resources.find(r=>r.type==='10'&&r.name==='1003'),d=new DataView(m.data.buffer,m.data.byteOffset+info.offset,info.size);
  if((d.getInt32(0x48,true)&2)&&d.getInt16(0x44,true)>=15000)listed[kind]++;
 }
 assert.equal(leases,0);assert.equal(loads,0);
 assert.deepEqual(Object.fromEntries(Object.entries(landed).map(([k,v])=>[k,v.length])),{hats:65,glasses:9,face:6,shirts:51,pants:39,socks:19,accessories:7,other:0});
 assert.deepEqual(listed,{hats:64,glasses:9,face:6,shirts:50,pants:39,socks:17,accessories:4,other:0});assert.equal(Object.values(listed).reduce((a,b)=>a+b),189);
});
