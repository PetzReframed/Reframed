mod directory;
use directory::Dir;
use axum::{body::{Body,Bytes},extract::{Path,Request,State},http::{header,HeaderMap,Method,StatusCode},
    response::{IntoResponse,Response},routing::{get,post},Json,Router};
use http_body_util::BodyExt;
use serde::{Deserialize,Serialize};
use serde_json::json;
use sha2::{Digest,Sha256};
use std::{collections::{BTreeMap,HashSet},fs::{self,File,FileTimes},io::{self,Read,Write},path::{Path as FsPath,PathBuf},
    sync::{Arc,atomic::{AtomicU64,Ordering}},time::{Duration,SystemTime,UNIX_EPOCH}};
use tauri::{AppHandle,Manager};

const PETZ:&[(&str,&str,&str)]=&[
 ("petz","Adopted Petz","pet"),("returned","Returned Petz","pet"),("runaway","RunAway Petz","pet"),
 ("invalid","Invalid Petz II Petz","pet"),("missing-breedz","Petz Missing Breedz","pet"),("area","Area","env"),
 ("skinz","Skinz","bmp"),("splash","Splash","bmp"),("songz","Songz","wav"),("sounds","Sounds","pzsound"),("catz","Catz","cat|zip|json"),("dogz","Dogz","dog|zip|json"),
 ("palettes","palettes","bmp|json"),("textures","Textures","bmp"),("pigz","Pigz","pig|zip|json"),("bunnyz","Bunnyz","bunny|zip|json"),("horsez","Horsez","horse|zip|json"),
 ("clothes","Clothes","clo"),("toyz","Toyz","toy")];
const ODD:&[(&str,&str,&str)]=&[("songs","Songs","wav"),("profiles","Profiles","json|ini"),
 ("eggs","Eggz","egg|ini|json"),("colours","Palettes","bmp"),("shelf","Skinz","bmp"),("toys","Toyz","bmp"),("splash","Splash","bmp")];
