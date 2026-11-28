// The game a download is made for (port addition): "Petz 5" or "Petz 4", one choice shown in File >
// Back Up...'s window and on File > Local Files...' first line, remembered in this browser (petz-port.export-target).
// "Petz 5" changes nothing: every file is the one the game holds. "Petz 4" gives only what Petz 4 can hold, in the
// form Petz 4 writes, and names everything else as left out with its reason: a Petz 4 download never holds a file
// Petz 4 would read wrongly, unless the player ticks "Ignore errors" in Local Files (savedPetForPetz4, force). The study with the evidence is local/petz/export-choice/STUDY.md; the docs say the same
// (petz/interface/file-storage.md, "Files for Petz 4").
// - A pet. Petz 4 writes LoadInfo version 0xacb0002, Petz 5 0xacb0003. The payload differs in the three places Petz 5's
//   own reader branches on (native-lnz-aggregate-reading.js, native-petz-info-reading.js,
//   native-petz-info-tail-reading.js), which Petz 4's writer (PetzInfo::StreamOut 4d65d0, LnzInfo::StreamOut 4c3860 of
//   Petz 4.exe) has in the older way: each appearance has 17 clothing slots of 196 bytes (0xd04) where Petz 5 has 18
//   (0xdc8); there is no litter count (a pregnant pet carries one); and there are no 64 bytes of mini-game scores and
//   runaway record before the care bytes. Petz 4 reads every version but Petz II's (0x4d3) in its own layout, then
//   writes the pet back and wants the 16-bit sum of that at +31e (LoadAPet 4d35f0): a Petz 5 file must never be given
//   to it as it is. The pet's picture is read by the same routine in both programs (BitmapFromDibWithRemap) and stays.
//   savedPetForPetz4 takes those three spans out, sets the version and both checksums, and copies every other byte.
//   A pet Petz 4 could not hold as it is is refused with its reason (ExportTargetError): a breed file Petz 4 does not
//   have, clothes Petz 4 could not put on (below), a litter of more than one, newborns kept in the mother's file. A
//   file already in Petz 4's form is checked and answered as it is.
//   Not established: that Petz 4 itself accepts the result (it has not been tried in Petz 4).
// - Its clothes. A clothing slot is a ClothingSpec of 196 bytes: the slot's own number (EClothType, 1 Shirt .. 16
//   EarringR2, the same names in the same order in both programs' ClothingInfo::s_ClothType; Petz 5 added 17
//   Pant_Long, the slot Petz 4 lacks; slot 0 is never used), the clothes file ("\Resource\Clothes\<file>.clo", 64
//   bytes) and its clothing text ("\Art\Sprites\Toyz\<name>\<name>.clz", 128 bytes, <name> the module's string 1002:
//   Clot::InitClot). Both programs dress a loaded pet the same way (Petz 4 Clothing::LoadClothingSpec 428f80/429000,
//   Petz 5 429d80/429e00): the file is loaded, its CLZ resource <name> read, and the first clothing row of the slot's
//   number put on. So a slot is one Petz 4 would have written itself when Petz 4 has that file, the file's string 1002
//   is that name, and its text has a row for that slot: PETZ4_GARMENTS. A pet all of whose filled slots are such is
//   written with them, byte for byte; any other garment refuses the pet, named (the 19 garments only Petz 5 has, any
//   added one, Clown Pants whose text has another name in Petz 5, and the six animal and Santa pants Petz 5 moved to
//   slot 17). Petz 4 draws the garment from its own file: its text is the same bytes as Petz 5's for 145 of the 161.
// - A song is the same WAV in the same folder in both games; a BMP photo is an ordinary picture in PetzPix in both.
// - Nothing else has a Petz 4 form here: breed files are programs made for Petz 5, the Editor's playscenes are another
//   file in Petz 4, and skins, palettes, frame pictures, uploads, settings and the mod selection are Petz 5's or this
//   port's own.
// The page and the Local Files window load this module for the choice alone; the ZIP writer is fetched when files
// for Petz 4 are made.
import {createBrowserI18n} from '../shared/browser-i18n.js';
export const BROWSER_EXPORT_TARGETS=Object.freeze(['petz5','petz4']),BROWSER_EXPORT_TARGET_KEY='petz-port.export-target';
export const readBrowserExportTarget=storage=>{try{const value=storage?.getItem(BROWSER_EXPORT_TARGET_KEY);return BROWSER_EXPORT_TARGETS.includes(value)?value:'petz5';}catch{return'petz5';}};
export function writeBrowserExportTarget(storage,target){if(!BROWSER_EXPORT_TARGETS.includes(target))return;try{if(target==='petz5')storage?.removeItem(BROWSER_EXPORT_TARGET_KEY);else storage?.setItem(BROWSER_EXPORT_TARGET_KEY,target);}catch{}}
// "Ignore errors", the check box under the choice in File > Local Files: a label with its box. It is not kept; every
// opened window starts with it clear.
export function createBrowserExportForceCheck(doc,{t}){
 const label=doc.createElement('label'),box=doc.createElement('input'),text=doc.createElement('span');label.dataset.exportForce='true';label.title=t('exportTarget.force.title');
 box.type='checkbox';text.textContent=t('exportTarget.force');Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px'});label.append(box,text);
 return{element:label,box};
}
// The choice as both windows show it: a label with its drop-down. onChange(target) after the choice is kept.
export function createBrowserExportTargetSelect(doc,{t,storage,onChange=null}){
 const label=doc.createElement('label'),select=doc.createElement('select');label.dataset.exportTarget='true';label.textContent=t('exportTarget.label')+' ';select.className='nd-combo'; //the classic drop-down of the window it stands in (browser-classic-dialog-style.js)
 for(const target of BROWSER_EXPORT_TARGETS){const option=doc.createElement('option');option.value=target;option.textContent=t('exportTarget.'+target);select.append(option);}
 select.value=readBrowserExportTarget(storage);select.addEventListener('change',()=>{writeBrowserExportTarget(storage,select.value);onChange?.(select.value);});label.append(select);
 return{element:label,select};
}
// code: unreadable, breed (detail: the breed), dressed (detail: the garments Petz 4 could not put on, by file name),
// litter, newborn for a pet; kind (detail: the folder) for a file of a kind Petz 4 has no form of.
export class ExportTargetError extends Error{constructor(code,detail=''){super('Not a file for Petz 4: '+code+(detail?' ('+detail+')':''));this.name='ExportTargetError';this.code=code;this.detail=String(detail);}}
const refuse=(code,detail)=>{throw new ExportTargetError(code,detail);};
// The breed files Petz 4 has (its Resource\Catz and Resource\Dogz, 11 each); Petz 5 has five more of each.
const PETZ4_BREEDS=Object.freeze({catz:['alley cat','b+w shorthair','bunny','calico','chinchilla persian','maine coon','orange shorthair','persian','russian blue','siamese','tabby'],
 dogz:['bulldog','chihuahua','dachshund','dalmatian','great dane','labrador','mutt','pig','poodle','scottie','sheepdog']});
