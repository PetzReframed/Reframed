import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {PetDocument} from '../../web/petz/pet-document.js';
import {inspectPetAppearance,patchPetLnz,replacePetLnz} from '../../web/petz/pet-save.js';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {inspectLnzFields,changeLnzNumbers} from '../../web/petz/editor/lnz-fields.js';
import {bindPetEditorHistoryKeys} from '../../web/petz/editor/pet-editor.js';
import {petEditorMarkup} from '../../web/petz/editor/pet-editor-markup.js';
import {petEditorErrorText} from '../../web/petz/editor/pet-editor-refusal.js';
import {BrowserRefusal} from '../../web/shared/browser-refusal.js';
import {BUILT_PET_REQUIRED,builtPetBytes} from './native-built-pet-fixture.js';
import {ADOPTION_NAMES,TEST_PETS} from './test-pets.js';
test('editor history shortcuts work across the workspace and preserve typing history', () => {
  let handle;
  const actions = [], root = {
    addEventListener(type, fn) { assert.equal(type, 'keydown'); handle = fn; },
    querySelector(selector) { return {click: () => actions.push(selector)}; },
  };
  bindPetEditorHistoryKeys(root, () => actions.push('cancel gesture'));
  function press(tagName, overrides = {}, target = {}) {
    const event = {key:'z', ctrlKey:true, target:{tagName,...target}, ...overrides,
      preventDefault() { this.defaultPrevented = true; }};
    handle(event);
    return Boolean(event.defaultPrevented);
  }
  assert.ok(press('BUTTON'));
  assert.ok(press('SELECT',{ctrlKey:false, metaKey:true, shiftKey:true, key:'Z'}));
  assert.ok(press('CANVAS',{key:'y'}));
  assert.ok(press('INPUT',{}, {type:'range'}));
  for (const target of [{tagName:'TEXTAREA'}, {tagName:'INPUT',type:'search'}, {tagName:'INPUT',type:'number'},
    {tagName:'SPAN',isContentEditable:true}]) assert.equal(press(target.tagName,{},target),false);
  for (const modifiers of [{ctrlKey:false}, {altKey:true}, {isComposing:true}, {key:'s'}]) {
    assert.equal(press('BUTTON',modifiers),false);
  }
  press('BUTTON',{defaultPrevented:true});
  assert.deepEqual(actions, ['cancel gesture','#editor-undo','cancel gesture','#editor-redo',
    'cancel gesture','#editor-redo','cancel gesture','#editor-undo']);
});

// Tools > Editor: loading a pet into the editor. A pet built by role (the female cat, adopted through the port's
// own code) is opened as the editor window opens it (editor/pet-editor.js): its two definitions as text, a guided
// number edit and a text edit that changes the definition's length written back with both checksums, and the exact
// history of the copy. The window's elements are checked against the ids the window's code looks up.
const source=name=>readFileSync(new URL('../../web/petz/editor/'+name,import.meta.url),'utf8');

test('a built pet opens as the editor opens it: two definitions, checked edits written back with both checksums, exact undo',async context=>{
 const bytes=await builtPetBytes('femaleCat');if(!bytes){context.skip(BUILT_PET_REQUIRED);return;}
 const info=inspectPetAppearance(bytes);assert.equal(info.payloadChecksumVerified,true);
 const span=(file,stage)=>{const {offset,byteLength}=inspectPetAppearance(file).appearance[stage];return file.subarray(offset,offset+byteLength);};
 const adult=span(bytes,'adult'),juvenile=span(bytes,'juvenile'),text=decodeLnzText(adult);
 assert.deepEqual(encodeLnzText(text),adult,'the definition\'s text gives back its bytes');
 const fields=inspectLnzFields(adult);assert.ok(fields.sections.get('ballz info')?.length>0&&fields.balls.length>=fields.sections.get('ballz info').length,'the adult definition holds its ball tables');
 // A guided edit of one number (the first ball's colour), as the visual editor makes it.
 const token=fields.ballToken(0,'color'),value=token.value===1?2:1,after=changeLnzNumbers(adult,[{token,value}]);
 const patched=after.length===adult.length?patchPetLnz(bytes,[{offset:info.appearance.adult.offset,before:adult,after}]):replacePetLnz(bytes,[{stage:'adult',before:adult,after}]);
 assert.equal(inspectPetAppearance(patched).payloadChecksumVerified,true);
 assert.equal(inspectLnzFields(span(patched,'adult')).ballToken(0,'color').value,value);assert.deepEqual(span(patched,'juvenile'),juvenile,'the other life stage keeps its bytes');
 // A text edit that makes the definition longer, as Apply draft writes it.
 const newline=text.match(/\r\n|\r|\n/)?.[0]??'\r\n',longer=encodeLnzText(text+'; an edited copy'+newline);
 const grown=replacePetLnz(bytes,[{stage:'adult',before:adult,after:longer}]);
 assert.equal(inspectPetAppearance(grown).payloadChecksumVerified,true);assert.deepEqual(span(grown,'adult'),longer);assert.deepEqual(span(grown,'juvenile'),juvenile);
 // The copy's history: commit, undo, redo and reset give back exact bytes.
 const copy=new PetDocument('pet',bytes);
 copy.commit(copy.snapshot().revision,patched,'Edit Adult definition');assert.equal(copy.state.dirty,true);assert.equal(copy.state.undoCount,1);
 copy.commit(copy.snapshot().revision,grown,'Edit Adult definition');
 copy.undo(copy.snapshot().revision);assert.deepEqual(copy.snapshot().bytes,patched);
 copy.redo(copy.snapshot().revision);assert.deepEqual(copy.snapshot().bytes,grown);
 copy.reset(copy.snapshot().revision);assert.deepEqual(copy.snapshot().bytes,bytes);assert.equal(copy.state.dirty,false);
});

