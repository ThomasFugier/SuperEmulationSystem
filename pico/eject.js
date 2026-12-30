let ejecting=false,exitPending=false
function requestExit(){
 if(ejecting||modal?.eject)return
 if(busy){
  insertion?.cancel()
  if(!exitPending){
   exitPending=true
   setTimeout(()=>{exitPending=false;requestExit()},100)
  }
  return
 }
 if(!current){
  busy=ejecting=true
  void closeProgram()
  return
 }
 requestEject(true)
}

function requestEject(quit=false){
 if(!current||busy||modal?.eject)return
 if(playing)home()
 const g=current.g,frame=$("pixels").toDataURL("image/png")
 const leave=quit?"Sauvegarder et quitter":"Sauvegarder et éjecter"
 openDialog('<div class="ejectMenu" style="--glow:'+systemGlow(g)+'"><div class="ejectScene" aria-hidden="true"><div class="ejectSlot"></div><div class="ejectBay"><div class="ejectCart">'+cart(g)+'</div></div></div>'+
  '<div class="ejectContent"><div class="ejectLabel'+(quit?"":" fill")+'">'+icon(quit?"power":"eject")+msg(quit?"Quitter SES":"Éjecter la cartouche")+'</div><h2>'+esc(g.title)+'</h2>'+
  '<div class="ejectMoment"><img alt="" src="'+frame+'"><p>'+msg("SES sauvegarde ta position. Tu reprendras exactement ici.")+'</p></div>'+
  '<button class="ejectChoice main"'+(quit?" data-quit":"")+' data-act="eject-confirm">'+icon(quit?"power":"eject")+msg(leave)+'</button>'+
  '<button class="ejectChoice" data-act="keep">'+icon("play")+msg("Continuer à jouer")+'</button><div id="modalHints"></div></div></div>',{eject:true,quit})
 $("sheet").setAttribute("aria-label",msg(quit?"Quitter SES":"Éjecter la cartouche")+" · "+g.title)
}

async function confirmExit(save=true){
 if(!current||playing||!modal?.eject||ejecting)return
 const quit=modal.quit
 ejecting=busy=true
 const menu=$("sheet").querySelector(".ejectMenu")
 $("sheet").inert=true
 menu.classList.add("saving")
 $("modalHints").textContent=msg("Sauvegarde en cours…")
 uiSound("confirm")
 try{
  // Resolve only after IndexedDB and each Windows backup have committed.
  if(save)await checkpoint()
 }catch(error){
  console.warn(error)
  $("sheet").inert=false
  busy=ejecting=false
  menu.classList.remove("saving")
  menu.querySelector(".ejectMoment").classList.add("failed")
  menu.querySelector("p").textContent=msg("Échec de la sauvegarde. La cartouche reste insérée. Vérifie l’espace libre et réessaie.")
  // Never trap the player in a game that cannot be saved.
  if(!menu.querySelector('[data-act="eject-unsaved"]'))$("modalHints").insertAdjacentHTML("beforebegin",
   '<button class="ejectChoice unsaved" data-act="eject-unsaved">'+icon("close")+msg(quit?"Quitter sans sauvegarder":"Éjecter sans sauvegarder")+'</button>')
  modalHints();focusAt(0);uiSound("error")
  return
 }
 $("sheet").inert=false
 closeDialog(false)
 settleFlight()
 $("shell").inert=true
 if(!quit){
  try{
   await unloadGame()
  }finally{
   $("shell").inert=false
   busy=ejecting=false
   block=input()
  }
  return
 }
 await closeProgram()
}

// The dock is independent of the selected game or active collection.
async function unloadGame(){
 const shell=$("shell"),dock=$("dock"),game=$("game")
 const cart=dock.querySelector(".cart"),box=cart?.getBoundingClientRect()
 const id=current.g.id
 const motion=canAnimate()&&box?.width
 uiSound("eject",!!motion);rumble("eject")
 release()
 game.hidden=true
 game.classList.remove("in3d","moving")
 $("speed").textContent=""
 shell.hidden=false
 show(libraryPage())
 if(!motion)return
 // Return the same cartridge to its slot on the shelf without a shutdown screen.
 const target=$("stage").querySelector('[data-rack="'+id+'"] .cart, [data-act="pick:'+id+'"] .face')
 const r=target?.getBoundingClientRect()
 const visible=r?.width&&r.top>0&&r.bottom<innerHeight
 const dx=visible?r.left+r.width/2-box.left-box.width/2:0
 const dy=visible?r.top+r.height/2-box.top-box.height/2:-box.height*.65
 const scale=visible?Math.min(r.width/box.width,r.height/box.height):.65
 const hero=target?.closest("#heroCart")
 if(hero)hero.style.visibility="hidden"
 Object.assign(cart.style,{position:"fixed",left:box.left+"px",top:box.top+"px",pointerEvents:"none",zIndex:8})
 document.body.append(cart)
 try{
  await cart.animate([
   {transform:"none",easing:"cubic-bezier(.15,.83,.2,1)"},
   {transform:"translateY(-7rem) rotate(-3deg)",offset:.34,easing:"cubic-bezier(.32,.08,.2,1)"},
   {transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")",opacity:1,offset:.87},
   {transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")",opacity:hero?1:0}
  ],{duration:480,fill:"forwards"}).finished
 }finally{
  cart.remove()
  if(hero)hero.style.visibility=""
 }
}

async function closeProgram(){
 await writes
 try{
  await powerOffScreen()
 }catch(error){console.warn(error)}
 release()
 drawDock()
 desktop.postMessage("closed")
}

async function powerOffScreen(){
 const layer=document.createElement("div")
 layer.id="shutdown"
 layer.setAttribute("aria-hidden","true")
 const motion=canAnimate()
 if(motion)layer.innerHTML='<i></i><i></i><span></span>'
 else layer.className="off"
 document.body.append(layer)
 if(!motion)return
 const options={duration:460,fill:"forwards"}
 const panels=[...layer.querySelectorAll("i")].map(panel=>panel.animate([
  {transform:"scaleY(0)",easing:"cubic-bezier(.53,.04,.62,.91)"},
  {transform:"scaleY(1)",offset:.55},
  {transform:"scaleY(1)"}
 ],options))
 const glow=layer.lastElementChild.animate([
  {opacity:0,transform:"scaleX(1)"},
  {opacity:0,transform:"scaleX(1)",offset:.43},
  {opacity:1,transform:"scaleX(1)",offset:.55},
  {opacity:.85,transform:"scale(.11,.8)",offset:.71},
  {opacity:0,transform:"scale(0,0)",offset:.9}
 ],options)
 await Promise.allSettled([...panels,glow].map(animation=>animation.finished))
}
