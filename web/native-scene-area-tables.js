// Area classes of the scene modules added after the Family Room, Adoption
// Center, Nursery and Editor (Kitchen.env first). Each scene registers its
// verified module tables here; the shared DownloadArea paths recognise them
// through these predicates and route their own overrides to the scene.
const roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet(),ledges=new WeakSet(),owners=new WeakMap(),tops=new WeakSet();
// extendsWorldTop: the scene's GetWorldBoundary (+f0) calls Area 4aeab0, then
// raises only the top by 1000 (Arabia.env 10001850, as the Adoption Center's 100031e0).
export function registerNativeSceneAreaTables(scene,row,{extendsWorldTop=false}={}){roots.add(row.root);downloads.add(row.download);banners.add(row.banner);if(row.ledge)ledges.add(row.ledge);owners.set(row.root,scene);if(extendsWorldTop)tops.add(row.root);return row;}
export const nativeSceneExtendsWorldTop=t=>tops.has(t);
export const isNativeSceneAreaTable=t=>roots.has(t);
export const isNativeSceneDownloadTable=t=>downloads.has(t);
export const isNativeSceneBannerTable=t=>banners.has(t);
export const isNativeSceneLedgeTable=t=>ledges.has(t);
export const nativeSceneOfAreaTable=t=>owners.get(t)??null;
