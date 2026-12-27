// The diagnostics page (port addition; /petz/diagnostics.html): what this browser offers the game, as a list and as a
// plain-text report with a Copy button, for a player to send with a problem. It reads no pets, files or settings:
// only what the browser says about itself, the two notes this site leaves in the tab's session storage (where the
// last start of the game ended, how far the memory test got), the browser's answer to the game's request to keep
// its data (one settings key, browser-saved-data.js) and how much storage the site uses. Old syntax on
// purpose (see browser-capabilities.js): the page must work in a browser the game cannot run in.
(function(){
 'use strict';
 window.addEventListener('contextmenu',function(event){event.preventDefault();},true);
 var api=window.petzBrowserCapabilities,doc=document,main=doc.getElementById('diagnostics'),catalog=null,MEMORY='petz-port.memory-test',STEP=64,LIMIT=2048;
 function attempt(read){try{return read();}catch(error){return undefined;}}
 function T(key,fallback,values){var text=catalog&&typeof catalog[key]==='string'?catalog[key]:fallback;if(values)Object.keys(values).forEach(function(name){text=text.replace('{'+name+'}',values[name]);});return text;}
 function node(tag,text,style){var e=doc.createElement(tag);if(text!==undefined)e.textContent=text;if(style)Object.keys(style).forEach(function(k){e.style[k]=style[k];});return e;}
 var session=attempt(function(){return window.sessionStorage;})||null;
 function memoryNote(){return attempt(function(){var v=JSON.parse(session.getItem(MEMORY)||'null');return v&&typeof v.mb==='number'&&typeof v.state==='string'?v:null;})||null;}
 var memoryRunning=false;
 function memoryText(note){
  if(!note)return '';
  if(note.state==='running'&&memoryRunning)return T('diagnostics.memoryRunning','Memory test: {mb} MB held…',{mb:note.mb});
  if(note.state==='running')return T('diagnostics.memoryKilled','Memory test: the page was ended by the browser after {mb} MB.',{mb:note.mb});
  return note.state==='refused'?T('diagnostics.memoryRefused','Memory test: the browser refused more memory at {mb} MB.',{mb:note.mb}):T('diagnostics.memoryDone','Memory test: {mb} MB held without the page being ended.',{mb:note.mb});
 }
 var facts={syntax:'not checked',storage:'not reported',kind:'unknown',webgl:'not checked',audio:'not checked'},earlier=memoryNote(),start=api.startRecord(session).previous;
 // One 1 x 1 WebGL2 context, asked for as the game asks (refused where WebGL would run in software), released at once.
 facts.webgl=attempt(function(){
  var canvas=doc.createElement('canvas');canvas.width=canvas.height=1;var gl=canvas.getContext('webgl2',{failIfMajorPerformanceCaveat:true,alpha:false,antialias:false,depth:false,stencil:false});
  if(!gl)return 'no hardware WebGL2 context';
  var info=gl.getExtension('WEBGL_debug_renderer_info'),name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)),lose=gl.getExtension('WEBGL_lose_context');if(lose)lose.loseContext();return name.slice(0,160);
 })||'failed';
 facts.audio=attempt(function(){var audio=new window.AudioContext(),text=audio.state+', '+audio.sampleRate+' Hz';audio.close();return text;})||'no AudioContext';
 function reportText(result){
  var device=api.device(window),rows=['Petz Reframed browser diagnostics','Time: '+new Date().toISOString(),'Runtime this browser can start: '+result.runtime,
   'User agent: '+device.userAgent.replace(/[^A-Za-z0-9 .,;:()_\/+-]/g,'').slice(0,400),'Platform: '+device.platform+'; touch points '+device.touchPoints+'; cores '+device.cores,
   'Device memory: '+(device.deviceMemoryGB===undefined?'not reported':device.deviceMemoryGB+' GB')+(device.jsHeapLimitMB===undefined?'':'; script heap limit '+device.jsHeapLimitMB+' MB'),
   'Screen: '+device.screen+'; viewport '+device.viewport+'; pixel ratio '+device.pixelRatio,'Secure context: '+device.secureContext+'; cross-origin isolated: '+device.crossOriginIsolated,
   'Script syntax of the game: '+facts.syntax,'Site storage: '+facts.storage,'WebGL2: '+facts.webgl,'Audio: '+facts.audio];
  // Saved data: what the browser said when the game asked it to keep the site's data, and what puts saves at risk.
  var where=api.platform(window),asked=attempt(function(){var v=JSON.parse(window.localStorage.getItem(api.persistKey)||'null');return v&&typeof v.state==='string'?v.state:null;})||'not asked yet';
  rows.push('Asked to keep saved data: '+asked+'; storage: '+facts.kind);
  rows.push('iPhone or iPad browser: '+(where.ios?'yes':'no')+(where.evidence.length?' ('+where.evidence.join(', ')+')':'')+'; opened from the Home Screen: '+(where.standalone?'yes':'no'));
  if(start)rows.push('Last start in this tab ended at: '+start.step+(start.time?' ('+Math.max(0,Math.round((Date.now()-start.time)/1000))+' s ago)':''));
  if(earlier)rows.push(memoryText(earlier));
  ['required','worker','optional'].forEach(function(need){rows.push(need+': '+result.items.filter(function(item){return item.need===need;}).map(function(item){return item.key+'='+(item.present?'yes':'MISSING');}).join(' '));});
  if(result.missing.required.length)rows.push('Missing (required): '+result.missing.required.join('; '));
  if(result.missing.worker.length)rows.push('Missing (worker runtime): '+result.missing.worker.join('; '));
  return rows.join('\n');
 }
 function render(){
  var result=api.probe(window),text=reportText(result);
  while(main.firstChild)main.removeChild(main.firstChild);
  doc.body.style.margin='0';doc.body.style.background='#16181a';doc.body.style.color='#e8e8e8';doc.body.style.font='16px/1.45 Tahoma, sans-serif';
  main.style.maxWidth='760px';main.style.margin='0 auto';main.style.padding='16px';main.style.boxSizing='border-box';
  main.appendChild(node('h1',T('diagnostics.title','Petz Reframed browser diagnostics'),{fontSize:'22px',margin:'0 0 8px'}));
  main.appendChild(node('p',T('diagnostics.intro','What this browser offers the game. Nothing here reads your pets or saved files. Copy the report and send it with your problem.')));
  var verdict=node('p',T('diagnostics.verdict.'+result.runtime,result.runtime==='worker'?'This browser has everything the game needs.':result.runtime==='main'?'The game can run here on the page\'s own thread (slower): the worker runtime is not available.':'The game cannot run in this browser.'),{fontWeight:'bold',color:result.runtime==='none'?'#ff8a80':result.runtime==='main'?'#ffd180':'#b9f6ca'});
  verdict.id='diagnostics-verdict';verdict.setAttribute('data-runtime',result.runtime);main.appendChild(verdict);
  if(start)main.appendChild(node('p',T('diagnostics.previous','The last start of the game in this tab ended before the game began, at: {step}.',{step:start.step}),{color:'#ffd180'}));
  var actions=node('p'),copy=node('button',T('diagnostics.copy','Copy report'),{font:'inherit',minHeight:'44px',padding:'8px 16px',marginRight:'12px'}),status=node('span',''),back=node('a',T('diagnostics.back','Back to the game'),{color:'#9cf',marginLeft:'12px'});
  copy.type='button';copy.id='diagnostics-copy';status.setAttribute('role','status');back.href='/';actions.appendChild(copy);actions.appendChild(status);actions.appendChild(back);main.appendChild(actions);
  var area=node('textarea',undefined,{width:'100%',minHeight:'260px',boxSizing:'border-box',font:'13px/1.4 monospace',background:'#0d0e0f',color:'#e8e8e8',border:'1px solid #555'});
  area.id='diagnostics-report';area.readOnly=true;area.value=text;main.appendChild(area);
  copy.addEventListener('click',function(){
   var manual=function(){area.focus();area.select();status.textContent=T('diagnostics.copyManual','Select the report below and copy it.');};
   var done=attempt(function(){return navigator.clipboard.writeText(area.value);});
   if(done&&typeof done.then==='function')done.then(function(){status.textContent=T('diagnostics.copied','Copied.');},manual);else manual();
  });
  var table=node('table',undefined,{borderCollapse:'collapse',width:'100%',margin:'16px 0',fontSize:'14px'});table.id='diagnostics-capabilities';
  result.items.forEach(function(item){
   var row=node('tr'),state=node('td',item.present?T('diagnostics.present','yes'):T('diagnostics.missing','MISSING'),{padding:'4px 8px',fontWeight:'bold',color:item.present?'#b9f6ca':item.need==='optional'?'#ffd180':'#ff8a80',whiteSpace:'nowrap'});
   row.setAttribute('data-capability',item.key);row.setAttribute('data-present',String(item.present));
   row.appendChild(node('td',T('diagnostics.need.'+item.need,item.need==='required'?'Required':item.need==='worker'?'Worker runtime':'Optional'),{padding:'4px 8px',color:'#aaa',whiteSpace:'nowrap'}));row.appendChild(node('td',item.label,{padding:'4px 8px',overflowWrap:'anywhere'}));row.appendChild(state);
   row.style.borderTop='1px solid #333';table.appendChild(row);
  });
  main.appendChild(table);
  var memory=node('p'),run=node('button',T('diagnostics.memoryTest','Test how much memory this tab may use'),{font:'inherit',minHeight:'44px',padding:'8px 16px'}),progress=node('p',memoryText(earlier),{fontWeight:'bold'});
  run.type='button';run.id='diagnostics-memory';run.disabled=memoryRunning;progress.id='diagnostics-memory-result';progress.setAttribute('role','status');memory.appendChild(run);main.appendChild(memory);
  main.appendChild(node('p',T('diagnostics.memoryWarning','The test fills memory in 64 MB steps up to 2048 MB. On a phone the browser may end and reload this page when its limit is reached: the page then shows how far the test got. Close other tabs first.'),{color:'#aaa',fontSize:'14px'}));main.appendChild(progress);
  run.addEventListener('click',function(){
   if(memoryRunning)return;
   memoryRunning=true;run.disabled=true;var held=[],mb=0;
   var note=function(state){earlier={mb:mb,state:state};attempt(function(){session.setItem(MEMORY,JSON.stringify(earlier));});};
   var finish=function(state){note(state);held.length=0;memoryRunning=false;render();};
   var step=function(){
    if(mb>=LIMIT){finish('done');return;}
    var block=attempt(function(){var bytes=new Uint8Array(STEP*1048576);for(var i=0;i<bytes.length;i+=4096)bytes[i]=1;return bytes;}); //every page is written, so it counts
    if(!block){finish('refused');return;}
    held.push(block);mb+=STEP;note('running');doc.getElementById('diagnostics-memory-result').textContent=memoryText(earlier);window.setTimeout(step,150);
   };
   note('running');step();
  });
 }
 // The checks that take a moment fill in the report as they answer; the page is drawn at once and again after each.
 var estimate=attempt(function(){return navigator.storage.estimate();});
 if(estimate&&typeof estimate.then==='function')estimate.then(function(e){
  var persisted=attempt(function(){return navigator.storage.persisted();}),write=function(kept){facts.kind=api.storageKind(kept,e.quota);facts.storage=Math.round((e.usage||0)/1048576)+' MB used of '+Math.round((e.quota||0)/1048576)+' MB allowed'+(kept===undefined?'':'; kept until cleared: '+kept);render();};
  if(persisted&&typeof persisted.then==='function')persisted.then(write,function(){write(undefined);});else write(undefined);
 },function(){});
 var probe=doc.createElement('script'),answered=false,answer=function(text){if(answered)return;answered=true;facts.syntax=text;render();};
 probe.type='module';probe.src='/petz/diagnostics-syntax.js';
 probe.onload=function(){answer(window.petzSyntaxProbe===true?'read':'read, but a feature is missing');};probe.onerror=function(){answer('NOT READ (the file did not load)');};
 window.addEventListener('error',function(event){if(event&&typeof event.message==='string'&&!answered)answer('NOT READ ('+event.message.slice(0,120)+')');});
 window.setTimeout(function(){answer(window.petzSyntaxProbe===true?'read':'NOT READ (no answer)');},5000);
 attempt(function(){fetch('/content/ui-en.json').then(function(r){return r.ok?r.json():null;}).then(function(value){catalog=value;render();},function(){});});
 doc.head.appendChild(probe);render();
})();
