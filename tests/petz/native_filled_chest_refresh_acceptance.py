"""Pure gates for committed temporary Chest exclusion and fresh provenance."""
def committed(capture):
 assert capture['complete'] and not capture.get('error') and not capture.get('overflow')
 row=capture['row']; assert row['epoch'] and row['scene']=='South Seas'
 assert row['themeOverrideAbsent'] and row['closed'] and row['released']
 assert row['ballParent']==row['chestHost'] and row['childCount']==1
 assert row['chestId'] not in capture['areaIds']
 assert row['ballId'] not in capture['areaIds']
 assert capture['childIds']==[row['ballId']]
 assert capture['childModules']==['Toyz/Jingle Ball.toy']
 assert capture['stored'] and capture['stored']==capture['stableStored']
 return True

def fresh(capture,row):
 assert row['epoch']!=capture['row']['epoch']
 assert row['scene']=='South Seas' and row['canonicalArea'] and row['themeOverrideAbsent']
 assert not row.get('error') and not row.get('overflow')
 assert row['areaLoadComplete'] and row['initTempComplete']
 assert row['themeToken'] and row['themeToken']==row['createdThemeToken']
 assert row['themeOwnerCurrent'] and row['shipOwnerCurrent']
 assert row['savedTrackedLoads']==[], 'Old tracked subtree was loaded from saved rows'
 assert row['nonreciprocalParentTokens']==[], 'Nonreciprocal tracked toy parent'
 if row['themeModule']=='Toyz/Treasure Chest.toy':
  assert row['themeChildren']==0 and not row['themeNestedLoad'], 'Fresh transient Chest must not load nested rows'
 # A natural new Jingle Ball and reused numeric IDs are allowed; provenance decides.
 return True
