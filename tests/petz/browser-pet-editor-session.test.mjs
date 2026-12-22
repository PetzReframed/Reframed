import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {createBrowserPetEditorSession} from '../../web/petz/browser-pet-editor-session.js';
import {createBrowserPetEditorTool} from '../../web/petz/browser-pet-editor-tool.js';
import {petEditorMarkup} from '../../web/petz/editor/pet-editor-markup.js';
import {readPetHexFile,writePetHexFile} from '../../web/petz/pet-hex-file.js';
import {visitor} from './rehoming-install-fixture.mjs';
import {ADOPTION_NAMES,TEST_PETS} from './test-pets.js';
// Tools > Editor: the page's sequence (browser-pet-editor-session.js) against a recording double of the game's
// services. Pause, save, the pet's bytes, then the window; Back to the game resumes only a pause the editor made, and
// every refusal on the way resumes it too. Only portable downloads need a pet with a complete portrait.
const {t}=createBrowserI18n();
test('Editor put-back rejects the first name outside the native adopted path before trying the pet',async()=>{
 const tool=createBrowserPetEditorTool({}, {drive:()=>assert.fail('overlong name cannot reach storage')});
 await assert.rejects(tool.adopt({name:'é'.repeat(235),bytes:Uint8Array.of(1)}),error=>{
  assert.deepEqual([error.petEditorCode,error.petEditorArgs],['nameLong',{max:234}]);
  assert.match(t('petEditor.putBack.refused.nameLong',error.petEditorArgs),/at most 234 characters/);
  return true;
 });
 assert.match(petEditorMarkup(t),/id="editor-put-back-name" maxlength="234"/);
});
const FILE=Uint8Array.of(1,2,3),PET=ADOPTION_NAMES.adopted+'.pet',GONE=ADOPTION_NAMES.secondAdopted+'.pet',BREED=TEST_PETS.newCalico.breed;
// A pet file as Put back compares files in the pet storage: its pet ID (+0), name (+2) and saved GUID (+320); the rest
// is opaque to the sequence.
function petFile(id,file=PET){const bytes=new Uint8Array(0x400);new DataView(bytes.buffer).setUint16(0,id,true);bytes.set(Buffer.from(file.replace(/\.pet$/,'')),2);bytes.fill(id&255,0x320,0x330);return bytes;}
const PET_ID=3001,GONE_ID=3002,WRITTEN=petFile(PET_ID);WRITTEN[0x3f0]=9; //the copy with the picture the game took
function fixture({running=true,canPause=true,saved={saved:2,cancelled:0},template=null,read=null,hexOptions,mountFails=null,edited=false,confirmed=true,resumeFails=null,
 adopt=null,replace=null,closes=true,heads=null,commitFails=null}={}){
 const calls=[];let paused=!running,editedNow=edited;
 const status=()=>({ready:true,running:!paused,paused,canPause:!paused&&canPause,canResume:paused});
 const application={
  hexOptions,
  debugOptions:{status:async()=>{calls.push('status');return status();},pause:async()=>{calls.push('pause');paused=true;return status();},resume:async()=>{calls.push('resume');if(resumeFails)throw Error(resumeFails);paused=false;return status();}},
  petEditor:{template:async request=>{calls.push(['template',request]);return template??{ready:true,made:{name:BREED,bytes:FILE}};},
   adopt:async request=>{calls.push(['adopt',request]);return adopt??{ready:true,adopted:{name:request.name}};},
   replace:async request=>{calls.push(['replace',request]);return replace??{ready:true,replaced:{bytes:WRITTEN}};}},
  localFiles:{pets:async(action,request)=>{calls.push(['read',action,request]);return read??{ok:true,name:PET,bytes:FILE};}},
 };
 let shown=null;
 // The pet storage: the heads loadFiles reads, and the commits made.
 const commits=[],stored=heads??[{directory:'Adopted Petz',name:PET,id:'a'.repeat(64),stat:{ctime:5,mtime:6},bytes:petFile(PET_ID)},{directory:'Adopted Petz',name:GONE,id:'b'.repeat(64),stat:{ctime:7,mtime:8},bytes:petFile(GONE_ID,GONE)}];
 const session=createBrowserPetEditorSession({application:()=>application,
  save:async()=>{calls.push('save');return saved;},
  mount:async({name,bytes,source,download,onBack,onPutBack})=>{calls.push(['mount',name,bytes]);if(mountFails)throw Error(mountFails);shown={onBack,onPutBack,source,download,disposed:false,root:{hidden:false}};return{root:shown.root,edited:()=>editedNow,focus:()=>calls.push('focus'),dispose:()=>{calls.push('dispose');shown.disposed=true;}};},
  cover:on=>calls.push(['cover',on]),confirm:text=>{calls.push(['confirm',text]);return confirmed;},notify:text=>calls.push(['notify',text]),t,
  close:async()=>{calls.push(['close',shown.root.hidden]);return closes;},
  storage:async()=>({loadFiles:async()=>{calls.push('loadFiles');return stored;},commit:async request=>{calls.push('commit');if(commitFails)throw Error(commitFails);commits.push(request);return request;},close:()=>calls.push('storage-closed')}),
  download:file=>calls.push(['download',file.name,file.bytes]),reload:notice=>calls.push(['reload',notice])});
 return{session,calls,commits,paused:()=>paused,shown:()=>shown,edit:value=>{editedNow=value;}};
}

