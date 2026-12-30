// The sound of every console leaves through this stream.
// Engines produce small pieces at their own rate, converted here as one continuous
// signal. A browser converts by joining samples with straight lines, which harms the
// treble. This filter looks at sixteen samples around each point instead.
const soundTaps=16,soundPhases=1024
function soundFilter(step){
 // Falling to a lower rate, remove first what the output cannot carry.
 const cut=step>1?.94/step:1,filter=new Float32Array(soundPhases*soundTaps)
 for(let p=0;p<soundPhases;p++){
  let total=0
  for(let k=0;k<soundTaps;k++){
   const x=k+1-soundTaps/2-p/soundPhases,a=Math.PI*x*cut,w=Math.PI*x/(soundTaps/2)
   const window=Math.abs(x)<soundTaps/2?.42+.5*Math.cos(w)+.08*Math.cos(2*w):0
   total+=filter[p*soundTaps+k]=(a?Math.sin(a)/a:1)*window
  }
  for(let k=0;k<soundTaps;k++)filter[p*soundTaps+k]/=total
 }
 return filter
}
class SoundStream{
 constructor(rate){
  this.rate=rate;this.sources=new Set();this.next=0
  this.restart()
 }
 restart(){this.phase=0;this.tail=[0,1].map(()=>new Float32Array(soundTaps-1))}
 // read(i,channel) returns a sample between -1 and 1.
 push(ctx,volume,count,read){
  if(!count||!volume||ctx?.state!=="running")return
  const out=ctx.sampleRate,now=ctx.currentTime,step=this.rate/out
  if(!this.next||this.next<now){
   // Start with a small reserve, on an exact sample so that pieces join.
   this.next=Math.ceil((now+.05)*out)/out
   this.restart()
  }
  // Too far ahead: skip a piece instead of playing two at the same time.
  if(this.next>now+.18)return
  if(this.step!==step){this.step=step;this.filter=soundFilter(step)}
  const {filter,phase}=this,length=Math.max(0,Math.ceil((count-phase)/step))
  const buffer=length&&ctx.createBuffer(2,length,out)
  for(let ch=0;ch<2;ch++){
   // The end of the previous piece comes first.
   const input=new Float32Array(soundTaps-1+count)
   input.set(this.tail[ch])
   for(let i=0;i<count;i++)input[soundTaps-1+i]=read(i,ch)
   this.tail[ch]=input.slice(count)
   if(!length)continue
   const data=buffer.getChannelData(ch)
   for(let i=0;i<length;i++){
    const x=phase+i*step,first=Math.floor(x),row=Math.floor((x-first)*soundPhases)*soundTaps
    let sum=0
    for(let k=0;k<soundTaps;k++)sum+=input[first+k]*filter[row+k]
    data[i]=sum*volume
   }
  }
  this.phase+=length*step-count
  if(!length)return
  const node=ctx.createBufferSource()
  node.buffer=buffer;node.connect(ctx.destination)
  this.sources.add(node);node.onended=()=>this.sources.delete(node)
  node.start(this.next)
  this.next=Math.round(this.next*out+length)/out
 }
 stop(){
  for(const node of this.sources)node.stop()
  this.sources.clear();this.next=0
 }
}
