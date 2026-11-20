// Run from a verified, extracted engine artifact. Reads one package as data using the browser installer.
import {openAsBlob} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {readModPackageFile,MOD_PACK_LIMITS} from '../../web/petz/browser-mod-pack.js';
import {ModPackError} from '../../web/petz/browser-mod-content-types.js';

const allowBreedPacks=process.argv[2]==='--allow-breeds';
const resultVersion=allowBreedPacks?2:1;

async function main(){
 const args=process.argv.slice(allowBreedPacks?3:2);
 if(args.length!==1)throw new ModPackError('usage','expected one .petzmod path');
 const inventory=JSON.parse(await readFile(new URL('../../engine-files.json',import.meta.url),'utf8'));
 if(!/^[0-9a-f]{40}$/.test(inventory.sourceCommit))throw new ModPackError('engine-identity');
 const engineVersion='git-'+inventory.sourceCommit,info=await stat(args[0]);
 if(!info.isFile()||info.size<22||info.size>MOD_PACK_LIMITS.archiveBytes)throw new ModPackError('archive-size');
 const blob=await openAsBlob(args[0]),file=new File([blob],'package.petzmod');
 const {pack,archiveSha256}=await readModPackageFile(file,{includeArchiveSha256:true,validation:{engineVersion,allowBreedPacks}});
 const result={resultVersion,valid:true,engineVersion,id:pack.id,version:pack.version,archiveSha256,archiveBytes:file.size,
  manifestSha256:pack.manifestSha256,assetTypes:[...new Set(pack.content.map(item=>item.type))].sort()};
 if(allowBreedPacks){
  // These are the post-hash native inspector results in manifest order.
  result.breedIdentities=pack.content.filter(item=>item.type==='breeds').map(({path,sha256,info})=>({
   path,sha256,id:info.id,listedName:info.listedName,fileName:info.fileName,species:info.species
  }));
 }
 return result;
}
try{console.log(JSON.stringify(await main()));}
catch(error){
 console.log(JSON.stringify({resultVersion,valid:false,code:error instanceof ModPackError?error.code:'validator-error'}));
 process.exitCode=1;
}
