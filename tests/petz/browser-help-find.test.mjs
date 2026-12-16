import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {helpFindWords,buildHelpWordList,helpWordListCurrent,findHelpTopics} from '../../web/shared/browser-help-find.js';
const para=(...runs)=>({align:'left',spaceAbove:0,spaceBelow:0,leftIndent:0,rightIndent:0,firstIndent:0,tabs:[],runs});
const text=t=>({t:'text',text:t,font:0});
const topic=(title,...body)=>({title,offset:0,prev:null,next:null,nonScroll:[para(text(title))],body:body.map(b=>para(...(Array.isArray(b)?b:[text(b)])))});
const HELP={topics:[
 topic('Feeding Your Petz','Give your Catz food.','Dogz like treats.'),
 topic('Playing',[text('Toss a '),{t:'link',kind:'jump',topic:0,runs:[text('ball')],anchor:null},text(' or a toy.')],"Petz don't bite."),
 topic('Beach','A sunny scene with a ball.'),
 topic(''),// an untitled RoboHelp embedded-window topic
]};

test('words are case-folded runs of letters and digits with inner apostrophes',()=>{
 assert.deepEqual(helpFindWords("Petz 5's Dogz, don't-stop  Catz!"),['petz',"5's",'dogz',"don't",'stop','catz']);
 assert.deepEqual(helpFindWords('  '),[]);
});

test('the word list holds every word of every titled topic (title, both regions, link text), sorted',()=>{
 const list=buildHelpWordList(HELP);
 assert.deepEqual(list.titled,[0,1,2]);
 assert.ok(list.words.every((w,i)=>!i||list.words[i-1]<w));
 const at=w=>list.topics[list.words.indexOf(w)];
 assert.deepEqual(at('ball'),[1,2]);assert.deepEqual(at('feeding'),[0]);assert.deepEqual(at('petz'),[0,1]);assert.deepEqual(at("don't"),[1]);
 assert.equal(helpWordListCurrent(list,HELP),true);
 const reread={topics:[...HELP.topics.slice(0,3),topic('Port page','A ball.')]};
 assert.equal(helpWordListCurrent(list,reread),false);
 assert.deepEqual(buildHelpWordList(reread).topics[buildHelpWordList(reread).words.indexOf('ball')],[1,2,3]);
});

test('Find: all words and topics with nothing typed; words beginning with the typed text; all typed words; picked words narrow',()=>{
 const list=buildHelpWordList(HELP),word=w=>list.words.indexOf(w),title=r=>r.topics.map(t=>HELP.topics[t].title);
 const empty=findHelpTopics(list,HELP,'');
 assert.equal(empty.matching.length,list.words.length);assert.deepEqual(title(empty),['Beach','Feeding Your Petz','Playing']);
 assert.deepEqual(title(findHelpTopics(list,HELP,'',new Set([word('ball')]))),['Beach','Playing']);
 const t=findHelpTopics(list,HELP,'T');
 assert.deepEqual(t.matching.map(i=>list.words[i]),['toss','toy','treats']);
 assert.deepEqual(title(t),['Feeding Your Petz','Playing']);
 assert.deepEqual(title(findHelpTopics(list,HELP,'ball sun')),['Beach']);
 assert.deepEqual(title(findHelpTopics(list,HELP,'ball zebra')),[]);
 assert.deepEqual(title(findHelpTopics(list,HELP,'t',new Set([word('treats')]))),['Feeding Your Petz']);
 assert.deepEqual(title(findHelpTopics(list,HELP,'petz t',new Set([word('toy')]))),['Playing']);
});

// The converted original help (build/resources/petz/help/petz5-help.json from the installation's Petz5.hlp), when imported.
test('Find over the converted Petz5.hlp: every titled topic is listed, and a word finds the topics whose text has it',async t=>{
 const directory=process.env.PETZ_ASSETS_DIR;
 const file=directory?join(directory,'help','petz5-help.json'):new URL('../../build/resources/petz/help/petz5-help.json',import.meta.url);
 let source;
 try{source=await readFile(file,'utf8');}catch(error){
  if(directory||error.code!=='ENOENT')throw error;
  t.skip('help not imported');return;
 }
 const help=JSON.parse(source);
 const list=buildHelpWordList(help),all=findHelpTopics(list,help,'');
 assert.equal(all.topics.length,help.topics.filter(x=>x.title).length);
 const flat=x=>[x.title,...[...x.nonScroll,...x.body].flatMap(p=>p.runs).flatMap(function f(r){return r.t==='text'?[r.text]:r.t==='link'?r.runs.flatMap(f):[];})].join(' ').toLowerCase();
 const found=findHelpTopics(list,help,'catnip');
 assert.ok(found.topics.length>0);
 for(const i of found.topics)assert.ok(found.matching.some(m=>flat(help.topics[i]).includes(list.words[m])));
 assert.deepEqual(found.topics,help.topics.map((x,i)=>i).filter(i=>help.topics[i].title&&helpFindWords(flat(help.topics[i])).some(w=>w.startsWith('catnip'))).sort((a,b)=>help.topics[a].title.localeCompare(help.topics[b].title,'en',{sensitivity:'base'})||a-b));
});