test('the window\'s markup holds every element its code looks up, with every label from the catalog, escaped',()=>{
 const {t}=createBrowserI18n(),markup=petEditorMarkup(t);
 const ids=new Set([...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 assert.equal(ids.size,[...markup.matchAll(/\bid="/g)].length,'ids are unique');
 // pet-editor.js: $("name") is #editor-name.
 const documentIds=[...source('pet-editor.js').matchAll(/\$\("([a-z-]+)"\)/g)].map(m=>'editor-'+m[1]);
 for(const id of [...documentIds,'editor-filter','editor-offset','editor-go','editor-hex-source','editor-hex-search','editor-find','editor-export-ack','editor-undo','editor-redo'])assert.ok(ids.has(id),id);
 // visual-editor.js: $("name") is #visual-name, editorElement("name") is #editor-name; the shape sliders are made by
 // the code itself.
 const visual=source('visual-editor.js'),made=new Set(['head','ears','feet','front-legs','hind-legs','body-scale','ball-scale'].flatMap(id=>['visual-'+id,`visual-${id}-value`]));
 const visualIds=[...visual.matchAll(/\$\("([a-z-]+)"\)/g)].map(m=>'visual-'+m[1]),editorIds=[...visual.matchAll(/editorElement\("([a-z-]+)"\)/g)].map(m=>'editor-'+m[1]);
 const families=[...['head','paws','visible','clear'].map(g=>'visual-select-'+g),...['x','y','z'].flatMap(a=>['visual-mirror-'+a,'visual-offset-'+a]),
  ...['start','end','fuzz','color','left','right','start-width','end-width'].map(f=>'visual-line-'+f),...['undo','redo'].map(id=>'editor-'+id),
  ...['view-hide','isolate','lock','show-all','unlock-all','part-search','part-filter','asset-kind','asset-search','angle','pitch','roll','zoom','textures','parts','palette','texture','part-list','asset-list','source-record',
   'color','size','pivot','rotation-degrees','layout-percent','rotate-layout','scale-layout','parent','position-ball','update-line','remove-line','view','frame','add-selection','size-delta','resize-selection',
   'animation','play','speed','expression','tool','axis','fit','inventory-tools','coat-tools','shape-tools','ball-tools','line-tools','layout-tools'].map(id=>'visual-'+id)];
 for(const id of [...visualIds,...editorIds,...families])assert.ok(ids.has(id)||made.has(id),id);
 assert.ok(visualIds.length>40&&documentIds.length>30,'the lookups were found');
 // Every label is the catalog's, escaped: a label with markup characters stays text.
 const escaped=petEditorMarkup((key,values)=>key==='petEditor.back'?'<b>&"\'</b>':t(key,values));
 assert.ok(escaped.includes('&lt;b&gt;&amp;&quot;&#39;&lt;/b&gt;'));assert.ok(!/style=|<script/i.test(markup),'no inline style or script');
});

// A pet file written field by field as the strict reader reads it (pet-save.js inspectPetAppearance): the header of a
// pet named by role, the state prefix with its nine saved needs, two definitions, the appearance's fixed fields and a
// picture. No original file is needed.
function writtenPet(needs){
 const ascii=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),int=value=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,value,true);return b;};
 const join=chunks=>{const out=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let at=0;for(const c of chunks){out.set(c,at);at+=c.length;}return out;};
 const sum=bytes=>bytes.reduce((n,b)=>(n+b)&0xffff,0),marker=ascii('p.f.magicpetzIII\0'),sentinel=Uint8Array.of(0xaa,0xcc,0xbb,3);
 const prefix=new Uint8Array(3335-0x330);prefix.set(marker);needs.forEach((value,i)=>new DataView(prefix.buffer).setInt32(83+0x960+i*4,value,true));
 const payload=join([prefix,int(0),new Uint8Array(6),int(512),new Uint8Array(512),int(15),new Uint8Array(60),int(512),new Uint8Array(2048),int(0),marker,
  ascii('[Ballz Info]\r\n\0'),sentinel,ascii('[Move]\r\n\0'),sentinel,new Uint8Array(4+0xdc8),int(0),marker]);
 const header=new Uint8Array(0x330),view=new DataView(header.buffer);header.set(ascii(ADOPTION_NAMES.adopted),2);header.set(ascii(TEST_PETS.newCalico.breed),0x102);
 view.setUint32(0x318,0x0acb0003,true);view.setUint16(0x31e,sum(payload),true);view.setUint16(0x31c,sum(header),true);
 return join([header,payload,ascii('PFMAGICPETZIII\0'),Uint8Array.of(1,2,3,4)]);
}

// Saved needs outside 0 to 100 (a file edited by hand, which the game loads): the readers of imports keep refusing the
// file, the editor's reading reports the needs and keeps them, through an edit of the copy.
test('a pet whose saved needs lie outside 0 to 100: refused by the strict reading, opened and kept by the editor\'s',()=>{
 const needs=[120,50,50,0,0,0,0,-3,30],bytes=writtenPet(needs);
 assert.equal(inspectPetAppearance(writtenPet([50,50,50,0,0,0,0,0,30])).payloadChecksumVerified,true,'the written file is one the strict reader takes');
 assert.throws(()=>inspectPetAppearance(bytes),/Unsupported saved Energy value 120/);
 const info=inspectPetAppearance(bytes,{needs:'report'});
 assert.deepEqual(info.needsOutOfRange.map(({name,value})=>[name,value]),[['Energy',120],['Neglect',-3]]);
 assert.deepEqual(info.biorhythms.map(need=>need.value),needs,'the values as saved');
 assert.equal(Object.hasOwn(inspectPetAppearance(writtenPet([50,50,50,0,0,0,0,0,30])),'needsOutOfRange'),false,'the strict reading is unchanged');
 assert.throws(()=>inspectPetAppearance(bytes,{needs:'clamp'}),/refuse or report/);
 // The copy opened as the editor opens it, and a definition edited as Apply draft writes it.
 const copy=new PetDocument('pet',bytes,{inspection:{needs:'report'}}),{adult}=info.appearance,before=bytes.subarray(adult.offset,adult.offset+adult.byteLength);
 const edited=replacePetLnz(bytes,[{stage:'adult',before,after:encodeLnzText(decodeLnzText(before)+'; edited\r\n')}],{needs:'report'});
 copy.commit(copy.snapshot().revision,edited,'Edit Adult definition');
 assert.deepEqual(inspectPetAppearance(copy.snapshot().bytes,{needs:'report'}).biorhythms.map(need=>need.value),needs,'the edit keeps the saved needs');
 assert.throws(()=>replacePetLnz(bytes,[{stage:'adult',before,after:before}]),/Unsupported saved Energy value 120/,'the strict writer still refuses');
 assert.throws(()=>new PetDocument('pet',bytes),/Unsupported saved Energy value 120/,'a document opened strictly refuses it');
 assert.throws(()=>new PetDocument('breed',bytes,{inspection:{needs:'report'}}),/pet file only/);
});

// A check of the pet file is a refusal of the catalog (pet-save.js, browser-refusal.js: petFile.*): the English
// sentence it had before as its message, numbers as values, and the editor's words in its error lines, English for an
// entry the window's catalog leaves out. A field of the native layout has a sentence of its own, the one the reader
// made of the field's name.
test('a pet file\'s checks are refusals of the catalog with their English sentence, said in the editor\'s words',()=>{
 const english=createBrowserI18n(),injected=createBrowserI18n({messages:{'petFile.headerChecksum':'Checksum {stored} is not {calculated}.'}});
 const refused=bytes=>{try{inspectPetAppearance(bytes);}catch(error){assert.ok(error instanceof BrowserRefusal,String(error));return error;}assert.fail('not refused');};
 const good=writtenPet([50,50,50,0,0,0,0,0,30]),changed=change=>{const copy=good.slice();change(copy,new DataView(copy.buffer));return copy;};
 const sealed=(bytes,view)=>{let sum=0;for(let i=0;i<0x330;i++)if(i!==0x31c&&i!==0x31d)sum+=bytes[i];view.setUint16(0x31c,sum&0xffff,true);};
 const checksum=refused(changed(copy=>{copy[0x31c]^=1;}));
 assert.equal(checksum.key,'petFile.headerChecksum');
 assert.equal(checksum.message,`Pet header checksum mismatch: stored ${checksum.values.stored}, calculated ${checksum.values.calculated}.`);
 assert.equal(petEditorErrorText(checksum,english.t),checksum.message);
 assert.equal(petEditorErrorText(checksum,injected.t),`Checksum ${checksum.values.stored} is not ${checksum.values.calculated}.`);
 assert.equal(refused(good.subarray(0,100)).message,'Truncated pet header: need 816 bytes, received 100.');
 assert.equal(petEditorErrorText(refused(changed((copy,view)=>{view.setInt32(0x310,5,true);sealed(copy,view);})),injected.t),'Unsupported pet species code 5; expected cat (0) or dog (1).');
 assert.equal(refused(changed(copy=>{copy[0x330]^=1;})).message,'Pet state prefix does not begin with the expected native marker.');
 const payload=refused(changed(copy=>{copy[3335]^=1;}));
 assert.deepEqual([payload.key,payload.message],['petFile.payloadChecksum',`Pet payload checksum mismatch: stored ${payload.values.stored}, calculated ${payload.values.calculated}.`]);
 assert.equal(refused(writtenPet([120,50,50,0,0,0,0,0,30])).message,'Unsupported saved Energy value 120; this inspector supports native values 0 through 100.');
 // Each field's sentence is the one the reader made of the field's name.
 const fields={postBrainField:'post-brain field',savedColorFields:'saved-color fields',savedColorCount:'saved-color count',savedColorArray:'saved-color array',postColorField:'post-color field',
  appearanceMarker:'appearance marker',adultLnz:'adult LNZ',adultLnzTerminator:'adult LNZ terminator',adultLnzSentinel:'adult LNZ sentinel',juvenileLnz:'juvenile LNZ',juvenileLnzTerminator:'juvenile LNZ terminator',
  juvenileLnzSentinel:'juvenile LNZ sentinel',appearanceBinaryFields:'appearance binary fields',appearanceRecordCount:'appearance record count',appearanceRecordId:'appearance record ID',
  appearanceRecordStringLength:'appearance record string length',appearanceRecordString:'appearance record string',postAppearanceMarker:'post-appearance marker'};
 for(const [code,label] of Object.entries(fields))assert.equal(english.t('petFile.truncated.'+code,{position:7}),`Truncated or invalid ${label} at byte 7.`,code);
 for(const code of ['appearanceMarker','adultLnzSentinel','juvenileLnzSentinel','postAppearanceMarker'])assert.equal(english.t('petFile.unexpected.'+code,{position:9}),`Unexpected ${fields[code]} at byte 9.`,code);
 for(const stage of ['adult','juvenile'])assert.equal(english.t('petFile.unterminatedLnz.'+stage),`Unterminated ${stage} LNZ before the payload boundary.`);
 for(const [code,label] of [['saveName','Save name'],['breedName','Breed name'],['definitionPath','Definition path']])assert.equal(english.t('petFile.unterminated.'+code),`${label} is not terminated within its native header field.`);
 // Every sentence the reader names, and every field and stage it names one by, is an entry, and every entry is named.
 const source=readFileSync(new URL('../../web/petz/pet-save.js',import.meta.url),'utf8'),catalog=JSON.parse(readFileSync(new URL('../../web/content/ui-en.json',import.meta.url),'utf8'));
 const layout=[...source.matchAll(/(?:take\([^;]*?, |int32\(|marker\([A-Z_]+, )"([A-Za-z]+)"/g)].map(m=>m[1]),markers=[...source.matchAll(/marker\([A-Z_]+, "([A-Za-z]+)"\)/g)].map(m=>m[1]);
 const stages=[...source.matchAll(/definition\("([a-z]+)"\)/g)].map(m=>m[1]);
 const named=new Set([...[...source.matchAll(/new BrowserRefusal\("([A-Za-z.]+)"/g)].map(m=>m[1]),...[...source.matchAll(/headerText\([^)]*, "([A-Za-z]+)"\)/g)].map(m=>'petFile.unterminated.'+m[1]),
  ...[...layout,...stages.flatMap(stage=>[stage+'Lnz',stage+'LnzTerminator',stage+'LnzSentinel'])].map(code=>'petFile.truncated.'+code),
  ...[...markers,...stages.map(stage=>stage+'LnzSentinel')].map(code=>'petFile.unexpected.'+code),...stages.map(stage=>'petFile.unterminatedLnz.'+stage)]);
 assert.deepEqual(stages,['adult','juvenile']);assert.equal(Object.keys(fields).length,18);
 for(const key of named)assert.equal(typeof catalog[key],'string',key);
 assert.deepEqual(Object.keys(catalog).filter(key=>key.startsWith('petFile.')).sort(),[...named].sort());
});
