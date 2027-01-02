import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {randomSample} from './goal-selection.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeBreedVocalActions} from './native-breed-vocal-actions.js';
import {createNativeStoredActions} from './native-stored-actions.js';
// Original static tables6527fc/65335c; 728 DWORDs each. No RNG consumed.
// Table 2 is the port-added Horsez (.horse) UAction map (728 DWORDs, referencing HORSE.bhd clip indices 0..26).
const HORSE_UACTION_TABLE = Object.freeze(Array.from({length: 728}, (_, i) => {
  if (i >= 620) return 0;
  if (i === 0) return -1;
  if (i === 19 || i === 20) return 4; // gallop
  if (i === 12 || i === 15) return 2; // trot
  if (i === 5 || i === 8 || i === 9 || i === 10) return 1; // walk
  if (i === 230 || i === 232) return 5; // turn left
  if (i === 231 || i === 233) return 6; // turn right
  if (i === 312) return 11; // drink
  if (i === 300) return 10; // graze/eat
  if (i === 91) return 12; // sternal sleep
  if (i === 442) return 16; // buck/play
  if (i === 243) return 22; // carry
  if (i === 191) return 21; // nuzzle/pet
  if (i === 4) return 9; // cocked-hindleg rest
  return 0; // default square stand
}));
const tables=[[-1,210,146,210,1,-1,1,181,1400,1392,1,1,6,-1,6,1395,6,6,-1,526,11,1302,341,1364,1415,-1,241,13,22,130,210,105,1528,1645,1648,218,1347,1086,1087,1088,1089,5,1652,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,526,1548,-1,-1,-1,-1,-1,-1,-1,745,329,127,282,133,134,330,398,1300,884,916,885,886,1333,939,1487,857,1488,710,938,1001,691,602,1422,1516,1651,1616,1002,1004,-1,1003,850,709,694,215,220,318,453,579,682,419,416,417,418,414,415,-1,-1,-1,-1,-1,-1,558,42,43,941,1498,1497,136,1624,1659,135,1427,44,530,872,1374,1375,1377,1376,1640,1641,891,1232,1231,1662,888,889,890,52,458,470,604,338,1440,1441,1442,1443,465,653,686,493,494,-1,497,852,572,853,-1,497,497,1359,111,230,153,185,183,196,195,188,187,235,1426,268,267,207,206,624,227,202,50,49,198,199,223,224,585,211,584,209,237,308,227,624,624,-1,-1,-1,-1,-1,-1,-1,337,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,957,958,959,960,962,966,963,967,964,968,965,969,970,985,988,986,987,971,972,973,974,975,976,977,978,979,980,981,982,983,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1174,928,929,930,931,932,933,1000,-1,-1,-1,-1,-1,-1,115,173,122,123,126,-1,-1,1338,393,395,574,880,883,362,363,882,879,877,1356,1357,1281,1278,522,546,1402,-1,1404,1116,1117,1126,1127,1104,1105,1106,1107,1094,1095,1124,1125,1108,1109,1100,1101,1098,1099,1110,1111,1112,1113,1128,1129,1490,1495,1477,1479,1535,1536,-1,-1,1096,1097,1122,1123,-1,-1,-1,-1,1500,1501,1118,1119,-1,-1,1503,1505,1507,1508,1609,1594,1607,1120,1121,1114,1115,-1,1543,-1,1547,-1,1544,876,873,-1,1320,1321,-1,-1,1164,1166,1681,1553,1552,1555,1654,892,1318,1204,1151,1137,816,1565,868,869,887,871,998,999,1438,855,1564,1665,1669,1666,1668,291,1511,1473,534,537,1592,1344,516,1235,1234,578,1468,1467,860,397,316,1469,1334,540,1319,1580,1582,1584,1514,1643,1482,1664,1575,1483,1611,1578,1570,1567,1625,1566,1569,1626,1168,1202,1453,1201,1236,1237,1506,1239,1240,-1,-1,-1,-1,1444,177,1655,1538,1670,1671,1672,1673,1558,1135,-1,1653,1171,1169,1230,1317,1470,1472,1650,858,1663,498,573,1149,1150,708,1175,1198,1458,1466,1451,1445,1459,1448,1450,1335,1336,1337,1416,1420,1419,1419,-1,1141,1142,1140,-1,1233,1147,1163,1132,238,1474,1172,1143,1144,1216,1218,1145,1217,834,1146,-1,-1,-1,-1,-1,859,-1,1316,408,319,1679,1680,1177,1178,1173,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1219,1221,1222,1220,1224,1228,1223,1229,1225,1227,1226,1159,1160,1158,1156,1157,1179,1180,1181,1182,1183,1184,1185,1186,1187,1188,1189,1190,1191,1192,1193,1194,1195,42,43,44,856,1148,1170,688,1350,-1,-1,1439,1350,1133,-1,1007,1029,1489,1434,1432,1433,1435,1585,1682,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[-1,305,305,2,342,1399,499,183,49,1160,11,1308,314,1401,536,1316,59,1207,672,298,257,1175,1037,17,735,132,290,529,-1,-1,307,180,1525,1509,1512,1617,1240,1068,1069,918,919,313,1600,736,737,738,627,628,629,476,18,325,479,490,1500,1021,1022,477,1178,9,326,327,878,1585,187,596,559,559,273,288,1219,375,528,957,958,-1,21,1452,328,1451,76,-1,68,1268,69,70,1481,1589,1607,640,518,656,651,283,282,275,276,277,278,279,280,281,962,539,963,1371,1372,1373,1005,294,1006,310,1007,1008,1342,4,3,354,1461,1460,937,1581,1608,937,936,5,1220,356,1202,1203,1205,1204,1496,1497,988,990,1112,1610,994,993,992,642,-1,-1,-1,144,-1,-1,-1,-1,-1,-1,-1,63,653,655,63,63,63,160,357,405,897,-1,104,116,117,708,106,708,708,934,934,1056,703,31,36,54,54,1056,1056,1049,52,1052,1049,52,47,46,291,1245,99,289,693,32,1059,1060,1061,1064,1065,1066,1187,1375,404,399,561,403,401,398,400,495,496,742,547,537,393,395,402,630,631,632,633,634,638,639,409,410,411,414,481,485,482,486,483,487,484,488,606,766,769,767,768,607,608,609,610,611,612,613,614,615,616,617,618,619,686,749,687,717,857,858,688,719,1046,1047,689,720,754,-1,-1,-1,-1,-1,-1,-1,548,668,473,669,412,670,624,626,-1,-1,-1,1473,1474,1258,1085,1242,1032,1081,1082,1029,1030,1083,1241,1084,1346,1252,1266,1263,1141,1338,1121,1379,1377,430,431,755,756,758,761,1227,1228,762,764,904,905,984,985,1009,1010,1015,1016,1017,1018,1019,1020,1086,1087,1419,1420,1425,1426,1431,1434,1436,1437,1095,1096,1097,1098,1099,1100,1103,1104,1463,1464,1119,1120,1444,1445,1465,1466,1469,1470,1561,1562,1541,1125,1126,1116,1117,1486,-1,1489,-1,1486,-1,907,908,335,1256,1254,1327,1337,1110,1109,1632,1501,1505,1514,1601,995,1253,1134,1014,760,260,1542,-1,-1,989,902,1114,1115,1365,293,1521,1612,1618,1613,1616,185,1471,1417,185,1004,1558,-1,-1,952,955,956,-1,-1,359,1544,-1,-1,-1,-1,1257,1546,1548,1550,1478,1591,1438,1572,1493,1448,1574,1537,1531,1528,1530,1527,1530,1527,1135,184,-1,914,287,916,1468,284,915,1405,1409,1400,1407,-1,286,1483,1476,1619,1620,1621,1623,1518,292,1368,1447,320,429,1132,1131,1414,1416,1563,346,1611,267,940,1121,940,1249,1246,1123,-1,-1,-1,-1,-1,-1,-1,1339,1340,1341,1331,1332,1333,1335,1334,778,775,256,1002,1094,926,1128,1129,1106,1418,1122,1107,1108,1124,1221,1222,1223,1136,1140,77,66,1077,1079,1130,358,380,578,725,42,1630,1631,577,583,579,361,587,362,367,360,363,370,368,369,371,883,884,885,886,1311,364,366,372,576,365,374,586,373,574,575,753,752,750,751,580,581,582,887,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,996,1201,997,999,1000,1142,1143,1144,1145,1146,1147,1148,1149,1150,1151,1152,1153,1154,1155,1156,1157,1158,1230,1231,1232,1233,1235,1236,1237,1238,-1,-1,1234,-1,1239,1367,960,961,1455,-1,-1,-1,-1,1551,1633,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],HORSE_UACTION_TABLE];
export { HORSE_UACTION_TABLE };

export function createNativePetActionMapping(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native pet action mapping requires ${name}.`);const out=world[name](...args);if(out?.then)throw Error('Native pet action mapping requires synchronous callback.');return out;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const child=(actor,slot,...args)=>world.invokeNativePetActionMappingVirtual===undefined?invoke(actor,actor.execution.field0,slot,...args):call('invokeNativePetActionMappingVirtual',actor,actor.execution.field0,slot,...args);
 function invoke(actor,table,slot,...args){
  if(!known(table))return call('invokeUnknownNativePetActionMappingVirtual',actor,table,slot,...args);
  if(slot===0x8d4&&isNativeBreedVtable(table))return createNativeBreedVocalActions(world).invoke(actor,table,slot,...args);
  if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
  if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
  if(slot===0x8dc){
   const captured=actor.execution.field0;
   const capturedCall=(slot,...params)=>world.invokeNativePetActionMappingVirtual===undefined?invoke(actor,captured,slot,...params):call('invokeNativePetActionMappingVirtual',actor,captured,slot,...params);
   const reduce=(index,amount)=>{const trait=nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[index],t=trait.field0;if(t?.address!==0x5a95bc)return call('invokeNativePetActionMappingTrait',trait,t,0x18,amount);const value=(trait.field4-amount)|0,live=trait.field0;if(live?.address===0x5a95bc)return createNativePetBiorhythmUpdate(world).setTrait(trait,value);return call('invokeNativePetActionMappingTrait',trait,live,0x10,value);};
   if((Number(capturedCall(0x2b8,capturedCall(0x410,0,10,5)))&255)!==0)reduce(0,args[0]);
   if((Number(child(actor,0x2b8,args[1]===1?10:15))&255)!==0){reduce(1,args[1]);if((Number(child(actor,0x2b8,50))&255)!==0)reduce(2,args[1]);}
   return;
  }
  if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
  if(slot===0xb8)return createNativeLayeredActions(actor,world).pushLayeredAction(...args);
  if(slot===0xac)return createNativeStoredActions(actor,world).pushStoredAction(...args);
  if(slot===0x8bc){
   if((Number(world.global66b770??0)&255)===0)world.global66b770=1;
   const index=args[0];if(index>=620&&index<728)return child(actor,0x8d4,index);
   const isHorse=Boolean(actor.execution?.field4b64?.isHorse||/^horsez\/|\.horse$/i.test(actor.execution?.field0?.module?.container??''));
   const species=isHorse?2:child(actor,0x18c,1)===0?0:1;
   if(!Number.isInteger(index)||index<0||index>=728)return call('readNativePetActionMappingOutsideTable',species===0?0x6527fc:0x65335c,index);
   return tables[species][index];
  }
  if(slot===0x8c8){const index=args[0];let action;if(index>=620&&index<728)action=child(actor,0x8d4,index);else{const isHorse=Boolean(actor.execution?.field4b64?.isHorse||/^horsez\/|\.horse$/i.test(actor.execution?.field0?.module?.container??''));const species=isHorse?2:child(actor,0x18c,1)===0?0:1;action=Number.isInteger(index)&&index>=0&&index<728?tables[species][index]:call('readNativePetActionMappingOutsideTable',species===0?0x6527fc:0x65335c,index);}if(action===-1)return;return child(actor,0xb8,action,-1,args[1],args[2],-1);}
  if(slot===0x8b8){let action=child(actor,0x8bc,args[0]);if(action===-1){call('getShell');const isHorse=Boolean(actor.execution?.field4b64?.isHorse||/^horsez\/|\.horse$/i.test(actor.execution?.field0?.module?.container??''));action=isHorse?0:child(actor,0x18c,1)===0?330:273;}return child(actor,0xac,action,-1,0);}
  return call('invokeUnknownNativePetActionMappingVirtual',actor,table,slot,...args);
 }
 return {invoke};
}
