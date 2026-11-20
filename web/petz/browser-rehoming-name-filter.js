// Port addition (rehoming, browser-rehoming.js): the name check of shared pets, in this browser. A pet keeps its
// name when another player adopts it, so the server (server/petz/name_filter.py) refuses a shared pet whose name contains
// a blocked word. This is the same check, step for step, on the same rules: the page asks the server for them
// (/api/rehoming/name-rules, the built-in lists with the deployment's own words) when a player may share a pet,
// so the Return dialog can say before any upload that a name cannot be shared. It is a convenience: the server
// decides, and while the rules are not here (check off, no answer, an answer that is not rules) nothing is blocked.
// How a name is read (server/petz/name_filter.py has the full account): letters are A-Z in either case, accented letters
// as their base letter (bytes 0x80-0x9f as Windows-1252), and look-alike digits and symbols as the letter they
// stand for, each reading tried when there are two; everything else separates words. An "anywhere" word is blocked
// wherever it appears inside one word, with any letter repeated; a "word" entry only as a whole word (also with
// -s or -es, a letter typed three or more times for one, a look-alike symbol ending the word), and any run of
// neighbouring words that is exactly a blocked word is blocked too ("s h i t", "fu ck"); an "allowed" word (also
// with -s) protects what it contains. A name longer than maxLength is blocked unread. Every step is a lookup or a
// comparison of letter runs over at most 128 letters; no regular expression reads a name.
// The word lists are offensive by nature: they are never shown and never logged.
const runs=text=>{const out=[];for(let i=0;i<text.length;i++){const last=out[out.length-1];if(last&&last[0]===text[i])last[1]++;else out.push([text[i],1,i]);}return out;};
const invalid=()=>{throw Error('Invalid name rules');};
export function createRehomingNameFilter(rules){
 const words=key=>{const rows=rules?.[key];if(!Array.isArray(rows)||rows.some(w=>typeof w!=='string'||!/^[a-z]{2,32}$/.test(w)))invalid();return rows;};
 const table=key=>{const rows=rules?.[key];if(rows===null||typeof rows!=='object'||Array.isArray(rows))invalid();const map=new Map(Object.entries(rows));for(const [from,to] of map)if(Array.from(from).length!==1||typeof to!=='string'||!/^[a-z]{1,2}$/.test(to))invalid();return map;};
 const maxLength=rules?.maxLength,cp1252=typeof rules?.cp1252==='string'?Array.from(rules.cp1252):[],letterMap=table('letters'),symbolMap=table('symbols');
 if(!Number.isInteger(maxLength)||maxLength<1||maxLength>255||cp1252.length!==32||!symbolMap.size)invalid();
 const variants=Math.max(...[...symbolMap.values()].map(v=>v.length)),allowed=new Set(),whole=new Map(),anywhere=new Map(),starts=new Set();let longest=0,repeat=3;
 for(const word of words('allowed'))for(const ending of ['','s']){allowed.add(word+ending);longest=Math.max(longest,word.length+ending.length);}
 // Whole words by their letters without repeats, each with the repeats it needs; strong (an "anywhere" word) accepts any
 // longer repeat. starts: every beginning of those keys and of the allowed words' keys.
 const add=(word,strong)=>{const r=runs(word),key=r.map(x=>x[0]).join('');for(let n=1;n<=key.length;n++)starts.add(key.slice(0,n));for(const x of r)repeat=Math.max(repeat,x[1]);if(strong!==null){if(!whole.has(key))whole.set(key,[]);whole.get(key).push([r.map(x=>x[1]),strong]);}};
 for(const word of words('anywhere')){if(!anywhere.has(word[0]))anywhere.set(word[0],[]);anywhere.get(word[0]).push(runs(word));add(word,true);}
 for(const word of words('word'))for(const ending of ['','s','es'])add(word+ending,false);
 for(const word of allowed)add(word,null);
 // A letter repeated this often reads the same however much longer the repeat is.
 repeat+=1;
 // The letters of a name, whether a separator stands before each, whether each is a look-alike symbol, and whether any symbol has another reading.
 function read(characters,variant){
  const letters=[],gap=[],mapped=[];let pending=true,more=false;
  for(let character of characters){
   let code=character.codePointAt(0),out,symbol=false;if(code>=0x80&&code<=0x9f){character=cp1252[code-0x80];code=character.codePointAt(0);}
   if(code>=65&&code<=90)out=String.fromCharCode(code+32);else if(code>=97&&code<=122)out=character;else if(letterMap.has(character))out=letterMap.get(character);
   else if(symbolMap.has(character)){const choices=symbolMap.get(character);out=choices[Math.min(variant,choices.length-1)];symbol=true;more||=choices.length>1;}
   else{pending=true;continue;}
   for(const letter of out){letters.push(letter);gap.push(pending);mapped.push(symbol);pending=false;}
  }
  return{letters,gap,mapped,more};
 }
 function blockedReading({letters,gap,mapped}){
  const size=letters.length,text=letters.join(''),free=[],found=[];
  // Whole words and neighbouring words read together: every stretch from a word start to a word end, for as long as its
  // letters (repeats aside) still begin a listed word.
  for(let start=0;start<size;start++){
   if(start&&!gap[start]&&!mapped[start-1])continue;
   let key='',settled=false;const counts=[];
   for(let end=start+1;end<=size;end++){
    if(counts.length&&letters[end-1]===letters[end-2])counts[counts.length-1]++;
    else{key+=letters[end-1];if(!starts.has(key))break;counts.push(1);settled=false;}
    if((end<size&&!gap[end]&&!mapped[end])||settled)continue;
    settled=counts[counts.length-1]>=repeat;
    if(end-start<=longest&&allowed.has(text.slice(start,end)))free.push([start,end]);
    else if((whole.get(key)??[]).some(([needs,strong])=>needs.every((need,i)=>strong?counts[i]>=need:counts[i]===need||counts[i]>=Math.max(3,need))))found.push([start,end]);
   }
  }
  // "Anywhere" words inside one word.
  for(let start=0;start<size;){
   let end=start+1;while(end<size&&!gap[end])end++;
   const r=runs(text.slice(start,end));
   r.forEach((run,index)=>{for(const word of anywhere.get(run[0])??[]){
    if(word.length>r.length-index||!word.every(([letter,count],k)=>r[index+k][0]===letter&&r[index+k][1]>=count))continue;
    const last=r[index+word.length-1];found.push([start+run[2],start+last[2]+last[1]]);}});
   start=end;
  }
  return found.some(([start,end])=>!free.some(([low,high])=>low<=start&&end<=high));
 }
 function blocked(text){
  if(typeof text!=='string')throw TypeError('Expected a name');
  const characters=Array.from(text);if(characters.length>maxLength)return true;
  for(let variant=0;variant<variants;variant++){const reading=read(characters,variant);if(blockedReading(reading))return true;if(!reading.more)break;}
  return false;
 }
 return Object.freeze({blocked});
}
// The page's copy of the check: load() asks the server for the rules once (again after a failure), and never rejects;
// blocked(name) is false until they are here.
export function createBrowserRehomingNameCheck({enabled=false,fetch}){
 let filter=null,loading=null;
 const load=()=>loading??=(async()=>{if(!enabled)return;try{const response=await fetch('/api/rehoming/name-rules',{cache:'no-store'});if(response.ok)filter=createRehomingNameFilter(await response.json());}catch{}if(!filter)loading=null;})();
 return Object.freeze({load,blocked:name=>{try{return filter!==null&&typeof name==='string'&&filter.blocked(name);}catch{return false;}}});
}
