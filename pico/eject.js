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
 if(playing)home()
 const title=current.g.title
 dialog(msg("Éjecter et quitter ?"),msg("Ta position sera sauvegardée avant la fermeture. Pour sauvegarder aussi dans le jeu, retourne d’abord à ta partie."),
  row("close","back",msg("Annuler"))+row("eject-confirm","eject",msg("Sauvegarder et quitter"),arrow,"primary"))
 modal.eject=true
 const label=document.createElement("div")
 label.className="exitGame"
 label.textContent=title
 $("sheet").prepend(label)
}

async function confirmExit(){
 if(!current||playing||!modal?.eject||ejecting)return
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
 try{
  await ejectCartridge()
 }catch(error){console.warn(error)}
 release()
 drawDock()
 desktop.postMessage("closed")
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
