// Voice commands (port addition, off by default): AudioWorklet that turns the
// microphone into 16 kHz mono speech segments and a 0..10 level, the scale of
// Petz 4's SmGetAudioLevel. Audio never leaves the page: segments go only to
// the recognizer worker through the page, and nothing is stored.
// Segmentation is a plain energy gate over 20 ms frames: speech starts above
// max(3 x noise floor, 0.01 RMS), ends after 0.5 s below it, keeps 0.2 s of
// lead-in and is cut at 4 s; shorter than 0.15 s is dropped as a click.
const RATE=16000,FRAME=320,LEAD=10,HANG=25,MAX=200,MIN=8;
class PetzVoiceCapture extends AudioWorkletProcessor{
 constructor(){
  super();this.step=sampleRate/RATE;this.phase=0;this.frame=new Float32Array(FRAME);this.fill=0;this.noise=0.003;
  this.lead=[];this.speech=null;this.quiet=0;this.levelFrames=0;this.peak=0;
  this.port.onmessage=({data})=>{if(data?.type==='flush')this.finish();};
 }
 level(rms){return Math.max(0,Math.min(10,Math.round((20*Math.log10(Math.max(rms,1e-6))+60)/6)));}
 finish(){const s=this.speech;this.speech=null;this.quiet=0;if(s&&s.length-LEAD>=MIN){const out=new Float32Array(s.length*FRAME);s.forEach((f,i)=>out.set(f,i*FRAME));this.port.postMessage({type:'segment',audio:out},[out.buffer]);}}
 frameDone(frame){
  let sum=0;for(const x of frame)sum+=x*x;const rms=Math.sqrt(sum/FRAME),gate=Math.max(this.noise*3,0.01),loud=rms>gate;
  this.peak=Math.max(this.peak,rms);if(++this.levelFrames>=5){this.port.postMessage({type:'level',level:this.level(this.peak)});this.levelFrames=0;this.peak=0;}
  if(this.speech){this.speech.push(frame);if(loud)this.quiet=0;else if(++this.quiet>=HANG)this.finish();if(this.speech&&this.speech.length>=MAX)this.finish();return;}
  if(!loud)this.noise=this.noise*0.95+rms*0.05;
  this.lead.push(frame);if(this.lead.length>LEAD)this.lead.shift();
  if(loud){this.speech=[...this.lead];this.lead=[];this.quiet=0;}
 }
 process(inputs){
  const input=inputs[0];if(!input?.length)return true;
  const channels=input.length,length=input[0].length;
  for(let i=0;i<length;i++){
   let mixed=0;for(let c=0;c<channels;c++)mixed+=input[c][i];mixed/=channels;
   // Box-average downsampling: accumulate input samples until one output sample is due.
   this.acc=(this.acc??0)+mixed;this.count=(this.count??0)+1;this.phase+=1;
   if(this.phase>=this.step){this.phase-=this.step;this.frame[this.fill++]=this.acc/this.count;this.acc=0;this.count=0;
    if(this.fill===FRAME){const done=this.frame;this.frame=new Float32Array(FRAME);this.fill=0;this.frameDone(done);}}
  }
  return true;
 }
}
registerProcessor('petz-voice-capture',PetzVoiceCapture);
