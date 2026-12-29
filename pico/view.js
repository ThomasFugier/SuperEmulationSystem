// The emulator always writes the same small canvas. A camera change never resets
// the core and its save previews never contain the surrounding console.
const view3D=(()=>{
 let renderer,scene,camera,model,system,zoom=0,axis=0,offset=0,drag=null,spinX=0,spinY=0
 let previous=0,persistTimer=0,unsupported=false
 const clamp=v=>Math.min(1,Math.max(0,v))
 function start(){
  const T=PicoGL
  renderer=new T.WebGLRenderer({canvas:$("studio"),alpha:true,antialias:true,powerPreference:"high-performance"})
  renderer.setClearColor(0x000000,0)
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(24,1,1,1500)
  scene.add(new T.HemisphereLight(0xfffcfa,0xb7c5e0,1.22))
  function light(hex,intensity,x,y,z){
   const l=new T.DirectionalLight(hex,intensity);l.position.set(x,y,z);scene.add(l)
  }
  light(0xfff1de,2.32,-65,88,102)
  light(0xc0d9ff,.67,82,-34,40)
  light(0xe3f6ff,2.6,22,63,-28)
  light(0xffd7af,.66,-80,-30,10)
  $("studio").addEventListener("webglcontextlost",()=>fallback())
 }
 function fallback(err){
  if(err)console.warn(err)
  unsupported=true;prefs.consoleMode=false
  $("game").classList.remove("in3d")
  $("wash").hidden=!prefs.sides
  updateTools()
  toast(msg("3D indisponible sur cet appareil · vue classique activée"))
 }
 function select(){
  if(!playing)return
  if(prefs.consoleMode&&unsupported)return fallback()
  $("game").classList.toggle("in3d",!!prefs.consoleMode)
  $("wash").hidden=!prefs.sides||prefs.consoleMode
  updateTools()
  if(!prefs.consoleMode)return
  try{
   if(!renderer)start()
   if(!model||current.g.system!==system){
    if(model){scene.remove(model.root);model.dispose();model=null}
    system=current.g.system
    model=modelFor(system,$("pixels"))
    scene.add(model.root)
   }
   zoom=clamp(prefs.cameraZoom||0)
   spinX=spinY=offset=0;drag=null
   lastFrame=performance.now()
  }catch(err){fallback(err)}
 }
 function updateTools(){
  const mode=prefs.consoleMode
  $("viewMode").innerHTML=icon(mode?"full":"pad")+"<span>"+(mode?msg("Jeu seul"):msg("Console 3D"))+"</span>"
  $("viewMode").title=msg("Changer de vue")+" (V)"
  $("lens").hidden=!mode
  $("scale3d").value=Math.round((prefs.cameraZoom||0)*100)
 }
 function toggle(){
  if(!playing)return
  prefs.consoleMode=!prefs.consoleMode
  select();remember();uiSound("view",prefs.consoleMode)
  if(!prefs.consoleMode)drawGame()
  else if(model)toast(padActive?(current.g.system==="n64"?msg("Vue + stick droit"):msg("Stick droit")):msg("Molette ou + / −"))
  wakeTools()
 }
 function move(target){
  if(!prefs.consoleMode||!playing)return
  if(Math.round(prefs.cameraZoom*10)!==Math.round(clamp(target)*10))uiSound("zoom",clamp(target))
  prefs.cameraZoom=clamp(target)
  $("scale3d").value=Math.round(prefs.cameraZoom*100)
  clearTimeout(persistTimer);persistTimer=setTimeout(remember,250)
 }
 function frame(mask){
  if(!prefs.consoleMode||!playing||!model)return
  try{
   const now=performance.now(),dt=Math.max(1,Math.min(64,now-previous));previous=now
   const response=1-Math.exp(-dt/69)
   if(Math.abs(axis)>.19)move((prefs.cameraZoom||0)-Math.sign(axis)*(Math.abs(axis)-.19)*dt*.00112)
   zoom+=(prefs.cameraZoom-zoom)*response
   if(Math.abs(zoom-prefs.cameraZoom)<.0008)zoom=prefs.cameraZoom
   const w=Math.round(innerWidth*devicePixelRatio),h=Math.round(innerHeight*devicePixelRatio)
   if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
   const {W,H,sy,sw,sh,root}=model
   const aspect=w/h
   // Exponential dolly. The screen is front-on and centred before cropping
   // the outer housing. Even the final setting keeps every game pixel visible.
   const far=Math.max(H*1.155,W/aspect*1.225)
   const near=Math.max(sh,sw/aspect)*1.012
   const viewHeight=far*Math.pow(near/far,zoom)
   const t=clamp(zoom*1.9),level=t*t*(3-2*t)
   if(!drag){spinX*=1-response;spinY*=1-response}
   const tilt=(1-level)
   root.rotation.set((-.19+spinX)*tilt,(-.237+spinY+offset)*tilt,-.036*tilt)
   const center=-sy*level
   camera.position.set(0,center,1+viewHeight/(2*Math.tan(camera.fov*Math.PI/360)))
   camera.aspect=aspect;camera.updateProjectionMatrix()
   model.glass.material.opacity=1-.93*zoom
   model.update(mask)
   renderer.render(scene,camera)
  }catch(err){fallback(err)}
 }
 function wakeTools(){
  $("game").classList.add("moving");clearTimeout(pointerTimer)
  pointerTimer=setTimeout(()=>$("game").classList.remove("moving"),2000)
 }
 function init(){
  prefs.cameraZoom=clamp(Number(prefs.cameraZoom)||0)
  $("game").onpointermove=wakeTools
  $("game").addEventListener("pointerdown",wakeTools)
  $("viewMode").onclick=toggle
  $("fit3d").onclick=()=>move(0)
  $("close3d").onclick=()=>move(1)
  $("scale3d").oninput=e=>{move(Number(e.target.value)/100);wakeTools()}
  $("scale3d").onfocus=e=>e.target.blur()
  $("game").addEventListener("wheel",e=>{
   if(!prefs.consoleMode||e.ctrlKey)return
   e.preventDefault();move(prefs.cameraZoom-Math.sign(e.deltaY)*Math.min(.11,Math.abs(e.deltaY)*.0015*(e.deltaMode===1?32:1)));wakeTools()
  },{passive:false})
  const canvas=$("studio")
  canvas.onpointerdown=e=>{
   if(e.button!==0)return
   drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
   if(!drag)return
   spinX=Math.max(-.34,Math.min(.34,(e.clientY-drag[1])/innerHeight*1.9))
   spinY=Math.max(-.42,Math.min(.42,(e.clientX-drag[0])/innerHeight*1.95))
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.ondblclick=()=>move(prefs.cameraZoom<.5?1:0)
  window.addEventListener("keydown",ev=>{
   if(!playing||!prefs.consoleMode||ev.ctrlKey||ev.altKey||ev.metaKey)return
   if(["NumpadAdd","Equal","NumpadSubtract","Minus","Digit0","Numpad0"].includes(ev.code)||ev.key==="-"||ev.key==="+"){
    ev.preventDefault()
    if(ev.code.endsWith("0"))move(0)
    else move(prefs.cameraZoom+((ev.code==="Equal"||ev.code==="NumpadAdd"||ev.key==="+") ? .1 : -.1))
   }
  })
  updateTools()
 }
 return {init,select,toggle,frame,setStick(x,y){axis=y;offset=Math.abs(x)>.2?x*.31:0}}
})()
