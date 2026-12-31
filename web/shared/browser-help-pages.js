import {helpParagraphs} from './browser-help-find.js';
import {createBrowserI18n} from './browser-i18n.js';
// The port's own help pages (port addition), both games: each a Markdown file <folder>/<name>.md, named in the order of
// its game's book by <folder>/contents.json (loadBrowserHelpPages; Petz 5's folder is /content/help, Oddballz's
// /oddballz/content/help). Each becomes one more topic of the original help window (browser-help-viewer.js
// portPages), drawn with the styles of the converted help's own topics (browserHelpPortTopic). Every page is reread
// each time the help opens. The Markdown subset is also what Petz 5's About and Licence windows show
// (petz/browser-help-content.js).
export const HELP_PAGE_FILE=/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const NAME=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function helpExternalUrl(value){if(typeof value!=='string'||!/^https?:\/\//i.test(value))return false;try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
export async function readHelpText(path,fetchImpl){
 const response=await fetchImpl(path,{cache:'no-store'});
 if(!response.ok)throw Error(`HTTP ${response.status}`);
 return response.text();
}
// The port's help pages: contents.json is {"version": 1, "pages": [...]}, the names of the pages in the order of their
// Contents book; a name is lowercase letters and digits in words joined by single hyphens, its page <name>.md.
export function validateBrowserHelpPages(value){
 if(!value||value.version!==1||!Array.isArray(value.pages))throw TypeError('Help pages require version 1 and a pages array.');
 const names=new Set();
 for(const name of value.pages){if(typeof name!=='string'||!NAME.test(name)||names.has(name))throw TypeError('Help pages must have unique lowercase names such as breed-tool.');names.add(name);}
 return Object.freeze([...names]);
}
// [{name, source}]: each page of the game's folder, its text or the error that kept it from loading. A list that
// cannot be read is one page, named contents, whose topic says why.
export async function loadBrowserHelpPages(fetchImpl,folder,include=()=>true){
 let names;
 try{names=validateBrowserHelpPages(JSON.parse(await readHelpText(`${folder}/contents.json`,fetchImpl)));}
 catch(error){return [{name:'contents',source:error}];}
 return Promise.all(names.filter(include).map(async name=>({name,source:await readHelpText(`${folder}/${name}.md`,fetchImpl).catch(error=>error)})));
}

// Deliberately small Markdown subset: headings, paragraphs, flat lists, fenced
// code, bold, emphasis, inline code and links to HTTP/HTTPS addresses. HTML is
// always literal text; a link to another page shows its text only.
function inlines(text){
 const out=[],pattern=/(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s)]+\))/g;let at=0;
 for(const match of text.matchAll(pattern)){
  if(match.index>at)out.push({t:'text',text:text.slice(at,match.index)});
  const token=match[0];
  if(token[0]==='`')out.push({t:'code',text:token.slice(1,-1)});
  else if(token.startsWith('**'))out.push({t:'strong',text:token.slice(2,-2)});
  else if(token[0]==='*')out.push({t:'em',text:token.slice(1,-1)});
  else{const [,label,url]=/^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);out.push(helpExternalUrl(url)?{t:'link',text:label,url}:{t:'text',text:HELP_PAGE_FILE.test(url)?label:token});}
  at=match.index+token.length;
 }
 if(at<text.length)out.push({t:'text',text:text.slice(at)});
 return out;
}
// Optional front matter: a first line "---", "key: value" lines, then "---".
// Only title is read (the About window's caption); it is never shown as text.
export function helpFrontMatter(source){
 const lines=String(source).replace(/\r\n?/g,'\n').split('\n');if(lines[0]?.trim()!=='---')return{title:null,body:lines};
 const end=lines.findIndex((l,i)=>i>0&&l.trim()==='---');if(end<0)return{title:null,body:lines};
 const title=lines.slice(1,end).map(l=>/^title\s*:(.*)$/i.exec(l)?.[1].trim()).find(t=>t!==undefined);
 return{title:title||null,body:lines.slice(end+1)};
}
export function helpBlocks(source){
 const lines=helpFrontMatter(source).body,out=[];let paragraph=[],number=0;
 const flush=()=>{if(paragraph.length){out.push({type:'paragraph',inlines:inlines(paragraph.join(' '))});paragraph=[];}};
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^```/.test(line)){flush();number=0;const code=[];while(++i<lines.length&&!/^```/.test(lines[i]))code.push(lines[i]);out.push({type:'code',text:code.join('\n')});continue;}
  if(!line.trim()){flush();number=0;continue;}
  const heading=/^(#{1,6})\s+(.+)$/.exec(line),entry=/^\s*(?:([-*])|\d+\.)\s+(.+)$/.exec(line);
  if(heading){flush();number=0;out.push({type:'heading',level:heading[1].length,inlines:inlines(heading[2])});}
  else if(entry){flush();const ordered=!entry[1];number=ordered?(out.at(-1)?.type==='item'&&out.at(-1).ordered?number+1:1):0;out.push({type:'item',ordered,number,inlines:inlines(entry[2])});}
  else{number=0;paragraph.push(line.trim());}
 }
 flush();return out;
}
const plain=list=>list.map(x=>x.text).join('');
// The page's first top-level heading is its title.
function titled(source){const all=helpBlocks(source),at=all.findIndex(b=>b.type==='heading'&&b.level===1);return at<0?{title:null,rest:all}:{title:plain(all[at].inlines),rest:all.filter((_,i)=>i!==at)};}

