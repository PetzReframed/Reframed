// Client for the private desktop MCP work-folder endpoints.
// Only the editor UI can change or pick the folder; MCP tools read and write
// relative paths strictly confined inside the configured folder.
const base='/__desktop_editor';
const headers={'X-Reframed-Editor':'1'};

export function createWorkFolderClient(request=globalThis.fetch){
 if(typeof request!=='function')return null;
 async function send(path,{method='GET',json,bytes}={}){
  const init={method,mode:'same-origin',redirect:'error',cache:'no-store',headers:{...headers}};
  if(json!==undefined){
   init.headers['Content-Type']='application/json';
   init.body=JSON.stringify(json);
  }else if(bytes!==undefined){
   init.headers['Content-Type']='application/octet-stream';
   init.body=bytes;
  }
  const response=await request(base+path,init);
  if(!response.ok){
   let detail='';
   try{detail=(await response.json())?.error??'';}catch{}
   throw Error(detail||'MCP work folder request failed (HTTP '+response.status+').');
  }
  return response;
 }
 return {
  async info(){
   try{return await (await send('/work-folder')).json();}
   catch{return null;}
  },
  async set(workFolder){
   return (await send('/work-folder',{method:'PUT',json:{workFolder}})).json();
  },
  async reset(){
   return (await send('/work-folder',{method:'PUT',json:{reset:true}})).json();
  },
  async pick(){
   return (await send('/work-folder/pick',{method:'POST',json:{}})).json();
  },
  async open(target='work'){
   return (await send('/work-folder/open',{method:'POST',json:{target}})).json();
  },
  async list(){
   return (await send('/work-files')).json();
  },
  async read(relativePath){
   if(typeof relativePath!=='string'||!relativePath.trim())throw Error('Supply a relative path inside the MCP work folder.');
   const response=await send('/work-file?path='+encodeURIComponent(relativePath));
   return new Uint8Array(await response.arrayBuffer());
  },
  async write(relativePath,bytes,{overwrite=true}={}){
   if(typeof relativePath!=='string'||!relativePath.trim())throw Error('Supply a relative path inside the MCP work folder.');
   if(!(bytes instanceof Uint8Array))throw Error('Expected file bytes to write.');
   const query='?path='+encodeURIComponent(relativePath)+(overwrite?'':'&overwrite=false');
   return (await send('/work-file'+query,{method:'PUT',bytes})).json();
  },
  async writeExport(fileName,bytes){
   if(typeof fileName!=='string'||!fileName||/[\\/]/.test(fileName))throw Error('Choose an export filename without directories.');
   return this.write('exports/'+fileName,bytes,{overwrite:true});
  }
 };
}
