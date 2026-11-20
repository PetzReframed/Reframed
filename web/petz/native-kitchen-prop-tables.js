// Identity registry for Kitchen.env's window/handle and sink tables (no
// imports, so the shared dispatch sites can test them without import cycles).
// native-kitchen-props.js registers each verified module's tables here.
const kinds=new WeakMap(),hosts=new WeakMap(),hostOfRoot=new WeakMap(),films=new WeakSet();
export function registerNativeKitchenPropTables(row){for(const kind of['window','sink']){const t=row[kind];kinds.set(t.root,kind);hosts.set(t.host,kind);hostOfRoot.set(t.root,t.host);}films.add(row.film);return row;}
// Other scene modules' AlpoSprite props share this registry by kind (Arabia's
// Sprite_StaticVaseLid: 'vaselid', native-arabia-vase-lid.js).
export function registerNativeScenePropTables(kind,root,host){kinds.set(root,kind);hosts.set(host,kind);hostOfRoot.set(root,host);}
// Scene prop modules handled outside native-kitchen-props.js register their view and
// factory here (Back Yard: 'yardleaf', 'yardprop', native-back-yard-props.js), and their
// module Petz5Filmstrip subclasses join the Kitchen's film set.
const modules=new Map();
export function registerNativeScenePropModule(kind,module){modules.set(kind,module);}
export const nativeScenePropModule=kind=>modules.get(kind)??null;
export function registerNativeSceneFilmTable(table){films.add(table);}
export const nativeKitchenPropKind=table=>kinds.get(table)??null;
export const nativeKitchenPropHostKind=table=>hosts.get(table)??null;
export const nativeKitchenPropHostTable=root=>hostOfRoot.get(root)??null;
export const isNativeKitchenFilmTable=table=>films.has(table);
export const isNativeKitchenWindowTable=table=>kinds.get(table)==='window';
export const isNativeKitchenSinkTable=table=>kinds.get(table)==='sink';
