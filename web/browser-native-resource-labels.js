import {NATIVE_GENERAL_OPTIONS_DIALOG} from './native-general-options.js';
import {NATIVE_PHOTO_DIALOG} from './native-photo-dialog.js';
import {NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
import {NATIVE_PETZ_PROFILE_DIALOG,NATIVE_RETURN_PET_DIALOG,NATIVE_SPAY_DIALOG,NATIVE_SPAY_CONFIRM_DIALOG,NATIVE_IMPORT_CONFIRM_DIALOG} from './native-petz-profile.js';
// Display-only labels for original native dialogs. Native resource bytes,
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
 // DIALOGEX163: repeated unsigned -1 statics have identical styles but distinct text.
 // Its formatted headings and user-editable pet/owner names remain native.
 const naming=[[1,128,0x50030001,'OK','control.1'],[2,128,0x50010000,'Cancel','control.2'],[0xffffffff,130,0x50020002,'Petz Name:','label.petName'],[0xffffffff,130,0x50020002,'Your Name:','label.ownerName']];
 const rename=[[1,128,0x50010001,'OK','control.1'],[2,128,0x50010000,'Cancel','control.2'],[0xffffffff,130,0x50020002,'Petz Name:','label.petName'],[0xffffffff,130,0x50020002,'Your Name:','label.ownerName'],[0xffffffff,130,0x50020001,'What would you like the new name of your Petz to be?\r\n\r\nYou can also change the owner name if you like.','label.instructions']];
 // The certificate's hidden statics are painted from native buffers; only its buttons translate.
 const pledge=[[1,0x50030001,'Adopt'],[2,0x50010000,"Don't Adopt"]];
 // DIALOG183: the name heading, comments and information edits are native buffers.
 const profile=[[1,128,0x50010001,'OK','control.1'],[2,128,0x50010000,'Cancel','control.2'],[9,128,0x50010000,'Help','control.9'],[1186,128,0x50000000,'Pick A Pet','control.1186'],[1187,128,0x50010000,'Family Tree','control.1187'],[1315,128,0x50010000,'Rename','control.1315'],[1268,128,0x50010000,'Return','control.1268'],[1316,128,0x50010000,'Copy','control.1316'],[1317,128,0x50010000,'Spay/Neuter','control.1317'],[1318,128,0x50010000,'Restore Original Colors','control.1318'],[65535,130,0x50020000,'Petz Info:','label.info'],[65535,130,0x50020000,'Your Comments:','label.comments']];
 // DIALOGEX161/162: NO is the default; formatted pet text 1107 stays native.
 const returnButtons=[[1,128,0x50010000,'YES','control.1'],[2,128,0x50010001,'NO','control.2']];
 const returnDialogs={161:{title:'Return a Petz',labels:[...returnButtons,[0xffffffff,130,0x50020001,'Are you Sure you want to return','label.question']]},162:{title:'Return a Petz Confirmation',labels:[...returnButtons,[0xffffffff,130,0x50020001,'Are you absolutely sure?','label.question'],[0xffffffff,130,0x50020001,'You will not be able to play with','label.consequence']]}};
 // Dialog 185 starts with the Neuter captions. INIT replaces them with strings 7150/7151 for a female pet.
 const spayChoices=[[1,0x50010000,'Neuter','Spay'],[2,0x50010001,"Don't Neuter","Don't Spay"]];
 const spayDialogs={184:{entry:NATIVE_SPAY_DIALOG,title:'Spay/Neuter Petz',labels:[[1,128,0x50010001,'Yes','control.1'],[2,128,0x50010000,'No','control.2']]},185:{entry:NATIVE_SPAY_CONFIRM_DIALOG,title:'Spay/Neuter Petz Confirmation',labels:[[0xffffffff,130,0x50020001,'THIS CANNOT BE UNDONE!','label.warning']]}};
 const importControls=[[1,0x50010001,'OK'],[2,0x50010000,'Cancel'],[9,0x50010000,'Help'],
  [1206,0x50000009,'Male'],[1207,0x50000009,'Female'],[1208,0x50000009,"Don't Know"]];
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
  if(module===mainModule&&resourceType===5&&(id===167||id===171)&&entry===NATIVE_IMPORT_CONFIRM_DIALOG){
   if(part==='title')return original===(id===167?'Import Petz from Petz II':'Import Petz')?i18n.t(`native.main.dialog.${id}.title`):null;
   if(controlClass!==128||id===167&&(controlId===2||controlId===9))return null;
   const match=importControls.some(([key,style,text])=>key===controlId&&style===controlStyle&&text===original&&part===(style===0x50000009?'authoredControl':'control'));
   return match?i18n.t(`native.main.dialog.${id}.control.${controlId}`):null;
  }
  if(module===mainModule&&resourceType===5&&(id===184||id===185)&&entry===spayDialogs[id].entry){
   const dialog=spayDialogs[id];if(part==='title')return original===dialog.title?i18n.t(`native.main.dialog.${id}.title`):null;
   if(id===185&&controlClass===128){
    const choice=spayChoices.find(([key,style,caption])=>key===controlId&&style===controlStyle&&caption===original);
    if(choice&&part==='control')return i18n.t(`native.main.dialog.185.control.${controlId}.neuter`);
    if(choice&&part==='initializedControl'&&nativeText===choice[3])return i18n.t(`native.main.dialog.185.control.${controlId}.spay`);
   }
   const row=dialog.labels.find(([id,kind,style,text])=>id===controlId&&kind===controlClass&&style===controlStyle&&text===original&&part===(kind===128?'control':'authoredControl'));
   return row?i18n.t(`native.main.dialog.${id}.${row[4]}`):null;
  }
  if(module===mainModule&&resourceType===5&&(id===161||id===162)&&entry===NATIVE_RETURN_PET_DIALOG){
   const dialog=returnDialogs[id];if(part==='title')return original===dialog.title?i18n.t(`native.main.dialog.${id}.title`):null;
   const row=dialog.labels.find(([id,kind,style,text])=>id===controlId&&kind===controlClass&&style===controlStyle&&text===original&&part===(kind===128?'control':'authoredControl'));
   return row?i18n.t(`native.main.dialog.${id}.${row[4]}`):null;
  }
  if(module===mainModule&&resourceType===5&&id===183&&entry===NATIVE_PETZ_PROFILE_DIALOG){
   if(part==='title')return original==='Petz Profile'?i18n.t('native.main.dialog.183.title'):null;
   const row=profile.find(([id,kind,style,text])=>id===controlId&&kind===controlClass&&style===controlStyle&&text===original&&part===(kind===128?'control':'authoredControl'));
   return row?i18n.t(`native.main.dialog.183.${row[4]}`):null;
  }
  if(module===mainModule&&resourceType===5&&(id===160||id===163)&&entry===NATIVE_ADOPTION_DIALOGS.name){
   const row=(id===160?rename:naming).find(([id,kind,style,text])=>id===controlId&&kind===controlClass&&style===controlStyle&&text===original&&part===(kind===128?'control':'authoredControl'));
   return row?i18n.t(`native.main.dialog.${id}.${row[4]}`):null;
  }
  if(module===mainModule&&resourceType===5&&id===164&&entry===NATIVE_ADOPTION_DIALOGS.certificate){
   return part==='control'&&controlClass===128&&pledge.some(([id,style,text])=>id===controlId&&style===controlStyle&&text===original)?i18n.t(`native.main.dialog.164.control.${controlId}`):null;
  }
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