test('a template pet: the game pauses, saves and makes the pet, then the window covers the page; Back to the game resumes',async()=>{
 const f=fixture();
 assert.deepEqual(await f.session.open({source:'template',breed:4,sex:'female',age:30}),{opened:true});
 assert.deepEqual(f.calls,['status','pause','save',['template',{breed:4,sex:'female',age:30}],['mount',BREED+'.pet',FILE],['cover',true],'focus']);
 assert.equal(f.paused(),true,'the game stays paused while the window is open');assert.equal(f.session.editing,true);
 f.calls.length=0;
 assert.equal(await f.shown().onBack(),true);
 assert.deepEqual(f.calls,['dispose',['cover',false],'resume'],'no question without edits');
 assert.equal(f.paused(),false);assert.equal(f.session.editing,false);
});

test('one of the player\'s pets: its file is read after the save, under its own name',async()=>{
 const f=fixture();
 assert.deepEqual(await f.session.open({source:'pet',file:PET}),{opened:true});
 assert.deepEqual(f.calls.slice(0,4),['status','pause','save',['read','read',{file:PET,hex:true}]]);
 assert.deepEqual(f.calls[4],['mount',PET,FILE]);
});

test('a game the player paused stays paused: the editor neither pauses it again nor resumes it',async()=>{
 const f=fixture({running:false});
 assert.deepEqual(await f.session.open({source:'pet',file:PET}),{opened:true});
 assert.ok(!f.calls.includes('pause'));
 await f.shown().onBack();
 assert.ok(!f.calls.includes('resume'));assert.equal(f.paused(),true);
});

test('a refusal on the way resumes the pause the editor made and says why; the window does not open',async()=>{
 const cases=[
  [{saved:null},{code:'save',args:{}}],
  [{saved:{saved:1,cancelled:1}},{code:'saveCancelled',args:{}}],
  [{template:{ready:true,refused:{code:'breed',args:{}}}},{code:'template.breed',args:{}}],
  [{template:{ready:false,busy:true}},{code:'busy',args:{}}],
  [{mountFails:'no module'},{code:'window',args:{message:'no module'}}],
 ];
 for(const [options,refused]of cases){
  const f=fixture(options);
  assert.deepEqual(await f.session.open({source:'template',breed:0,sex:'male',age:12}),{refused},JSON.stringify(options));
  assert.equal(f.calls.at(-1),'resume',JSON.stringify(options));assert.equal(f.paused(),false);
  assert.ok(!f.calls.some(call=>Array.isArray(call)&&call[0]==='cover'));assert.equal(f.session.editing,false);
 }
 const unread=fixture({read:{ok:false,code:'missing'}});
 assert.deepEqual(await unread.session.open({source:'pet',file:GONE}),{refused:{code:'read',args:{}}});
 assert.equal(unread.paused(),false);
 // A game that cannot be paused now (busy) is left running.
 const busy=fixture({canPause:false});
 assert.deepEqual(await busy.session.open({source:'pet',file:PET}),{refused:{code:'busy',args:{}}});
 assert.deepEqual(busy.calls,['status']);
});

