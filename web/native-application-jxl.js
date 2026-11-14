// The JPEG XL form of a byte file of the application bundle (port addition; docs jpeg-xl-pictures.md, "Shipped
// pictures"). A byte file (native-application-loader.js) whose bytes hold pictures of the game (RT_BITMAP and BMP
// resources of its modules, loose .bmp files) travels only in this form, which the bundle's export
// (petz/native_application_bundle.py, tools/bundle_jxl.py) writes in its place: the byte file with its pictures' bytes
// taken out, and each different picture as a package of browser-picture-jxl.js (the asset tree's JPEG XL picture and
// its recipe). The manifest names it in the byte file's row ({jxl: {file, size, sha256}}). The loader fetches it and
// keeps it as it is, and rebuilds the byte file from it when the game needs that file; the game's code never sees it.
//
// The form, integers uint32 little-endian:
//   'PZJF', the version (1), three zero bytes, the number of places n, the number of packages k;
//   n places: the offset in the byte file, the length and the package of a picture, offsets increasing, apart;
//   k package lengths;
//   the byte file's other bytes, in order;
//   the k packages, each placed wherever its picture lies (equal pictures share one).
export const NATIVE_APPLICATION_JXL_VERSION=1;
const MAGIC=[0x50,0x5a,0x4a,0x46],MOST=65536,HEAD=16;
const refuse=reason=>{throw Object.assign(Error(`Unusable JPEG XL form (${reason}).`),{reason});};
// {places:[{offset,length,package}], packages:[{start,end}], rest} of a form for a byte file of size bytes, or a throw
// (Error.reason 'form') when it is not one.
export function readNativeApplicationJxl(form,size){
 if(!(form instanceof Uint8Array)||form.length<HEAD||MAGIC.some((x,i)=>form[i]!==x)||form[4]!==NATIVE_APPLICATION_JXL_VERSION||form[5]||form[6]||form[7]||!Number.isSafeInteger(size)||size<1)refuse('form');
 const v=new DataView(form.buffer,form.byteOffset,form.byteLength),n=v.getUint32(8,true),k=v.getUint32(12,true),table=HEAD+n*12+k*4;
 if(n<1||n>MOST||k<1||k>n||table>form.length)refuse('form');
 const places=[],used=new Uint8Array(k);let end=0,taken=0;
 for(let i=0,at=HEAD;i<n;i++,at+=12){
  const offset=v.getUint32(at,true),length=v.getUint32(at+4,true),index=v.getUint32(at+8,true);
  if(offset<end||length<1||offset+length>size||index>=k)refuse('form');
  places.push({offset,length,package:index});used[index]=1;end=offset+length;taken+=length;
 }
 const rest=table,packages=[];let at=rest+size-taken;
 for(let j=0,row=HEAD+n*12;j<k;j++,row+=4){const length=v.getUint32(row,true);if(length<12||!used[j])refuse('form');packages.push({start:at,end:at+length});at+=length;}
 if(at!==form.length)refuse('form');
 return{places,packages,rest};
}
// At most `slots` packages of this realm wait for the keeper at once: the keeper's slots, which every tab shares, decide
// how many decode, and a queue here keeps the others from all waiting on its first slot.
let running=0;const waiting=[];
function limited(slots,work){return new Promise((resolve,reject)=>{const go=()=>{running++;Promise.resolve().then(work).then(resolve,reject).finally(()=>{running--;waiting.shift()?.();});};if(running<slots)go();else waiting.push(go);});}
// The byte file a form rebuilds (a fresh Uint8Array of size bytes). keeper is browser-picture-keep.js's: unpack(package)
// answers a picture's bytes, each checked against its recipe's SHA-256, decoded in its codec worker (or between two
// turns of the event loop where there is none). The caller checks the whole file against the manifest's SHA-256.
export async function rebuildNativeApplicationJxl(form,size,keeper){
 const {places,packages,rest}=readNativeApplicationJxl(form,size),out=new Uint8Array(size),users=packages.map(()=>[]);
 let from=rest,at=0;
 for(const place of places){out.set(form.subarray(from,from+place.offset-at),at);from+=place.offset-at;at=place.offset+place.length;users[place.package].push(place);}
 out.set(form.subarray(from,from+size-at),at);
 const slots=Math.max(1,Number(keeper.slots)||1);let failed=false; //after a failure the queued pictures are not decoded
 await Promise.all(packages.map((range,index)=>limited(slots,async()=>{
  if(failed)return;
  try{const bytes=await keeper.unpack(form.subarray(range.start,range.end));
   for(const place of users[index]){if(!(bytes instanceof Uint8Array)||bytes.length!==place.length)refuse('picture');out.set(bytes,place.offset);}}
  catch(error){failed=true;throw error;}
 })));
 return out;
}
