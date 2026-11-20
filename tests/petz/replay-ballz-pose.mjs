import {readFileSync,statSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {createBrowserBallzPoseReplica,ballzPoseMatchesNative} from '../../web/petz/browser-ballz-pose-replica.js';
import {decodePosePacket,maxPosePacketText} from './pose-packet-fixture.mjs';
export function replayPosePacket(text,create=createBrowserBallzPoseReplica,draws=1){
 const {actor,job,learned}=decodePosePacket(text),replica=create();replica.learn(learned);
 const {area,under,native}=job.verify,bytes=area.width*area.height*3;
 if(!Number.isSafeInteger(bytes)||bytes<=0||under.length!==bytes||native.length!==bytes)throw Error('Incomplete native checkpoint');
 const times=[];for(let i=0;i<draws;i++){
  const at=performance.now(),output=replica.render(job,1);times.push(performance.now()-at);
  if(!ballzPoseMatchesNative(output,area,under,native)||!replica.blank()||!output.mask.some(x=>x))throw Error('Native pose checkpoint mismatch or empty draw');
 }
 return {actor,sequence:job.sequence,width:area.width,height:area.height,drawMilliseconds:times};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv.length!==3||statSync(process.argv[2]).size>maxPosePacketText)throw Error('Expected one bounded local pose packet');
 console.log(JSON.stringify(replayPosePacket(readFileSync(process.argv[2],'utf8'),undefined,8)));
}