const IMAGE_MAKER:&[(&str,&str,&str)]=&[("setups","Animations","json"),("palettes","Palettes","bmp|json|act"),("textures","Textures","bmp")];
const MAX_FILE:u64=64*1024*1024;
const TIMES:&str=".reframed-times.json";
const JOURNAL:&str=".reframed-restore.json";
const LOCK:&str=".reframed-resource-lock";
const TMP:&str=".reframed-stage-";
static NEXT:AtomicU64=AtomicU64::new(0);
type Shared=Arc<Store>;
type Result<T>=std::result::Result<T,Failure>;
struct Store {
 root:Arc<Dir>,install:PathBuf,fallback:bool,origin:String,
 folders:BTreeMap<&'static str,(Arc<Dir>,&'static str)>,gate:Arc<tokio::sync::Mutex<()>>,
}
#[derive(Debug)]
struct Failure(StatusCode,&'static str,String);
impl From<io::Error> for Failure{fn from(e:io::Error)->Self{
 let status=match e.kind(){io::ErrorKind::NotFound=>StatusCode::NOT_FOUND,io::ErrorKind::AlreadyExists=>StatusCode::CONFLICT,
 io::ErrorKind::PermissionDenied=>StatusCode::FORBIDDEN,_=>StatusCode::INTERNAL_SERVER_ERROR};
 Self(status,"filesystem",e.to_string())
}}
impl IntoResponse for Failure{fn into_response(self)->Response{(self.0,Json(json!({"error":self.1,"detail":self.2}))).into_response()}}
fn bad(message:&str)->Failure{Failure(StatusCode::BAD_REQUEST,"invalid",message.into())}
fn stale()->Failure{Failure(StatusCode::PRECONDITION_FAILED,"changed","Resource changed on disk".into())}
fn conflict()->Failure{Failure(StatusCode::CONFLICT,"exists","Resource name already exists or is ambiguous".into())}
fn hex(data:impl AsRef<[u8]>)->String{crate::digest_hex(&Sha256::digest(data))}
fn ms(t:SystemTime)->u64{t.duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64}
fn time(t:u64)->Result<SystemTime>{if t>253402300799999{return Err(bad("Invalid timestamp"))}Ok(UNIX_EPOCH+Duration::from_millis(t))}
#[derive(Serialize,Deserialize,Clone)]
#[serde(rename_all="camelCase")]
struct Row{folder:String,name:String,id:String,size:u64,created_ms:u64,modified_ms:u64}
type Times=BTreeMap<String,(String,u64)>;
fn key(f:&str,n:&str)->String{format!("{f}/{}",n.to_lowercase())}
fn safe(n:&str,extensions:&str)->bool{
 if n.len()>240||n.is_empty()||n.starts_with('.')||n.ends_with(['.',' '])||n.chars().any(|c|c.is_control()||"/\\:*?\"<>|".contains(c)){return false}
 let device=n.split('.').next().unwrap_or("").trim_end().to_uppercase();
 if ["CON","PRN","AUX","NUL","CLOCK$","CONIN$","CONOUT$"].contains(&device.as_str())||
   (device.starts_with("COM")||device.starts_with("LPT"))&&device.chars().count()==4&&"123456789¹²³".contains(device.chars().last().unwrap()){return false}
 n.rsplit_once('.').is_some_and(|(base,ext)|!base.is_empty()&&extensions.split('|').any(|e|e.eq_ignore_ascii_case(ext)))
}
fn find(d:&Dir,n:&str)->Result<Option<String>>{
 let mut found=None;
 let target=n.to_lowercase();
 for name in d.names()?{
  let matches=if name.is_ascii(){name.eq_ignore_ascii_case(&target)}else{name.to_lowercase()==target};
  if matches{
   if found.is_some(){return Err(conflict())}
   found=Some(name);
  }
 }
 Ok(found)
}
fn digest(f:&mut File)->Result<String>{
 let mut h=Sha256::new();let mut size=0u64;let mut buf=[0u8;32768];
 loop{
  let n=f.read(&mut buf)?;if n==0{break}
  size+=n as u64;
  if size>MAX_FILE{return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE,"too-large","Resource file is too large".into()))}
  h.update(&buf[..n]);
 }
 Ok(crate::digest_hex(&h.finalize()))
}
fn read_times(s:&Store)->Result<Times>{
 read_directory_times(&s.root)
}
fn read_directory_times(root:&Dir)->Result<Times>{
 match root.read(TIMES){Ok(f)=>serde_json::from_reader(f).map_err(|_|bad("Invalid resource timestamp index")),
 Err(e) if e.kind()==io::ErrorKind::NotFound=>Ok(BTreeMap::new()),Err(e)=>Err(e.into())}
}
struct Stage{dir:Arc<Dir>,name:String}
impl Stage{
 fn new(dir:&Arc<Dir>)->io::Result<(Self,File)>{
  loop{let name=format!("{TMP}{}-{}",std::process::id(),NEXT.fetch_add(1,Ordering::Relaxed));
   match dir.create(&name){Ok(f)=>return Ok((Self{dir:dir.clone(),name},f)),Err(e) if e.kind()==io::ErrorKind::AlreadyExists=>continue,Err(e)=>return Err(e)}}
 }
}
impl Drop for Stage{fn drop(&mut self){let _=self.dir.unlink(&self.name);}}
fn write_json(dir:&Arc<Dir>,name:&str,value:&impl Serialize)->Result<()>{
 let (stage,mut file)=Stage::new(dir)?;
 serde_json::to_writer(&mut file,value).map_err(io::Error::other)?;file.sync_all()?;drop(file);
 dir.rename(&stage.name,dir,name)?;dir.sync()?;Ok(())
}
fn describe(s:&Store,folder:&str,n:&str,times:&Times)->Result<Row>{
 let file=s.folders[folder].0.read(n)?;
 describe_file(folder,n,times,file)
}
fn describe_file(folder:&str,n:&str,times:&Times,mut file:File)->Result<Row>{
 let meta=file.metadata()?;
 if meta.len()>MAX_FILE{return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE,"too-large",n.into()))}
 let id=digest(&mut file)?;
 let modified_ms=ms(meta.modified()?);
 let created_ms=times.get(&key(folder,n)).filter(|(digest,_)|digest==&id).map(|(_,t)|*t)
 .unwrap_or_else(||meta.created().map(ms).unwrap_or(modified_ms));
 Ok(Row{folder:folder.into(),name:n.into(),id,size:meta.len(),modified_ms,created_ms})
}
fn listing(s:&Store,folder:Option<&str>)->Result<Response>{
 let times=read_times(s)?;let mut files=Vec::new();
 for (&id,(d,ext)) in &s.folders{
  if folder.is_some_and(|f|f!=id){continue}
  for name in d.names()?{if safe(&name,ext){
   // A hand-placed link or unrelated special file is never exposed.
   if let Ok(file)=d.read(&name){
    match describe_file(id,&name,&times,file){
     Ok(row)=>files.push(row),
     Err(error) if error.0==StatusCode::PAYLOAD_TOO_LARGE=>continue,
     Err(error)=>return Err(error),
    }
   }
  }}
 }
 files.sort_by_cached_key(|r|key(&r.folder,&r.name));
 Ok(Json(json!({"files":files,"path":s.root.path,"installPath":s.install,"fallback":s.fallback})).into_response())
}
fn match_old(headers:&HeaderMap,id:&str)->Result<()>{
 let supplied=headers.get(header::IF_MATCH).and_then(|v|v.to_str().ok())
   .ok_or_else(||Failure(StatusCode::PRECONDITION_REQUIRED,"precondition","If-Match is required".into()))?;
 if supplied!=format!("\"{id}\""){return Err(stale())}Ok(())
}
fn header_number(h:&HeaderMap,k:&str)->Result<Option<u64>>{
 h.get(k).map(|v|v.to_str().ok().and_then(|s|s.parse().ok()).ok_or_else(||bad("Invalid timestamp"))).transpose()
}
// Bridge an HTTP body to the blocking file worker a frame at a time; a
// restore can be much larger than a single file.
struct Input{body:Body,pending:Bytes,rt:tokio::runtime::Handle}
impl Read for Input{
 fn read(&mut self,out:&mut [u8])->io::Result<usize>{
  if out.is_empty(){return Ok(0)}
  while self.pending.is_empty(){
   match self.rt.block_on(self.body.frame()){None=>return Ok(0),Some(Err(e))=>return Err(io::Error::other(e)),
    Some(Ok(frame))=>if let Ok(bytes)=frame.into_data(){self.pending=bytes}}
  }
  let n=out.len().min(self.pending.len());out[..n].copy_from_slice(&self.pending.split_to(n));Ok(n)
 }
}
fn body_stage(d:&Arc<Dir>,input:&mut impl Read,modified:Option<u64>)->Result<(Stage,String,u64)>{
 let (stage,mut out)=Stage::new(d)?;let mut hash=Sha256::new();let mut size=0;let mut buf=[0u8;32768];
 loop{let n=input.read(&mut buf)?;if n==0{break}size+=n as u64;
  if size>MAX_FILE{return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE,"too-large","Resource file is too large".into()))}
  out.write_all(&buf[..n])?;hash.update(&buf[..n]);}
 if let Some(t)=modified{out.set_times(FileTimes::new().set_modified(time(t)?))?}
 out.sync_all()?;Ok((stage,crate::digest_hex(&hash.finalize()),size))
}
fn target<'a>(s:&'a Store,folder:&str,n:&str)->Result<&'a Arc<Dir>>{
 let (dir,ext)=s.folders.get(folder).ok_or_else(||bad("Unknown resource folder"))?;
 if !safe(n,ext){return Err(bad("Invalid resource filename or extension"))}Ok(dir)
}
fn checked(s:&Store,f:&str,n:&str,h:&HeaderMap,times:&Times)->Result<Row>{
 let d=target(s,f,n)?;let old=find(d,n)?.ok_or_else(stale)?;
 let row=describe(s,f,&old,times)?;match_old(h,&row.id)?;Ok(row)
}