test('Back to the game asks first when the copy has edits; declined, the window stays and the game stays paused',async()=>{
 const f=fixture({edited:true,confirmed:false});
 await f.session.open({source:'pet',file:PET});f.calls.length=0;
 assert.equal(await f.shown().onBack(),false);
 assert.deepEqual(f.calls,[['confirm',t('petEditor.backConfirm')]]);assert.equal(f.paused(),true);assert.equal(f.session.editing,true);
 f.edit(false);
 assert.equal(await f.shown().onBack(),true);assert.equal(f.paused(),false);
});

test('one window at a time, and the request names a source',async()=>{
 const f=fixture();
 await f.session.open({source:'pet',file:PET});
 assert.deepEqual(await f.session.open({source:'pet',file:PET}),{refused:{code:'busy',args:{}}});
 await assert.rejects(fixture().session.open({source:'breed'}),TypeError);
 assert.throws(()=>createBrowserPetEditorSession({}),TypeError);
});

test('a resume that fails is said in the game\'s status line; the window is closed all the same',async()=>{
 const f=fixture({resumeFails:'The game is busy.'});
 await f.session.open({source:'pet',file:PET});f.calls.length=0;
 assert.equal(await f.shown().onBack(),true);
 assert.deepEqual(f.calls,['dispose',['cover',false],'resume',['notify',t('petEditor.session.resumeFailed',{message:'The game is busy.'})]]);
 assert.equal(f.session.editing,false);
});

const TEMPLATE={source:'template',breed:4,sex:'female',age:30};
test('the editor downloads shared Hex effects for a template and adopts only the native bytes',async()=>{
 const bytes=visitor(),appearance={reframed:{eyePairs:2}};
 const f=fixture({template:{made:{name:BREED,bytes}},hexOptions:{snapshot:async()=>({options:appearance})}});
 await f.session.open(TEMPLATE);
 f.shown().download({name:PET,bytes});
 const portable=f.calls.at(-1)[2];
 assert.deepEqual(readPetHexFile(portable),{bytes,appearance});
 await f.shown().onPutBack({name:ADOPTION_NAMES.adopted,bytes:portable});
 assert.deepEqual(f.calls.find(call=>call[0]==='adopt')[1].bytes,bytes);
});

test('the editor carries personal Hex choices on edited, previous and recovery downloads only',async()=>{
 const bytes=visitor(),appearance={reframed:{opacity:{7:40}}},edited=bytes.slice();
 edited[edited.length-1]^=1;
 const read={ok:true,name:PET,bytes,hex:appearance},replace={replaced:{bytes:edited}};
 const f=fixture({read,replace,heads:[]});
 await f.session.open({source:'pet',file:PET});
 f.shown().download({name:PET,bytes:edited});
 const copy=writePetHexFile(edited,{reframed:{heads:3}});
 assert.deepEqual(await f.shown().onPutBack({bytes:copy,keep:true}),{done:false});
 assert.deepEqual(f.calls.find(call=>call[0]==='replace')[1].bytes,edited);
 const downloads=f.calls.filter(call=>call[0]==='download').map(call=>readPetHexFile(call[2]));
 assert.deepEqual(downloads,[{bytes:edited,appearance},{bytes,appearance},{bytes:edited,appearance}]);
 // Keep the edited bytes even when the replacement has no usable portrait.
 const failed=fixture({read,heads:[]});
 await failed.session.open({source:'pet',file:PET});
 assert.deepEqual(await failed.shown().onPutBack({bytes:edited}),{done:false});
 assert.equal(failed.calls.at(-2)[2],WRITTEN);
 assert.equal(failed.calls.at(-1)[0],'notify');
});

test('Put back for a template: the window steps aside while the game adopts the copy, then closes as Back does and names the pet',async()=>{
 const f=fixture(),copy=Uint8Array.of(4,5,6);
 await f.session.open(TEMPLATE);f.calls.length=0;
 assert.deepEqual(await f.shown().onPutBack({name:ADOPTION_NAMES.adopted,bytes:copy,keep:true}),{done:true});
 assert.deepEqual(f.calls,[['cover',false],['adopt',{name:ADOPTION_NAMES.adopted,bytes:copy}],'dispose',['cover',false],'resume',['notify',t('petEditor.putBack.adopted',{name:ADOPTION_NAMES.adopted})]]);
 assert.equal(f.session.editing,false);assert.equal(f.paused(),false,'the pause the editor made is resumed');
});

