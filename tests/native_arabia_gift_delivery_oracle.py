def offered(proof):
 assert proof and not proof['fault'] and not proof['overflow'],proof
 assert not proof['skipped'] and not proof['lost'],proof
 plan=next((r for r in proof['rows'] if r['kind']=='plan' and r['completed'] and r['before']['plan']==22 and r['before']['planPhase']==4 and r['before']['planMode']==1 and r['before']['tokenMatches'] and r['before']['sameOwners'] and any(e['kind']=='action78' for e in r['branches']) and r['after'] and r['after']['state']==25),None)
 drop=next((r for r in proof['rows'] if r['kind']=='state' and r['completed'] and r['before']['plan']==22 and r['before']['state']==25 and any(e['kind']=='event3' and e['snapshot']['held'] and e['snapshot']['inHost'] and e['snapshot']['sameOwners'] for e in r['branches']) and r['before']['held'] and r['before']['inHost'] and r['after'] and r['after']['sameOwners'] and not r['after']['held'] and not r['after']['inHost'] and r['after']['inArea']),None)
 assert plan and drop and proof['offered'],proof
 assert all(next((r['completed'] for r in proof['rows'] if r['id']==parent),False) for row in (plan,drop) for parent in row['parents']),proof
 assert all(r['completed'] for r in proof['rows']),proof
 assert plan['before']['tick']<=drop['before']['tick'],proof
 return drop

def pickup(row):
 assert row and row['sameOwner'] and row['registered'] and row['held'],row
