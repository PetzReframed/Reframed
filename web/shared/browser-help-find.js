// The Help Topics dialog's Find tab (browser-help-viewer.js): WinHelp 4's
// full-text search. WinHelp builds a word list (.fts) the first time Find is
// used ("Creating Word List"); the viewer builds this one from the converted
// topics when the tab first opens, and again for a reread port topic. It
// searches with WinHelp 4's default options, shown in the tab's status line
// "All words, Begin, Auto, Pause": topics containing all the typed words, each
// matching the words that begin with it, searched as the text changes. Words
// are runs of letters and digits (with inner apostrophes), case-folded; the
// tokenizing of WinHelp's own word list is not compared. Untitled topics (the
// RoboHelp embedded windows) are left out. A table row's cells are read in their place.
const WORD=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
export const helpFindWords=text=>String(text).toLowerCase().match(WORD)??[];
// The paragraphs of a topic's region, a table row's cells' paragraphs in their place (a converted help's {row}:
// server/shared/help_resources.py).
export const helpParagraphs=list=>list.flatMap(p=>p.row?p.row.cells.flat():[p]);
const cached=new WeakMap();
function topicWords(topic){
 if(cached.has(topic))return cached.get(topic);
 const parts=[topic.title],add=runs=>{for(const r of runs){if(r.t==='text')parts.push(r.text);else if(r.t==='link')add(r.runs);else if(r.t==='break'||r.t==='tab')parts.push(' ');}};
 for(const p of helpParagraphs([...topic.nonScroll,...topic.body])){add(p.runs);parts.push(' ');}
 const words=new Set(helpFindWords(parts.join('')));cached.set(topic,words);return words;
}
// The word list: every word (sorted) with the titled topics that contain it.
export function buildHelpWordList(help){
 const byWord=new Map(),titled=[];
 help.topics.forEach((topic,index)=>{
  if(!topic?.title)return;titled.push(index);
  for(const word of topicWords(topic)){let list=byWord.get(word);if(!list)byWord.set(word,list=[]);list.push(index);}
 });
 const words=[...byWord.keys()].sort();
 return {words,topics:words.map(w=>byWord.get(w)),titled,sources:help.topics.slice()};
}
// Whether the list still matches the help's topics (a reread port topic is a new object).
export const helpWordListCurrent=(list,help)=>list.sources.length===help.topics.length&&list.sources.every((t,i)=>t===help.topics[i]);
// The words beginning with a prefix: a range of the sorted list.
function range(words,prefix){
 let lo=0,hi=words.length;while(lo<hi){const mid=(lo+hi)>>1;if(words[mid]<prefix)lo=mid+1;else hi=mid;}
 let end=lo;while(end<words.length&&words[end].startsWith(prefix))end++;
 return [lo,end];
}
// A search: `matching` are the word-list indices shown under "2 Select some
// matching words" (all words while nothing is typed, else those beginning with
// the last typed word); `chosen`, when given, narrows them. `topics` are the
// found topic indices sorted by title.
export function findHelpTopics(list,help,text,chosen=null){
 const typed=helpFindWords(text);let matching,found;
 const union=indices=>{const s=new Set();for(const i of indices)for(const t of list.topics[i])s.add(t);return s;};
 if(!typed.length){
  matching=list.words.map((_,i)=>i);
  found=chosen?.size?union(chosen):new Set(list.titled);
 }else{
  for(const [n,word] of typed.entries()){
   const [lo,hi]=range(list.words,word),indices=[];for(let i=lo;i<hi;i++)indices.push(i);
   const last=n===typed.length-1;if(last)matching=indices;
   const narrowed=last&&chosen?.size?indices.filter(i=>chosen.has(i)):indices,topics=union(narrowed);
   found=found?new Set([...found].filter(t=>topics.has(t))):topics;
  }
 }
 const topics=[...found].sort((a,b)=>help.topics[a].title.localeCompare(help.topics[b].title,'en',{sensitivity:'base'})||a-b);
 return {matching,topics};
}
