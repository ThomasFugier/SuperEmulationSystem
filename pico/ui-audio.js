// UI voices share the device with the cores, but have their own gain and lifetime.
const uiSound=(()=>{
 const rate=32000,cache=new Map(),voices=new Set()
 let bus,lastTick=-Infinity,lastHover=-Infinity
 // Short damped resonances and filtered noise. No external files required.
 // Duration (ms), start/end frequency, noise blend, attack (ms).
 const shapes={
  tick:[62,930,680,.08,1],key:[55,610,410,.13,1],pick:[50,1270,810,.35,1],
  on:[95,750,1420,.19,1],off:[105,870,410,.22,1],
  snap:[72,1340,520,.84,1],body:[162,370,130,.54,2],
  open:[118,590,1150,.08,3],close:[110,800,320,.1,3],back:[140,710,310,.06,4],
  success:[390,1020,1360,.03,8],error:[165,310,175,.22,3],
  swipe:[145,800,500,1,39],air:[245,530,1250,1,86],fall:[350,1600,370,1,104],
  rise:[360,290,1150,.52,105],glow:[580,520,380,.21,130]
 }
 function sample(id){
  if(cache.has(id))return cache.get(id)
  const raw=typeof uiSamples!=="undefined"&&uiSamples[id]
  const [ms,lo,hi,noise,attack]=shapes[id]
  const bytes=raw&&atob(raw)
  const buffer=context.createBuffer(1,bytes?bytes.length/2:ms*32,rate)
  const data=buffer.getChannelData(0)
  if(bytes){
   // Optional mono 32 kHz, signed little-endian PCM for personal builds.
   for(let i=0;i<data.length;i++){
    const word=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8)
    data[i]=(word<<16>>16)/32768
   }
  }else{
   let phase=0,low=0,high=0,peak=0
   for(let i=0;i<data.length;i++){
    const t=i/data.length,f=lo+(hi-lo)*Math.sqrt(t)
    const env=Math.min(1,t*ms/attack)*Math.exp(-5*t)*(1-t)
    phase+=2*Math.PI*f/rate
    low+=(Math.random()*2-1-low)*Math.min(.88,8*f/rate)
    high+=(low-high)*f/rate
    const tone=Math.sin(phase)+.22*Math.sin(phase*2.08)
    data[i]=env*((1-noise)*tone+noise*(low-high)*2)
    peak=Math.max(peak,Math.abs(data[i]))
   }
   const scale=(noise>.5 ? .79 : .48)/peak
   for(let i=0;i<data.length;i++)data[i]*=scale
  }
  cache.set(id,buffer)
  return buffer
 }
 function play(event,value=0){
  if(!prefs.uiVolume||!prefs.volume||document.hidden||!document.hasFocus()){
   if(bus)bus.gain.setTargetAtTime(0,context.currentTime,.004)
   return
  }
  const time=performance.now()
  if(event==="hover"){
   if(!context||context.state!=="running"||time-lastHover<105)return
   lastHover=time
  }
  if(["tick","hover","key","zoom"].includes(event)){
   if(time-lastTick<(event==="zoom"?105:49))return
   lastTick=time
  }
  unlock()
  if(context.state!=="running"&&!navigator.userActivation.hasBeenActive)return
  const volume=prefs.volume/100*prefs.uiVolume/2
  if(!bus){
   bus=context.createGain()
   bus.gain.value=volume
   bus.connect(context.destination)
  }
  const now=context.currentTime
  bus.gain.setTargetAtTime(volume,now,.004)
  function hit(id,gain,pitch=1,delay=0,pan=0){
   if(voices.size>=10)return
   const source=context.createBufferSource(),level=context.createGain()
   source.buffer=sample(id)
   source.playbackRate.value=pitch
   level.gain.value=gain
   source.connect(level)
   if(pan){
    const p=context.createStereoPanner()
    p.pan.value=pan
    level.connect(p).connect(bus)
   }else level.connect(bus)
   source.onended=()=>voices.delete(source)
   source.start(now+delay)
   voices.add(source)
  }
  switch(event){
   case "tick":hit("tick",.19,value<0 ? .95 : 1.04);break
   case "hover":hit("tick",.095,1.12);break
   case "key":hit("key",.16,value<0 ? .8 : 1.18);break
   case "zoom":hit("tick",.1,.69+value*.62);break
   case "adjust":hit("tick",.32,.81+value*.45);break
   case "switch":hit(value?"on":"off",.32);break
   case "tab":hit("swipe",.2,1.1,0,value*.18);hit("open",.25,1.11,.044);break
   case "cycle":hit("air",.19,1.25,0,value*.23);hit("pick",.25,1,.086);break
   case "confirm":hit("open",.34);break
   case "back":hit("back",.31);break
   case "close":hit("close",.32);break
   case "success":hit("success",.27,1.13);break
   case "error":hit("error",.31,.87);break
   case "grab":hit("pick",.24,.84);break
   case "eject":
    hit("snap",.4,.84)
    hit("body",.38,1.14,.075)
    if(value)hit("air",.26,.81,.16)
    break
   case "insert":hit("body",.41,.84);hit("snap",.53,1.02,.041);break
   case "arrive":hit("air",.24,.92);hit("open",.24,.82,.2);break
   case "lift":hit("swipe",.24,1.2);hit("pick",.2,.8);break
   case "clip":
    // A heavy stop, the latch, then the console waking up.
    hit("body",.95,.52);hit("body",.6,.9,.012);hit("snap",.75,.8,.008)
    hit("snap",.42,1.35,.11);hit("rise",.24,1.15,.1);hit("success",.2,1.2,.2)
    break
   case "home":hit("fall",.23,.89,0,-.12);hit("glow",.21,1.14,.033,.12);break
   case "resume":hit("air",.25,.84,0,.12);hit("rise",.28,1.06,0,-.12);break
   case "view":hit("swipe",.25,value ? .9 : 1.22);break
  }
 }
 // A missing audio device must never block navigation.
 return (...args)=>{try{play(...args)}catch{}}
})()
