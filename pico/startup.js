// Windowed WebView2 uses its native display preference. Browsers require a
// trusted gesture for the first fullscreen request, even on a returning visit.
function setupDisplay(){
 if(typeof desktop!=="undefined"&&desktop)return
 const controller=new AbortController()
 const stop=()=>controller.abort()
 function enter(e){
  if(!e.isTrusted||e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(e.code==="Escape"||e.code==="F11"||e.code==="KeyF"||
     e.target.closest?.('#expand,[data-act="full"],[data-act="files"],[data-act="folder"],[data-act="art"],[data-act="import"]')){
   stop();return
  }
  if(e.type==="keydown"&&!keyBit(e.code)&&e.code!=="Tab")return
  stop()
  if(!document.fullscreenElement&&document.fullscreenEnabled){
   document.documentElement.requestFullscreen().catch(()=>{})
  }
 }
 if(prefs.fullscreen!==false){
  const options={capture:true,signal:controller.signal}
  window.addEventListener("click",enter,options)
  window.addEventListener("keydown",enter,options)
 }
 document.addEventListener("fullscreenchange",()=>{
  stop()
  if(document.hidden)return
  prefs.fullscreen=!!document.fullscreenElement
  remember()
 })
}

async function startIntro(){
 const layer=$("splash"),mark=$("startupMark"),shell=$("shell")
 const motion=canAnimate()
 const events=new AbortController()
 const options={capture:true,signal:events.signal}
 let frame,timer,skipped=false
 try{
  if(document.hidden)return
  layer.classList.add("ready")
  if(motion){
   const palette=["#ff606b","#1bbfb9","#ffbd42","#69a8fd"]
   for(let i=0;i<16;i++){
    const spark=document.createElement("i")
    spark.style.setProperty("--tone",palette[i%4])
    spark.style.setProperty("--angle",(i*22.5+8)+"deg")
    spark.style.setProperty("--distance",(17+(i*5)%9)+"rem")
    layer.querySelector(".sparkle").append(spark)
   }
   layer.classList.add("motion")
  }
  await new Promise(resolve=>{
   function skip(){
    if(skipped)return
    skipped=true
    resolve()
   }
   function poll(){
    const keys=input()
    if(keys&(1|2|8|1024)){block=keys;skip()}
    else frame=requestAnimationFrame(poll)
   }
   window.addEventListener("keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    e.stopImmediatePropagation()
    if(e.repeat)return
    if(e.code==="F11"||e.code==="KeyF"){
     e.preventDefault();fullscreen()
    }else if(keyBit(e.code)||e.code==="Tab"){
     e.preventDefault();skip()
    }
   },options)
   layer.addEventListener("click",skip,options)
   document.addEventListener("visibilitychange",()=>{if(document.hidden)skip()},options)
   timer=setTimeout(resolve,motion?1510:430)
   frame=requestAnimationFrame(poll)
  })
  if(document.hidden)return
  if(!motion||skipped){
   await layer.animate({opacity:[1,0]},{duration:115,fill:"forwards"}).finished
   return
  }
  // Match the exact scaled header position at any resolution or aspect ratio.
  const a=mark.getBoundingClientRect(),b=$("logo").querySelector("svg").getBoundingClientRect()
  const x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2
  const flight={duration:540,easing:"cubic-bezier(.58,.01,.17,1)",fill:"forwards"}
  const fade={duration:335,delay:125,fill:"forwards"}
  for(const node of layer.querySelectorAll(".splashName,.sparkle")){
   node.animate({opacity:[1,0]},{duration:195,fill:"forwards"})
  }
  layer.querySelector(".splashSky").animate({opacity:[1,0]},fade)
  await mark.animate([{transform:"none"},{transform:"translate("+x+"px,"+y+"px) scale("+b.width/a.width+")"}],flight).finished
 }finally{
  cancelAnimationFrame(frame);clearTimeout(timer);events.abort()
  held.clear();tapped=0;block=input()
  layer.remove()
  shell.inert=false
 }
}

function revealMenu(){
 if(!canAnimate())return
 const appear={duration:365,easing:"cubic-bezier(.2,.8,.2,1)",fill:"backwards"}
 for(const id of ["tabs","system","stage","actions","hints"]){
  const lift=id==="stage"?"1.1rem":".4rem"
  $(id).animate({translate:["0 "+lift,"0 0"],opacity:[0,1]},appear)
 }
}