// The garments of Petz 4 (its Resource\Clothes, 168 files): [file name without ".clo", the module's string 1002 (the
// name of its CLZ resource), the slot numbers of that text's clothing rows]. Made from a Petz 4 installation read as
// data (petz/interface/file-storage.md, "Files for Petz 4", says how); the test compares it with one when one is there.
export const PETZ4_GARMENTS=Object.freeze([
 ["Admiral Hat SouthHost","Clot_HatAdmiralSouthHost",[8]],["Admiral Shirt SouthHost","Clot_ShirtAdmSouthHost",[1]],
 ["Ameoba Pants","Clot_PantsAmeoba",[2]],["Antennae","Clot_HatAntennae",[8]],["Antlers","Clot_HatAntlers",[8]],
 ["Argyle Sweater","Clot_SweaterArgile",[1]],["Arrow Hat","Clot_HatArrow",[9]],["Black Cap","Clot_HatCapBlack",[8]],
 ["Black Sweater","Clot_SweaterBlack",[1]],["Blue Baseball Cap","Clot_HatBaseballBlueRed",[8]],
 ["Blue Mittens","Clot_MittensBlue",[3,4]],["Blue Ski Goggles","Clot_GogglesSkiBlue",[12]],
 ["Blue Socks","Clot_SoxBlue",[3,4,5,6]],["Blue Vest","Clot_SweaterBlueV",[1]],["Bowler Hat","Clot_HatBowler",[8]],
 ["Buckskin Pants","Clot_PantsIndian",[2]],["Bunny Ears","Clot_HatBunny",[8]],["Bunny Pants","Clot_PantsBunny",[2]],
 ["Camping Socks","Clot_SoxCamp",[3,4,5,6]],["Chainmail Pants","Clot_PantsChain",[2]],["Chaps","Clot_PantsChaps",[2]],
 ["Circus Pants","Clot_PantsCircus",[2]],["Circus Sweater","Clot_SweaterCircus",[1]],["Clown Hat","Clot_HatClown",[8]],
 ["Clown Nose","Clot_NoseClown",[10]],["Clown Pants CircHost","Clot_PantsClownCircHost",[2]],
 ["Clown Pants","Clot_PantsClown",[2]],["Clown Shirt","Clot_SweaterPolka",[1]],
 ["Clown Sweater CircHost","Clot_SwtrClownCircHost",[1]],["Clown Sweater","Clot_SweaterClown",[1]],
 ["Cotton Socks","Clot_SoxCotton",[3,4,5,6]],["Cowboy Boots WestHost","Clot_SoxBootsWestHost",[5,6]],
 ["Cowboy Hat WestHost","Clot_HatCowBWestHost",[8]],["Cowboy Vest WestHost","Clot_ShirtVestWestHost",[1]],
 ["Coyboy Hat","Clot_HatCowboy",[8]],["Crown","Clot_HatCrown",[8]],["Daredevil Hat","Clot_HatDare",[8]],
 ["Daredevil Pants","Clot_PantsDare",[2]],["Daredevil Sweater","Clot_SweaterDare",[1]],
 ["Dark Ski Goggles","Clot_GogglesSkiDark",[12]],["Denim Pants","Clot_PantsDenim",[2]],
 ["Desert Camouflage Cap","Clot_HatCamoD",[8]],["Desert Camouflage Pants","Clot_PantsCamoD",[2]],
 ["Devil Horns","Clot_HatDevilHorns",[9]],["Duck PJ Pants","Clot_PantsPJDuck",[2]],
 ["Earmuffs SnowHost","Clot_EarmuffsSnowHost",[9]],["Easter Hat","Clot_HatFlower2",[8]],
 ["Easter Pants","Clot_PantsPink",[2]],["Elephant Ears","Clot_EarsElephant",[9]],
 ["Elephant Nose","Clot_NoseElephant",[10]],["Elephant Pants","Clot_PantsElephant",[2]],
 ["Elephant Sweater","Clot_SweaterElephant",[1]],["Epaulets Left SouthHost","Clot_EarLEpltsSouthHost",[13]],
 ["Epaulets Right SouthHost","Clot_EarREpltsSouthHost",[14]],["Explorer Pants","Clot_PantsExplor",[2]],
 ["Explorer Sweater","Clot_SweaterExplor",[1]],["Eye Patch","Clot_EyePatch",[12]],
 ["Feather Hat","Clot_HatFeather",[8]],["Fedora Hat","Clot_HatFedora",[8]],["Fez","Clot_HatFez",[8]],
 ["Flower Hat","Clot_HatFlower",[8]],["Flower Shirt","Clot_SweaterFlower",[1]],
 ["Flowered Kerchief","Clot_HatKerFlow",[8]],["Funky Glasses","Clot_GlassesFunk",[12]],
 ["Giraffe Hat","Clot_HatGiraffe",[9]],["Giraffe Pants","Clot_PantsGiraffe",[2]],
 ["Giraffe Sweater","Clot_SweaterGiraffe",[1]],["Glasses SnowHost","Clot_GlassesSnowHost",[12]],
 ["Glasses","Clot_Glasses",[12]],["Golf Hat","Clot_HatGolf",[8]],["Golf Pants","Clot_PantsGolf",[2]],
 ["Gray Sweater","Clot_SweaterGray",[1]],["Green Mittens","Clot_MittensGreen",[3,4]],
 ["Grey Beret","Clot_HatBeret",[8]],["Halo","Clot_HatHalo",[8]],["Hat SnowHost","Clot_HatSnowHost",[8]],
 ["Hawaiian Shirt","Clot_SweaterHawaiian",[1]],["Heart Pants","Clot_PantsHeart",[2]],
 ["Jones Hat ArabHost","Clot_HatIndyArabHost",[8]],["Jones Knife ArabHost","Clot_KnifeIndyArabHost",[9]],
 ["Jones Pants ArabHost","Clot_PantsIndyArabHost",[2]],["Jones Shirt ArabHost","Clot_ShirtIndyArabHost",[1]],
 ["Jughead Hat CircHost","Clot_HatJugheadCircHost",[8]],["Jungle Camouflage Cap","Clot_HatCamoJ",[8]],
 ["Jungle Camouflage Pants","Clot_PantsCamoJ",[2]],["Knight Helmet","Clot_HatHelmet",[8]],
 ["Knit Cap","Clot_HatKnit",[8]],["Leather Pants","Clot_PantsLeather",[2]],["Leopard Pants","Clot_PantsLeopard",[2]],
 ["Lion Mane","Clot_ManeLion",[9]],["Lion Pants","Clot_PantsLion",[2]],["Lion Sweater","Clot_SweaterLion",[1]],
 ["Maroon Sweater","Clot_SweaterMaroon",[1]],["Mate Hat","Clot_HatMate",[8]],
 ["Mexican Shirt WestHost","Clot_ShirtMexWestHost",[1]],["Mohawk","Clot_HatMohawk",[8]],
 ["Mustache WestHost","Clot_NoseMstcheWestHost",[10]],["Orange Hat","Clot_HatOrange",[8]],
 ["Orange Sweater","Clot_SweaterOrange",[1]],["Outlaw Hat","Clot_HatOutlaw",[8]],["Party Hat","Clot_HatParty",[8]],
 ["Pilgrim Hat","Clot_HatPilgrim",[8]],["Pilgrim Pants","Clot_PantsPilgrim",[2]],["Pink Bow","Clot_HatBowPink",[8]],
 ["Pink Socks","Clot_SoxPink",[3,4,5,6]],["Pink Sweater","Clot_SweaterPink",[1]],
 ["Pirate Hat SouthHost","Clot_HatPirateSouthHost",[8]],["Pirate Hat","Clot_HatPirate",[8]],
 ["Pirate Shirt SouthHost","Clot_ShirtPrtSouthHost",[1]],["Pirate Shirt","Clot_SweaterPirate",[1]],
 ["Plaid Pants","Clot_PantsPlaid",[2]],["Plaid Socks","Clot_SoxPlaid",[3,4,5,6]],
 ["Plaid Sweater","Clot_SweaterPlaid",[1]],["Princess Hat","Clot_HatPrincess",[8]],
 ["Princess Pants","Clot_PantsPrincess",[2]],["Princess Shirt","Clot_SweaterPrincess",[1]],
 ["Red Kerchief","Clot_HatKerRed",[8]],["Red Mittens","Clot_MittensRed",[3,4]],
 ["Red Ski Goggles","Clot_GogglesSkiRed",[12]],["Red Socks","Clot_SoxRed",[3,4,5,6]],
 ["Red Sweater","Clot_SweaterRed",[1]],["Red Vest","Clot_SweaterRedV",[1]],
 ["Red Winter Socks","Clot_SoxRedWinter",[3,4,5,6]],["Reindeer Pants","Clot_PantsReindeer",[2]],
 ["RingMaster Hat CircHost","Clot_HatRingMCircHost",[8]],["RingMaster Sweater CircHost","Clot_SwtrRingMCircHost",[1]],
 ["Ripped Pants","Clot_PantsRip",[2]],["Santa Beard","Clot_FaceSantaBeard",[10]],["Santa Hat","Clot_HatSanta",[8]],
 ["Santa Pants","Clot_PantsSanta",[2]],["Scout Hat","Clot_HatScout",[8]],["Sheriff Badge","Clot_BadgeSheriff",[10]],
 ["Sheriff Hat","Clot_HatSheriff",[8]],["Sheriff Vest","Clot_SweaterSheriff",[1]],
 ["Sherrif Star WestHost","Clot_NoseStarWestHost",[10]],["Sombrero WestHost","Clot_HatSombWestHost",[8]],
 ["Sorcerer Hat","Clot_HatWizard",[8]],["Sorcerer Pants","Clot_PantsWizard",[2]],
 ["Sorcerer Shirt","Clot_SweaterWizard",[1]],["Sox Dark CircHost","Clot_SoxDarkCircHost",[3,4,5,6]],
 ["Sox Dark SnowHost","Clot_SoxDarkSnowHost",[3,4,5,6]],["Sox Preppy SnowHost","Clot_SoxPreppySnowHost",[3,4,5,6]],
 ["Sphinx Beard ArabHost","Clot_BeardSxArabHost",[14]],["Sphinx Hat ArabHost","Clot_HatSxArabHost",[8]],
 ["Sphinx Pants ArabHost","Clot_PantsSxArabHost",[2]],["Spur Left WestHost","Clot_EringLSpurWestHost",[13]],
 ["Spur Right WestHost","Clot_EringRSpurWestHost",[14]],["Sunglasses","Clot_GlassesSun",[12]],
 ["Sweater Pink SnowHost","Clot_SweaterPinkSnowHost",[1]],["Sweater Plaid SnowHost","Clot_SweaterPldSnowHost",[1]],
 ["Tan Rib Mittens","Clot_MittensTanRib",[3,4]],["Tie Dye Hat","Clot_HatTieDye",[8]],
 ["Tiger Pants","Clot_PantsTiger",[2]],["Tiger Sweater","Clot_SweaterTiger",[1]],["Top Hat","Clot_HatTopHat",[8]],
 ["Turban","Clot_HatTurban",[8]],["Uncle Sam Beard","Clot_FaceUncleSamBeard",[10]],
 ["Uncle Sam Hat","Clot_HatUncleSam",[8]],["Viking Helmet","Clot_HatViking",[8]],
 ["Wedding Veil","Clot_HatWeddingVeil",[8]],["White Fedora","Clot_HatFedoraWhite",[8]],
 ["White Socks","Clot_SoxWhite",[3,4,5,6]],["Witch Hat","Clot_HatWitch",[8]],["Wrap Pants","Clot_PantsWrap",[2]],
 ["Yellow Ski Goggles","Clot_GogglesSkiYlw",[12]],["Zebra Mane","Clot_ManeZebra",[9]],
 ["Zebra Pants","Clot_PantsZebra",[2]],["Zebra Sweater","Clot_SweaterZebra",[1]]
]);
const GARMENTS=new Map(PETZ4_GARMENTS.map(([file,name,slots])=>[file.toLowerCase(),[`\\art\\sprites\\toyz\\${name}\\${name}.clz`.toLowerCase(),slots]]));
const HEADER=0x330,PETZ5=0x0acb0003,PETZ4=0x0acb0002,SLOTS5=0xdc8,SLOTS4=0xd04,SLOT=196,RESULTS=64,MAX_LNZ=65536,MAX_ROWS=4096,MAX_NODES=1024,MAX_DEPTH=64,MAX_PICTURE=65536;
const bytesOf=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),STATE=bytesOf('p.f.magicpetzIII\0'),FAMILY=bytesOf('PfMaGiCpEtZIII\0'),PICTURE=bytesOf('PFMAGICPETZIII\0'),LNZ_END=Uint8Array.of(0xaa,0xcc,0xbb,3);
const sum16=bytes=>{let sum=0;for(const b of bytes)sum+=b;return sum&0xffff;},latin=bytes=>String.fromCharCode(...bytes);
const cstring=(data,at,size)=>{const field=data.subarray(at,at+size),end=field.indexOf(0);return latin(end<0?field:field.subarray(0,end));};
// A saved pet's payload in the game's StreamIn order (the walk of browser-rehoming-pet-file.js and
// browser-local-pet-files.js), in the layout of its version, every count bounded. Answers where the parts are that the
// two versions differ in: slots (each appearance's clothing slots), litters ([place of Petz 5's count, count, unborn
// byte]), results (the place of Petz 5's 64 bytes), sires (the breed of each unborn's father), whether it is a dependent
// newborn (own: the pet itself is one) or holds newborns, end (the payload's end) and the file's end after its
// pictures. For a download made with errors ignored it also answers what such a file leaves out: extra (the span of
// each litter's unborn after the first), kids ({flag, from, to}: the byte that says the pet holds newborns and the
// span they take) and picture (where the pet's own picture ends; the newborns' pictures follow it).
export function readSavedPetSections(data){
 if(!(data instanceof Uint8Array)||data.length<HEADER)refuse('unreadable','header');
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength),version=view.getUint32(0x318,true),old=version===PETZ4;
 if(!old&&version!==PETZ5)refuse('unreadable','version');
 if(((sum16(data.subarray(0,HEADER))-data[0x31c]-data[0x31d])&0xffff)!==view.getUint16(0x31c,true))refuse('unreadable','header checksum');
 let at=HEADER,nodes=0;const found={version,slots:[],litters:[],results:[],sires:[],extra:[],dependent:false,own:false,offspring:false,kids:null,picture:0};
 const take=n=>{if(!(n>=0)||at+n>data.length)refuse('unreadable','truncated');const from=at;at+=n;return from;},int=()=>view.getInt32(take(4),true),flag=()=>{const v=data[take(1)];if(v>1)refuse('unreadable','flag');return v;};
 const count=(high=MAX_ROWS,exact=null)=>{const v=int();if(v<0||v>high||exact!==null&&v!==exact)refuse('unreadable','count');return v;};
 const marker=expected=>{const from=take(expected.length);if(expected.some((b,i)=>data[from+i]!==b))refuse('unreadable','marker');},text=()=>{const n=count(MAX_LNZ),from=take(n);return latin(data.subarray(from,from+n));};
 const lnz=()=>{const end=data.subarray(at,at+MAX_LNZ+1).indexOf(0);if(end<0)refuse('unreadable','LnZ');at+=end+1;marker(LNZ_END);};
 const aggregate=()=>{lnz();lnz();take(4);found.slots.push(take(old?SLOTS4:SLOTS5));for(let i=count();i>0;i--){take(2);text();}};
 const genome=()=>{for(let half=0;half<2;half++)for(const n of [41,22,25]){count(n,n);take(n*15);}};
 function ancestry(depth){if(depth>MAX_DEPTH||++nodes>MAX_NODES)refuse('unreadable','family tree');take(16);text();const breed=text();text();take(12);if(data[take(1)]>3)refuse('unreadable','family flags');for(let i=0;i<2;i++)if(flag())ancestry(depth+1);return breed;}
 function petzInfo(depth){
  if(depth>1)refuse('unreadable','newborn');
  marker(STATE);take(1+4*8+1+4*8+0x960);take(9*4);take(4);take(6);for(const [n,stride] of [[512,1],[15,4],[512,4]]){count(n,n);take(n*stride);}
  take(4);marker(STATE);aggregate();marker(STATE);flag();flag();if(flag()){found.dependent=true;if(!depth)found.own=true;}const unborn=flag();
  for(let i=count();i>0;i--){take(8);for(let k=0;k<2;k++)take(4*count());}
  take(40*count());genome();
  const place=at,litter=old?unborn:count(4);found.litters.push([place,litter,unborn]);
  if(unborn){genome();let one=at;for(let i=0;i<litter;i++){aggregate();if(!i)one=at;}if(litter>1)found.extra.push([one,at]);found.sires.push(ancestry(0));take(5);}
  marker(STATE);for(const n of [41,22]){count(n,n);take(n*23);}
  for(let i=count();i>0;i--){take(4*count());take(18);}
  for(let i=count();i>0;i--){take(4*count());take(2);}
  for(let i=0;i<2;i++)take(4*count());
  take(33*count());marker(FAMILY);take(4);ancestry(0);text();text();take(4);for(let i=count();i>0;i--){text();take(4);}
  let kids=0;const mark=at;if(flag()){found.offspring=true;kids=litter;const from=at;for(let i=0;i<kids;i++)petzInfo(depth+1);if(!depth)found.kids={flag:mark,from,to:at};}
  found.results.push(at);if(!old)take(RESULTS);take(13);for(let i=0;i<3;i++)take(24*count());
  return kids;
 }
 const kids=petzInfo(0);found.end=at;
 if(sum16(data.subarray(HEADER,at))!==view.getUint16(0x31e,true))refuse('unreadable','payload checksum');
 marker(PICTURE);for(let i=0;i<=kids;i++){take(count(MAX_PICTURE));if(!i)found.picture=at;}
 if(at!==data.length)refuse('unreadable','bytes after the picture');
 return found;
}
// The garments a Petz 5 pet wears that Petz 4 could not put on: [the slot's place, the file name]. A filled slot is the
// record the game writes (its own number, the two paths, zeros after each); anything else is not a pet the game wrote.
function garmentsNotInPetz4(data,slots){
 const worn=[],view=new DataView(data.buffer,data.byteOffset,data.byteLength);
 const field=(at,size)=>{const part=data.subarray(at,at+size),end=part.indexOf(0);return end<1||part.subarray(end).some(b=>b!==0)?null:latin(part.subarray(0,end));};
 for(const start of slots)for(let i=0;i<SLOTS5/SLOT;i++){
  const at=start+i*SLOT;if(data.subarray(at,at+SLOT).every(b=>b===0))continue;
  const file=/^\\Resource\\Clothes\\([^\\]+)\.clo$/i.exec(field(at+4,64)??'')?.[1],text=field(at+0x44,128);
  if(!file||!text||view.getInt32(at,true)!==i)refuse('unreadable','clothing slot');
  const garment=GARMENTS.get(file.toLowerCase());
  if(!garment||garment[0]!==text.toLowerCase()||!garment[1].includes(i))worn.push([at,file]);
 }
 return worn;
}
// A saved pet as Petz 4 writes it: {bytes, lost, ignored}. lost: 'scores' when the pet had mini-game scores or a
// runaway record, which a Petz 4 file does not hold. A pet Petz 4 could not hold as it is throws ExportTargetError.
// force (Local Files' "Ignore errors"): such a pet is written all the same, in Petz 4's layout, and ignored lists what
// was passed over, [{code, detail}]:
// - breed: the file names its breed file, or an unborn's father's, as it did. Petz 4 needs that file to load the pet.
// - dressed: the garments Petz 4 could not put on are left off (their slots are empty); the others stay.
// - litter: the first unborn is kept, the form Petz 4 writes; the others are not in the file.
// - newborn: the pet is written as one that holds no newborns; they and their pictures are not in the file.
// - dependent: the pet is itself a newborn that depends on its mother; it is written as it is.
// A file that does not read as a pet, and a pet marked as carrying with a litter of none, are refused even so.
// Not established: what Petz 4 does with a file made this way.
export function savedPetForPetz4(data,{force=false}={}){
 const found=readSavedPetSections(data);
 if(found.version===PETZ4)return{bytes:data,lost:[],ignored:[]};
 const ignored=[],fault=(code,detail='')=>{if(!force)refuse(code,detail);ignored.push({code,detail:String(detail)});};
 const path=/^\\Resource\\(Catz|Dogz)\\([^\\]+)\.(cat|dog)$/i.exec(cstring(data,0x202,260)),folder=path?.[1].toLowerCase();
 if(!path||(folder==='catz')!==(path[3].toLowerCase()==='cat')||!PETZ4_BREEDS[folder].includes(path[2].toLowerCase()))fault('breed',cstring(data,0x102,256));
 else for(const sire of found.sires)if(!PETZ4_BREEDS[folder].includes(sire.toLowerCase())){fault('breed',sire);break;}
 if(found.dependent||found.offspring){if(!force)refuse('newborn');if(found.own)fault('dependent');if(found.offspring)fault('newborn');}
 // The newborns a forced file leaves out and the unborn after a litter's first: nothing inside those spans is judged.
 const kids=found.kids?[found.kids.from,found.kids.to]:[0,0],kept=at=>(at<kids[0]||at>=kids[1])&&!found.extra.some(([from,to])=>at>=from&&at<to);
 const carried=found.litters.filter(([at])=>kept(at));
 if(carried.some(([,litter,unborn])=>litter!==unborn)){if(!force||carried.some(([,litter,unborn])=>unborn&&!litter))refuse('litter');if(found.extra.some(([at])=>at<kids[0]||at>=kids[1]))fault('litter');}
 const worn=garmentsNotInPetz4(data,found.slots).filter(([at])=>kept(at));if(worn.length)fault('dressed',[...new Set(worn.map(([,file])=>file))].join(', '));
 // What a forced file changes is changed in a copy: the garments left off are empty slots (zeros), and the byte that
 // says the pet holds newborns is 0.
 const source=ignored.length?data.slice():data;if(ignored.length){for(const [at] of worn)source.fill(0,at,at+SLOT);if(found.kids)source[found.kids.flag]=0;}
 const spans=[...found.slots.map(at=>[at+SLOTS4,at+SLOTS5]),...found.litters.map(([at])=>[at,at+4]),...found.results.map(at=>[at,at+RESULTS]),...found.extra,...(found.kids?[kids,[found.picture,data.length]]:[])].sort((a,b)=>a[0]-b[0]||b[1]-a[1]),cuts=[];
 for(const span of spans)if(!cuts.length||span[0]>=cuts.at(-1)[1])cuts.push(span); //a span inside one already taken out goes with it
 const lost=found.results.some(at=>kept(at)&&data.subarray(at,at+RESULTS).some(b=>b!==0))?['scores']:[];
 const out=new Uint8Array(data.length-cuts.reduce((n,[from,to])=>n+to-from,0)),view=new DataView(out.buffer);let to=0,from=0;
 for(const [start,end] of [...cuts,[data.length,data.length]]){out.set(source.subarray(from,start),to);to+=start-from;from=end;}
 view.setUint32(0x318,PETZ4,true);view.setUint16(0x31e,sum16(out.subarray(HEADER,found.end-cuts.reduce((n,[from,to])=>from<found.end?n+to-from:n,0))),true);
 view.setUint16(0x31c,0,true);view.setUint16(0x31c,sum16(out.subarray(0,HEADER)),true);
 return{bytes:out,lost,ignored};
}
// File > Local Files...' Download for the chosen game. folder: the window's folder ('petz', 'songz', ...). force: the
// window's "Ignore errors". A pet is then written although Petz 4 could not hold it as it is (savedPetForPetz4), and a
// file of a kind Petz 4 has no form of is given as this game holds it; ignored on the answer lists what was passed over.
export function exportTargetFile(target,folder,file,{force=false}={}){
 if(target!=='petz4')return file;
 if(folder==='petz'){const made=savedPetForPetz4(file.bytes,{force});return made.ignored.length?{...file,bytes:made.bytes,ignored:made.ignored}:{...file,bytes:made.bytes};}
 if(folder==='songz')return file;
 if(!force)return refuse('kind',folder);
 return file&&{...file,ignored:[{code:'kind',detail:folder}]};
}
// File > Back Up... for Petz 4: one ZIP in the folders of a Petz 4 installation (Adopted Petz, PetzPix,
// Resource\Songz), for the player to copy there. It has no backup.json: this game does not restore it. The stores are
// the ones a backup reads (browser-player-backup.js). Answers {file (null when nothing can be given), pets, photos,
// songs, leftOut: [{code, name, detail} for a pet, {code, count} for a kind], lost: [{code, name}]}. A song that cannot
// be read stops it, in the page's words (i18n: exportTarget.localFileUnreadable; without it, the English catalog's).
const LOCAL_KINDS=Object.freeze({skinz:'skins',catz:'breeds',dogz:'breeds',palettes:'palettes'});
export async function exportBrowserFilesForPetz4({pets,playscenes,photos,uploads=null,localFiles=null,framePictures=null,settings=null,loadModLock=null,i18n=createBrowserI18n()}){
 const {createBackupArchiveWriter,backupArchiveFilename}=await import('../shared/browser-file-backup.js'),writer=createBackupArchiveWriter(),names=new Set(),leftOut=[],lost=[],kinds=new Map();let petCount=0,photoCount=0,songCount=0;
 const add=(member,part)=>{const key=member.toLowerCase();if(names.has(key))throw Error('Two files for Petz 4 are named '+member+'.');names.add(key);writer.add(member,part);};
 const leave=(code,count=1)=>{if(count>0)kinds.set(code,(kinds.get(code)??0)+count);};
 for(const f of await pets.loadFiles()){
  const name=f.name.replace(/\.pet$/i,'');
  if(f.directory!=='Adopted Petz'){leftOut.push({code:'folder',name,detail:f.directory});continue;}
  try{const made=savedPetForPetz4(f.bytes);add('Adopted Petz/'+f.name,{bytes:made.bytes});petCount++;for(const code of made.lost)lost.push({code,name});}
  catch(error){if(!(error instanceof ExportTargetError))throw error;leftOut.push({code:error.code,name,detail:error.detail});}
 }
 for(const f of await photos.loadFiles()){if(/\.bmp$/i.test(f.name)){add('PetzPix/'+f.name,{bytes:f.bytes});photoCount++;}else leave('photos');}
 for(const row of localFiles?await localFiles.list():[]){
  if(row.folder!=='songz'){leave(LOCAL_KINDS[row.folder]??'files');continue;}
  let file;try{file=await localFiles.backupEntry(row.key);}catch{throw Error(i18n.t('exportTarget.localFileUnreadable',{name:row.name}));}
  if(file){add('Resource/Songz/'+file.name,{blob:file.blob,size:file.size,crc:file.crc});songCount++;}
 }
 leave('playscenes',(await playscenes.listNames()).length);
 if(uploads)leave('uploads',(await uploads.loadFiles()).length);
 if(framePictures)leave('framePictures',(await framePictures.list()).length);
 if(settings?.loadEntries().length)leave('settings');
 if(loadModLock&&await loadModLock()!==undefined)leave('mods');
 for(const [code,count] of kinds)leftOut.push({code,count});
 const file=petCount+photoCount+songCount?new File(writer.finish(),backupArchiveFilename('petz-4-files'),{type:'application/zip',lastModified:0}):null;
 return{file,target:'petz4',pets:petCount,photos:photoCount,songs:songCount,leftOut,lost};
}
// The lines the Back Up window lists under a download for Petz 4, in the page's words: first the pets left out, each
// with its reason, then what a pet went without, then the kinds.
export function exportTargetLines({leftOut,lost},t){
 return[...leftOut.filter(row=>row.name!==undefined).map(row=>t('exportTarget.left.pet',{name:row.name,reason:t('exportTarget.pet.'+row.code,{detail:row.detail??''})})),
  ...lost.map(row=>t('exportTarget.lost.'+row.code,{name:row.name})),
  ...leftOut.filter(row=>row.name===undefined).map(row=>t('exportTarget.left.'+row.code,{count:row.count}))];
}
