from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
URL='/tests/'
def transformed():
 s=(ROOT/'web/petz/native-sprite-carpet.js').read_text(encoding='utf-8')
 s="import {observe} from '"+URL+"native-carpet-ground-hole-observer.mjs';\n"+s
 a="const v=(a,slot,...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(a,a.execution.field0,slot,...args),"
 b="const v=(a,slot,...args)=>observe(world,'used',a,[slot,...args],(a,slot,...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(a,a.execution.field0,slot,...args)),"
 assert s.count(a)==1;s=s.replace(a,b)
 a=' function affectOverlapping(actor,rectangle){'
 b=" function affectOverlapping(actor,rectangle){return observe(world,'overlap',actor,[rectangle],originalAffectOverlapping); }\n function originalAffectOverlapping(actor,rectangle){"
 assert s.count(a)==1;return s.replace(a,b)
