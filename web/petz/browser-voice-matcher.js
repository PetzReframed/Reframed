// Port addition for the off-by-default voice commands: maps a speech
// transcript to the word ids Petz 4's recognizer reported (base-list indices of
// the original vocabulary, 1000 + i for adopted pet names). Pure and
// project-owned: normalized text, the sounds of each word and a weighted edit
// distance over those sounds, in which near sounds (vowels, voiced and
// voiceless pairs) cost less than unrelated ones, so "seat", "set" and "sat"
// are near "sit" while "stay" is not. A word's sounds come from the CMU
// Pronouncing Dictionary when it is installed (parseVoiceDictionary; built by
// tools/petz/fetch_voice_engine.py), otherwise from rough English letter-to-sound
// rules written for this project, which also cover words and names the
// dictionary lacks. A name scores the better of the two, so it never matches
// worse than with the rules alone. A rejection threshold and a margin between
// rival concepts keep chatter out. Deployment-editable aliases
// (web/content/voice-aliases.json) rewrite heard words before matching, as a
// last resort. Words are taken left to right,
// longest phrase first, and each spoken word is used once. Speech that matches
// no word at all is Petz 4's unknown firm word: id -2 (generalSound, 4b6750),
// so pets react to the sound. An empty transcript gives no id; loud audio
// without words reaches the pets as the separate level-based sound event.
const NUMBERS=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
export function normalizeVoiceText(text){
 return String(text??'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/['’]/g,'')
  .replace(/\d+/g,n=>Number(n)<=20?` ${NUMBERS[Number(n)]} `:` ${n} `).replace(/[^a-z0-9]+/g,' ').trim();
}
// Sounds: consonants P B T D K G F V 0 (th) S Z X (sh) C (ch) J H M N q (ng)
// L R W Y; vowels i (ee) I (ih) e (ay) E (eh) a (ae) A (ah) O (aw) o (oh)
// u (oo) U (uh) 3 (er) 1 (eye) 2 (ow) 4 (oy). Only from the dictionary: 8 (the
// "th" of "this"), 7 (zh), 5 (the "oo" of "book") and @ (unstressed "uh").
const VOWELS='iIeEaAOouU3124@5',isVowel=s=>!!s&&VOWELS.includes(s),isLetterVowel=c=>!!c&&'AEIOU'.includes(c);
const CLUSTERS={EE:'i',EA:'i',EI:'e',EY:'e',AI:'e',AY:'e',OA:'o',OE:'o',OO:'u',OU:'2',OI:'4',OY:'4',AU:'O',AW:'O',EW:'u',UE:'u',UI:'u',IE:'i',OW:'o',IA:'i',IO:'i',EO:'i',UA:'u',UY:'1'};
const LONG={A:'e',E:'i',I:'1',O:'o',U:'u'},SHORT={A:'a',E:'E',I:'I',O:'A',U:'U'};
export function voicePhonemes(word){
 let w=String(word).toUpperCase().replace(/[^A-Z]/g,'');if(!w)return '';
 const silent=/^(KN|GN|PN|WR)/.test(w);if(silent)w=w.slice(1);if(w[0]==='X')w='Z'+w.slice(1);
 const out=[],n=w.length,at=(i,s)=>w.startsWith(s,i),push=s=>{if(out[out.length-1]!==s||isVowel(s))out.push(s);};
 for(let i=0;i<n;){
  const c=w[i],next=w[i+1]??'',rest=w.slice(i);
  if(isLetterVowel(c)||c==='Y'&&i>0&&!isLetterVowel(next)){
   if(c==='E'&&i===n-1&&n>2&&out.length&&!isVowel(out[out.length-1])){i++;continue;}// silent final e
   if(c==='E'&&i===n-2&&next==='S'&&n>3&&!isVowel(out[out.length-1]??'')&&!'SZXCJ'.includes(out[out.length-1]??'')){i++;continue;}// "-es" after most consonants
   if(c==='Y'){push(i===n-1&&!/[AEIOU]/.test(w.slice(0,i))?'1':'i');i++;continue;}
   if(at(i,'IGH')||at(i,'EYE')){push('1');i+=3;continue;}
   if(at(i,'EAD')){push('E');i+=2;continue;}// dead, head, bread
   if(c==='A'&&next==='L'&&(w[i+2]==='L'||w[i+2]==='K'||w[i+2]==='T'&&i+3===n)){push('O');i++;continue;}// ball, talk, salt
   if(c==='O'&&next==='L'&&'DTK'.includes(w[i+2]??'-')){push('o');i++;continue;}// hold, bolt, folk
   if(c==='O'&&next==='W'&&w[i+2]==='N'&&i>0&&'DTCGLR'.includes(w[i-1])&&!/(GR|BL|FL)$/.test(w.slice(0,i))){push('2');i+=2;continue;}// down, brown (not grown)
   if(c==='O'&&next==='W'&&i+2===n&&n===3&&!silent&&'NHCWV'.includes(w[0])){push('2');i+=2;continue;}// now, how
   const pair=c+next;
   if(CLUSTERS[pair]&&!(pair==='IE'&&i+2===n&&n<=3)&&!(pair==='EY'&&i+2===n&&n>3)){
    let s=CLUSTERS[pair];i+=2;
    while(isLetterVowel(w[i]??''))i++;
    if(w[i]==='R'&&!isLetterVowel(w[i+1]??'')){s=s==='i'||s==='e'?s:'O';push(s);push('R');i++;continue;}
    push(s);continue;
   }
   if(pair==='IE'){push('1');i+=2;continue;}// pie, lie
   if(pair==='EY'){push('i');i+=2;continue;}// hockey
   // r-coloured vowels
   if(next==='R'&&!isLetterVowel(w[i+2]??'')&&w[i+2]!=='R'){push(c==='A'?'A':c==='O'?'O':'3');if(c==='A'||c==='O')push('R');i+=2;continue;}
   // vowel at the end of the word, or before one consonant and a final silent e
   let s;
   if(i===n-1)s=c==='A'?'A':c==='I'?(n<=2?'1':'i'):c==='E'?'i':LONG[c];
   else if(!isLetterVowel(next)&&next!=='Y'&&w[i+2]==='E'&&i+3===n&&next!=='W')s=c==='E'&&next==='R'&&/(TH|WH)$/.test(w.slice(0,i))?'e':LONG[c];// there, where
   else s=SHORT[c];
   push(s);i++;continue;
  }
  if(at(i,'TCH')){push('C');i+=3;continue;}
  if(at(i,'DGE')){push('J');i+=2;continue;}
  if(/^[ST]I[OA]/.test(rest)&&i>0){push('X');i+=1;continue;}
  switch(w.slice(i,i+2)){
   case 'CH':push('C');i+=2;continue;
   case 'SH':push('X');i+=2;continue;
   case 'TH':push('0');i+=2;continue;
   case 'PH':push('F');i+=2;continue;
   case 'WH':push('W');i+=2;continue;
   case 'CK':push('K');i+=2;continue;
   case 'QU':push('K');push('W');i+=2;continue;
   case 'NG':push('q');i+=2;if(isLetterVowel(w[i]??'')&&i<n-1)push('G');continue;
   case 'GH':if(i===0)push('G');i+=2;continue;
   case 'MB':push('M');i+=2;if(i<n&&isLetterVowel(w[i]))push('B');continue;
  }
  switch(c){
   case 'C':push('EIY'.includes(next)&&next?'S':'K');break;
   case 'G':push('EIY'.includes(next)&&next&&i>0?'J':'G');break;
   case 'X':push('K');push('S');break;
   case 'Q':push('K');break;
   case 'H':if(isLetterVowel(next))push('H');break;
   case 'W':if(isLetterVowel(next)||next==='H')push('W');break;
   case 'Y':push('Y');break;
   default:push(c);
  }
  i++;
 }
 return out.join('');
}
// Substitution costs between sounds (0..1).
const NEAR=new Map();
const near=(cost,...groups)=>{for(const g of groups)for(const a of g)for(const b of g)if(a!==b)NEAR.set(a+b,Math.min(cost,NEAR.get(a+b)??1));};
near(0.35,'iI','IE','Ee','ei','Ea','aA','AO','Oo','ou','uU','UA','3U','3E','1a','2A','2o','4O');
near(0.4,'PB','TD','KG','FV','SZ','XC','CJ','Nq');
near(0.5,'0S','0F','XS','MN','0T','0D','ZJ');
near(0.6,'LR','BV','PF','iY','uW','WV');
near(0.75,'PTK','BDG');
near(0.25,...[...VOWELS].map(v=>'@'+v));near(0.3,'80','5u','5U');near(0.4,'7X','7Z','7J');near(0.5,'8D','8Z');
const substitution=(a,b)=>a===b?0:NEAR.get(a+b)??(isVowel(a)&&isVowel(b)?0.4:1);
const gap=s=>s==='@'?0.4:isVowel(s)?0.6:s==='H'?0.4:1;
// bound: give up (Infinity) once every alignment costs more.
export function voiceSoundDistance(a,b,bound=Infinity){
 const row=new Float64Array(b.length+1);for(let j=1;j<=b.length;j++)row[j]=row[j-1]+gap(b[j-1]);
 for(let i=1;i<=a.length;i++){let previous=row[0],least=row[0]+=gap(a[i-1]);for(let j=1;j<=b.length;j++){const saved=row[j];row[j]=Math.min(row[j]+gap(a[i-1]),row[j-1]+gap(b[j-1]),previous+substitution(a[i-1],b[j-1]));previous=saved;if(row[j]<least)least=row[j];}if(least>bound)return Infinity;}
 return row[b.length];
}
export function voiceEditDistance(a,b){
 const row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){let previous=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const saved=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,previous+(a[i-1]===b[j-1]?0:1));previous=saved;}}
 return row[b.length];
}
const similarity=(a,b)=>a===b?1:!a.length||!b.length?0:1-voiceEditDistance(a,b)/Math.max(a.length,b.length);
const soundSimilarity=(a,b)=>a===b?1:!a.length||!b.length?0:Math.max(0,1-voiceSoundDistance(a,b)/Math.max(a.length,b.length));
// The compact dictionary table (resources/petz/voice/dictionary): one word per line,
// sorted, as "<letters shared with the previous word, 0-9><rest of the
// word> <sounds>", the sounds in the alphabet above. Returns a Map.
export function parseVoiceDictionary(text){
 const out=new Map();let previous='';
 for(const line of String(text).split('\n')){const space=line.indexOf(' ');if(space<2)continue;const word=previous.slice(0,line.charCodeAt(0)-48)+line.slice(1,space);out.set(word,line.slice(space+1));previous=word;}
 return out;
}
// A word's sounds: from the dictionary; else, for a word made of two dictionary
// words of three or more letters ("noodlebug"), theirs, the longest first part
// first; else the letter-to-sound rules.
export function voiceWordSounds(word,dictionary=null){
 const known=dictionary?.get(word);if(known!==undefined||!dictionary)return known??voicePhonemes(word);
 for(let k=word.length-3;k>=3;k--){const first=dictionary.get(word.slice(0,k)),second=first===undefined?undefined:dictionary.get(word.slice(k));if(second!==undefined)return first+second;}
 return voicePhonemes(word);
}
const soundsWith=dictionary=>word=>voiceWordSounds(word,dictionary);
const phrase=(text,sounds=voicePhonemes)=>{const words=normalizeVoiceText(text).split(' ').filter(Boolean);return{words,letters:words.join(''),sounds:words.map(sounds).join(''),rules:words.map(voicePhonemes).join('')};};
const scoreOf=(a,b,letterWeight,rules=false)=>a.letters===b.letters?1:letterWeight*similarity(a.letters,b.letters)+(1-letterWeight)*Math.max(soundSimilarity(a.sounds,b.sounds),rules?soundSimilarity(a.rules,b.rules):0);
// Score of a spoken window against a vocabulary entry, 0..1.
export function voiceMatchScore(spoken,entry,letterWeight=BROWSER_VOICE_MATCH_DEFAULTS.letterWeight,dictionary=null){const sounds=soundsWith(dictionary);return scoreOf(phrase(spoken,sounds),typeof entry==='string'?phrase(entry,sounds):entry,letterWeight);}
// Everyday words that are near some command ("is"/"eyes", "he"/"hi") but far
// more often just chatter: they count only when spoken exactly.
const COMMON=new Set('a an and are as at be but by can could did do does for from go got had has have he her him his how i if in is it its me my not now of on or our out she so than that the them then there they this to too up us was we were what when which who why will with would you your'.split(' '));
export const BROWSER_VOICE_UNKNOWN_WORD=-2;
export const BROWSER_VOICE_MATCH_DEFAULTS=Object.freeze({wordThreshold:0.79,nameThreshold:0.75,margin:0.04,spanPenalty:0.08,letterWeight:0.2,maximumWords:4,unknownWord:BROWSER_VOICE_UNKNOWN_WORD,practiceThreshold:0.7});
// web/content/voice-aliases.json: {"version":1,"aliases":{"seat":"sit",...}}.
export function validateBrowserVoiceAliases(value){
 if(!value||value.version!==1||!value.aliases||typeof value.aliases!=='object'||Array.isArray(value.aliases))throw TypeError('Voice aliases require version 1 and an aliases object.');
 for(const [from,to] of Object.entries(value.aliases))if(!normalizeVoiceText(from)||typeof to!=='string'||!normalizeVoiceText(to))throw TypeError(`Voice alias "${from}": both sides must be words.`);
 return Object.freeze({...value.aliases});
}
// aliases: {spoken text: replacement text}, e.g. {"seat":"sit","where is":"wheres"}:
// deployment-editable rewrites (web/content/voice-aliases.json) applied to the
// normalized transcript, longest first, before matching. dictionary: the Map
// from parseVoiceDictionary, or null for the letter-to-sound rules alone.
export function createBrowserVoiceMatcher({words=[],names=[],aliases={},dictionary=null}={},options={}){
 const {wordThreshold,nameThreshold,margin,spanPenalty,letterWeight,maximumWords,unknownWord,practiceThreshold}={...BROWSER_VOICE_MATCH_DEFAULTS,...options};
 const entries=[],rewrites=new Map(),sounds=soundsWith(dictionary);
 for(const w of words){if(!Number.isInteger(w?.id))throw TypeError('Voice words need integer ids.');const p=phrase(w.text,sounds);if(p.words.length)entries.push({...p,id:w.id,text:w.text,kind:'word',group:w.concept??w.id});}
 for(const n of names){if(!Number.isInteger(n?.id))throw TypeError('Voice names need integer ids.');for(const spelling of [n.text,...(n.soundsLike??[])]){const p=phrase(spelling,sounds);if(p.words.length)entries.push({...p,id:n.id,text:n.text,kind:'name',group:'name'+n.id});}}
 for(const [from,to] of Object.entries(aliases??{})){const key=normalizeVoiceText(from);if(key&&typeof to==='string')rewrites.set(key,normalizeVoiceText(to).split(' ').filter(Boolean));}
 const longest=Math.max(1,...entries.map(e=>e.words.length))+1,longestAlias=Math.max(0,...[...rewrites.keys()].map(k=>k.split(' ').length));
 function rewrite(spoken){
  if(!rewrites.size)return spoken;const out=[];
  for(let i=0;i<spoken.length;){let span=Math.min(longestAlias,spoken.length-i);for(;span>=1;span--){const to=rewrites.get(spoken.slice(i,i+span).join(' '));if(to){out.push(...to);break;}}if(span>=1)i+=span;else out.push(spoken[i++]);}
  return out;
 }
 function match(transcript){
  const spoken=rewrite(normalizeVoiceText(transcript).split(' ').filter(Boolean)),found=[];
  for(let i=0;i<spoken.length&&found.length<maximumWords;){
   let best=null,rival=0;
   for(let span=Math.min(longest,spoken.length-i);span>=1;span--){
    const slice=spoken.slice(i,i+span),a={letters:slice.join(''),sounds:slice.map(sounds).join(''),rules:slice.map(voicePhonemes).join('')},common=span===1&&COMMON.has(slice[0]);
    for(const e of entries){
     if(Math.abs(e.words.length-span)>1)continue;
     const score=scoreOf(a,e,letterWeight,e.kind==='name'),threshold=(e.kind==='name'?nameThreshold:wordThreshold)+(e.words.length===span?0:spanPenalty);
     if(score<1&&(common||score<threshold))continue;
     // Longer windows win ties; exact text beats a sound-alike match.
     if(!best||score>best.score+1e-9||Math.abs(score-best.score)<1e-9&&span>best.span){if(best&&best.group!==e.group)rival=Math.max(rival,best.score);best={id:e.id,text:e.text,kind:e.kind,heard:slice.join(' '),score,span,group:e.group};}
     else if(e.group!==best.group)rival=Math.max(rival,score);
    }
   }
   // Two different words about equally near: too unsure to act on either.
   if(best&&best.score<1&&best.score-rival<margin){i+=best.span;continue;}
   if(best){const {group,...kept}=best;found.push(kept);i+=best.span;}else i++;
  }
  if(!found.length&&spoken.length&&unknownWord!==null)return{ids:[unknownWord],matches:[{id:unknownWord,text:'(general sound)',kind:'unknown',heard:spoken.join(' '),score:0,span:spoken.length}]};
  return{ids:found.map(f=>f.id),matches:found};
 }
 // Practice (Petz 4 dialog 242, 411770) only asks whether the target word was
 // said: the nearest window of the heard words to the target, with no rival
 // words, so "dead" or "dab" heard for "dad" counts as "dad". Returns
 // {heard,score}, or null below practiceThreshold.
 function practice(transcript,target){
  const spoken=rewrite(normalizeVoiceText(transcript).split(' ').filter(Boolean)),t=phrase(target,sounds);if(!t.words.length)return null;let best=null;
  for(let i=0;i<spoken.length;i++)for(let span=Math.max(1,t.words.length-1);span<=t.words.length+1&&i+span<=spoken.length;span++){
   const slice=spoken.slice(i,i+span),score=scoreOf({letters:slice.join(''),sounds:slice.map(sounds).join(''),rules:slice.map(voicePhonemes).join('')},t,letterWeight,true);
   if(score>=practiceThreshold&&(!best||score>best.score))best={heard:slice.join(' '),score};
  }
  return best;
 }
 return Object.freeze({match,practice,entries:entries.length,aliases:rewrites.size});
}
