let focusNode=null
function candidates(){
 const parent=modal?$("sheet"):$("stage")
 if(modal?.mapping)return [...parent.querySelectorAll(".mapping button")]
 if(modal?.studio)return [...parent.querySelectorAll("#workshop .kit button:enabled")]
 if(modal?.editor&&!padActive)return [...parent.querySelectorAll(".row")]
 if(!modal&&$("stage").querySelector(".welcome"))return [...$("stage").querySelectorAll(".welcome button")]
 if(!modal&&parent.querySelector(".emptyShelf"))return [...parent.querySelectorAll(".emptyShelf button")]
 if(!modal&&page==="list")return [...$("grid").children]
 if(!modal&&page!=="home")return [...parent.querySelectorAll(".grid button,.console,.slotgrid button,.stack button,.settingsActions button"),...parent.querySelectorAll(".bar button")]
 if(!modal&&$("sessionActions"))return [...$("sessionActions").children]
 if(!modal&&$("receiver"))return [$("receiver")]
 return [...parent.querySelectorAll("button[data-act]")]
}
function focusOn(node){
 const moved=focusNode?.isConnected&&focusNode!==node
 focusNode?.classList.remove("onFocus")
 focusNode=node||null
 if(!focusNode)return
 focusNode.classList.add("onFocus")
 const idx=!modal&&$("shelfBar")?.contains(node)?-1:candidates().indexOf(node)
 if(idx>=0)focusIndex=idx
 if(!modal&&node.classList.contains("gameTile"))readTile(node)
 focusNode.scrollIntoView({block:"nearest",inline:"nearest"})
 if(moved)menuMotion.focus(node)
}
function focusAt(i){
 const a=candidates()
 focusOn(a[(i+a.length)%a.length])
}
function homeKeys(e){
 const tabs=$("tabs"),actions=$("actions")
 const bar=tabs.contains(focusNode)?tabs:actions.contains(focusNode)?actions:null
 if(e&8)return add()
 if(e&1)return act(focusNode?.dataset.act||"launch")
 if(e&48){
  if(bar)focusAt(0)
  else focusOn(e&16?tabs.querySelector(".on"):actions.querySelector("button"))
 }else if(e&192){
  const dir=e&64?-1:1
  if(!bar&&sessionHome())return focusAt(dir>0?1:0)
  if(!bar)return cycle(dir)
  const group=[...bar.querySelectorAll("button")]
  focusOn(group[(group.indexOf(focusNode)+dir+group.length)%group.length])
 }
}
function moveSelection(e){
 const nodes=candidates(),i=focusIndex,dir=e&80?-1:1,horizontal=e&192
 if(page==="settings"&&horizontal){
  if(focusNode?.dataset.act.startsWith("opt:"))return act(focusNode.dataset.act,dir)
  const group=focusNode?.closest(".stack")
  if(group){
   const other=group.nextElementSibling||group.previousElementSibling
   const index=[...group.querySelectorAll("button")].indexOf(focusNode)
   return focusOn(other.querySelectorAll("button")[index])
  }
 }
 if(page==="systems"&&!horizontal)return focusAt(i===nodes.length-1?0:nodes.length-1)
 if(page==="saves"&&$("stage").querySelector(".slotgrid")){
  if(i<4){
   if(horizontal)return focusAt(dir<0?(i%2?i-1:4+2*i):(i%2?i+3:i+1))
   if(dir<0&&i<2)return focusAt(nodes.length-1)
   return focusAt((i+2)%4)
  }
  if(horizontal)return focusAt(i<6?1:3)
  if(i===4&&dir<0)return focusAt(nodes.length-1)
 }
 focusAt(i+dir)
}
function navigate(e){
 if(!document.hasFocus())return
 if(e&1)menuMotion.press(focusNode)
 if(modal){
  if(modal.mapping)return profiles.move(e)
  if(modal.studio)return workshopKeys(modal.studio,e)
  if(e&(2|1024))return closeDialog()
  if(modal.editor)return editKeys(e)
  if(e&240)focusAt(focusIndex+(e&80?-1:1))
  else if(e&9)act(focusNode?.dataset.act)
  return
 }
 if(e&1024&&current){launch(current.g);return}
 if(inLibrary()&&library.length){
  if(e&6144)return chooseCollection(collections[(collections.indexOf(prefs.filter)+(e&4096?-1:1)+collections.length)%collections.length])
  if(e&8)return add()
  if(e&240&&moveShelf(e))return
  if(e&1&&($("shelfBar")?.contains(focusNode)||$("tabs").contains(focusNode)))return act(focusNode.dataset.act)
 }
 if(e&768){
  let i=tabs.findIndex(t=>t[0]===(page==="list"?"home":page))
  uiSound("tab",e&256?-1:1)
  const target=tabs[(i+(e&256?3:1))%4][0]
  show(target==="home"?lastShelf:target);return
 }
 if(e&(1026|262144)){
  if(inLibrary()&&!sessionHome()&&query)return act("clear")
  if(page==="list"&&backPage){uiSound("back");show(backPage)}
  else if(inLibrary()&&($("shelfBar")?.contains(focusNode)||$("tabs").contains(focusNode)))focusAt(focusIndex)
  else if(page==="list"&&$("actions").contains(focusNode))focusAt(focusIndex)
  else if(page==="list"){uiSound("back");show("home")}
  else if(page!=="home"){uiSound("back");show(lastShelf)}
  else if($("receiver")&&focusNode!==$("receiver"))focusAt(0)
  else if(current)launch(current.g)
  return
 }
 if(e&32768)return switchLayout(alternateLayout())
 if(e&131072||(e&4&&padActive)){manage();return}
 if(page==="home"&&$("receiver"))return homeKeys(e)
 if(e&9){act(focusNode?.dataset.act);return}
 if(e&240)moveSelection(e)
}
// Dispatch on the original click so Windows file pickers retain user activation.
function clickCommand(command){
 if(busy)return
 if(playing){
  if(command==="home")home()
  if(command==="view")view3D.toggle()
  return
 }
 switch(command){
 case "previous":return navigate(256)
 case "next":return navigate(512)
 case "resume":return act("resume")
 case "back":return navigate(2)
 case "confirm":
  if(modal?.editor&&!padActive)return act("textOK")
  return navigate(1)
 case "save":return act("custom:save")
 case "cover":case "move":case "less":case "more":return act("custom:"+command)
 case "left":case "right":case "up":case "down":
  if(modal?.studio?.moving)workshopKeys(modal.studio,{left:64,right:128,up:16,down:32}[command])
 }
}
function act(s,dir=1){
 if(!s||busy||playing)return
 dispatch(s,dir).catch(err=>{console.warn(err);warnUser(msg("Impossible de terminer cette action"))})
}
async function dispatch(s,dir){
 const [op,key]=s.split(":"),g=selected(),n=Number(key)
 switch(op){
 case "tab":
  uiSound("tab")
  if(key==="list"){query="";backPage=page==="saves"?"saves":"";show("list")}
  else if(key==="home"){backPage="";show(lastShelf)}
  else show(key)
  break
 case "layout":switchLayout(key);break
 case "clear":query="";uiSound("back");show(page);break
 case "go":cycle(n);break
 case "add":add();break
 case "manage":manage();break
 case "customize":openWorkshop();break
 case "shareArt":if(modal?.returnStudio)shareArtwork(modal.returnStudio,key);break
 case "custom":await workshopAction(modal?.studio,key);break
 case "paint":if(modal?.studio)setPaint(modal.studio,n);break
 case "discard":closeDialog(true,true,true);break
 case "files":case "folder":case "art":case "import":{
  uiSound("confirm")
  const chooser=$(op==="import"?"save":op)
  try{
   if(chooser.showPicker)chooser.showPicker()
   else chooser.click()
  }catch(err){
   if(err.name!=="NotAllowedError")throw err
   toast(msg("Appuie sur Entrée pour ouvrir le sélecteur de fichiers de Windows."))
  }
  break
 }
 case "pick":{
  const game=library.find(item=>item.id===key)
  if(!game)return
  if(backPage){selectGame(key);remember();uiSound("confirm");show(backPage);break}
  focusOn($("grid")?.querySelector('[data-act="pick:'+key+'"]'))
  gameDetails(game)
  break
 }
 case "play-detail":{
  const game=modal?.gameDetails
  if(!game)return
  closeDialog(true,false)
  await launch(game)
  break
 }
 case "resume":if(current)launch(current.g);break
 case "launch":launch(sessionHome()?current.g:g);break
 case "restart":ask(msg("Redémarrer le jeu ?"),msg("La sauvegarde faite depuis le jeu sera conservée. La reprise automatique repartira de l’écran titre."),()=>launch(g,-1));break
 case "star":
  g.star=!g.star;await saveMeta(g);uiSound(g.star?"success":"close");show(page);if(g.star)menuMotion.saved($("title")?.querySelector("svg")||focusNode?.querySelector(".favorite"));toast(g.star?msg("Ajouté aux favoris"):msg("Retiré des favoris"));break
 case "search":if(!sessionHome())textEditor(op);break
 case "type":typeKey(n);break
 case "textOK":{
  const v=$("name").value.trim()
  if(modal.editor==="search"){query=v;uiSound("confirm");show(page);break}
  if(!v)return warnUser(msg("Choisis un nom"))
  if(modal.returnStudio){modal.returnStudio.title=v;workshop(modal.returnStudio)}
  break
 }
 case "remove":ask(msg("Retirer ce jeu ?"),msg("Tes sauvegardes seront conservées. Tu pourras réimporter la même cartouche à tout moment."),async()=>{
  await removeGame(g);if(current?.g===g)release()
  if(!library.length){prefs.filter="all";query=""}
  show(inLibrary()?page:libraryPage());remember();toast(msg("Jeu retiré"))
 });break
 case "filter":chooseCollection(key);break
 case "collections":collectionPicker();break
 case "sort":
  if(!key){sortPicker();break}
  if(Object.hasOwn(orders,key)){
   uiSound("tick");prefs.sort=key;remember();show(page)
  }
  break
 case "slot":point(n);break
 case "load":if(n)loadPoint(n);else launch(g);break
 case "write":{
  const write=async()=>{
   if(current?.g===g)await checkpoint(n)
   else{
    const copy=await read(stateKey(g,0))
    if(!copy)throw Error()
    g.slots[n]={...g.slots[0]}
    await batch([[gameKey(g),g],[stateKey(g,n),copy]])
   }
   show("saves");focusAt(n);menuMotion.saved(focusNode);uiSound("success");toast(msg("Point {n} enregistré",n))
  }
  if(g.slots[n])ask(msg("Remplacer le point {n} ?",n),msg("Tu perdras le point précédent."),write)
  else await write()
  break
 }
 case "delete":ask(msg("Supprimer cette sauvegarde ?"),msg("Les autres points et la sauvegarde du jeu seront conservés."),async()=>{
  delete g.slots[n]
  await batch([[gameKey(g),g],[stateKey(g,n),null]])
  if(!n&&current?.g===g)release()
  show("saves")
 });break
 case "export":await exportSlot(g,n);uiSound("confirm");break
 case "exportRam":{
  const data=await read("sav:"+g.id)
  if(!data)return warnUser(msg("Utilise d’abord la sauvegarde dans le jeu."))
  saveFile(g.title+".sav",data);uiSound("confirm");break
 }
 case "helpSaves":
  dialog(msg("Tes sauvegardes"),msg("La reprise automatique garde ta position toutes les 12 secondes et au retour à l’accueil. Les trois points manuels sont indépendants. Exporte un point .ses pour reprendre exactement au même endroit ou un fichier .sav pour transférer ta partie vers un autre émulateur."),cancel());break
 case "controls":profiles.open();break
 case "bind":if(modal?.mapping)profiles.action(key);break
 case "bindApply":modal?.applyBinding?.();break
 case "data":dataFolder();break
 case "data-open":case "data-pick":if(modal?.folder)desktop.postMessage(op);break
 case "data-confirm":await changeDataFolder();break
 case "about":dialog("Super Emulation System · v"+appVersion,msg("Tes jeux et sauvegardes restent sur cet appareil. Exporte tes parties avant de supprimer le dossier Data. Les jaquettes automatiques utilisent uniquement les titres publics reconnus. Aucun fichier de jeu n’est envoyé."),'<small>Game Boy · binjgb (MIT) — Ben Smith<br>Game Boy Advance · mGBA + wasm-gaming (MPL 2.0)<br>Nintendo 64 · N64Wasm (Neil Barkhina)  + ParaLLEl N64<br>'+msg("Catalogue")+' · Libretro / No-Intro (CC BY-SA 4.0)<br>'+msg("Images")+' · Libretro Thumbnails</small>'+cancel());break
 case "language":
  dialog(msg("Langue"),"",Object.entries(languages).map(([code,name])=>row("lang:"+code,"globe",name,prefs.language===code?icon("check"):"")).join("")+cancel())
  focusAt(Object.keys(languages).indexOf(prefs.language));break
 case "lang":
  if(!Object.hasOwn(languages,key))break
  uiSound("confirm");prefs.language=key;applyLanguage();remember();show("settings")
  focusOn($("stage").querySelector('[data-act="language"]'));break
 case "opt":{
  const index=candidates().findIndex(button=>button.dataset.act===s)
  if(key==="volume")prefs.volume=(prefs.volume+dir*10+110)%110
  else if(key==="uiVolume")prefs.uiVolume=(prefs.uiVolume+dir+3)%3
  else if(key==="cameraZoom")prefs.cameraZoom=view3D.zoomStep(dir,true)
  else if(key==="speed")prefs.speed=[2,3,4,6][([2,3,4,6].indexOf(prefs.speed)+dir+4)%4]
  else prefs[key]=!prefs[key]
  if(typeof prefs[key]==="boolean")uiSound("switch",prefs[key])
  else uiSound("adjust",key==="volume"?prefs.volume/100:key==="uiVolume"?prefs.uiVolume/2:key==="speed"?prefs.speed/6:prefs.cameraZoom)
  remember();show("settings");focusAt(index)
  menuMotion.liftText(focusNode?.querySelector("strong"),dir)
  if(key==="online"&&prefs.online)fetchArt(library)
  break
 }
 case "exit":requestExit();break
 case "eject":requestEject();break
 case "eject-confirm":await confirmExit();break
 case "full":fullscreen();break
 case "close":closeDialog();break
 case "yes":{const fn=modal.callback;closeDialog(true,false);uiSound("confirm");await fn();break}
 }
}
async function fetchArt(games){
 for(const g of games){
  if(await getArt(g)&&!playing&&!modal&&!busy&&["home","list"].includes(page)&&document.activeElement?.tagName!=="INPUT"){
   if(page==="list"){
    const face=$("grid")?.querySelector('[data-act="pick:'+g.id+'"] .face')
    if(face){
     const img=new Image()
     img.alt="";img.decoding="async"
     face.firstElementChild.replaceWith(img)
     coverObserver.observe(img)
    }
   }else if(!$("heroCart")?.classList.contains("drag"))show(page)
  }
 }
}
async function ingest(files){
 if(!files.length||busy||playing)return
 busy=true;closeDialog()
 const added=[];let duplicates=0,invalid=0
 const games=files.filter(f=>/\.(gb|gbc|gba|n64|z64|v64)$/i.test(f.name))
 try{
  for(const [i,f] of games.entries()){
   $("notice").textContent=msg("Ajout des jeux")+" · "+(i+1)+" / "+games.length
   try{
    const g=await readROM(f)
    if(g)added.push(g);else duplicates++
   }catch(err){
    if(err.name==="QuotaExceededError"){toast(msg("Stockage plein"));break}
    invalid++
   }
  }
  if(added.length){
   query="";if(!added.some(g=>g.system===prefs.filter))prefs.filter="all"
   selectGame(added.find(g=>g.system===prefs.filter)?.id||added[0].id);remember()
   show()
   navigator.storage?.persist?.().catch(()=>{})
  }
  uiSound(added.length?"success":"error")
  toast([added.length?msg(added.length===1?"{n} jeu ajouté":"{n} jeux ajoutés",added.length):"",duplicates?msg(duplicates===1?"{n} déjà présent":"{n} déjà présents",duplicates):"",invalid?msg(invalid===1?"{n} incompatible":"{n} incompatibles",invalid):""].filter(Boolean).join(" · ")||msg("Choisis un jeu Game Boy, Advance ou Nintendo 64"))
 }finally{busy=false}
 fetchArt(added)
}
function tickTime(){
 $("time").textContent=new Date().toLocaleTimeString(prefs.language,{hour:"2-digit",minute:"2-digit"})
}
async function boot(){
 await initStore()
 applyLanguage()
 await startIntro()
 $("expand").innerHTML=icon("full");$("expand").onclick=fullscreen
 playHud.init()
 view3D.init()
 $("logo").onclick=()=>{uiSound("back");show()}
 let hover=null
 document.addEventListener("pointermove",e=>{
  if(playing||busy||e.buttons||e.pointerType!=="mouse"||(!e.movementX&&!e.movementY))return
  const next=e.target.closest("button")
  if(next&&next!==hover&&!next.disabled)uiSound("hover")
  hover=next
 })
 $("stage").addEventListener("contextmenu",e=>{
  const tile=e.target.closest(".gameTile")
  if(!tile||busy||playing||modal)return
  e.preventDefault();focusOn(tile);manage()
 })
 $("dialog").onclick=e=>{if(e.target===$("dialog"))act("close")}
 document.addEventListener("click",ev=>{
  const button=ev.target.closest("button")
  if(!button||button.disabled)return
  if(button.dataset.command)return clickCommand(button.dataset.command)
  if(!modal&&!busy&&button.closest(".settings")&&!button.dataset.act?.startsWith("opt:"))focusOn(button)
  if(button.dataset.act)act(button.dataset.act,ev.target.closest("[data-dir]")?.dataset.dir==="-1"?-1:1)
 })
 for(const id of ["folder","files","art","save"])$(id).onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value=""
  if(!files.length)return
  try{
   if(id==="art"){
    await loadWorkshopCover(files[0])
   }else if(id==="save")await importSave(selected(),files[0])
   else await ingest(files)
  }catch(err){warnUser(err.message)}
 }
 window.addEventListener("dragover",e=>{e.preventDefault();if(!playing&&!modal)$("drop").hidden=false})
 window.addEventListener("dragleave",e=>{if(!e.relatedTarget)$("drop").hidden=true})
 window.addEventListener("drop",e=>{
  e.preventDefault();$("drop").hidden=true
  if(modal?.studio&&e.dataTransfer.files[0])return loadWorkshopCover(e.dataTransfer.files[0])
  if(!modal)ingest([...e.dataTransfer.files]).catch(storageError)
 })
 $("search")?.blur()
 tickTime();setInterval(tickTime,15000)
 show();revealMenu();requestAnimationFrame(loop)
}
boot().catch(err=>{$("splash")?.remove();console.error(err);$("notice").textContent=msg("Impossible d’ouvrir la bibliothèque. Vérifie l’accès au dossier Data.")})