#[derive(Serialize,Deserialize)]
struct Publish { folder:String,name:String,temp:String,id:String }
#[derive(Serialize,Deserialize)]
struct Journal { files:Vec<Publish>,source:Option<(String,String)> }
fn same(d:&Dir,n:&str,m:&str)->io::Result<bool>{
 let a=same_file::Handle::from_file(d.read(n)?)?;
 let b=same_file::Handle::from_file(d.read(m)?)?;Ok(a==b)
}
fn recover(s:&Store)->Result<()>{
 let file=match s.root.read(JOURNAL){Ok(f)=>f,Err(e) if e.kind()==io::ErrorKind::NotFound=>return Ok(()),Err(e)=>return Err(e.into())};
 let journal:Journal=serde_json::from_reader(file).map_err(|_|bad("Invalid recovery journal"))?;
 let rollback=if let Some((f,n))=&journal.source{find(target(s,f,n)?,n)?.is_some()}else{true};
 for p in journal.files{
  let d=target(s,&p.folder,&p.name)?;
  if !p.temp.starts_with(TMP)||!p.temp[TMP.len()..].bytes().all(|b|b.is_ascii_digit()||b==b'-'){return Err(bad("Invalid recovery filename"))}
  if rollback&&same(d,&p.temp,&p.name).unwrap_or(false)&&digest(&mut d.read(&p.name)?)?==p.id{d.unlink(&p.name)?}
  if let Err(e)=d.unlink(&p.temp){if e.kind()!=io::ErrorKind::NotFound{return Err(e.into())}}
  d.sync()?;
 }
 s.root.unlink(JOURNAL)?;s.root.sync()?;Ok(())
}
fn commit(s:&Store,journal:&Journal,operation:impl FnOnce()->Result<()>)->Result<()>{
 write_json(&s.root,JOURNAL,journal)?;
 if let Err(e)=operation(){recover(s)?;return Err(e)}
 s.root.unlink(JOURNAL)?;s.root.sync()?;Ok(())
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct Entry{folder:String,name:String,id:String,size:u64,created_ms:Option<u64>,modified_ms:Option<u64>}
fn restore(s:&Store,input:&mut Input,exclusive:bool)->Result<Response>{
 let mut length=[0;4];input.read_exact(&mut length)?;let length=u32::from_be_bytes(length) as usize;
 if length>8*1024*1024{return Err(bad("Restore manifest is too large"))}
 let mut manifest=vec![0;length];input.read_exact(&mut manifest)?;
 let entries:Vec<Entry>=serde_json::from_slice(&manifest).map_err(|_|bad("Invalid restore manifest"))?;
 let total=entries.len();let mut added=Vec::new();let mut names=HashSet::new();let mut times=read_times(s)?;
 let(mut duplicates,mut kept)=(0,0);
 for e in entries{
  let d=target(s,&e.folder,&e.name)?;
  if e.size>MAX_FILE||!names.insert(key(&e.folder,&e.name)){return Err(bad("Invalid restore entry size or duplicate name"))}
  if let Some(t)=e.created_ms{time(t)?;}
  let(stage,id,size)=body_stage(d,&mut (&mut *input).take(e.size),e.modified_ms)?;
  if size!=e.size||id!=e.id{return Err(bad("Restore file does not match manifest"))}
  if let Some(old)=find(d,&e.name)?{
   if exclusive{return Err(conflict())}
   if digest(&mut d.read(&old)?)?==id{duplicates+=1}else{kept+=1}
  }
  else{added.push((e,stage))}
 }
 if input.read(&mut [0])?!=0{return Err(bad("Unexpected bytes after restore files"))}
 let journal=Journal{files:added.iter().map(|(e,st)|Publish{folder:e.folder.clone(),name:e.name.clone(),temp:st.name.clone(),id:e.id.clone()}).collect(),source:None};
 if !added.is_empty(){commit(s,&journal,||{
  for(e,st)in &added{
   let d=&st.dir;
   if find(d,&e.name)?.is_some(){return Err(conflict())}
   d.link(&st.name,d,&e.name)?;find(d,&e.name)?;d.sync()?;
   if let Some(t)=e.created_ms{times.insert(key(&e.folder,&e.name),(e.id.clone(),t));}
  }
  write_json(&s.root,TIMES,&times)
 })?;}
 Ok(Json(json!({"imported":added.len(),"duplicates":duplicates,"kept":kept,"total":total})).into_response())
}
fn reply(s:&Store,f:&str,n:&str,times:&Times)->Result<Response>{Ok(Json(json!({"file":describe(s,f,n,times)?})).into_response())}
fn decoded(text:&str)->Result<String>{
 let mut out=Vec::new();let mut bytes=text.bytes();
 while let Some(c)=bytes.next(){if c==b'%'{
  let mut byte=0;for _ in 0..2{byte=byte*16+bytes.next().and_then(|b|(b as char).to_digit(16)).ok_or_else(||bad("Malformed target name"))? as u8;}
  out.push(byte)
 }else{out.push(c)}}
 String::from_utf8(out).map_err(|_|bad("Invalid target name"))
}
fn mutation(s:&Store,f:&str,n:&str,method:&Method,h:&HeaderMap,input:&mut Input)->Result<Response>{
 let d=target(s,f,n)?;let mut times=read_times(s)?;
 if *method==Method::PUT{
  let create=h.get(header::IF_NONE_MATCH).and_then(|v|v.to_str().ok())==Some("*");
  let old=if create{if find(d,n)?.is_some(){return Err(stale())}None}else{Some(checked(s,f,n,h,&times)?)};
  let name=old.as_ref().map_or(n,|r|r.name.as_str());
  let created=header_number(h,"x-reframed-created-ms")?.or(old.as_ref().map(|r|r.created_ms));
  if let Some(t)=created{time(t)?;}
  let(st,id,_)=body_stage(d,input,header_number(h,"x-reframed-modified-ms")?)?;
  if create{
   if find(d,n)?.is_some(){return Err(stale())}
   d.link(&st.name,d,n).map_err(|e|if e.kind()==io::ErrorKind::AlreadyExists{stale()}else{e.into()})?;
   if let Err(e)=find(d,n){if same(d,&st.name,n).unwrap_or(false){d.unlink(n)?}return Err(e)}
  }else{checked(s,f,n,h,&times)?;d.rename(&st.name,d,name)?}
  d.sync()?;
  if let Some(t)=created{times.insert(key(f,name),(id,t));write_json(&s.root,TIMES,&times)?;}
  return reply(s,f,name,&times)
 }
 let old=checked(s,f,n,h,&times)?;
 if *method==Method::DELETE{
  d.unlink(&old.name)?;d.sync()?;
  if times.remove(&key(f,n)).is_some(){write_json(&s.root,TIMES,&times)?}
  return Ok(StatusCode::NO_CONTENT.into_response())
 }
 #[derive(Deserialize)]struct Move{name:String,folder:Option<String>}
 let changed=h.get("x-reframed-target-name").is_some();
 let dest=if changed{
  let name=decoded(h["x-reframed-target-name"].to_str().map_err(|_|bad("Invalid target header"))?)?;
  Move{name,folder:h.get("x-reframed-target-folder").map(|v|v.to_str().map(str::to_owned).map_err(|_|bad("Invalid target folder"))).transpose()?}
 }else{
  let mut spec=Vec::new();(&mut *input).take(8193).read_to_end(&mut spec)?;
  if spec.len()>8192{return Err(bad("Move request too long"))}
  serde_json::from_slice(&spec).map_err(|_|bad("Invalid move request"))?
 };
 let tf=dest.folder.as_deref().unwrap_or(f);let td=target(s,tf,&dest.name)?;
 let same_key=key(f,n)==key(tf,&dest.name);
 if !same_key&&find(td,&dest.name)?.is_some(){return Err(conflict())}
 if !changed && (!cfg!(windows)||tf==f){
  checked(s,f,n,h,&times)?;
  if same_key{if old.name!=dest.name{d.rename(&old.name,td,&dest.name)?;}}
  else{d.rename_new(&old.name,td,&dest.name)?}
  d.sync()?;td.sync()?;
  times.remove(&key(f,n));times.insert(key(tf,&dest.name),(old.id,old.created_ms));
  write_json(&s.root,TIMES,&times)?;
  return reply(s,tf,&dest.name,&times)
 }
 let(st,id,_)=if changed{
  body_stage(td,input,header_number(h,"x-reframed-modified-ms")?)?
 }else{
  // Windows pins both directories. Stage the original in the destination so
  // the journal can publish a sibling link and recover a cross-folder move.
  let staged=body_stage(td,&mut d.read(&old.name)?,Some(old.modified_ms))?;
  if staged.1!=old.id{return Err(stale())}
  staged
 };
 checked(s,f,n,h,&times)?;
 if same_key{
  if old.name!=dest.name{d.rename(&old.name,d,&dest.name)?;}
  td.rename(&st.name,td,&dest.name)?;
  td.sync()?;
 }else{
  let journal=Journal{files:vec![Publish{folder:tf.into(),name:dest.name.clone(),temp:st.name.clone(),id:id.clone()}],source:Some((f.into(),old.name.clone()))};
  commit(s,&journal,||{td.link(&st.name,td,&dest.name)?;find(td,&dest.name)?;td.sync()?;
   checked(s,f,n,h,&times)?;d.unlink(&old.name)?;d.sync()?;Ok(())})?;
 }
 times.remove(&key(f,n));times.insert(key(tf,&dest.name),(id,old.created_ms));
 write_json(&s.root,TIMES,&times)?;reply(s,tf,&dest.name,&times)
}

enum Route{All,Folder(String),File(String,String),Restore}
async fn run(s:Shared,r:Route,req:Request)->Result<Response>{
 let h=req.headers();
 if h.get("x-reframed-resources").and_then(|v|v.to_str().ok())!=Some("1")||
    h.get(header::ORIGIN).is_some_and(|v|v.to_str().ok()!=Some(s.origin.as_str()))||
    h.get("sec-fetch-site").is_some_and(|v|v!="same-origin"){
  return Err(Failure(StatusCode::FORBIDDEN,"origin","Resource requests require the desktop origin".into()))
 }
 let (parts,body)=req.into_parts();let rt=tokio::runtime::Handle::current();
 let guard=s.gate.clone().lock_owned().await;
 tokio::task::spawn_blocking(move||{
  let _guard=guard;
  // A standalone Windows preview can still be finishing a request when its
  // listener is transferred to the game. Serialize both native processes.
  let _disk_lock=lock_store(&s)?;
  let mut input=Input{body,pending:Bytes::new(),rt};
  match r{
   Route::All=>listing(&s,None),
   Route::Folder(f)=>{if !s.folders.contains_key(f.as_str()){return Err(bad("Unknown resource folder"))}listing(&s,Some(&f))}
   Route::Restore=>restore(&s,&mut input,parts.headers.get(header::IF_NONE_MATCH).and_then(|v|v.to_str().ok())==Some("*")),
   Route::File(f,n) if parts.method==Method::GET||parts.method==Method::HEAD=>{
    let d=target(&s,&f,&n)?;let old=find(d,&n)?.ok_or_else(||Failure(StatusCode::NOT_FOUND,"missing","Resource not found".into()))?;
    let file=d.read(&old)?;if file.metadata()?.len()>MAX_FILE{return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE,"too-large",old))}
    let mut bytes=Vec::new();file.take(MAX_FILE+1).read_to_end(&mut bytes)?;
    if bytes.len() as u64>MAX_FILE{return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE,"too-large",old))}
    let id=hex(&bytes);if parts.headers.contains_key(header::IF_MATCH){match_old(&parts.headers,&id)?}
    let size=bytes.len();let response=Response::builder().header(header::ETAG,format!("\"{id}\""))
      .header(header::CONTENT_TYPE,"application/octet-stream").header(header::CONTENT_LENGTH,size)
      .header(header::CACHE_CONTROL,"no-store")
      .body(if parts.method==Method::HEAD{Body::empty()}else{Body::from(bytes)}).map_err(io::Error::other)?;
    Ok(response)
   }
   Route::File(f,n)=>mutation(&s,&f,&n,&parts.method,&parts.headers,&mut input),
  }
 }).await.map_err(io::Error::other)?
}
async fn all(State(s):State<Shared>,req:Request)->Result<Response>{run(s,Route::All,req).await}
async fn folder(State(s):State<Shared>,Path(f):Path<String>,req:Request)->Result<Response>{run(s,Route::Folder(f),req).await}
async fn file(State(s):State<Shared>,Path((f,n)):Path<(String,String)>,req:Request)->Result<Response>{run(s,Route::File(f,n),req).await}
async fn batch(State(s):State<Shared>,req:Request)->Result<Response>{run(s,Route::Restore,req).await}

