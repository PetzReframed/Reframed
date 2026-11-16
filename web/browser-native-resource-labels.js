import {NATIVE_GENERAL_OPTIONS_DIALOG} from './native-general-options.js';
import {NATIVE_PHOTO_DIALOG} from './native-photo-dialog.js';
// Display-only labels for the original General and Photo dialogs. Native resource bytes,
// control text buffers and command identities remain owned by the native dialog.
export function createBrowserNativeResourceLabels({mainModule,i18n}){
 if(!mainModule||typeof i18n?.t!=='function')throw TypeError('Native resource labels require the main module and browser catalog.');
 // Static original dialog128 tuples; repeated65535 captions are distinguished by class/style/text.
 // INIT labels are matched separately against their original resource text; filenames stay native.
 const authored=[
  [1028,128,1342242819,"Petz Door &Locked","native.main.dialog.128.control.1028"],
  [1019,128,1342242819,"&Mouse Holes Closed","native.main.dialog.128.control.1019"],
  [1017,128,1342242819,"&No Host Characters in Scene","native.main.dialog.128.control.1017"],
  [1021,128,1342242819,"Show &On-screen Tips","native.main.dialog.128.control.1021"],
  [1016,128,1342242819,"Petz 5 &Sounds On","native.main.dialog.128.control.1016"],
  [1025,128,1342242819,"Play En&vironment Sounds","native.main.dialog.128.control.1025"],
  [1027,128,1342242819,"Play Sound &Effects Only if Front Window","native.main.dialog.128.control.1027"],
  [1018,128,1342242819,"&Auto Save Photos","native.main.dialog.128.control.1018"],
  [1026,128,1342242819,"&Include Background In Photos","native.main.dialog.128.control.1026"],
  [1023,128,1342242819,"Start Petz 5 When &Windows Starts","native.main.dialog.128.control.1023"],
  [1024,128,1342242819,"Startup in &Desktop Mode","native.main.dialog.128.control.1024"],
  [1139,128,1342242816,"&Reset","native.main.dialog.128.control.1139"],
  [65535,130,1342308352,"Turn All Warnings && Confirmations On","native.main.dialog.128.label.resetDescription"],
  [65535,128,1342177287,"Supply Case","native.main.dialog.128.label.supplyCase"],
  [65535,128,1342177287,"Help","native.main.dialog.128.label.help"],
  [65535,128,1342177287,"Sound Effects","native.main.dialog.128.label.soundEffects"],
  [1030,128,1342177287,"Play Scenes","native.main.dialog.128.control.1030"],
  [65535,128,1342177287,"Camera Options","native.main.dialog.128.label.cameraOptions"],
  [65535,128,1342177287,"Startup","native.main.dialog.128.label.startup"],
  [65535,128,1342177287,"Warnings and Confirmations","native.main.dialog.128.label.warnings"],
  [1035,128,1342242819,"Enabled","native.main.dialog.128.control.1035"]
 ];
 const initialized=[[1319, 1342177287, "W", "Weather Effects"], [1320, 1342308359, "D", "Day-Night Effects"], [1272, 1342308361, "Radio1", "Compressed Time"], [1273, 1342308361, "Radio1", "Real Time"], [1274, 1342308361, "Radio1", "Always Night"], [1275, 1342308361, "Radio1", "Off"]];
 const photo=[[1052,0x50032f01,'Take &Another Photo'],[1053,0x50012f00,'Take &Other Petz Photo'],[1054,0x50012f00,'Take &Both Petz Photo'],[1267,0x50012000,'&Postcards']];
 const labels=authored.map(([id,kind,style,original,key])=>({id,kind,style,original,text:i18n.t(key)}));
 const title=i18n.t('native.main.dialog.128.title'),buttons=new Map();
 for(const id of [1,2,9]){
  const key=`native.main.dialog.128.control.${id}`,text=i18n.t(key);
  // These original buttons have no mnemonic; the dialog currently provides
  // Enter/Escape/Tab and normal button activation, not translated Alt shortcuts.
  if(text.replace(/&&/g,'').includes('&'))throw Error(`Unsupported mnemonic in browser message: ${key}`);
  buttons.set(id,text);
 }
 return({module,resourceType,id,entry,part,controlId,controlClass,controlStyle,original,nativeText})=>{
  if(module===mainModule&&resourceType===5&&id===135&&entry===NATIVE_PHOTO_DIALOG){
   if(part==='title')return original==='Petz Photo'?i18n.t('native.main.dialog.135.title'):null;
   if(part==='control'&&controlClass===128&&photo.some(([id,style,text])=>id===controlId&&style===controlStyle&&text===original))return i18n.t(`native.main.dialog.135.control.${controlId}`);
   return null;
  }
  if(module!==mainModule||resourceType!==5||id!==128||entry!==NATIVE_GENERAL_OPTIONS_DIALOG)return null;
  if(part==='initializedControl'){const row=initialized.find(([id,style,title,text])=>id===controlId&&controlClass===128&&style===controlStyle&&title===original&&text===nativeText);return row?i18n.t(`native.main.dialog.128.control.${controlId}`):null;}
  if(part==='authoredControl'||part==='control'&&controlId===1139)return labels.find(row=>row.id===controlId&&row.kind===controlClass&&row.style===controlStyle&&row.original===original)?.text??null;
  return part==='title'?title:part==='control'?buttons.get(controlId)??null:null;
 };
}
