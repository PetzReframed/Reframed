// Compose separately acquired EXE data slices under their one actual module.
// Resource and lease identities remain owned by their original providers.
export function createNativeApplicationResourcePlatform({module,sources,fallback}){
 const rows=new Map(),handles=new Map(),leases=new Map();
 const fail=()=>{throw Error('Native application resources require canonical resource ownership.');};
 for(const source of sources)for(const row of source.resources){const key=`${String(row.kind).toUpperCase()}/${String(row.name).toUpperCase()}`;if(rows.has(key))fail();rows.set(key,source.hostServices);}
 const service=(owner,handle)=>{const entry=handles.get(handle);if(!entry||entry.owner!==owner)fail();return entry.api;};
 const live=lease=>{const api=leases.get(lease);if(!api)fail();return api;};
 return{hostServices:{
  findResource(owner,name,kind){const api=owner===module?rows.get(`${String(kind).toUpperCase()}/${String(name).toUpperCase()}`):fallback;if(!api)return null;const handle=api.findResource(owner,name,kind);if(handle!==null&&handle!==0)handles.set(handle,{owner,api});return handle;},
  sizeofResource(owner,handle){return service(owner,handle).sizeofResource(owner,handle);},
  loadResource(owner,handle){const api=service(owner,handle),lease=api.loadResource(owner,handle);if(lease!==null&&lease!==0)leases.set(lease,api);return lease;},
  lockResource(lease){return live(lease).lockResource(lease);},
  freeResource(lease){const result=live(lease).freeResource(lease);if(result)leases.delete(lease);return result;},
 },diagnostics:()=>({resources:handles.size,leases:leases.size})};
}
