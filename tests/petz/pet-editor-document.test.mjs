import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserI18n} from '../../web/shared/browser-i18n.js';
import {PetDocument} from '../../web/petz/pet-document.js';
import {inspectPetAppearance,patchPetLnz,replacePetLnz} from '../../web/petz/pet-save.js';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {inspectLnzFields,changeLnzNumbers} from '../../web/petz/editor/lnz-fields.js';
import {petEditorMarkup} from '../../web/petz/editor/pet-editor-markup.js';
import {BUILT_PET_REQUIRED,builtPetBytes} from './native-built-pet-fixture.js';
import {ADOPTION_NAMES,TEST_PETS} from './test-pets.js';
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
