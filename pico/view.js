// The emulator always writes the same small canvas. A camera change never resets
// the core and its save previews never contain the surrounding console.
const view3D=(()=>{
 let renderer,scene,camera,model,system,photo,unsupported=false
 let zoom=0,from=0,started=0,stickHeld=false
 let lastWheel=0,wheelDirection=0
 const zoomStops=[0,.75,1]
 function zoomLabel(level=prefs.cameraZoom){
  if(level===0)return msg("Console entière")
  if(level===.75)return msg("Écran à 75 %")
  return msg("Écran de la console")
 }
 function zoomStep(dir,wrap=false){
  const next=zoomStops.indexOf(prefs.cameraZoom)+dir
  const index=wrap?(next+zoomStops.length)%zoomStops.length:Math.max(0,Math.min(zoomStops.length-1,next))
  return zoomStops[index]
 }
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
  playHud.flat()
  toast(msg("3D indisponible sur cet appareil · vue classique activée"))
 }
 function select(){
  if(!playing)return
  if(prefs.consoleMode&&unsupported)return fallback()
  $("game").classList.toggle("in3d",!!prefs.consoleMode)
  $("wash").hidden=!prefs.sides||prefs.consoleMode
  updateTools()
  if(!prefs.consoleMode)return playHud.flat()
  try{
   build()
   lastFrame=performance.now()
  }catch(err){fallback(err)}
 }
 function build(){
  if(!renderer)start()
  if(!model||current.g.system!==system){
   if(model){scene.remove(model.root);model.dispose();model=null}
   system=current.g.system
   model=modelFor(system,$("pixels"))
   scene.add(model.root)
  }
  zoom=from=prefs.cameraZoom
 }
 function updateTools(){
  const mode=prefs.consoleMode
  playHud.buttons()
  $("lens").hidden=!mode
  showZoom()
 }
 function showZoom(){
  const next=zoomStep(1,true)
  const label=zoomLabel(next)
  $("lens").innerHTML=icon(next===0?"zoomOut":"zoomIn")
  $("lens").setAttribute("aria-label",label)
  $("lens").title=label
 }
 function toggle(){
  if(!playing)return
  prefs.consoleMode=!prefs.consoleMode
  select();remember();uiSound("view",prefs.consoleMode)
  drawGame()
  playHud.wake()
 }
 function move(target){
  if(!playing||busy||!prefs.consoleMode||target===prefs.cameraZoom)return
  from=zoom;started=performance.now()
  prefs.cameraZoom=target
  uiSound("zoom",target)
  updateTools();playHud.wake();remember()
 }
 function switchZoom(){move(zoomStep(1,true))}
 // A controller has a single view button. It walks through every view in turn:
 // the game alone, the whole console, 75%, then the console's screen.
 function nextView(){
  if(!padActive)return toggle()
  if(prefs.consoleMode&&prefs.cameraZoom<1)return move(zoomStep(1))
  if(!prefs.consoleMode)prefs.cameraZoom=0
  toggle()
 }
 function nextLabel(){
  if(padActive&&prefs.consoleMode&&prefs.cameraZoom<1)return zoomLabel(zoomStep(1))
  return msg(prefs.consoleMode?"Jeu seul":"Console 3D")
 }
 function setStick(y){
  if(Math.abs(y)<.32)stickHeld=false
  if(stickHeld||Math.abs(y)<.58)return
  stickHeld=true
  move(zoomStep(y<0?1:-1))
 }
 function frame(mask){
  // During a launch the hologram draws the console itself, through picture().
  if(!prefs.consoleMode||!playing||!model||preview&&!flight)return
  try{
   // Only the transition interpolates. Neither input nor settings can stop midway.
   if(zoom!==prefs.cameraZoom){
    const t=canAnimate()?Math.min(1,(performance.now()-started)/260):1
    zoom=t===1?prefs.cameraZoom:from+(prefs.cameraZoom-from)*t*t*(3-2*t)
   }
   render(mask,$("pixels"))
   playHud.project(model,camera)
  }catch(err){fallback(err)}
 }
 function render(mask,face){
  const w=Math.round(innerWidth*devicePixelRatio),h=Math.round(innerHeight*devicePixelRatio)
  if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
  const {W,H,sy,sw,sh}=model
  const aspect=innerWidth/innerHeight
  // Look straight along -Z. Only the camera position changes, never the pose.
  const far=Math.max(H*1.155,W/aspect*1.225)
  const near=Math.max(sh,sw/aspect)
  // A screen at 75% of the maximum size needs 4/3 the viewing distance.
  const middle=Math.min(far,near/.75)
  const viewHeight=zoom<=.75
   ?far+(middle-far)*(zoom/.75)
   :middle+(near-middle)*((zoom-.75)/.25)
  const center=-sy*Math.min(1,zoom/.75)
  camera.position.set(0,center,1+viewHeight/(2*Math.tan(camera.fov*Math.PI/360)))
  camera.aspect=aspect;camera.updateProjectionMatrix()
  model.glass.material.opacity=1-.93*zoom
  model.update(mask,face)
  renderer.render(scene,camera)
 }
 // The whole view as the player sees it, for the hologram. The face is what the
 // console's screen shows. Returns null when the game is played without the console.
 function picture(face){
  if(!prefs.consoleMode)return null
  if(unsupported){fallback();return null}
  try{
   build()
   render(0,face)
   photo??=document.createElement("canvas")
   const h=720,w=Math.round(h*innerWidth/innerHeight)
   if(photo.width!==w||photo.height!==h){photo.width=w;photo.height=h}
   // Same backdrop as #game.in3d: an ellipse at 38% 27% that reaches the far corner.
   const ctx=photo.getContext("2d",{alpha:false}),sky=ctx.createRadialGradient(0,0,0,0,0,1)
   sky.addColorStop(0,"#51596a");sky.addColorStop(.48,"#323845");sky.addColorStop(1,"#171c27")
   ctx.setTransform(.62*w*Math.SQRT2,0,0,.73*h*Math.SQRT2,.38*w,.27*h)
   ctx.fillStyle=sky;ctx.fillRect(-1,-1,2,2)
   ctx.setTransform(1,0,0,1,0,0)
   // The drawing buffer is only readable in the same task as the render above.
   ctx.drawImage(renderer.domElement,0,0,w,h)
   return photo
  }catch(err){fallback(err);return null}
 }
 function init(){
  // Preserve the saved full-console and full-screen values from earlier releases.
  const stored=Number(prefs.cameraZoom)
  prefs.cameraZoom=zoomStops.includes(stored)?stored:Number(stored>=.5)
  $("lens").onclick=switchZoom
  $("studio").ondblclick=switchZoom
  $("game").addEventListener("wheel",e=>{
   if(!prefs.consoleMode||e.ctrlKey||!e.deltaY)return
   e.preventDefault()
   const now=performance.now(),dir=e.deltaY<0?1:-1
   const newGesture=dir!==wheelDirection||now-lastWheel>150
   lastWheel=now;wheelDirection=dir
   if(newGesture)move(zoomStep(dir))
   else playHud.wake()
  },{passive:false})
  window.addEventListener("keydown",ev=>{
   if(!playing||!prefs.consoleMode||ev.ctrlKey||ev.altKey||ev.metaKey)return
   if(["NumpadAdd","Equal","NumpadSubtract","Minus","Digit0","Numpad0"].includes(ev.code)||ev.key==="-"||ev.key==="+"){
    ev.preventDefault()
    if(ev.repeat)return
    if(ev.code==="Digit0"||ev.code==="Numpad0")move(0)
    else move(zoomStep(ev.key==="+"||ev.code==="NumpadAdd"||ev.code==="Equal"?1:-1))
   }
  })
  updateTools()
 }
 return {init,select,toggle,nextView,nextLabel,frame,picture,setStick,zoomLabel,zoomStep}
})()
