// Port addition for the off-by-default voice commands: maps a speech
// transcript to the word ids Petz 4's recognizer reported (base-list indices of
// the original vocabulary, 1000 + i for adopted pet names). Pure and
// project-owned: normalized text, a small Metaphone-style phonetic key (written
// for this project from the published rules) and edit distance, with a
// rejection threshold. Words are taken left to right, longest phrase first,
// and each spoken word is used once. Speech that matches no word at all is
// Petz 4's unknown firm word: id -2 (generalSound, 4b6750), so pets react to
// the sound. An empty transcript gives no id; loud audio without words reaches
// the pets as the separate level-based sound event.
const NUMBERS=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
export function normalizeVoiceText(text){
 return String(text??'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/['’]/g,'')
  .replace(/\d+/g,n=>Number(n)<=20?` ${NUMBERS[Number(n)]} `:` ${n} `).replace(/[^a-z0-9]+/g,' ').trim();
}
const vowel=c=>'AEIOU'.includes(c);
// Metaphone-style key: consonant skeleton with common English spellings folded.
export function voicePhoneticKey(word){
 let w=String(word).toUpperCase().replace(/[^A-Z]/g,'');if(!w)return '';
 if(/^(KN|GN|PN|AE|WR)/.test(w))w=w.slice(1);if(w[0]==='X')w='S'+w.slice(1);if(w.startsWith('WH'))w='W'+w.slice(2);
 let out='';
 for(let i=0;i<w.length;i++){
  const c=w[i],p=w[i-1]??'',n=w[i+1]??'',n2=w[i+2]??'';
  if(c===p&&c!=='C')continue;
  if(vowel(c)){if(i===0)out+='A';continue;}
  switch(c){
   // B folds into P (as D into T): recognizers often confuse the voiced pair.
   case 'B':if(!(p==='M'&&i===w.length-1))out+='P';break;
   case 'C':if(n==='I'&&n2==='A'||n==='H')out+='X';else if('IEY'.includes(n)&&n)out+='S';else if(!(p==='S'&&'IEY'.includes(n)&&n))out+='K';break;
   case 'D':out+=n==='G'&&'EIY'.includes(n2)&&n2?'J':'T';break;
   case 'G':if(n==='H'&&!(i+2>=w.length||vowel(n2)))break;if(n==='N'&&(i+2===w.length||w.slice(i+1)==='NED'))break;out+=('IEY'.includes(n)&&n&&p!=='G')?'J':'K';break;
   case 'H':if(vowel(n)&&!'CSPTG'.includes(p))out+='H';break;
   case 'K':if(p!=='C')out+='K';break;
   case 'P':out+=n==='H'?'F':'P';break;
   case 'Q':out+='K';break;
   case 'S':out+=(n==='H'||n==='I'&&'OA'.includes(n2)&&n2)?'X':'S';break;
   case 'T':if(n==='I'&&'OA'.includes(n2)&&n2)out+='X';else if(n==='H')out+='0';else if(!(n==='C'&&n2==='H'))out+='T';break;
   case 'V':out+='F';break;
   case 'W':case 'Y':if(vowel(n))out+=c;break;
   case 'X':out+='KS';break;
   case 'Z':out+='S';break;
   default:out+=c;
  }
 }
 return out;
}
export function voiceEditDistance(a,b){
 const row=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){let previous=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const saved=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,previous+(a[i-1]===b[j-1]?0:1));previous=saved;}}
 return row[b.length];
}
const similarity=(a,b)=>a===b?1:!a.length||!b.length?0:1-voiceEditDistance(a,b)/Math.max(a.length,b.length);
const phrase=text=>{const words=normalizeVoiceText(text).split(' ').filter(Boolean);return{words,letters:words.join(''),key:words.map(voicePhoneticKey).join('')};};
// Score of a spoken window against a vocabulary entry, 0..1.
export function voiceMatchScore(spoken,entry){
 const a=phrase(spoken),b=typeof entry==='string'?phrase(entry):entry;
 if(a.letters===b.letters)return 1;
 return 0.4*similarity(a.letters,b.letters)+0.6*similarity(a.key,b.key);
}
export const BROWSER_VOICE_UNKNOWN_WORD=-2;
export const BROWSER_VOICE_MATCH_DEFAULTS=Object.freeze({wordThreshold:0.82,nameThreshold:0.75,maximumWords:4,unknownWord:BROWSER_VOICE_UNKNOWN_WORD});
export function createBrowserVoiceMatcher({words=[],names=[]}={},options={}){
 const {wordThreshold,nameThreshold,maximumWords,unknownWord}={...BROWSER_VOICE_MATCH_DEFAULTS,...options};
 const entries=[];
 for(const w of words){if(!Number.isInteger(w?.id))throw TypeError('Voice words need integer ids.');const p=phrase(w.text);if(p.words.length)entries.push({...p,id:w.id,text:w.text,kind:'word'});}
 for(const n of names){if(!Number.isInteger(n?.id))throw TypeError('Voice names need integer ids.');for(const spelling of [n.text,...(n.soundsLike??[])]){const p=phrase(spelling);if(p.words.length)entries.push({...p,id:n.id,text:n.text,kind:'name'});}}
 const longest=Math.max(1,...entries.map(e=>e.words.length));
 function match(transcript){
  const spoken=normalizeVoiceText(transcript).split(' ').filter(Boolean),found=[];
  for(let i=0;i<spoken.length&&found.length<maximumWords;){
   let best=null;
   for(let span=Math.min(longest,spoken.length-i);span>=1;span--){
    const window=spoken.slice(i,i+span).join(' '),letters=window.replace(/ /g,''),key=spoken.slice(i,i+span).map(voicePhoneticKey).join('');
    for(const e of entries){
     if(Math.abs(e.words.length-span)>1)continue;
     const score=e.letters===letters?1:0.4*similarity(letters,e.letters)+0.6*similarity(key,e.key);
     const threshold=e.kind==='name'?nameThreshold:wordThreshold;
     // Longer windows win ties; exact text beats a phonetic match.
     if(score>=threshold&&(!best||score>best.score+1e-9||Math.abs(score-best.score)<1e-9&&span>best.span))best={id:e.id,text:e.text,kind:e.kind,heard:window,score,span};
    }
   }
   if(best){found.push(best);i+=best.span;}else i++;
  }
  if(!found.length&&spoken.length&&unknownWord!==null)return{ids:[unknownWord],matches:[{id:unknownWord,text:'(general sound)',kind:'unknown',heard:spoken.join(' '),score:0,span:spoken.length}]};
  return{ids:found.map(f=>f.id),matches:found};
 }
 return Object.freeze({match,entries:entries.length});
}
