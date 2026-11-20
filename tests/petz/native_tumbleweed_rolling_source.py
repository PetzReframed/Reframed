from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def replace(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
def observed_source():
 s=(ROOT/'web/petz/native-tumbleweed.js').read_text()
 s=replace(s,'const f=automatic(actor,20),s=nativeTumbleweedView(actor).execution;try{','const f=automatic(actor,20),s=nativeTumbleweedView(actor).execution;try{globalThis.__tumbleProbe?.sample(actor,world);')
 anchor='if(intersects){if(Number(v(actor,0x2b8,50))&255)'
 s=replace(s,anchor,'if(intersects){if(Number(globalThis.__tumbleProbe?.decision(actor,world,rect,shell,50,v(actor,0x2b8,50)) ?? 0)&255)' )
 # Observation wrapper must delegate unchanged even when no probe is installed.
 s=s.replace('globalThis.__tumbleProbe?.decision(actor,world,rect,shell,50,v(actor,0x2b8,50)) ?? 0','observeDecision(actor,rect,shell,50,v(actor,0x2b8,50))')
 s=replace(s,'else{s.flag3669=1;if(Number(v(actor,0x2b8,20))&255)v(actor,0x6c,1);}','else{s.flag3669=1;if(Number(observeDecision(actor,rect,shell,20,v(actor,0x2b8,20)))&255)v(actor,0x6c,1);}')
 s=replace(s,"push(s.field3c24,s.field3c68===0?'RollingRight':'RollingLeft');","push(s.field3c24,s.field3c68===0?'RollingRight':'RollingLeft');globalThis.__tumbleProbe?.continued(actor,world);")
 s=replace(s,' function startRolling(actor){',' function observeDecision(actor,rect,shell,percent,value){globalThis.__tumbleProbe?.decision(actor,world,rect,shell,percent,value);return value;}\n function startRolling(actor){')
 s=replace(s,'}}v(actor,0x1f8);f.release();','}}v(actor,0x1f8);f.release();globalThis.__tumbleProbe?.completed(actor,world);')
 return s
