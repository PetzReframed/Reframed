import os,json,struct,pefile
from pathlib import Path
rows=[]
for module in ['Catz 5 Snd.dll','Dogz 5 Snd.dll','Petz 5 Snd.dll']:
 p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/module))
 for t in p.DIRECTORY_ENTRY_RESOURCE.entries:
  for n in t.directory.entries:
   d=n.directory.entries[0].data.struct;raw=p.get_data(d.OffsetToData,d.Size)
   if raw[:4]!=b'RIFF':continue
   at=12
   while at+8<=len(raw):
    tag,size=struct.unpack_from('<4sI',raw,at);at+=8
    if tag==b'fmt ':
     if struct.unpack_from('<H',raw,at)[0]==2:rows.append([module,str(n.name)])
     break
    at+=size+(size&1)
print(json.dumps(rows))