pub(crate) fn install_base(_app:&AppHandle)->io::Result<PathBuf>{
 #[cfg(target_os="linux")] {
  let base=_app.path().resource_dir().map_err(io::Error::other)?;
  // Debian removes packaged files on upgrade but retains a writable installation's player files.
  if _app.config().identifier=="org.reframed.petz" && base.ends_with("Petz Reframed"){
   let previous=base.with_file_name("Petz 5 Reframed");
   if previous.join("resources/petz").is_dir(){return Ok(previous);}
  }
  return Ok(base);
 }
 #[cfg(windows)] {return std::env::current_exe()?.parent().map(FsPath::to_owned).ok_or_else(||io::Error::other("No executable directory"));}
 #[cfg(target_os="macos")] {
  let exe=std::env::current_exe()?;
  let bundle=exe.ancestors().find(|p|p.extension().is_some_and(|e|e=="app"));
  return bundle.and_then(FsPath::parent).or_else(||exe.parent()).map(FsPath::to_owned).ok_or_else(||io::Error::other("No bundle directory"));
 }
}
fn open_root(base:&FsPath,game:&str)->io::Result<Arc<Dir>>{
 let parent=Dir::root(base)?;let root=parent.child("resources")?.child(game)?;
 let (probe,file)=Stage::new(&root)?;drop(file);drop(probe);Ok(root)
}
fn game_folders(game:&str)->io::Result<&'static [(&'static str,&'static str,&'static str)]>{
 match game{
  "petz"=>Ok(PETZ),
  "oddballz"=>Ok(ODD),
  "image-maker"=>Ok(IMAGE_MAKER),
  other=>Err(io::Error::new(io::ErrorKind::InvalidInput,format!("Desktop resources are not configured for {other}"))),
 }
}
fn folders(root:&Arc<Dir>,game:&str)->io::Result<BTreeMap<&'static str,(Arc<Dir>,&'static str)>>{
 game_folders(game)?.iter().map(|&(id,name,ext)|Ok((id,(root.child(name)?,ext)))).collect()
}
fn lock_store(s:&Store)->io::Result<File>{
 let file=match s.root.create(LOCK){
  Ok(file)=>file,Err(e) if e.kind()==io::ErrorKind::AlreadyExists=>s.root.read(LOCK)?,Err(e)=>return Err(e),
 };
 file.lock()?;Ok(file)
}
fn inherit_read_only_install(base:&FsPath,game:&str,to:&Arc<Dir>,destination:&BTreeMap<&str,(Arc<Dir>,&str)>)->Result<()>{
 let source=match Dir::root(base)?.existing("resources").and_then(|dir|dir.existing(game)){
  Ok(dir)=>dir,Err(e) if e.kind()==io::ErrorKind::NotFound=>return Ok(()),Err(e)=>return Err(e.into())
 };
 let source_times=read_directory_times(&source)?;
 let mut times=read_directory_times(to)?;
 for &(id,physical,ext) in game_folders(game)?{
  let dir=match source.existing(physical){
   Ok(dir)=>dir,Err(e) if e.kind()==io::ErrorKind::NotFound=>continue,Err(e)=>return Err(e.into())
  };
  let target=&destination[id].0;
  for n in dir.names()?{
   if !safe(&n,ext)||find(target,&n)?.is_some(){continue}
   let mut file=match dir.read(&n){Ok(f)=>f,Err(e) if e.kind()==io::ErrorKind::NotFound=>continue,Err(e)=>return Err(e.into())};
   let meta=file.metadata()?;if meta.len()>MAX_FILE{continue}
   let mtime=ms(meta.modified()?);let (stage,digest,_)=body_stage(target,&mut file,Some(mtime))?;
   let k=key(id,&n);
   let created=source_times.get(&k).filter(|(h,_)|*h==digest).map(|(_,v)|*v).unwrap_or_else(||meta.created().map(ms).unwrap_or(mtime));
   target.rename_new(&stage.name,target,&n)?;target.sync()?;times.insert(k,(digest,created));
  }
 }
 write_json(to,TIMES,&times)
}
pub fn serve(router:Router,app:&AppHandle,game:&str,origin:&str,scratch:Option<&FsPath>)->io::Result<Router>{
 let install=install_base(app)?;let install_path=install.join("resources").join(game);
 let open=|base:&FsPath|{let root=open_root(base,game)?;let folders=folders(&root,game)?;Ok::<_,io::Error>((root,folders))};
 let ((root,folders),fallback)=if let Some(base)=scratch{
  fs::create_dir_all(base)?;(open(base)?,true)
 }else{
  let base=app.path().app_local_data_dir().map_err(io::Error::other)?;
  fs::create_dir_all(&base)?;
  let local=Dir::root(&base)?;
  let marker=".reframed-resource-fallback";
  let already_local=match local.read(marker){
   Ok(_)=>true,Err(e) if e.kind()==io::ErrorKind::NotFound=>false,Err(e)=>return Err(e)
  };
  if already_local{(open(&base)?,true)}else{match open(&install){
   Ok(pair)=>(pair,false),
   Err(e) if e.kind()==io::ErrorKind::PermissionDenied||e.kind()==io::ErrorKind::ReadOnlyFilesystem=>{
    let pair=open(&base)?;
    inherit_read_only_install(&install,game,&pair.0,&pair.1).map_err(|e|io::Error::other(e.2))?;
    local.create(marker)?.sync_all()?;local.sync()?;(pair,true)
   }
   Err(e)=>return Err(e),
  }}
 };
 let store=Arc::new(Store{root,folders,install:install_path,fallback,origin:origin.into(),gate:Default::default()});
 {
  let _lock=lock_store(&store)?;
  recover(&store).map_err(|e|io::Error::other(e.2))?;
 }
 let routes=Router::new().route("/__desktop/resources",get(all))
 .route("/__desktop/resources/restore",post(batch))
 .route("/__desktop/resources/{folder}",get(folder))
 .route("/__desktop/resources/{folder}/{name}",get(file).put(file).post(file).delete(file))
 .with_state(store);
 Ok(router.merge(routes))
}