test('Put back for a template that the game refuses: the window comes back with the copy and says why',async()=>{
 for(const [adopt,refused]of [[{ready:true,refused:{code:'nameTaken',args:{name:ADOPTION_NAMES.secondAdopted}}},{code:'nameTaken',args:{name:ADOPTION_NAMES.secondAdopted}}],[{ready:false,busy:true},{code:'busy',args:{}}]]){
  const f=fixture({adopt}),copy=Uint8Array.of(4,5,6);
  await f.session.open(TEMPLATE);f.calls.length=0;
  assert.deepEqual(await f.shown().onPutBack({name:ADOPTION_NAMES.secondAdopted,bytes:copy}),{refused});
  assert.deepEqual(f.calls,[['cover',false],['adopt',{name:ADOPTION_NAMES.secondAdopted,bytes:copy}],['cover',true],'focus']);
  assert.equal(f.shown().root.hidden,false);assert.equal(f.session.editing,true);assert.equal(f.paused(),true);
 }
});

test('Put back for one of the player\'s pets: the previous file kept, the game\'s own close, the file replaced, the page started again',async()=>{
 const f=fixture(),copy=petFile(PET_ID);
 await f.session.open({source:'pet',file:PET});f.calls.length=0;
 assert.deepEqual(await f.shown().onPutBack({bytes:copy,keep:true}),{done:true});
 assert.deepEqual(f.calls,[['replace',{bytes:copy}],['download',PET,FILE],['cover',false],['close',true],'dispose','loadFiles','commit','storage-closed',
  ['reload',t('petEditor.putBack.replaced',{name:ADOPTION_NAMES.adopted})]],'the previous file is the one the window opened; the window is out of the way when the game asks');
 assert.equal(f.commits.length,1);const [commit]=f.commits;
 assert.equal(commit.name,PET,'the file with the copy\'s pet ID, name and GUID');assert.equal(commit.bytes,WRITTEN,'the game\'s answer, with its picture');
 assert.equal(commit.expectedId,'a'.repeat(64));assert.equal(commit.stat.ctime,5);assert.ok(Number.isInteger(commit.stat.mtime));
 assert.equal(f.session.editing,false);assert.ok(!f.calls.includes('resume'),'the game has closed: nothing to resume');
 // Without the box ticked, nothing is downloaded.
 const unkept=fixture();await unkept.session.open({source:'pet',file:PET});
 await unkept.shown().onPutBack({bytes:copy,keep:false});assert.ok(!unkept.calls.some(call=>call[0]==='download'));
});

test('Put back for a pet: a refusal or a declined close changes nothing; a replacement that fails downloads the edited copy',async()=>{
 const copy=petFile(PET_ID);
 const gone=fixture({replace:{ready:true,refused:{code:'gone',args:{}}}});await gone.session.open({source:'pet',file:PET});gone.calls.length=0;
 assert.deepEqual(await gone.shown().onPutBack({bytes:copy,keep:true}),{refused:{code:'gone',args:{}}});
 assert.deepEqual(gone.calls,[['replace',{bytes:copy}]],'no download, no close');
 const declined=fixture({closes:false});await declined.session.open({source:'pet',file:PET});declined.calls.length=0;
 assert.deepEqual(await declined.shown().onPutBack({bytes:copy,keep:false}),{refused:{code:'closed',args:{}}});
 assert.deepEqual(declined.calls,[['replace',{bytes:copy}],['cover',false],['close',true],['cover',true],'focus']);
 assert.equal(declined.session.editing,true);assert.equal(declined.commits.length,0);
 for(const [options,message]of [[{commitFails:'The pet storage changed meanwhile.'},'The pet storage changed meanwhile.'],[{heads:[]},t('petEditor.putBack.missing')]]){
  const f=fixture(options);await f.session.open({source:'pet',file:PET});f.calls.length=0;
  assert.deepEqual(await f.shown().onPutBack({bytes:copy,keep:false}),{done:false});
  assert.deepEqual(f.calls.slice(-2),[['download',ADOPTION_NAMES.adopted+'.edited.pet',WRITTEN],['notify',t('petEditor.putBack.failed',{name:ADOPTION_NAMES.adopted,message})]]);
  assert.ok(!f.calls.some(call=>call[0]==='reload'));assert.equal(f.session.editing,false);
 }
 assert.deepEqual(await fixture().session.putBack({bytes:copy}),{refused:{code:'busy',args:{}}},'no window, nothing to put back');
});