// The styles of the converted topics, each taken from the first paragraph of its kind in the file: the title band
// (the default topic's non-scrolling region), body text and the empty paragraphs between blocks (the default topic's
// first text paragraph), a heading (a body paragraph that starts in the title band's font, as "Putting Your Petz
// Away" in Petz Door), a numbered step ("1.", then a tab), a bullet row (the bullet picture, then a tab) and a note
// (a paragraph that starts with "Note:", in the note colour). A kind the file does not have (null) is drawn as text.
// band: the title stands in the title band, as the topics' own titles do (Petz5.hlp).
export function browserHelpStyles(help){
 const lead=runs=>runs.find(r=>r.t==='text'),model=help.topics[help.defaultTopic];
 const title=model.nonScroll.find(p=>lead(p.runs))??helpParagraphs(model.body).find(p=>lead(p.runs)),text=helpParagraphs(model.body).find(p=>lead(p.runs))??title;
 const all=help.topics.flatMap(t=>helpParagraphs(t.body)),first=test=>all.find(p=>p.runs.length&&test(p.runs))??null;
 return{title,text,band:model.nonScroll.includes(title),
  heading:first(runs=>lead(runs)?.font===lead(title.runs).font),
  step:first(([number,tab])=>number.t==='text'&&/^\d+\.$/.test(number.text)&&tab?.t==='tab'),
  bullet:first(([picture,...more])=>picture.t==='image'&&more.some(r=>r.t==='tab')),
  note:first(runs=>/^Note:/.test(lead(runs)?.text??''))};
}
// Help: a page as one more topic of the converted help file, drawn with the styles of the file's own topics
// (browserHelpStyles, or the styles a game names: oddballz/help.js) and laid out as those topics are: the title in the
// title band (in the text, before it, where the game's topics have no band), then an empty paragraph before the
// text and after each paragraph, heading, list and note, none between the rows of a list. A heading ("## Keeping a
// Copy of Your Petz") is drawn as the topics' headings, a numbered list as their numbered steps, a bulleted list as
// their bullet rows (each row's mark is what comes before the model row's tab: none for a row without a tab) and a
// paragraph that starts with "Note:" as their notes. Bold and italic text take the body font's bold and italic forms,
// and a link to a web address is a JumpHtml link, as the default topic's www.petz.com link is. name: the page's name,
// by which a window's Help button opens it, and the title of a page without one. A page that could not be read is one
// paragraph, the page catalog's helpPage.loadError with the reason as given (the English catalog's without i18n).
export function browserHelpPortTopic(source,help,name,style=browserHelpStyles(help),i18n=createBrowserI18n()){
 const fonts=help.fonts,font=p=>p.runs.find(r=>r.t==='text')?.font??0,body=font(style.text);
 const metrics=p=>({align:p.align,spaceAbove:p.spaceAbove,spaceBelow:p.spaceBelow,leftIndent:p.leftIndent,rightIndent:p.rightIndent,firstIndent:p.firstIndent,tabs:[...p.tabs]});
 const variant=change=>{const want={...fonts[body],...change};let i=fonts.findIndex(f=>Object.keys(want).every(k=>f[k]===want[k]));if(i<0){i=fonts.length;fonts.push(want);}return i;};
 const fontOf={text:body,code:body,strong:variant({bold:true}),em:variant({italic:true})},link=variant({underline:true,color:'#0000ff'});
 // base: the one font of a heading's or a note's text.
 const runs=(list,base=null)=>list.map(x=>x.t==='link'?{t:'link',kind:'macro',topic:null,macro:`JumpHtml(\`${x.url}')`,runs:[{t:'text',text:x.text,font:link}],anchor:null}:{t:'text',text:x.text,font:base??fontOf[x.t]});
 const paragraph=(p,list)=>({...metrics(p),runs:list}),blank=()=>paragraph(style.text,[]);
 let {title,rest}=typeof source==='string'?titled(source):{title:null,rest:[{type:'paragraph',inlines:[{t:'text',text:i18n.t('helpPage.loadError',{error:source?.message??source})}]}]};
 title??=name;
 const out=[blank()];
 rest.forEach((b,at)=>{
  if(b.type==='heading')out.push(style.heading?paragraph(style.heading,runs(b.inlines,font(style.heading))):paragraph(style.text,runs(b.inlines)));
  else if(b.type==='code')out.push(paragraph(style.text,[{t:'text',text:b.text,font:body}]));
  else if(b.type==='item'){
   // A step: its number in the steps' font, then a tab. A bullet row: the topics' own bullet picture and tab.
   const model=b.ordered?style.step:style.bullet;
   const mark=!model?[{t:'text',text:b.ordered?`${b.number}.`:'•',font:body},{t:'tab'}]:b.ordered?[{t:'text',text:`${b.number}.`,font:font(model)},{t:'tab'}]:model.runs.slice(0,model.runs.findIndex(r=>r.t==='tab')+1).map(r=>({...r}));
   out.push(paragraph(model??style.text,[...mark,...runs(b.inlines)]));
  }
  else if(style.note&&/^Note:/.test(plain(b.inlines)))out.push(paragraph(style.note,runs(b.inlines,font(style.note))));
  else out.push(paragraph(style.text,runs(b.inlines)));
  const next=rest[at+1];if(!(b.type==='item'&&next?.type==='item'&&next.ordered===b.ordered))out.push(blank());
 });
 const head=paragraph(style.title,[{t:'text',text:title,font:font(style.title)}]);
 return {name,title,offset:null,prev:null,next:null,nonScroll:style.band?[head]:[],body:style.band?out:[head,...out]};
}
