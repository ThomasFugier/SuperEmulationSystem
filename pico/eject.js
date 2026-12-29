let ejecting=false,exitPending=false
function requestExit(){
 if(ejecting||modal?.eject)return
 if(busy){
  if(!exitPending){
   exitPending=true
   setTimeout(()=>{exitPending=false;requestExit()},100)
  }
  return
 }
 if(!current){
  writes.then(()=>desktop.postMessage("closed"))
  return
 }
 requestEject(true)
}

function requestEject(quit=false){
 if(!current||busy||modal?.eject)return
 if(playing)home()
 const title=current.g.title
 const detail=quit?msg("Ta position sera sauvegardée avant la fermeture. Pour sauvegarder aussi dans le jeu, retourne d’abord à ta partie."):msg("Ta partie sera sauvegardée et tu reviendras à la bibliothèque.")
 dialog(quit?msg("Quitter SES ?"):msg("Éjecter la cartouche ?"),detail,
  row("close","back",msg("Annuler"))+row("eject-confirm","eject",quit?msg("Sauvegarder et quitter"):msg("Sauvegarder et éjecter"),arrow,"primary"))
 modal.eject=true
 modal.quit=quit
 const label=document.createElement("div")
 label.className="exitGame"
 label.textContent=title
 $("sheet").prepend(label)
}

async function confirmExit(){
 if(!current||playing||!modal?.eject||ejecting)return
 const quit=modal.quit
 ejecting=busy=true
 $("sheet").inert=true
 $("modalHints").textContent=msg("Sauvegarde en cours…")
 uiSound("confirm")
 try{
  // Resolve only after IndexedDB and each Windows backup have committed.
  await checkpoint()
 }catch(error){
  console.warn(error)
  $("sheet").inert=false
  busy=ejecting=false
  $("sheet").querySelector("p").textContent=msg("Échec de la sauvegarde. La cartouche reste insérée. Vérifie l’espace libre et réessaie.")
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
 try{
  await ejectCartridge()
 }catch(error){console.warn(error)}
 release()
 drawDock()
 desktop.postMessage("closed")
}

// The dock is independent of the selected game or active collection.
async function unloadGame(){
 const shell=$("shell"),dock=$("dock"),game=$("game")
 const cart=dock.querySelector(".cart"),box=cart?.getBoundingClientRect()
 const id=current.g.id
 const motion=canAnimate()&&box?.width
 uiSound("eject",!!motion)
 release()
 game.hidden=true
 game.classList.remove("in3d","moving")
 $("speed").textContent=""
 shell.hidden=false
 backPage=""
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

async function ejectCartridge(){
 const shell=$("shell"),dock=$("dock"),cart=dock.querySelector(".cart")
 const layer=document.createElement("div")
 layer.id="shutdown"
 const logo=$("logo").querySelector("svg").cloneNode(true)
 logo.querySelector("[id]")?.removeAttribute("id")
 layer.append(logo);shell.append(layer)
 shell.classList.add("ejecting")
 const motion=canAnimate()
 uiSound("eject",motion)
 if(!motion){dock.hidden=true;return}
 // Lift the actual cartridge out of the slot, then recede into the logo.
 const box=cart.getBoundingClientRect()
 const y=(innerHeight-box.height)/2-box.top
 const lift=cart.animate([
  {transform:"none",offset:0},
  {transform:"translateY(.6rem)",offset:.1,easing:"cubic-bezier(.15,.83,.2,1)"},
  {transform:"translateY("+(y-12)+"px) rotate(-2deg)",offset:.51},
  {transform:"translateY("+y+"px)",offset:.66,opacity:1,easing:"ease-in"},
  {transform:"translateY("+y+"px) scale(.66)",offset:1,opacity:0}
 ],{duration:890,fill:"forwards"})
 layer.animate({opacity:[0,1]},{duration:380,easing:"ease-out"})
 const reveal=logo.animate({opacity:[0,1],scale:[.85,1]},{duration:250,delay:795,fill:"both",easing:"ease-out"})
 await lift.finished
 dock.hidden=true
 await reveal.finished
}
