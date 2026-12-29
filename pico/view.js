// The emulator always writes the same small canvas. A camera change never resets
// the core and its save previews never contain the surrounding console.
const view3D=(()=>{
 let renderer,scene,camera,model,system,unsupported=false
 let zoom=0,from=0,started=0,stickHeld=false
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
   if(!renderer)start()
   if(!model||current.g.system!==system){
    if(model){scene.remove(model.root);model.dispose();model=null}
    system=current.g.system
    model=modelFor(system,$("pixels"))
    scene.add(model.root)
   }
   zoom=from=prefs.cameraZoom
   lastFrame=performance.now()
  }catch(err){fallback(err)}
 }
 function updateTools(){
  const mode=prefs.consoleMode
  playHud.buttons()
  $("lens").hidden=!mode
  showZoom()
 }
 function showZoom(){
  const close=!!prefs.cameraZoom
  $("lens").innerHTML=icon(close?"zoomOut":"zoomIn")
  $("lens").setAttribute("aria-label",msg(close?"Console entière":"Écran de la console"))
  $("lens").setAttribute("aria-keyshortcuts",close?"- 0":"+")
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
  showZoom();playHud.wake();remember()
 }
 function switchZoom(){move(prefs.cameraZoom?0:1)}
 function setStick(y){
  if(Math.abs(y)<.32)stickHeld=false
  if(stickHeld||Math.abs(y)<.58)return
  stickHeld=true
  move(y<0?1:0)
 }
 function frame(mask){
  if(!prefs.consoleMode||!playing||!model)return
  try{
   // Only the transition interpolates. Neither input nor settings can stop midway.
   if(zoom!==prefs.cameraZoom){
    const t=canAnimate()?Math.min(1,(performance.now()-started)/260):1
    zoom=t===1?prefs.cameraZoom:from+(prefs.cameraZoom-from)*t*t*(3-2*t)
   }
   const w=Math.round(innerWidth*devicePixelRatio),h=Math.round(innerHeight*devicePixelRatio)
   if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
   const {W,H,sy,sw,sh}=model
   const aspect=innerWidth/innerHeight
   // Look straight along -Z. Only the camera position changes, never the pose.
   const far=Math.max(H*1.155,W/aspect*1.225)
   const near=Math.max(sh,sw/aspect)
   const viewHeight=far*(1-zoom)+near*zoom
   const center=-sy*zoom
   camera.position.set(0,center,1+viewHeight/(2*Math.tan(camera.fov*Math.PI/360)))
   camera.aspect=aspect;camera.updateProjectionMatrix()
   model.glass.material.opacity=1-.93*zoom
   model.update(mask)
   renderer.render(scene,camera)
   playHud.project(model,camera)
  }catch(err){fallback(err)}
 }
 function init(){
  // Snap settings saved with the previous continuous zoom to the nearest stop.
  prefs.cameraZoom=Number(prefs.cameraZoom)>=.5?1:0
  $("lens").onclick=switchZoom
  $("studio").ondblclick=switchZoom
  $("game").addEventListener("wheel",e=>{
   if(!prefs.consoleMode||e.ctrlKey||!e.deltaY)return
   e.preventDefault();move(e.deltaY<0?1:0)
  },{passive:false})
  window.addEventListener("keydown",ev=>{
   if(!playing||!prefs.consoleMode||ev.ctrlKey||ev.altKey||ev.metaKey)return
   if(["NumpadAdd","Equal","NumpadSubtract","Minus","Digit0","Numpad0"].includes(ev.code)||ev.key==="-"||ev.key==="+"){
    ev.preventDefault()
    move(ev.key==="+"||ev.code==="NumpadAdd"||ev.code==="Equal"?1:0)
   }
  })
  updateTools()
 }
 return {init,select,toggle,frame,setStick}
})()
