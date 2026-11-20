import {observedSource} from './native-music-box-viewport-observer-source.mjs';
export async function load(url,context,nextLoad){const result=await nextLoad(url,context);return url.endsWith('/web/petz/native-music-box-behavior.js')?{...result,source:observedSource(Buffer.from(result.source).toString('utf8'))}:result;}
