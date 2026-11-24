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
  ...['view-hide','isolate','lock','show-all','unlock-all','part-search','part-filter','asset-kind','asset-search','angle','zoom','textures','parts','palette','texture','part-list','asset-list','source-record',
   'color','size','pivot','rotation-degrees','layout-percent','rotate-layout','scale-layout','parent','position-ball','update-line','remove-line','view','frame','add-selection','size-delta','resize-selection',
   'animation','play','speed','expression','tool','axis','fit','inventory-tools','coat-tools','shape-tools','ball-tools','line-tools','layout-tools'].map(id=>'visual-'+id)];
 for(const id of [...visualIds,...editorIds,...families])assert.ok(ids.has(id)||made.has(id),id);
 assert.ok(visualIds.length>40&&documentIds.length>30,'the lookups were found');
 // Every label is the catalog's, escaped: a label with markup characters stays text.
 const escaped=petEditorMarkup((key,values)=>key==='petEditor.back'?'<b>&"\'</b>':t(key,values));
 assert.ok(escaped.includes('&lt;b&gt;&amp;&quot;&#39;&lt;/b&gt;'));assert.ok(!/style=|<script/i.test(markup),'no inline style or script');
});
