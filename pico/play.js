let current=null,playing=false,context=null,lastFrame=0,clock=0,saveAt=0,pendingKeys=0
function unlock(){
 if(!context)context=new AudioContext({sampleRate:48000})
 if(context.state==="suspended")context.resume().catch(()=>{})
}
function fullscreen(){
 uiSound("view",true)
 desktop.postMessage("fullscreen")
}
async function createCore(g){
 const bytes=await read("rom:"+g.id)
 if(!bytes)throw Error("La cartouche n’est plus disponible")
 if(g.system==="n64")return Nintendo64.create(bytes)
 const gba=g.system==="gba"
 const loader=gba?createMgbaModule:Binjgb
 const m=await loader({locateFile:()=>"data:application/wasm;base64,"+(gba?advance64:classic64)})
 return gba?new Advance(m,bytes):new Engine(m,bytes)
}
async function ramLength(g){
 if(g.system==="n64")return n64RamSize
 if(current?.g===g)return current.core.sram().length
 const core=await createCore(g)
 try{return core.sram().length}finally{core.dispose()}
}
function release(){
 if(!current)return
 const c=current.core
 c.mute();c.audio=null;c.dispose();current=null
}
function drawGame(mask=0){
 const {core,ctx,ambient,w,h}=current
 if(core.canvas){
  ctx.drawImage(core.canvas,0,0,w,h)
  if(prefs.sides&&!prefs.consoleMode)ambient.drawImage(ctx.canvas,0,0)
  view3D.frame(mask)
  return
 }
 if(!current.image||current.image.data.buffer!==core.pixels.buffer)current.image=new ImageData(core.pixels,w,h)
 ctx.putImageData(current.image,0,0)
 if(prefs.sides&&!prefs.consoleMode)ambient.putImageData(current.image,0,0)
 view3D.frame(mask)
}
async function startCore(g,saved){
 const core=await createCore(g)
 try{
  const ram=saved?.ram||await read("sav:"+g.id)
  if(ram?.length&&!core.loadSram(ram))throw Error(msg("Impossible de lire la sauvegarde"))
  if(saved&&!core.restore(saved.data))throw Error(msg("Point de reprise incompatible"))
  core.frame(0,true)
  return core
 }catch(err){core.dispose();throw err}
}
async function prepare(g,n){
 const saved=n===-1?null:await read(stateKey(g,n))
 try{return await startCore(g,saved)}
 catch(err){
  if(n||!saved)throw err
  // An unreadable automatic save must not lock the game. Set it aside and
  // continue from the save made inside the game.
  console.warn(err)
  const core=await startCore(g,null)
  try{await batch([["old:"+stateKey(g,0),saved]])}
  catch(error){core.dispose();throw error}
  core.recovered=true
  return core
 }
}
// The host keeps the display awake while a game runs, even with only a controller.
function setPlaying(on){
 playing=on
 desktop.postMessage(on?"awake|1":"awake|0")
}
async function launch(g,n=0,dropped=null){
 if(!g||busy||playing)return
 busy=true
 const same=current?.g===g&&n===0
 // A cartridge already in the console can resume or load another save straight away.
 const stage=!dropped&&current?.g!==g&&canAnimate()?openInsertion(g):null
 menuMotion.clear()
 try{
  unlock()
  if(!same)prepareProjection()
  if(!same&&!stage&&!dropped){uiSound("insert");rumble("clip")}
  let core=current?.core
  if(!same){
   const loading=stage?stage.entered.then(()=>prepare(g,n)):prepare(g,n)
   if(stage){
    loading.catch(stage.fail)
    if(!await stage.clipped){
     loading.then(unused=>unused.dispose(),()=>{})
     return
    }
   }
   core=await loading
   await (stage?.seated||dropped?.done)
   release()
   const [w,h]=g.system==="n64"?[640,480]:g.system==="gba"?[240,160]:[160,144]
   const [ctx,ambient]=["pixels","wash"].map(id=>{
    const canvas=$(id);canvas.width=w;canvas.height=h
    return canvas.getContext("2d",{alpha:false})
   })
   current={g,core,ctx,ambient,w,h,history:[],frame:0}
   $("pixels").style.setProperty("--aspect",w/h)
  }
  g.last=Date.now();prefs.selected=g.id
  saveMeta(g).catch(storageError);remember()
  core.audio=context;core.volume=prefs.volume/100
  // A new cartridge starts inside a hologram in the menu, then the view dives into it.
  const projected=!!(stage||dropped)&&canAnimate()
  if(projected){
   drawGame()
   $("shell").classList.add("launching")
   show("home");menuMotion.clear()
   await openPreview()
   dropped?.handOver()
  }
  setPlaying(true)
  $("wash").hidden=!prefs.sides
  $("game").hidden=projected
  $("dialog").hidden=true;modal=null
  $("notice").textContent=$("playNotice").textContent=""
  view3D.select()
  drawGame()
  if(projected){
   startClock()
   void stage?.leave().then(stage.close)
   while(playing&&performance.now()-preview.start<1000)await new Promise(ok=>setTimeout(ok,8))
   if(!playing)return
  }
  if(same||projected)uiSound("resume")
  await flyToGame(true,same||projected)
  if(!playing)return
  if(!projected)startClock()
  if(context.state==="suspended")setTimeout(()=>{if(playing&&context.state==="suspended")toast(msg("Clique pour activer le son"))},400)
  playHud.flat();playHud.wake()
  if(core.recovered){core.recovered=false;toast(msg("Reprise auto illisible. Le jeu repart de sa propre sauvegarde."))}
 }catch(err){
  console.warn(err)
  warnUser([msg("Impossible de lire la sauvegarde"),msg("Point de reprise incompatible")].includes(err.message)?err.message:msg("Cette cartouche n’a pas pu démarrer"))
 }finally{
  stage?.close()
  dropped?.close()
  $("shell").classList.remove("launching")
  preview=null
  busy=false
 }
}
// An N64 state is large enough to be felt while playing, so it is written less often.
// Pausing, ejecting and quitting always save as well.
const saveEvery=()=>current.g.system==="n64"?30000:12000
function startClock(){
 lastFrame=performance.now();clock=0;pendingKeys=0;current.startFrames=0;saveAt=lastFrame+saveEvery();block=input()
}
function home(saves=false){
 if(!playing)return
 // Leaving during the preview stays on the hologram already on screen.
 const early=preview&&!flight
 setPlaying(false);current.core.mute()
 uiSound("home")
 checkpoint().catch(storageError)
 const reversing=!saves&&flight?.projected&&flight.enter
 if(!reversing){settleFlight();current.pausedImage=null}
 $("shell").hidden=false;$("speed").textContent=""
 $("notice").textContent=""
 query="";prefs.selected=current.g.id
 if(!visibleGames().includes(current.g))prefs.filter="all"
 block=input()
 if(saves)savesFrom={page:"home"}
 if(!reversing)show(saves?"saves":"home")
 if(saves||early)$("game").hidden=true
 else flyToGame(false)
}
function run(now,keys,edge){
 if(edge&(1024|262144)){home();return}
 if(edge&32768)view3D.nextView()
 if(edge&8192)checkpoint(1).then(()=>{uiSound("success");toast(msg("Point {n} enregistré",1),"✓")}).catch(storageError)
 if(edge&16384){
  if(current.g.slots[1]){home(true);loadPoint(1)}else warnUser(msg("Le point 1 est vide"))
  return
 }
 const dt=Math.max(0,Math.min(83,now-lastFrame))
 lastFrame=now
 const n64=current.g.system==="n64"
 const rewind=!n64&&!!(keys&4096),fast=!!(keys&2048),{history,core,g}=current
 const speed=rewind?(history.length?"◀◀   "+msg("Retour rapide"):msg("Début du retour")):fast?"▶▶   ×"+prefs.speed:""
 if($("speed").textContent!==speed){
  $("speed").textContent=speed
  $("speed").dataset.short=rewind?"◀◀":"×"+prefs.speed
  core.mute()
 }
 const rate=core.rate||59.7275,gameMask=n64?0xff013ff:1023
 clock+=dt*rate/1000;pendingKeys|=edge&gameMask
 let count=Math.floor(clock)
 if(!count)return
 clock-=count;g.seconds=(g.seconds||0)+count/rate
 if(rewind){
  while(count--&&history.length){
   const f=history.pop()
   if(f.ram?.length)core.loadSram(f.ram)
   if(core.restore(f.data))core.frame(0,true)
  }
  pendingKeys=0
 }else{
  count*=fast?prefs.speed:1
  const deadline=n64?performance.now()+26:Infinity
  while(count--){
   if(current.frame++%6===0&&!n64){
    history.push({data:core.snapshot(),ram:g.system==="gba"?core.sram():null})
    if(history.length>(g.system==="gba"?90:150))history.shift()
   }
   let mask=(keys&gameMask)|pendingKeys
   // Some N64 titles poll the controller only once every few video interrupts.
   // Hold a short Start tap across four VIs, without repeating a held button.
   if(n64){
    if(pendingKeys&8)current.startFrames=4
    if(current.startFrames>0){mask|=8;current.startFrames--}
   }
   core.frame(mask,fast)
   pendingKeys=0
   if(n64&&performance.now()>deadline)break
  }
  if(now>saveAt){saveAt=now+saveEvery();checkpoint().catch(storageError)}
 }
 drawGame(keys&1023)
}
const keyboard={KeyX:1,Enter:1,NumpadEnter:1,KeyZ:2,KeyW:2,Backspace:2,ShiftLeft:4,ShiftRight:4,Space:8,ArrowUp:16,ArrowDown:32,ArrowLeft:64,ArrowRight:128,KeyQ:256,KeyA:256,KeyE:512,Escape:1024,KeyP:1024,Tab:2048,KeyR:4096,F5:8192,F9:16384,KeyL:32768,KeyF:65536,KeyM:131072}
const held=new Set()
let padActive=false,prev=0,block=0,repeat=0,tapped=0,activeSlot=-1
const padState=new Map(),buttons=[1,2,32768,1024,256,512,4096,2048,4,8,8192,16384,16,32,64,128]
function device(isPad){
 if(padActive===isPad)return
 padActive=isPad
 if(playing)playHud.buttons()
 // Do not turn a held control from the previous device into a new press.
 prev=0;repeat=0;block=0
}
function stick(value,minus,plus,old){
 if(value < -((old&minus) ? .35 : .56))return minus
 if(value > ((old&plus) ? .35 : .56))return plus
 return 0
}
function keyBit(code){
 if(playing)return profiles.key(current.g.system,code)
 return (code==="PageUp"?4096:code==="PageDown"?2048:0)||keyboard[code]||0
}
function input(){
 const n64=playing&&current.g.system==="n64"
 if(!document.hasFocus())return 0
 const pads=navigator.getGamepads?.()||[]
 if(modal?.mapping)profiles.monitor(modal.mapping,pads)
 for(const i of padState.keys())if(!pads[i]?.connected)padState.delete(i)
 for(let i=0;i<pads.length;i++){
  const pad=pads[i]
  if(!pad?.connected)continue
  const old=padState.get(i)||0
  let mask=0
  const [x,y,rx,ry]=pad.axes
  if(playing)mask=profiles.padMask(current.g.system,pad,old)
  else{
   for(let j=0;j<buttons.length;j++)if(pad.buttons[j]?.pressed)mask|=buttons[j]
   if(Math.abs(x||0)>Math.abs(y||0))mask|=stick(x,64,128,old)
   if(Math.abs(x||0)<=Math.abs(y||0))mask|=stick(y,16,32,old)
  }
  if((playing&&(prefs.consoleMode||n64)||modal?.studio)&&Math.hypot(rx||0,ry||0)>.35)mask|=524288
  padState.set(i,mask)
  if((mask&~old)&&!tapped){
   if(!padActive||activeSlot!==i){
    device(true);activeSlot=i;block=old&mask
   }
  }
 }
 if(padActive&&!padState.has(activeSlot)){
  // A controller that runs out of battery pauses the game.
  device(false)
  if(playing)home()
 }
 const pad=padActive?pads[activeSlot]:null
 view3D.setStick(n64&&!(padState.get(activeSlot)&4)?0:pad?.axes[3]||0)
 if(pad&&modal?.studio)moveWithStick(modal.studio,pad.axes[2]||0,pad.axes[3]||0)
 if(pad)return padState.get(activeSlot)&~524288
 let keyboardMask=0
 for(const k of held)keyboardMask|=keyBit(k)
 return keyboardMask
}
window.addEventListener("keydown",ev=>{
 if(profiles.captureKey(ev))return
 if(modal?.studio&&ev.ctrlKey&&ev.code==="KeyS"){ev.preventDefault();if(!ev.repeat)act("custom:save");return}
 if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing)return
 if(ev.repeat){
  if(!modal?.editor&&keyBit(ev.code))ev.preventDefault()
  return
 }
 device(false)
 if(modal?.editor){
  if(ev.code==="Escape"||ev.code==="Enter"||ev.code==="NumpadEnter"){
   ev.preventDefault();act(ev.code==="Escape"?"close":"textOK")
  }else if(ev.code==="Tab")ev.preventDefault()
  else $("name")?.focus()
  return
 }
 if(ev.target.tagName==="INPUT"&&!modal?.studio)return
 if(!playing&&!modal&&inLibrary()&&ev.code==="KeyC"){ev.preventDefault();act("customize");return}
 if(modal?.studio&&["Minus","Equal","NumpadAdd","NumpadSubtract"].includes(ev.code)){
  ev.preventDefault();act(ev.code==="Minus"||ev.code==="NumpadSubtract"?"custom:less":"custom:more");return
 }
 if(ev.code==="F11"){ev.preventDefault();fullscreen();return}
 if(!playing&&ev.code==="Tab"){ev.preventDefault();tapped|=ev.shiftKey?256:512;return}
 if(!playing&&!modal&&inLibrary()&&library.length&&ev.key==="/"){ev.preventDefault();act("search");return}
 if(ev.code==="Escape"&&!playing&&!modal&&page!=="home"){ev.preventDefault();tapped|=262144;return}
 if(keyBit(ev.code)){
  ev.preventDefault()
  unlock();held.add(ev.code);tapped|=keyBit(ev.code)
 }
})
window.addEventListener("keyup",e=>held.delete(e.code))
window.addEventListener("pointerdown",unlock)
window.addEventListener("click",event=>{
 // Keep the displayed controller layout when its icon opens the controls guide.
 if(event.isTrusted&&!event.target.closest("#device"))device(false)
})
window.addEventListener("blur",()=>{held.clear();tapped=0;if(playing)home()})
window.addEventListener("pagehide",()=>{if(playing)home()})
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing)home()})
function loop(now){
 try{
  if(profiles.poll(now)){
   prev=0;tapped=0;requestAnimationFrame(loop);return
  }
  const oldPad=padActive
  let keys=input()|tapped;tapped=0
  block&=keys;keys&=~block
  let edge=keys&~prev
  const repeatMask=modal?.studio?(240|6144):240
  if((keys&repeatMask)!==(prev&repeatMask))repeat=now+350
  else if((keys&repeatMask)&&now>repeat){edge|=keys&repeatMask;repeat=now+(modal?.studio?.moving?70:135)}
  prev=keys
  if(edge)steer(true)
  if(!playing&&(oldPad!==padActive||lastPad!==padActive))hints()
  if(edge&65536)fullscreen()
  if(busy&&flight&&!ejecting&&(edge&1024)){
   if(playing)home()
   else if(flight.projected){
    // The pending launch still owns the timeline and will restore the game clock.
    setPlaying(true);uiSound("resume");flyToGame(true)
    edge&=~1024
   }
  }
  edge=shelfButton(edge,keys,now)
  if(insertion&&edge)insertion.input(edge)
  driftProjection(now)
  if(playing&&preview){
   run(now,keys,edge)
   if(playing)paintPreview(now)
  }
  if(!busy){
   if(playing)run(now,keys,edge)
   else if(edge){
    const from=focusNode
    navigate(edge)
    if((edge&242)&&from?.isConnected&&from!==focusNode)uiSound("tick",edge&80?-1:1)
   }
  }
 }catch(err){
  console.warn(err)
  if(playing&&current?.g.system==="n64"){
   // Preserve the last working checkpoint if a cartridge traps in WebAssembly.
   setPlaying(false);release();$("game").hidden=true;$("shell").hidden=false;$("speed").textContent="";show()
  }else if(playing)home()
  toast(msg("Action indisponible"))
 }
 requestAnimationFrame(loop)
}
