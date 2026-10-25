// Complete EXE group100 and both referenced RT_ICON DIBs, checked before use.
export const NATIVE_APPLICATION_ICON_INVENTORY=Object.freeze([
 {kind:'14',name:'100',offset:8332048,size:34,sha256:'cb336c8ab8ceef6f652740716b9515f51fbc5364cdf676a8376bb6076084ed40'},
 {kind:'3',name:'99',offset:8331008,size:296,sha256:'00100da08d0cc06974f5d1bebf2428bba194bed7f8af556525351f98c56f4cf7'},
 {kind:'3',name:'100',offset:8331304,size:744,sha256:'c583ba49c626b888b4fd42049f290990d28baddd7f0090c125f66b6758994817'}
].map(Object.freeze));
export async function createNativeApplicationIconResources({payload,module,createObjectURL=blob=>URL.createObjectURL(blob),revokeObjectURL=url=>URL.revokeObjectURL(url)}){
 const fail=()=>{throw Error('Native application icon requires verified original resource graph and explicit application owner.');};
 if(!module||payload?.format!=='petz-native-application-icon-v1'||payload.source!=='Petz 5.exe'||payload.sourceSha256!=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'||payload.resources?.length!==3||typeof createObjectURL!=='function'||typeof revokeObjectURL!=='function')fail();
 const resources=new Map();
 for(const expected of NATIVE_APPLICATION_ICON_INVENTORY){const matches=payload.resources.filter(r=>r.kind===expected.kind&&r.name===expected.name);if(matches.length!==1)fail();const row=matches[0];for(const key of Object.keys(expected))if(row[key]!==expected[key])fail();if(row.language!=='1033'||row.path!==row.name||typeof row.encoded!=='string'||row.encoded.length!==Math.ceil(row.size/3)*4)fail();const text=atob(row.encoded),bytes=Uint8Array.from(text,c=>c.charCodeAt(0));if(btoa(text)!==row.encoded||bytes.length!==row.size)fail();const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');if(hash!==row.sha256)fail();resources.set(`${row.kind}/${row.name}`,bytes);}
 // LoadIconA selects the original32px large icon. Convert its exact DIB to an
 // ICO container; XOR pixels, palette and AND transparency mask stay untouched.
 const group=resources.get('14/100'),g=new DataView(group.buffer),entry=20,id=g.getUint16(entry+12,true),dib=resources.get(`3/${id}`),ico=new Uint8Array(22+dib.length),d=new DataView(ico.buffer);
 d.setUint16(2,1,true);d.setUint16(4,1,true);ico.set(group.subarray(entry,entry+12),6);d.setUint32(18,22,true);ico.set(dib,22);
 let handle=null,disposed=false;
 function loadIconA(owner,id){if(disposed||owner!==module)fail();if(id!==100)return null;if(!handle)handle=Object.freeze({url:createObjectURL(new Blob([ico],{type:'image/x-icon'})),width:32,height:32});return handle;}
 // LoadIcon owns a shared module resource. Windows accepts DestroyIcon but
 // retains that handle; only module retirement releases our backing Blob URL.
 // https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-destroyicon
 function destroyIcon(icon){if(disposed)fail();if(icon===null||icon===0)return 0;if(!handle||icon!==handle)fail();return 1;}
 function iconBytes(icon){if(disposed||!handle||icon!==handle)fail();return ico.slice();}
 function dispose(){if(disposed)return;disposed=true;if(handle)revokeObjectURL(handle.url);}
 return{module,hostServices:{loadIconA,destroyIcon},iconBytes,dispose};
}
export async function loadNativeApplicationIconResources({module,fetchImpl=globalThis.fetch,signal,...options}={}){const response=await fetchImpl('/api/native-application-icon-sources',{signal});if(!response.ok)throw Error('Native application icon request failed.');return createNativeApplicationIconResources({module,payload:await response.json(),...options});}