#[cfg(test)]
mod tests{
 use super::*;
 const ORIGIN:&str="http://127.0.0.1:47551";
 fn make(dir:&FsPath)->Shared{
  let root=open_root(dir,"petz").unwrap();
  Arc::new(Store{folders:folders(&root,"petz").unwrap(),root,install:dir.into(),fallback:false,origin:ORIGIN.into(),gate:Default::default()})
 }
 fn req(method:Method)->axum::http::request::Builder{
  axum::http::Request::builder().method(method).header("x-reframed-resources","1").header(header::ORIGIN,ORIGIN)
 }
 fn path(name:&str)->Route{Route::File("petz".into(),name.into())}
 #[tokio::test]
 async fn native_resources_preserve_external_edits_case_collisions_and_original_times(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());let d=s.folders["petz"].0.clone();
  let put=||req(Method::PUT).header(header::IF_NONE_MATCH,"*").header("x-reframed-created-ms","1000")
      .header("x-reframed-modified-ms","2000").body(Body::from("original")).unwrap();
  run(s.clone(),path("Sam.pet"),put()).await.unwrap();
  assert_eq!(run(s.clone(),path("sam.PET"),put()).await.unwrap_err().0,StatusCode::PRECONDITION_FAILED);
  let row=describe(&s,"petz","Sam.pet",&read_times(&s).unwrap()).unwrap();
  assert_eq!((row.created_ms,row.modified_ms),(1000,2000));
  fs::write(d.path.join("Sam.pet"),b"new external edit").unwrap();
  let delete=req(Method::DELETE).header(header::IF_MATCH,format!("\"{}\"",row.id)).body(Body::empty()).unwrap();
  assert_eq!(run(s.clone(),path("Sam.pet"),delete).await.unwrap_err().0,StatusCode::PRECONDITION_FAILED);
  assert_eq!(fs::read(d.path.join("Sam.pet")).unwrap(),b"new external edit");
  for unsafe_name in ["../Sam.pet","NUL.pet","bad:fork.pet","bad.pet.","injected.exe"]{assert!(!safe(unsafe_name,"pet"))}
  let foreign=axum::http::Request::builder().header("x-reframed-resources","1").header(header::ORIGIN,"https://elsewhere.invalid").body(Body::empty()).unwrap();
  assert_eq!(run(s,Route::All,foreign).await.unwrap_err().0,StatusCode::FORBIDDEN);
 }
 #[tokio::test]
 async fn native_resources_restore_checks_all_bytes_and_preserves_preexisting_files(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());let d=s.folders["petz"].0.clone();
  fs::write(d.path.join("Kept.pet"),b"saved").unwrap();
  let restore_req=|last:&[u8]|{
   let spec=serde_json::to_vec(&json!([{"folder":"petz","name":"NEW.pet","size":1,"id":hex(b"a")},
    {"folder":"petz","name":"kept.pet","size":1,"id":hex(b"b")}])).unwrap();
   let mut bytes=(spec.len() as u32).to_be_bytes().to_vec();bytes.extend(spec);bytes.push(b'a');bytes.extend(last);
   req(Method::POST).body(Body::from(bytes)).unwrap()
  };
  assert!(run(s.clone(),Route::Restore,restore_req(b"x")).await.is_err());assert!(!d.path.join("NEW.pet").exists());
  let mut exclusive=restore_req(b"b");
  exclusive.headers_mut().insert(header::IF_NONE_MATCH,"*".parse().unwrap());
  assert!(matches!(run(s.clone(),Route::Restore,exclusive).await,Err(Failure(StatusCode::CONFLICT,_,_))));
  assert!(!d.path.join("NEW.pet").exists());
  let response=run(s.clone(),Route::Restore,restore_req(b"b")).await.unwrap();
  let counters:serde_json::Value=serde_json::from_slice(&response.into_body().collect().await.unwrap().to_bytes()).unwrap();
  assert_eq!(counters,json!({"imported":1,"duplicates":0,"kept":1,"total":2}));
  assert_eq!(fs::read(d.path.join("Kept.pet")).unwrap(),b"saved");assert_eq!(fs::read(d.path.join("NEW.pet")).unwrap(),b"a");
  assert!(s.root.read(JOURNAL).is_err());
 }
 #[tokio::test]
 async fn native_resources_restore_rehome_textures_separately_from_palettes(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());
  let spec=serde_json::to_vec(&json!([
   {"folder":"textures","name":"Coat.bmp","size":1,"id":hex(b"t")},
   {"folder":"palettes","name":"Coat.bmp","size":1,"id":hex(b"p")},
   {"folder":"sounds","name":"Voice.pzsound","size":1,"id":hex(b"s")}
  ])).unwrap();
  let mut bytes=(spec.len() as u32).to_be_bytes().to_vec();bytes.extend(spec);bytes.extend_from_slice(b"tps");
  let request=req(Method::POST).header(header::IF_NONE_MATCH,"*").body(Body::from(bytes)).unwrap();
  run(s.clone(),Route::Restore,request).await.unwrap();
  assert_eq!(fs::read(s.root.path.join("Textures/Coat.bmp")).unwrap(),b"t");
  assert_eq!(fs::read(s.root.path.join("palettes/Coat.bmp")).unwrap(),b"p");
  assert_eq!(fs::read(s.root.path.join("Sounds/Voice.pzsound")).unwrap(),b"s");
 }
 #[tokio::test]
 async fn native_resources_move_a_renamed_pet_and_preserve_an_occupied_target(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());
  let adopted=&s.folders["petz"].0;let returned=&s.folders["returned"].0;
  fs::write(adopted.path.join("Kit.pet"),b"adopted").unwrap();
  fs::write(returned.path.join("Kit.pet"),b"existing").unwrap();
  let move_pet=||req(Method::POST).header(header::IF_MATCH,format!("\"{}\"",hex(b"adopted")))
    .header("x-reframed-target-folder","returned").header("x-reframed-target-name","Kit.pet")
    .body(Body::from("returned")).unwrap();
  assert_eq!(run(s.clone(),path("Kit.pet"),move_pet()).await.unwrap_err().0,StatusCode::CONFLICT);
  assert_eq!(fs::read(returned.path.join("Kit.pet")).unwrap(),b"existing");
  let rename=req(Method::POST).header(header::IF_MATCH,format!("\"{}\"",hex(b"existing")))
      .body(Body::from(r#"{"name":"First.pet"}"#)).unwrap();
  run(s.clone(),Route::File("returned".into(),"Kit.pet".into()),rename).await.unwrap();
  run(s.clone(),path("Kit.pet"),move_pet()).await.unwrap();
  assert!(!adopted.path.join("Kit.pet").exists());
  assert_eq!(fs::read(returned.path.join("First.pet")).unwrap(),b"existing");
  assert_eq!(fs::read(returned.path.join("Kit.pet")).unwrap(),b"returned");
 }
 #[tokio::test]
 async fn native_resources_move_unchanged_bytes_between_folders(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());
  let put=req(Method::PUT).header(header::IF_NONE_MATCH,"*").header("x-reframed-created-ms","1000")
      .header("x-reframed-modified-ms","2000").body(Body::from("adopted")).unwrap();
  run(s.clone(),path("Kit.pet"),put).await.unwrap();
  let move_pet=req(Method::POST).header(header::IF_MATCH,format!("\"{}\"",hex(b"adopted")))
      .body(Body::from(r#"{"folder":"returned","name":"Returned.pet"}"#)).unwrap();
  run(s.clone(),path("Kit.pet"),move_pet).await.unwrap();
  assert!(!s.folders["petz"].0.path.join("Kit.pet").exists());
  let row=describe(&s,"returned","Returned.pet",&read_times(&s).unwrap()).unwrap();
  assert_eq!((row.id,row.created_ms,row.modified_ms),(hex(b"adopted"),1000,2000));
 }
 #[test]
 fn native_resources_restore_recovery_respects_external_in_place_edits(){
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());let d=&s.folders["petz"].0;
  let mut stages=Vec::new();let mut files=Vec::new();
  for n in ["rolled-back.pet","external.pet"]{
   let (stage,id,_)=body_stage(d,&mut &b"staged"[..],None).unwrap();
   d.link(&stage.name,d,n).unwrap();
   files.push(Publish{folder:"petz".into(),name:n.into(),temp:stage.name.clone(),id});
   stages.push(stage);
  }
  write_json(&s.root,JOURNAL,&Journal{files,source:None}).unwrap();
  fs::write(d.path.join("external.pet"),b"saved in another program").unwrap();
  recover(&s).unwrap();
  assert!(!d.path.join("rolled-back.pet").exists());
  assert_eq!(fs::read(d.path.join("external.pet")).unwrap(),b"saved in another program");
 }
 #[cfg(unix)]
 #[test]
 fn native_resources_refuse_symlinked_files_and_hold_directory_identity(){
  use std::os::unix::fs::symlink;
  let temp=tempfile::tempdir().unwrap();let s=make(temp.path());let d=&s.folders["petz"].0;
  let outside=temp.path().join("outside");fs::create_dir(&outside).unwrap();fs::write(outside.join("Pet.pet"),b"private").unwrap();
  symlink(outside.join("Pet.pet"),d.path.join("Pet.pet")).unwrap();assert!(d.read("Pet.pet").is_err());
  let moved=s.root.path.join("old");fs::rename(&d.path,&moved).unwrap();symlink(&outside,&d.path).unwrap();
  d.create("New.pet").unwrap();assert!(moved.join("New.pet").exists());assert!(!outside.join("New.pet").exists());
 }
}
