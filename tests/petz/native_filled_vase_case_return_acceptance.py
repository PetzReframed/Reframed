"""Acceptance only: original nested callbacks, not fabricated lifecycle execution."""
def accepted_retirement(rows):
 def one(kind,identity):
  found=[r for r in rows if r.get('kind')==kind and r.get('identity')==identity and r.get('completed')]
  assert len(found)==1,(kind,identity,found)
  return found[0]
 def inside(child,parent):return parent['index']<child['index']<parent['endIndex']
 admit=one('admit','vase');remove=one('remove','vase');delete=one('delete','vase');save=one('save','vase');childremove=one('remove','flower');childdelete=one('delete','flower')
 assert remove['argument']==1 and remove['before']['deleted']==0 and remove['after']['deleted']==1,remove
 assert childremove['argument']==1 and childremove['before']['deleted']==0 and childremove['after']['deleted']==1,childremove
 assert inside(remove,admit) and admit['endIndex']<=delete['index'],rows
 assert inside(save,delete) and inside(childremove,delete),rows
 assert save['endIndex']<=childremove['index'] and delete['endIndex']<=childdelete['index'],rows
 assert save['argument']==0 and save['before']['children']==1,save
 assert all(not save['before'][k]for k in ['shutdown','persist','retained']),save
 removed=[r for r in rows if r.get('kind')=='removeOption'and r.get('completed')]
 assert len(removed)==2 and {r['name'].rsplit("'s ",1)[1]for r in removed}=={'ListSize','AlpoInfo'},rows
 assert all(inside(r,save)for r in removed),rows
 assert len([r for r in rows if r['kind']=='delete'])==2,rows
 return True
