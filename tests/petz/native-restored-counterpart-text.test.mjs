import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createNativeAboutDialogs} from '../../web/petz/native-about-dialogs.js';
import {restoredCounterpartText} from '../../web/petz/native-restored-counterpart-text.js';

// SHA-256 of the original English 1033 About and banner TXT resources.
const pins=[
  ["Kitchen","790d0d5857d6e925af4640af575c276bea43e2df00e872800181ea9c6751c3f4","79df267edb246af0a81d329f871dd724a7910909ca52f09d806231014db41850"],
  ["Back Yard","845b3aa523a7a110faec86ef09acca9e08ff880d8785f1ccf07e7cfb0a11ae59","750554fe2b31fb16180d21211e84c5a66f29c3128bff965286f08ae4334a3eff"],
  ["Beach","7e36edf172baf696d22f84723bd72ab1b8708b649d6ac43c9fa2a45c012673a3","a0d04dbfb683aaa90cfa5f0d4aa9cf8f5664ae3188dd909b08d602cd93ece1d4"],
  ["Snow Scene","2e13ad85e3a6c5255bbf3cffeb642d6da8b52a895d5bfdcaedb385a3705d65e6","d60b58ecf224947cee2fb37e72571d654d3a9c50d38953de9d236fdd110ce41c"],
  ["Gypsy Circus","f9f3ce63879382bd5a40d3b0a9c88f3b666323a098eb28de9ce782a361691545","89038643f4a996a69436e3a3d4b31f96d5d596891ce690d6e50155505d13654e"],
  ["South Seas Island","e2983a40ba8e6c29ec04da8726038275412ca22d38cd21048bd7b2a7efbf9113","4767bb0c8ce132c12d4223770402397c5e2bde6693cf7e73a76ec309cc3bf324"],
  ["Arabia","754d4dc05c6100838f5caec8e0b307a89866f58c119c3844d2bfb66e3e72cade","8c735e16e34e633b0145e60f861382fd83c4c5230f0b74240565d82b7cdb462e"],
  ["Wild West","320fbe02789814b859b3d6acde2cc6e95f5e3f3c40bcdcee7a7576f250cb19d3","dc6d8cc8b0e2d7a6c384b2c3ac2e282488b2915457c85a6cb4504fee512ce706"],
  ["Family Room","fe19e4984e5b4c41d5f635bb3763ee868d09a921b80ea889f40a2905315d3e81","ca0a0aae0d2844cf1466e31f81fab51c76ed08cd9567ae6761621460dec9ecab"],
];
const aliases={'Gypsy Circus':'Circus','South Seas Island':'South Seas'};
const restoredRoomSet=Object.fromEntries(pins.map(([room])=>[room,{}]));
function area(room){return {field0:{module:{container:'Area/'+(aliases[room]??room)+'.env'}}};}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const [room,about,banner] of pins)test('restored '+room+' uses the literal source texts',()=>{
 const current=area(room),world={restoredRoomSet},out=new Uint8Array(2048);
 assert.equal(createNativeAboutDialogs(world).loadAreaAboutText(current,out,out.length),out);
 assert.equal(digest(out.subarray(0,out.indexOf(0))),about);
 assert.equal(digest(Buffer.from(restoredCounterpartText(world,current).banner,'latin1')),banner);
 assert.equal(restoredCounterpartText({},current),null);
});
test('restored Adoption Center keeps rehoming text from the current game',()=>{
 assert.equal(restoredCounterpartText({restoredRoomSet:{'Adoption Center':{}}},area('Adoption Center')),null);
});