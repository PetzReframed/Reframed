import {observedSource} from './native-legacy-skateboard-move-observer-source.mjs';
export async function load(url,context,nextLoad){const loaded=await nextLoad(url,context);if(!url.endsWith('/web/petz/native-legacy-skateboard.js'))return loaded;return{...loaded,source:observedSource(Buffer.from(loaded.source).toString('utf8'))};}
