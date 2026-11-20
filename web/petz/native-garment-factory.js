import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGarmentSprite} from './native-garment-sprite.js';
// The bundled clothing modules' GetSprite (100012a0: selector 0 the garment, built by
// native-garment-sprite.js, whose ToySprite or ToySprite3D at +0x20 it returns; 1..4 an 8-byte
// XDownload with the module table, 244c Flat or 247c More; others null), GetLoadInfo (XDownload::GetDefaultLoadInfoFromDLL 463880, then the
// library deleted), GetFilmstrip (GetFilmstripFromDLL 463e00 with the module's name table: selector
// 0 the Sprite_Clot name, 1..4 "XDownload"; Flat modules' table at 10003030, More modules' at
// 10004030) and GetDLLVersion (0x44000004). Kind: the EXE class GetSprite constructs
// (Sprite_Clot_Flat 496bb0, 0x3c94 bytes, or Sprite_Clot_More 496fa0, 0x3cd4 bytes).
// Every original module (all 187 files of \Resource\Clothes), one JSON row each: container and
// sha256 (the exact file), kind, name (GetFilmstrip selector 0; 1..4 "XDownload"), six and seven
// (InitToyExtraCode's adjectives 6 and 7), hold (its own GetHoldMagic 100013d0, 50,50), rest (its
// own resting X +31c and Y +320 rotations; +328 and +32c answer them) and tables (the module
// table RVAs where they differ from the class's usual layout: the Wedding Veil's). The bundle's
// garment inventory decides which of them a runtime can load.
export const NATIVE_GARMENT_MODULES=Object.freeze([
{"container":"Clothes/Admiral Hat SouthHost.clo","sha256":"66209b63f5c0da3365278661528d35934572c0b6d67117e1de33d709ad6cfe58","kind":"more","name":"Sprite_Clot_HatAdmiralSouthHost","six":2,"seven":8},
{"container":"Clothes/Admiral Shirt SouthHost.clo","sha256":"9827d6b7eeec609298846df477a4107fa4a536c73c809136924830ec372d4a75","kind":"flat","name":"Sprite_Clot_ShirtAdmSouthHost","six":2,"seven":8,"hold":[50,50]},
{"container":"Clothes/Ameoba Pants.clo","sha256":"4611b77a7649b18177cd7776c53f37b1952e68bc7957741abc46cf73e476dd5a","kind":"flat","name":"Sprite_Clot_PantsAmeoba","six":-1,"seven":-1},
{"container":"Clothes/Antennae.clo","sha256":"356201daeaa47d2c043b4104db095c9ae290ddc2a119559226a68ca6f3ff02c6","kind":"more","name":"Sprite_Clot_HatAntennae","six":-1,"seven":-1},
{"container":"Clothes/Antlers.clo","sha256":"fa7efdb263915a240405ff63b6fabb6904a80ed3de9832d00ddfc1502988e8d0","kind":"more","name":"Sprite_Clot_HatAntlers","six":-1,"seven":-1},
{"container":"Clothes/Argyle Sweater.clo","sha256":"45915aa92950b30548eba690d0e6e66824bc12280bad3ee208726485dbbb7e8e","kind":"flat","name":"Sprite_Clot_SweaterArgile","six":2,"seven":10},
{"container":"Clothes/Arrow Hat.clo","sha256":"1ba26590ba606c1083536ce4233d35b0a1c845e2f13f57cbedd95d8404f17ce3","kind":"more","name":"Sprite_Clot_HatArrow","six":2,"seven":8},
{"container":"Clothes/Black Cap.clo","sha256":"b3960bc422450be919c36065dacc00c688c78b1e415716cc24c7957f33335b82","kind":"more","name":"Sprite_Clot_HatCapBlack","six":2,"seven":10,"rest":{"y":32}},
{"container":"Clothes/Black Sweater.clo","sha256":"78081dc35e86d81a24b1835015e7c8c4f9813766293dc0ff8972b61a1c376eac","kind":"flat","name":"Sprite_Clot_SweaterBlack","six":2,"seven":10},
{"container":"Clothes/Blue Baseball Cap.clo","sha256":"dde84724fd076fb16f7a5b205dc581c183aa8cc54153efef190185f5c3e36ae2","kind":"more","name":"Sprite_Clot_HatBaseballBlueRed","six":2,"seven":10,"rest":{"y":-32}},
{"container":"Clothes/Blue Mittens.clo","sha256":"a3c97e2d9eeb887ab903b48bdf4e7e1471515765f59c988e253036ec82526092","kind":"flat","name":"Sprite_Clot_MittensBlue","six":5,"seven":10},
{"container":"Clothes/Blue Ski Goggles.clo","sha256":"ec74d142b3bb153e797eb86aa49d8e831a649a6b21816043ab7d4d8db96a9af6","kind":"more","name":"Sprite_Clot_GogglesSkiBlue","six":5,"seven":8},
{"container":"Clothes/Blue Socks.clo","sha256":"5faeba7913c4df24b60e5c1e218c7f550f1c9d706201390130e4af7cdeac1d7e","kind":"flat","name":"Sprite_Clot_SoxBlue","six":5,"seven":10},
{"container":"Clothes/Blue Vest.clo","sha256":"80a2d2f9326e105e82d0f6ed98c5aeb08420edb607b78b0a80d4576232160da4","kind":"flat","name":"Sprite_Clot_SweaterBlueV","six":5,"seven":10},
{"container":"Clothes/Bowler Hat.clo","sha256":"f0310d6b608d25d1c53a4c3e40ae85db966a8930be5b31e09a5190f103f3de40","kind":"more","name":"Sprite_Clot_HatBowler","six":9,"seven":10},
{"container":"Clothes/Buckskin Pants.clo","sha256":"13d19e2943cd066f48ab0ea6463fb25b5336f8eab8a5943418287ead91a9eccb","kind":"flat","name":"Sprite_Clot_PantsIndian","six":-1,"seven":-1},
{"container":"Clothes/Bunny Ears.clo","sha256":"0548fc01cc128779cfa20bd607e8e0f0a0374bb2fa536043e3c1762eeecffbf6","kind":"more","name":"Sprite_Clot_HatBunny","six":-1,"seven":-1},
{"container":"Clothes/Bunny Pants.clo","sha256":"daeb97a4f58ead60d924191a8173579f7f6c7cb154c1ae13948c04794eab39d6","kind":"flat","name":"Sprite_Clot_PantsBunny","six":-1,"seven":-1},
{"container":"Clothes/Camping Socks.clo","sha256":"742de875110fea976cc3e88f17b89d5722f965f18eb269fa16d1bfef73fba533","kind":"flat","name":"Sprite_Clot_SoxCamp","six":5,"seven":10},
{"container":"Clothes/Chainmail Pants.clo","sha256":"1822e7f7715b37c150b3960a34d33c2506cc7367ef93c27d24dc8ad09bc0c6d3","kind":"flat","name":"Sprite_Clot_PantsChain","six":-1,"seven":-1},
{"container":"Clothes/Chainmail Sock.clo","sha256":"63b7d162aaddd4d3bdeea567ad9876b68c9e03c444041a076acdfc2eee13f902","kind":"flat","name":"Sprite_Clot_SoxChain","six":-1,"seven":-1},
{"container":"Clothes/Chaps.clo","sha256":"3d90fa24ed34b9b8598efe2e75beac844f3beac2b11cc331fb13d182ba6cd85d","kind":"flat","name":"Sprite_Clot_PantsChaps","six":0,"seven":10},
{"container":"Clothes/Circus Pants.clo","sha256":"e73927783b92a7799dafcd632189620a48e7ae2f65360c4ace6f3d33c8e5581c","kind":"flat","name":"Sprite_Clot_PantsCircus","six":4,"seven":10},
{"container":"Clothes/Circus Sweater.clo","sha256":"9b18004b7d6529522ec149ace0a8b359de965a584d6d82aef14baf7d9d61fec6","kind":"flat","name":"Sprite_Clot_SweaterCircus","six":4,"seven":10},
{"container":"Clothes/Clown Hat.clo","sha256":"421b2353637cd0eee43d1b847e1c2bba046c8d113d60a0c4958267ea6e93e2d0","kind":"more","name":"Sprite_Clot_HatClown","six":5,"seven":10},
{"container":"Clothes/Clown Nose.clo","sha256":"145dd0db925b0121a91f7780081431d99f3e183c0cb22b7118ee766f6388578c","kind":"more","name":"Sprite_Clot_NoseClown","six":2,"seven":10},
{"container":"Clothes/Clown Pants CircHost.clo","sha256":"36291099dc99f15eb831a32c0d7ab2d2833a95b02808c7475583d38602c6e8f7","kind":"flat","name":"Sprite_Clot_PantsClownCircHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Clown Pants.clo","sha256":"f3ccf4af960bc98c13c374d38f3ef099c2f936686e8fe16453a460b748b3db02","kind":"flat","name":"Sprite_Clot_PantsPolka","six":2,"seven":10},
{"container":"Clothes/Clown Shirt.clo","sha256":"027fd859bd099d35a30d80a51e2ff1a21ea892efe0f98757d60f1b03a53f76bf","kind":"flat","name":"Sprite_Clot_SweaterPolka","six":2,"seven":10},
{"container":"Clothes/Clown Sweater CircHost.clo","sha256":"e07bcc40421b29b991fba3e712e4143e17dee2ffddaf9ce8e2aaf22452fddc92","kind":"flat","name":"Sprite_Clot_SwtrClownCircHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Clown Sweater.clo","sha256":"1023c359f2a55e6f2a774ecdd686c622ebe8f50e46f39468951181e619b6be4d","kind":"flat","name":"Sprite_Clot_SweaterClown","six":4,"seven":10},
{"container":"Clothes/Cotton Socks.clo","sha256":"5656414d90c73a1d5e8f2895f95d4618e273a255fafd0faa5539fb331d6c1ff6","kind":"flat","name":"Sprite_Clot_SoxCotton","six":0,"seven":10},
{"container":"Clothes/Cowboy Boots WestHost.clo","sha256":"b532b7ea2c9abf07841bb56c127da94473e83e5f3bf243be196c7cf2f30d1f00","kind":"flat","name":"Sprite_Clot_SoxBootsWestHost","six":1,"seven":8,"hold":[50,50]},
{"container":"Clothes/Cowboy Hat WestHost.clo","sha256":"5127e246998c401cbe0f3c9d164a06b6eace2007d673a4b766e64c9015527bfb","kind":"more","name":"Sprite_Clot_HatCowBWestHost","six":1,"seven":10},
{"container":"Clothes/Cowboy Vest WestHost.clo","sha256":"19de326de29b0fa318bd24677a98688cf17717a09d2fc0215d0e96414e300342","kind":"flat","name":"Sprite_Clot_ShirtVestWestHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Coyboy Hat.clo","sha256":"11f554dcc4443579966e670c1b306c0dfa38bcd764d730225fb06e0ad4a45d4c","kind":"more","name":"Sprite_Clot_HatCowboy","six":-1,"seven":-1},
{"container":"Clothes/Crown.clo","sha256":"4159e861357a217bfded36434ae363517f853a78e0811ef2318deb99f8a463bc","kind":"more","name":"Sprite_Clot_HatCrown","six":2,"seven":13},
{"container":"Clothes/Daredevil Hat.clo","sha256":"6c23b628fa46bf6dee37afab52f50951eec51e903c0ded292274892fafd1ffcf","kind":"more","name":"Sprite_Clot_HatDare","six":0,"seven":10},
{"container":"Clothes/Daredevil Pants.clo","sha256":"327dfc734195dad7bb151d4ad7e8caa4a72d47f0b9a6a7f9db3fe129eb76e5fb","kind":"flat","name":"Sprite_Clot_PantsDare","six":5,"seven":10},
{"container":"Clothes/Daredevil Sweater.clo","sha256":"fc7c94aef3bb1d36afe46d8511186a453ae6a6c3e8f4ab5b8cb629977d51bc21","kind":"flat","name":"Sprite_Clot_SweaterDare","six":9,"seven":10},
{"container":"Clothes/Dark Ski Goggles.clo","sha256":"d121d7e88d345d9feca3f25e2b2afc1b32545cb44a3c7a6fe46be2aee3b61f65","kind":"more","name":"Sprite_Clot_GogglesSkiDark","six":1,"seven":8},
{"container":"Clothes/Denim Pants.clo","sha256":"8770962eb8e6bd89852ffce776ca24ccdbf2d0378cc14c8bd161b8a5cdcb927b","kind":"flat","name":"Sprite_Clot_PantsDenim","six":5,"seven":10},
{"container":"Clothes/Desert Camouflage Cap.clo","sha256":"0482555c7fbe1f751773240019bf513c9511dee3a58c0083e239644573576303","kind":"more","name":"Sprite_Clot_HatCamoD","six":-1,"seven":-1},
{"container":"Clothes/Desert Camouflage Pants.clo","sha256":"3569e682a3d7a54b8b36e0aeb153c1193282e21191efe7dd091a8f024e504411","kind":"flat","name":"Sprite_Clot_PantsCamoD","six":-1,"seven":-1},
{"container":"Clothes/Desert Camouflage Sock.clo","sha256":"a2bf910e7aff2b8de63cdd0c4f1fe54faf519d9b1910f15622593e00d45512c1","kind":"flat","name":"Sprite_Clot_SoxCamoD","six":-1,"seven":-1},
{"container":"Clothes/Devil Horns.clo","sha256":"be66b69bf83aeb78693bc10c57e8bfbf58a9598dee9a05a4db05e9329bf496e6","kind":"more","name":"Sprite_Clot_HatDevilHorns","six":-1,"seven":-1},
{"container":"Clothes/Duck PJ Pants.clo","sha256":"66cd6dbf8a1b75cb9f9cde1b46dd4e0b332630222a61268af00f719f18837af3","kind":"flat","name":"Sprite_Clot_PantsPJDuck","six":-1,"seven":-1},
{"container":"Clothes/Duck PJ Sweater.clo","sha256":"573fbe643b56f20de10e44c834cfe4d7c8bc02a5b174ef758e44d971b26054fc","kind":"flat","name":"Sprite_Clot_SweaterPJDuck","six":-1,"seven":-1},
{"container":"Clothes/Earmuffs SnowHost.clo","sha256":"7ee20d9beb94e123ef8f0bd889cd41ad63184a0959592cb4dc2dba968e9e2140","kind":"more","name":"Sprite_Clot_EarmuffsSnowHost","six":2,"seven":8},
{"container":"Clothes/Easter Hat.clo","sha256":"64e0b77268337e7d5340f80f37cdeb85253c5b44bc569937e8e52c176b3f06b7","kind":"more","name":"Sprite_Clot_HatFlower2","six":-1,"seven":-1},
{"container":"Clothes/Easter Pants.clo","sha256":"1b8f750c8cccd0e4074b6ef67fcf7bf3526a3a5149e6417773276210ea490342","kind":"flat","name":"Sprite_Clot_PantsPink","six":-1,"seven":-1},
{"container":"Clothes/Easter Sweater.clo","sha256":"7565e2559c78726eff4f81112530e3499c255d06a994cf5278d1167592dadf3b","kind":"flat","name":"Sprite_Clot_SweaterFlower3","six":-1,"seven":-1},
{"container":"Clothes/Elephant Ears.clo","sha256":"fb3e08e71bfdc7988e73cde6781773a180ab2917cf65b4011830f6efda4e3697","kind":"more","name":"Sprite_Clot_EarsElephant","six":10,"seven":10},
{"container":"Clothes/Elephant Nose.clo","sha256":"8634ef0ed29266881495df6e6796c3b9f54e9367761d10a1d941817b9510c1e5","kind":"more","name":"Sprite_Clot_NoseElephant","six":10,"seven":10},
{"container":"Clothes/Elephant Pants.clo","sha256":"cb89c42fee03864e1d8750e6cc0f5ca169f371b0166e1429fee517129c38abe9","kind":"flat","name":"Sprite_Clot_PantsElephant","six":5,"seven":10},
{"container":"Clothes/Elephant Sweater.clo","sha256":"e0ee97794129c5b076bc2c51b6430abc3e623e942cccae58815b5ddd95ca6714","kind":"flat","name":"Sprite_Clot_SweaterElephant","six":5,"seven":10},
{"container":"Clothes/Epaulets Left SouthHost.clo","sha256":"a3fa06c62b187a86298fb09c962d62a66731b9a8b522d04eb7f27c20d6a4e699","kind":"more","name":"Sprite_Clot_EarLEpltsSouthHost","six":2,"seven":8},
{"container":"Clothes/Epaulets Right SouthHost.clo","sha256":"1736f8a94fb4ace519f049e8194f91ee76dee1feaa5459d810ad0208a942a531","kind":"more","name":"Sprite_Clot_EarREpltsSouthHost","six":2,"seven":8},
{"container":"Clothes/Explorer Pants.clo","sha256":"a1f1c6972418a29e715679809cf78fdac4ce2f9b1b6799ac915ed8d7c3ed7e74","kind":"flat","name":"Sprite_Clot_PantsExplor","six":5,"seven":10},
{"container":"Clothes/Explorer Sweater.clo","sha256":"c8106a28710157667abed93b869a23721d2ef3f98e629682973cdc7ef4a8b07f","kind":"flat","name":"Sprite_Clot_SweaterExplor","six":9,"seven":10},
{"container":"Clothes/Eye Patch.clo","sha256":"3c7b3891944453d55a5d65ffd2f558d3effa04840350db07323bf6167e845327","kind":"more","name":"Sprite_Clot_EyePatch","six":1,"seven":8},
{"container":"Clothes/Feather Hat.clo","sha256":"a2415d29b763ac338ad86411a648c43ab73238ab91509e25bdbc18e15c3502e7","kind":"more","name":"Sprite_Clot_HatFeather","six":5,"seven":10},
{"container":"Clothes/Fedora Hat.clo","sha256":"a5660ed749d8d2cb3bbda679cee391ffcf480b101ef937a4a07643ca22efbcc6","kind":"more","name":"Sprite_Clot_HatFedora","six":9,"seven":10},
{"container":"Clothes/Fez.clo","sha256":"106a71556a757cb51d004dbd7fee93a1613fcd60d7ba24d85e1219a95f9aab74","kind":"more","name":"Sprite_Clot_HatFez","six":-1,"seven":-1},
{"container":"Clothes/Flower Hat.clo","sha256":"3bc2927b785ca130b409bb75d58835bf2dac1758ff4c466e47fe0faa1a0af766","kind":"more","name":"Sprite_Clot_HatFlower","six":2,"seven":10},
{"container":"Clothes/Flower Shirt.clo","sha256":"8f5600efbb8a82c144e86a9aa2684c5945105467fcada2aca795bc38793fef25","kind":"flat","name":"Sprite_Clot_SweaterFlower","six":2,"seven":10},
{"container":"Clothes/Flowered Kerchief.clo","sha256":"7983d9bc72d165c75b03aba17d608dfca0013556fdb9e1601a826e5f7380417f","kind":"more","name":"Sprite_Clot_HatKerFlow","six":0,"seven":10},
{"container":"Clothes/Funky Glasses.clo","sha256":"0c52c996bc23f84fa7a9282222464581e305cc94db995c5091eccb5425344f4f","kind":"more","name":"Sprite_Clot_GlassesFunk","six":-1,"seven":-1},
{"container":"Clothes/Giraffe Hat.clo","sha256":"c69ae7575f4207e854f4576c58ca47e44cae02ae5bac7eda02dbc224cd936aad","kind":"more","name":"Sprite_Clot_HatGiraffe","six":9,"seven":10},
{"container":"Clothes/Giraffe Pants.clo","sha256":"7386bd5313fd36835a96738c3160832c10913d859b0c9ca497ebb09f128c9f03","kind":"flat","name":"Sprite_Clot_PantsGiraffe","six":5,"seven":10},
{"container":"Clothes/Giraffe Sweater.clo","sha256":"8161bcefc2a4108b9150a135350778b54a48658ccf20a2f944b3a81a28946292","kind":"flat","name":"Sprite_Clot_SweaterGiraffe","six":9,"seven":10},
{"container":"Clothes/Glasses SnowHost.clo","sha256":"d1ef97bf715bf6724d229db575ebe11b5b04795c7f9a8427488f4b6f0a656f46","kind":"more","name":"Sprite_Clot_GlassesSnowHost","six":2,"seven":8},
{"container":"Clothes/Glasses.clo","sha256":"35acb42be66c6c5b63696a2618402212d3c9746ff8d07b66de71b6cfa12a08f2","kind":"more","name":"Sprite_Clot_Glasses","six":2,"seven":8},
{"container":"Clothes/Golf Hat.clo","sha256":"1e87037b71a6b7fd43639ffc7ba46848e986a5867c02908bc200a34487ae1a41","kind":"more","name":"Sprite_Clot_HatGolf","six":-1,"seven":-1},
{"container":"Clothes/Golf Pants.clo","sha256":"a034491dbbca7bed44e0b5555a38958a568f543ffe09e3639affe65d2ab8058a","kind":"flat","name":"Sprite_Clot_PantsGolf","six":-1,"seven":-1},
{"container":"Clothes/Golf Sweater.clo","sha256":"1c4a502950e56829d2ec06086301b64a99269212ecd9842d77399a98f966af66","kind":"flat","name":"Sprite_Clot_SweaterGolf","six":-1,"seven":-1},
{"container":"Clothes/Gray Sweater.clo","sha256":"8b5a08d276e0eb8c8d170eca7520eec4ade468544dede562a9a235c6fef4909b","kind":"flat","name":"Sprite_Clot_SweaterGray","six":2,"seven":10},
{"container":"Clothes/Green Mittens.clo","sha256":"ef52815455edddb92e219987a0f211855303d74cd62ef97f3a9c6fd3db4c6514","kind":"flat","name":"Sprite_Clot_MittensGreen","six":3,"seven":10},
{"container":"Clothes/Grey Beret.clo","sha256":"b48cb436799fa06459a1dc7e5b85b604a9046e3d58834984c69dd10875f1c2e8","kind":"more","name":"Sprite_Clot_HatBeret","six":-1,"seven":-1},
{"container":"Clothes/Halo.clo","sha256":"977eabe865963226f14fec7d694cc5bf48dc2faa5fa0ca30cdc6fafa3fc07496","kind":"more","name":"Sprite_Clot_HatHalo","six":-1,"seven":-1},
{"container":"Clothes/Hat SnowHost.clo","sha256":"23a02c6d43850eb0c880bd6a517222633f393a07f2ee8a651cc00d643b342fcb","kind":"more","name":"Sprite_Clot_HatSnowHost","six":2,"seven":8},
{"container":"Clothes/Hawaiian Shirt.clo","sha256":"fe8f385a7abf745253d9d165ffeeb17730af008e48f31c961f756bdd3b31e8e2","kind":"flat","name":"Sprite_Clot_SweaterHawaiian","six":2,"seven":10},
{"container":"Clothes/Heart Pants.clo","sha256":"dfb9cb61f198b4678da28b1075864668c276653eea9183b312ec8fc886e68ed1","kind":"flat","name":"Sprite_Clot_PantsHeart","six":-1,"seven":-1},
{"container":"Clothes/Heart Sweater.clo","sha256":"e161f974f32b62a2d3b8828033830e89a260f7f4c4034dfad4e4754bd03b4472","kind":"flat","name":"Sprite_Clot_SweaterHeart","six":-1,"seven":-1},
{"container":"Clothes/Jones Hat ArabHost.clo","sha256":"163286afac9d490e964260ebb6314d92bf8dea383cfae324ee03f01ff304660c","kind":"more","name":"Sprite_Clot_HatIndyArabHost","six":5,"seven":10},
{"container":"Clothes/Jones Knife ArabHost.clo","sha256":"80e801f7d6553364153bf3034a773db60e0ccbe0c5c56009e66daaacc11a60e3","kind":"more","name":"Sprite_Clot_KnifeIndyArabHost","six":5,"seven":10},
{"container":"Clothes/Jones Pants ArabHost.clo","sha256":"d8ae6452e58d50bb125de04e52bcccab96de51107b90913214d9832a70f1670e","kind":"flat","name":"Sprite_Clot_PantsIndyArabHost","six":5,"seven":10,"hold":[50,50]},
{"container":"Clothes/Jones Shirt ArabHost.clo","sha256":"6f038f60d5caffb97e30acd64362015401f6ff999da0bff508ed1cd6714f21e2","kind":"flat","name":"Sprite_Clot_ShirtIndyArabHost","six":5,"seven":10,"hold":[50,50]},
{"container":"Clothes/Jughead Hat CircHost.clo","sha256":"0518619470cd2d0fbcbdda2a00d14eb2e19a33eefa64aba5fdd89f1d3aee805f","kind":"more","name":"Sprite_Clot_HatJugheadCircHost","six":1,"seven":10},
{"container":"Clothes/Jungle Camouflage Cap.clo","sha256":"ed59bde63618300994bc82e43eaa2b70f74f6823de44b2907ec4eefc32e2c874","kind":"more","name":"Sprite_Clot_HatCamoJ","six":-1,"seven":-1},
{"container":"Clothes/Jungle Camouflage Pants.clo","sha256":"fee1ea41f2e8d69a3f397ac1d99838db1f6511724658b23700410baa93ab7f18","kind":"flat","name":"Sprite_Clot_PantsCamoJ","six":-1,"seven":-1},
{"container":"Clothes/Jungle Camouflage Sock.clo","sha256":"48c7b7dbbf5849a0a3c37947f2f387ca4691070d41aec252ee10cb59221791a2","kind":"flat","name":"Sprite_Clot_SoxCamoJ","six":-1,"seven":-1},
{"container":"Clothes/Knight Helmet.clo","sha256":"880ba4537f083ae9bceda5e072c9ba3462f53206f6e637450b2335cbab15d90c","kind":"more","name":"Sprite_Clot_HatHelmet","six":-1,"seven":-1},
{"container":"Clothes/Knit Cap.clo","sha256":"396fb477af51263fc1910132af0a85b2e901ba35a16a1eff5952f6b6cefe640f","kind":"more","name":"Sprite_Clot_HatKnit","six":-1,"seven":-1},
{"container":"Clothes/Leather Pants.clo","sha256":"89a1079d4bed631f1fb601d9f9338177648fdda94ab2976151fb770b693c2f87","kind":"flat","name":"Sprite_Clot_PantsLeather","six":4,"seven":10},
{"container":"Clothes/Leopard Pants.clo","sha256":"40baca1a6c36325b7a2d57a99503f315e24291e8ffef30b87fd26d9bfacb4070","kind":"flat","name":"Sprite_Clot_PantsLeopard","six":-1,"seven":-1},
{"container":"Clothes/Lion Mane.clo","sha256":"5d5446b4e53ef6e1b4a428cbba0fe5a3945f83cf518a323ae5662ff157fad712","kind":"more","name":"Sprite_Clot_ManeLion","six":9,"seven":10},
{"container":"Clothes/Lion Pants.clo","sha256":"d6091c91d16c7208dd5cfca4912239ccfe3c67cb7174746977d4de6e4a7eb8e8","kind":"flat","name":"Sprite_Clot_PantsLion","six":5,"seven":10},
{"container":"Clothes/Lion Sweater.clo","sha256":"a3bce6ba7dd76a1c357afd24f8acdfef6de155e986d91e7a7b44b1a3bfa8e2bf","kind":"flat","name":"Sprite_Clot_SweaterLion","six":5,"seven":10},
{"container":"Clothes/Maroon Sweater.clo","sha256":"f2720819ae18aa37408b3a34aca382299934afcae57ad1c63597e87806681ae1","kind":"flat","name":"Sprite_Clot_SweaterMaroon","six":2,"seven":10},
{"container":"Clothes/Mate Hat.clo","sha256":"e6808c837a57e5503cbc0f75b04905531dac61abfa349c3d257babae9e874bf0","kind":"more","name":"Sprite_Clot_HatMate","six":9,"seven":10},
{"container":"Clothes/Mexican Shirt WestHost.clo","sha256":"72446bd89d908432a809e72e58bd3cfeaa5864044244351c00b1cf22cf34a9cc","kind":"flat","name":"Sprite_Clot_ShirtMexWestHost","six":0,"seven":10,"hold":[50,50]},
{"container":"Clothes/Mohawk.clo","sha256":"8bc72a736e5a1a6a771f59c1782a78040669e5ac56a02b6944bc422644ee0608","kind":"more","name":"Sprite_Clot_HatMohawk","six":-1,"seven":-1},
{"container":"Clothes/Mustache WestHost.clo","sha256":"b27150855afe617cf6440a8c35a94914c4333833c6a7fcceed18924884b71493","kind":"flat","name":"Sprite_Clot_NoseMstcheWestHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Orange Hat.clo","sha256":"fddecf4e85061d71c75c2bd7d8ed650737fcd36a6df59d876ac57e77ac84d87c","kind":"more","name":"Sprite_Clot_HatOrange","six":8,"seven":10},
{"container":"Clothes/Orange Sweater.clo","sha256":"6278c003bd4b0c144dc32b4db9229a4c985fd3a10a09398eab9f5e327fc78a64","kind":"flat","name":"Sprite_Clot_SweaterOrange","six":2,"seven":10},
{"container":"Clothes/Outlaw Hat.clo","sha256":"b76a9ca81de9d0721724109aab7f712a194c885f575583ba7f58e7bac605d6a3","kind":"more","name":"Sprite_Clot_HatOutlaw","six":1,"seven":10},
{"container":"Clothes/Party Hat.clo","sha256":"6c79b8a5f1cb1f3be6232b53d1164a2f914a332d3103187a947d82ca5cf6098f","kind":"more","name":"Sprite_Clot_HatParty","six":2,"seven":10},
{"container":"Clothes/Pilgrim Hat.clo","sha256":"a4f2aadba1dccdbd0f6a956ef80a34d0627a2b53634bc798009419a4dba7f5a3","kind":"more","name":"Sprite_Clot_HatPilgrim","six":-1,"seven":-1},
{"container":"Clothes/Pilgrim Pants.clo","sha256":"d21468943ef8a8e8dee78819da92c1f49de4aebee470cdb853fa86b316a956b0","kind":"flat","name":"Sprite_Clot_PantsPilgrim","six":-1,"seven":-1},
{"container":"Clothes/Pilgrim Sweater.clo","sha256":"f228e633d1bd5144bcbb3e2afa5b150697affd2360e9c5342cae83bbd043906b","kind":"flat","name":"Sprite_Clot_SweaterPilgrim","six":-1,"seven":-1},
{"container":"Clothes/Pink Bow.clo","sha256":"50cb8349d4d6f710535b59c14a4654c132fdaeb6a9980effe2885c5b56f48613","kind":"more","name":"Sprite_Clot_HatBowPink","six":2,"seven":10,"rest":{"x":24}},
{"container":"Clothes/Pink Socks.clo","sha256":"27d18aab16e920ebf4274117977f42fae9458921141435fdffe0e5b75712e949","kind":"flat","name":"Sprite_Clot_SoxPink","six":2,"seven":10},
{"container":"Clothes/Pink Sweater.clo","sha256":"4c81bc70441f7d6910f8f428909b6c88bfd270b772ddb6a60e2638d6fbab82b3","kind":"flat","name":"Sprite_Clot_SweaterPink","six":2,"seven":10},
{"container":"Clothes/Pirate Hat SouthHost.clo","sha256":"cf93c7de34a8fb70d30c06b414eb000ff6d0b6661c8b3064685f732bc6b86254","kind":"more","name":"Sprite_Clot_HatPirateSouthHost","six":2,"seven":8},
{"container":"Clothes/Pirate Hat.clo","sha256":"01c38c8ac95b053f4a479df74e51ed5817d3265975793c05cb55e1a5703961ba","kind":"more","name":"Sprite_Clot_HatPirate","six":1,"seven":10},
{"container":"Clothes/Pirate Shirt SouthHost.clo","sha256":"8851c833c2999e7f4684c3a728e4c6de57ca1acc59ce716bf88fca303060b289","kind":"flat","name":"Sprite_Clot_ShirtPrtSouthHost","six":2,"seven":8,"hold":[50,50]},
{"container":"Clothes/Pirate Shirt.clo","sha256":"63a5fefeebeffc46cd973984ee2daebc1f41e965cc315ccc715daaafebacb66b","kind":"flat","name":"Sprite_Clot_SweaterPirate","six":5,"seven":10},
{"container":"Clothes/Pith Hat.clo","sha256":"d215e32aa88385b8de7d590b2ba3c691b7bc50ca148ef852031dd4a8c6b83871","kind":"more","name":"Sprite_Clot_HatPith","six":0,"seven":10},
{"container":"Clothes/Plaid Pants.clo","sha256":"a3404f9c6e181bee49412c679de8d55827dd188c0d70fd80cac74917517cfbf2","kind":"flat","name":"Sprite_Clot_PantsPlaid","six":2,"seven":10},
{"container":"Clothes/Plaid Socks.clo","sha256":"39545b7f76c059d42f6a9d65ba316dc1584be3d8fa6f7644bd61d2e3dd970f48","kind":"flat","name":"Sprite_Clot_SoxPlaid","six":9,"seven":10},
{"container":"Clothes/Plaid Sweater.clo","sha256":"2fc691d6bd8f513a6718666e732278c3f15c3a3f0cf60322430cc84c3119eae2","kind":"flat","name":"Sprite_Clot_SweaterPlaid","six":2,"seven":10},
{"container":"Clothes/Princess Hat.clo","sha256":"0706544115b19d94775ab8e90e54afa39e0a8f0a734e016ec860e45b142730e4","kind":"more","name":"Sprite_Clot_HatPrincess","six":7,"seven":10},
{"container":"Clothes/Princess Pants.clo","sha256":"e50a8525563b84c57a859d80ac22062b9725e66e0baecc3e1334fe2e2bd411a0","kind":"flat","name":"Sprite_Clot_PantsPrincess","six":5,"seven":10},
{"container":"Clothes/Princess Shirt.clo","sha256":"a936a51837f40f5d4f86b93c947f8d09360980537e47dbe5da900655a5516bd8","kind":"flat","name":"Sprite_Clot_SweaterPrincess","six":5,"seven":10},
{"container":"Clothes/Red Kerchief.clo","sha256":"10772c00ce32165951bec8b9b044927b98beff331d6d3150873eb5deb664c76e","kind":"more","name":"Sprite_Clot_HatKerRed","six":2,"seven":10},
{"container":"Clothes/Red Mittens.clo","sha256":"5c541c940d2e8ba22525a1b24adc712c548feb2b8cc8376cd0d4ebdc3296748e","kind":"flat","name":"Sprite_Clot_MittensRed","six":2,"seven":10},
{"container":"Clothes/Red Ski Goggles.clo","sha256":"e53cd66b6c90806744d6e05476f2c2f64b774e491092e7a3c7c51b8d7455f612","kind":"more","name":"Sprite_Clot_GogglesSkiRed","six":2,"seven":8},
{"container":"Clothes/Red Socks.clo","sha256":"220426b826a60b6f2cecc0224ebf0677fcb69fbfc57d25ef069ba80333979b1c","kind":"flat","name":"Sprite_Clot_SoxRed","six":2,"seven":10},
{"container":"Clothes/Red Sweater.clo","sha256":"758e9b38067e9cffa1e352927ef2474abbeea8feb5550cb98d5d77e3abab1112","kind":"flat","name":"Sprite_Clot_SweaterRed","six":2,"seven":10},
{"container":"Clothes/Red Vest.clo","sha256":"de42fb626b5bcdf4192323249880430b3cccc1f4248276833dc526e31794b5be","kind":"flat","name":"Sprite_Clot_SweaterRedV","six":5,"seven":10},
{"container":"Clothes/Red Winter Socks.clo","sha256":"b83028f1a51d0cfc8b23742951cde96db4326a6494ef106de9f24339f6e4bc67","kind":"flat","name":"Sprite_Clot_SoxRedWinter","six":2,"seven":10},
{"container":"Clothes/Reindeer Pants.clo","sha256":"5539c6c4a56a9e0adbbddee1667dada8691620e717387a1e693824ba9fa250f5","kind":"flat","name":"Sprite_Clot_PantsReindeer","six":-1,"seven":-1},
{"container":"Clothes/Reindeer Sweater.clo","sha256":"6b7ddf791ff17960485b417fe2356aebb55608099cc3e4a3bca4e4f3c952c4c6","kind":"flat","name":"Sprite_Clot_SweaterReindeer","six":-1,"seven":-1},
{"container":"Clothes/RingMaster Hat CircHost.clo","sha256":"8cab127ccbd0502df4d21b94bbd0e171624ed5e0ff0de09245ac57145ec00159","kind":"more","name":"Sprite_Clot_HatRingMCircHost","six":1,"seven":10},
{"container":"Clothes/RingMaster Sweater CircHost.clo","sha256":"f9398c901df829a3de9d6313f7bce3dbe157f8b5cbab54226b5549d7c6e1f2f5","kind":"flat","name":"Sprite_Clot_SwtrRingMCircHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Ripped Pants.clo","sha256":"55534be170eb7e48ecb7dfb16bbbcfd6f7e085fad39ea83d6c08349385f66245","kind":"flat","name":"Sprite_Clot_PantsRip","six":4,"seven":10},
{"container":"Clothes/Santa Beard.clo","sha256":"d3d8a2ca0f3edae9b9b00049f18be5deaf271db2ec58fe4aa25fac66b535ea2c","kind":"more","name":"Sprite_Clot_FaceSantaBeard","six":-1,"seven":-1},
{"container":"Clothes/Santa Hat.clo","sha256":"71f34087a4143acbea52cb3095b79ff9328ad87eafc1f82343d5eb8730c38f5e","kind":"more","name":"Sprite_Clot_HatSanta","six":-1,"seven":-1},
{"container":"Clothes/Santa Pants.clo","sha256":"c6588c551572586023f87f3ab61282cf8439e9b41a4f26c461384babe383b7ed","kind":"flat","name":"Sprite_Clot_PantsSanta","six":-1,"seven":-1},
{"container":"Clothes/Santa Sweater.clo","sha256":"857017cddabf6bf8086534fd971a1a6c0114e1cf9cf19f7c708bb5f2cf376fda","kind":"flat","name":"Sprite_Clot_SweaterSanta","six":-1,"seven":-1},
{"container":"Clothes/Scout Hat.clo","sha256":"262cea984ab2fe1efd75ad9f6da9091b2d585cd6fede3b3e0ec4ee66f184d09e","kind":"more","name":"Sprite_Clot_HatScout","six":-1,"seven":-1},
{"container":"Clothes/Sheriff Badge.clo","sha256":"e72eb0611b53d82b7075f8e778616996ad40e8d31c4429e350d1e8b9cc9b8958","kind":"more","name":"Sprite_Clot_BadgeSheriff","six":4,"seven":13},
{"container":"Clothes/Sheriff Hat.clo","sha256":"4c9e529972d7974fdad1770a13d4440406da2ab59d8dfd50cb89810c3d597a06","kind":"more","name":"Sprite_Clot_HatSheriff","six":9,"seven":10},
{"container":"Clothes/Sheriff Vest.clo","sha256":"14f81dca5228e9f8de8207784e217204e1afc4e77fe4f3037217e1440f52df5e","kind":"flat","name":"Sprite_Clot_SweaterSheriff","six":9,"seven":10},
{"container":"Clothes/Sherrif Star WestHost.clo","sha256":"28ca861d7dbe0f0056fb2d6104f4103f226a824776d5af060d36fa9fd0e72cc0","kind":"more","name":"Sprite_Clot_NoseStarWestHost","six":4,"seven":13},
{"container":"Clothes/Ski Pants.clo","sha256":"41656567630ff656f5b7d4b1f05a9686cae45ccaadc9a5813e29af580bb0291b","kind":"flat","name":"Sprite_Clot_PantsSki","six":-1,"seven":-1},
{"container":"Clothes/Ski Sweater.clo","sha256":"b21ccfb2e8e8f24263062266777cedba745f7dffcb80d27f45968012831cac34","kind":"flat","name":"Sprite_Clot_SweaterSki","six":-1,"seven":-1},
{"container":"Clothes/Sombrero WestHost.clo","sha256":"6c46f560e6ed46003ccc3ad49c69b483b4865ca23a93840c68bf67c86ff3889e","kind":"more","name":"Sprite_Clot_HatSombWestHost","six":9,"seven":10},
{"container":"Clothes/Sombrero.clo","sha256":"cd5e6073c36ec552d84474101a86383e829f1fef81c60c403713d82ac6ff2d8b","kind":"more","name":"Sprite_Clot_HatSombrero","six":9,"seven":10},
{"container":"Clothes/Sorcerer Hat.clo","sha256":"cd382827908966598546eac5af8bfaf5a10985acb9e8d96a6905fc6ea430aa81","kind":"more","name":"Sprite_Clot_HatWizard","six":2,"seven":10},
{"container":"Clothes/Sorcerer Pants.clo","sha256":"060477a6bd77f5da9927e63bf2471efbd091851af505c69460c483f46b933282","kind":"flat","name":"Sprite_Clot_PantsWizard","six":2,"seven":10},
{"container":"Clothes/Sorcerer Shirt.clo","sha256":"5755d4996ab5bbb424dddebb79c5baf31f7199f4f734677b365522c3e8cb8e19","kind":"flat","name":"Sprite_Clot_SweaterWizard","six":2,"seven":10},
{"container":"Clothes/Sox Dark CircHost.clo","sha256":"3946587cbf1bc1cd5351565d12fff16387a7b77c81e3fb12202f91a2cf907267","kind":"flat","name":"Sprite_Clot_SoxDarkCircHost","six":1,"seven":10,"hold":[50,50]},
{"container":"Clothes/Sox Dark SnowHost.clo","sha256":"fae4f3697a325cd46b8e47ec2d69274b679fae908a2491917a77f2c1bd184a70","kind":"flat","name":"Sprite_Clot_SoxDarkSnowHost","six":2,"seven":8,"hold":[50,50]},
{"container":"Clothes/Sox Preppy SnowHost.clo","sha256":"b4cd6297187d39add429b43a58bc22ec5379c9711c5679b009b9c542761043e7","kind":"flat","name":"Sprite_Clot_SoxPreppySnowHost","six":2,"seven":8,"hold":[50,50]},
{"container":"Clothes/Sphinx Beard ArabHost.clo","sha256":"2ecc55fe40200ad813d382c0a643efbd7c049099bb954513268f32f4bb0eb4ba","kind":"more","name":"Sprite_Clot_BeardSxArabHost","six":2,"seven":10},
{"container":"Clothes/Sphinx Hat ArabHost.clo","sha256":"0ff17bf0b448f84f21956d847ebb8b481d0b9c2df87d154586ed360ca61dcbc6","kind":"more","name":"Sprite_Clot_HatSxArabHost","six":5,"seven":10},
{"container":"Clothes/Sphinx Pants ArabHost.clo","sha256":"d768242c6082ef138b8f779d14ebcfa38ae72327034be5ca99c81b6a6cf43643","kind":"flat","name":"Sprite_Clot_PantsSxArabHost","six":2,"seven":10,"hold":[50,50]},
{"container":"Clothes/Spur Left WestHost.clo","sha256":"d451b87d3311f0dc376b1663632bac4d7fc91ad97edbf0e3c61486ab40d9cc38","kind":"more","name":"Sprite_Clot_EringLSpurWestHost","six":10,"seven":13},
{"container":"Clothes/Spur Right WestHost.clo","sha256":"013ca9e5f311a4180efe6d18433de38748692b3581f7ba3ad39f1c4ddf7b8b4b","kind":"more","name":"Sprite_Clot_EringRSpurWestHost","six":10,"seven":13},
{"container":"Clothes/Sunglasses.clo","sha256":"d0ba7f7dceab2137869e9b9b5b9d333a8204e763939ece6d3167d68d2d07c93d","kind":"more","name":"Sprite_Clot_GlassesSun","six":2,"seven":8},
{"container":"Clothes/Sweater Pink SnowHost.clo","sha256":"f9b7f8896957439a11ac308a64c0f262f430cf84af927789d2306608ef5c4406","kind":"more","name":"Sprite_Clot_SweaterPinkSnowHost","six":2,"seven":8},
{"container":"Clothes/Sweater Plaid SnowHost.clo","sha256":"1b9663f9cc9421823e26eccc9d994d244522082ca570a9420bf27c0ceedad63f","kind":"flat","name":"Sprite_Clot_SweaterPldSnowHost","six":2,"seven":8,"hold":[50,50]},
{"container":"Clothes/Tan Rib Mittens.clo","sha256":"dc6848db32c709c35c147ce9aa8901a48ea1832a8c4c3a39723c569f7a3a460b","kind":"flat","name":"Sprite_Clot_MittensTanRib","six":9,"seven":10},
{"container":"Clothes/Tie Dye Hat.clo","sha256":"d29f27a86ff18f6da72bbc5f2812a648b6b9ddb64998a058bf250b611e46877f","kind":"more","name":"Sprite_Clot_HatTieDye","six":-1,"seven":-1},
{"container":"Clothes/TieDye Pants.clo","sha256":"f27b41999dc18e1545e88e315170dc4721a823c802bb035900d85feb4a5e15ff","kind":"flat","name":"Sprite_Clot_PantsTieDye","six":-1,"seven":-1},
{"container":"Clothes/TieDye Sweater.clo","sha256":"524c0234bf3efcc6ea345a2009c96f05b10608a038702325f421363b741c5958","kind":"flat","name":"Sprite_Clot_SweaterTieDye","six":-1,"seven":-1},
{"container":"Clothes/Tiger Pants.clo","sha256":"c86664191fd52a3afe3030d5065b799151192dff05a4694ebca4130fd8279981","kind":"flat","name":"Sprite_Clot_PantsTiger","six":5,"seven":10},
{"container":"Clothes/Tiger Sweater.clo","sha256":"81d2d0b847aa4fb1f04091526510299da1bbee674c7066ffffe6bf849bb518b0","kind":"flat","name":"Sprite_Clot_SweaterTiger","six":5,"seven":10},
{"container":"Clothes/Top Hat.clo","sha256":"2bbdca6690c7358e7a55b5ab1475c6fd1ba3bb50860a508a79d5fc68adfb8175","kind":"more","name":"Sprite_Clot_HatTopHat","six":-1,"seven":-1},
{"container":"Clothes/Turban.clo","sha256":"6602a0c78102b626b8015813cac36eb7826314a812e08475b43704ec6db49cdc","kind":"more","name":"Sprite_Clot_HatTurban","six":0,"seven":10},
{"container":"Clothes/Uncle Sam Beard.clo","sha256":"a483cbf323c4aecf47f64e48ec6683819cc86c3573f74910f3464924ea5ee3c1","kind":"more","name":"Sprite_Clot_FaceUncleSamBeard","six":-1,"seven":-1},
{"container":"Clothes/Uncle Sam Hat.clo","sha256":"f3b812174063574cfe512fb94b7b87de2dbd13c54613002a18db4b3549503bfa","kind":"more","name":"Sprite_Clot_HatUncleSam","six":-1,"seven":-1},
{"container":"Clothes/Uncle Sam Sweater.clo","sha256":"adc551c1a3f54ca464fe78565500b908ae95b5d1e74c9c76c5138ad5ab023e1d","kind":"flat","name":"Sprite_Clot_SweaterStar","six":-1,"seven":-1},
{"container":"Clothes/Viking Helmet.clo","sha256":"f16928e7b37c8bee111d79bf16c7a3fe1cc77fc0c1bb612606acfd23c219ac27","kind":"more","name":"Sprite_Clot_HatViking","six":-1,"seven":-1},
{"container":"Clothes/Wedding Veil.clo","sha256":"b53035ae7ee6964e15400b3bbcee00500d614cf5dfb5982fe820233bb6696572","kind":"more","name":"Sprite_Clot_HatWeddingVeil","six":2,"seven":10,"rest":{"x":-16,"y":-16},"tables":{"clot":10244,"download":9324,"host":10192,"root":9368,"member":9352,"head":9336,"vb":10264,"hostVb":10256}},
{"container":"Clothes/White Fedora.clo","sha256":"035fe56d0ff8f10933d071c3c869f8a5cecaae263a46277402a01952a2bc40e0","kind":"more","name":"Sprite_Clot_HatFedoraWhite","six":2,"seven":10,"rest":{"y":32}},
{"container":"Clothes/White Socks.clo","sha256":"8c388ed5d6cab5ae598b155b13c6dbcaf53bd9664ea93a768bd1fbca99744b03","kind":"flat","name":"Sprite_Clot_SoxWhite","six":2,"seven":10},
{"container":"Clothes/Witch Hat.clo","sha256":"b08fe45bf3632f262ee68efcd42aa2bd9ec519ee7e57e47ec363ae1b7e9a16b5","kind":"more","name":"Sprite_Clot_HatWitch","six":-1,"seven":-1},
{"container":"Clothes/Witch Pants.clo","sha256":"a344a4b146c09986ccfb23afc587dededfde0c58e628a3ae2389c13275f8d0b5","kind":"flat","name":"Sprite_Clot_PantsWitch","six":-1,"seven":-1},
{"container":"Clothes/Witch Sweater.clo","sha256":"5dd4cdc2a7d972a289537bcc8c3edce401e1b55f7f02810330780a4935d54a72","kind":"flat","name":"Sprite_Clot_SweaterWitch","six":-1,"seven":-1},
{"container":"Clothes/Wrap Pants.clo","sha256":"395125515fa14e7a140ad87c23a2ccb8c1915b7ef5c455222ee713b44fc983b3","kind":"flat","name":"Sprite_Clot_PantsWrap","six":5,"seven":10},
{"container":"Clothes/Yellow Ski Goggles.clo","sha256":"2c1fb45955037a849770238d9eb6e0887ad56fb3f9601d881974b2df219e357b","kind":"more","name":"Sprite_Clot_GogglesSkiYlw","six":4,"seven":8},
{"container":"Clothes/Zebra Mane.clo","sha256":"aa723a5cdd0b4cbfb0f57333961dcbb6126a6e4613d18d91722021b7818f4497","kind":"more","name":"Sprite_Clot_ManeZebra","six":0,"seven":10},
{"container":"Clothes/Zebra Pants.clo","sha256":"8a2e8a1589a8d09e6191a59c6c8be9984e0e96d166d95bd75c833ad6c2b61577","kind":"flat","name":"Sprite_Clot_PantsZebra","six":5,"seven":10},
{"container":"Clothes/Zebra Sweater.clo","sha256":"011748ff9312e8404af0cf04d9fbcef9ace58e151bac82056dd86be930fb477d","kind":"flat","name":"Sprite_Clot_SweaterZebra","six":5,"seven":10}].map(r=>Object.freeze({...r,prefixes:Object.freeze([r.name,'XDownload','XDownload','XDownload','XDownload'])})));
// The nine earlier-game garments imported into \Resource\Clothes (their modules import Petz 3.exe
// by name or Petz 4.exe by ordinal, so the original Petz 5 cannot load them). Each runs as a
// compatible Petz 5 owner of its class: Sprite_Clot_Flat 0x3c94 (head +3c88) in place of Petz 4's
// 0x3c9c (+3c90) or Petz 3's 0x3b84 (+3b78; the camouflage sweaters allocate 0x3c84), and
// Sprite_Clot_More 0x3cd4 (+3cc8) in place of Petz 4's 0x3cdc. Their own slots are the Petz 5
// ones they translate to: the deleting destructor, InitToyExtraCode (Petz 4 +2e8, Petz 3 +2dc;
// Petz 5 +2e4) and, for the Petz 4 modules, GetHoldMagic (Petz 4 +208; Petz 5 +204), 300,300.
// The tables are the module's own (opaque identities). See tests/petz/test_native_legacy_garments.py.
export const NATIVE_LEGACY_GARMENT_MODULES=Object.freeze([
{"container":"Clothes/Bunny Sweater.clo","sha256":"c9f45351641234357413d567fb8d48927495c907e9fad8d38fdc45c0c3391c49","kind":"flat","name":"Sprite_Clot_SweaterBunny","legacy":"Petz 3.exe","six":-1,"seven":-1,"tables":{"clot":10020,"download":9180,"host":9968,"root":9224,"member":9208,"head":9192,"vb":10040,"hostVb":10032}},
{"container":"Clothes/Desert Camouflage Sweater.clo","sha256":"06bfee29a9cb1ef6979358317d6e102a433bd1ffbafc0a8eb23ca31b61118844","kind":"flat","name":"Sprite_Clot_SweaterCamoD","legacy":"Petz 3.exe","six":-1,"seven":-1,"tables":{"clot":10028,"download":9180,"host":9228,"root":9284,"member":9212,"head":9196,"vb":10048,"hostVb":10040}},
{"container":"Clothes/Elf Hat.clo","sha256":"f8b346256a9c4d75945c0b15ee69877e12d9a07d2e37f2a42b3c49b9f152fb3c","kind":"more","name":"Sprite_Clot_Hat_Elf","legacy":"Petz 4.exe","six":2,"seven":8,"hold":[300,300],"tables":{"clot":10168,"download":9244,"host":10116,"root":9288,"member":9272,"head":9256,"vb":10188,"hostVb":10180}},
{"container":"Clothes/Elf Pants.clo","sha256":"ec18983dadc88e001b2cfc4f956e7372925bbda8f80837fb2081008f0580915f","kind":"flat","name":"Sprite_Clot_Pants_Elf","legacy":"Petz 4.exe","six":2,"seven":10,"hold":[300,300],"tables":{"clot":10040,"download":9188,"host":9988,"root":9232,"member":9216,"head":9200,"vb":10060,"hostVb":10052}},
{"container":"Clothes/Elf Sweater.clo","sha256":"269b1558e9966a8ea66d1571a3aaca92b723d58d085fef576a68bae3fbf641d8","kind":"flat","name":"Sprite_Clot_Sweater_Elf","legacy":"Petz 4.exe","six":2,"seven":10,"hold":[300,300],"tables":{"clot":10040,"download":9188,"host":9988,"root":9232,"member":9216,"head":9200,"vb":10060,"hostVb":10052}},
{"container":"Clothes/Jungle Camouflage Sweater.clo","sha256":"aea84687b6ae58a58b3ddb971cb76739e43545921503a1bee25ea135aefbc454","kind":"flat","name":"Sprite_Clot_SweaterCamoJ","legacy":"Petz 3.exe","six":-1,"seven":-1,"tables":{"clot":10028,"download":9180,"host":9228,"root":9284,"member":9212,"head":9196,"vb":10048,"hostVb":10040}},
{"container":"Clothes/Winter Earmuffs.clo","sha256":"671edd06039efac00c58170c91924c42d8de929828336de29089fc6e79e0d3a3","kind":"more","name":"Sprite_Clot_Earmuffs_Winter","legacy":"Petz 4.exe","six":2,"seven":8,"hold":[300,300],"tables":{"clot":10168,"download":9244,"host":10116,"root":9288,"member":9272,"head":9256,"vb":10188,"hostVb":10180}},
{"container":"Clothes/Winter Pants.clo","sha256":"640b035bf0a6b87a140808029de431d128d84890f4619a89afaee8db82d96206","kind":"flat","name":"Sprite_Clot_Pants_Winter","legacy":"Petz 4.exe","six":2,"seven":10,"hold":[300,300],"tables":{"clot":10040,"download":9188,"host":9988,"root":9232,"member":9216,"head":9200,"vb":10060,"hostVb":10052}},
{"container":"Clothes/Winter Sweater.clo","sha256":"2e4e8ba0c1e4a0e6fbe071cfbd1997c0f17b7e480d5f36104abc004a5d2231df","kind":"flat","name":"Sprite_Clot_Sweater_Winter","legacy":"Petz 4.exe","six":2,"seven":10,"hold":[300,300],"tables":{"clot":10040,"download":9188,"host":9988,"root":9232,"member":9216,"head":9200,"vb":10060,"hostVb":10052}}].map(r=>Object.freeze({...r,prefixes:Object.freeze([r.name,'XDownload','XDownload','XDownload','XDownload'])})));
const modules=new WeakMap(),actors=new WeakMap(),auxiliaries=new WeakMap();
function metadata(module){const row=NATIVE_GARMENT_MODULES.find(x=>x.container===module?.container)??NATIVE_LEGACY_GARMENT_MODULES.find(x=>x.container===module?.container);if(!row||row.sha256!==module.sha256)return null;if(!modules.has(module))modules.set(module,{...row,tokens:Object.fromEntries(['GetSprite','GetLoadInfo','GetFilmstrip','GetDLLVersion'].map(name=>[name,Object.freeze({module,name})]))});return modules.get(module);}
export const nativeGarmentModule=module=>metadata(module);
export function createNativeGarmentFactory(world,heap){
 const previous=world.invokeNativeDownloadExport,previousCast=world.castNativeHostToyDownload;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native garment factory requires ${n}.`);return world[n](...a);};
 function getProcAddress(module,name){return metadata(module)?.tokens[name]??null;}
 function invokeExport(module,entry,...args){const d=metadata(module);if(!d||entry!==d.tokens[entry?.name])return previous?previous.call(world,module,entry,...args):call('invokeUnknownNativeDownloadExport',module,entry,...args);
  if(entry.name==='GetDLLVersion')return 0x44000004;
  if(entry.name==='GetSprite')return getSprite(module,d,...args);
  if(entry.name==='GetLoadInfo')return createNativeBreedLoadInfo(world,heap).getLoadInfo(...args);
  const selector=args[0].field308>>>0;if(selector>=d.prefixes.length)throw Error('Native garment GetFilmstrip requires an allocated selector-table entry.');
  return createNativeDownloadFilmstrip(world,heap).load(d.prefixes[selector],args[1]);
 }
 function getSprite(module,d,info,library){const selector=info.field308>>>0;if(selector>4)return null;
  if(selector!==0){const raw=call('allocateNativePetConstruction',8);if(raw===null||raw===0)return null;nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);const v=createNativeHeapRecordViews(nativeRuntimeMemoryFor(raw),raw);v.pointers.add(0);v.pointers.add(4);const target=v.record(0,8),table=Object.freeze({module,rva:d.tables?.download??(d.kind==='flat'?0x244c:0x247c)});target.field0={address:0x5aa31c};target.field4=null;target.field0=table;target.field4=library;auxiliaries.set(target,table);return target;} //XDownload 463560, InitDownload 4635d0
  const actor=createNativeGarmentSprite(world).construct(module,d,info,library);actors.set(actor,actor.execution.field0);return actor;}
 // XDownload -> ToySprite: the garment's XDownload is its ToySprite's first base, at the same address.
 function castDownload(value,from='XDownload',to='ToySprite'){if(value===null||value===0)return null;if(from==='XDownload'&&to==='ToySprite'){if(auxiliaries.has(value)&&value.field0===auxiliaries.get(value))return null;if(actors.has(value)&&value.execution.field0===actors.get(value))return value;}if(previousCast)return previousCast.call(world,value,from,to);return call('castUnknownNativeHostToyDownload',value,from,to);}
 return{getProcAddress,invokeExport,castDownload,hostServices:{invokeNativeDownloadExport:invokeExport,castNativeHostToyDownload:castDownload,...createNativeDownloadFilmstrip(world,heap).hostServices}};
}
