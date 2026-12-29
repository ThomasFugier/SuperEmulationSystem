let page="home",modal=null,busy=false,focusIndex=0,lastPad=false,toastTimer,query="",backPage="",pointerTimer
const tabs=[["home","games","Jeux"],["systems","pad","Consoles"],["saves","save","Sauvegardes"],["settings","settings","Réglages"]]
const duration=g=>g.seconds>=3600?msg("{n} h {m} min",Math.floor(g.seconds/3600),Math.floor(g.seconds/60%60)):g.seconds>=60?msg("{n} min",Math.floor(g.seconds/60)):g.seconds?msg("Moins d’une minute"):""
const stamp=date=>new Date(date).toLocaleString(prefs.language,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})
const selected=()=>library.find(g=>g.id===prefs.selected)||visibleGames()[0]
const arrow=icon("next")
const row=(action,symbol,title,value=arrow,cls="")=>'<button class="row '+cls+'" data-act="'+action+'"><span>'+icon(symbol)+title+'</span><strong>'+value+'</strong></button>'
const pill=(action,symbol,title,cls="")=>'<button class="pill '+cls+'" data-act="'+action+'">'+icon(symbol)+title+'</button>'
function warnUser(s){uiSound("error");toast(s)}
function toast(s,short="!"){
 const target=$(playing?"playNotice":"notice")
 if(playing)target.dataset.short=short
 target.replaceChildren(s);clearTimeout(toastTimer)
 menuMotion.pop(target,.87,310)
 toastTimer=setTimeout(()=>target.textContent="",2600)
}
function visibleGames(){
 const q=query.toLocaleLowerCase(prefs.language)
 const games=library.filter(g=>(prefs.filter==="all"||prefs.filter===g.system||prefs.filter==="favorites"&&g.star)&&(!q||g.title.toLocaleLowerCase(prefs.language).includes(q)))
 return games.sort((a,b)=>prefs.sort==="name"?a.title.localeCompare(b.title,prefs.language):prefs.sort==="added"?b.added-a.added:(b.last||0)-(a.last||0)||b.added-a.added)
}
function cart(g){
 const tone=shellColor(g)
 const stamp={gb:"GAME BOY",gbc:"GAME BOY COLOR",gba:"GAME BOY ADVANCE",n64:"NINTENDO 64"}[g.system]
 return '<span class="cart '+g.system+(g.paint?" painted":"")+" "+shellFinish(g)+'" style="--base:'+tone+'"><span class="stamp"><b>'+stamp+'</b></span><i class="groove"></i><span class="label">'+(g.art?'<img '+frameStyle(g.frame)+' alt="" src="'+g.art+'">':'<strong>'+esc(g.title)+'</strong>')+'</span><i class="arrow"></i></span>'
}
// Mouse shortcuts mirror the active selection without entering its focus loop.
function hint(command,pad,key,label){
 return '<button type="button" class="hint" data-command="'+command+'"><kbd>'+esc(padActive?pad:key)+'</kbd>'+esc(label)+'</button>'
}
function confirmationHints(){
 return hint("back","B",msg("Échap"),msg("Retour"))+hint("confirm","A",msg("Entrée"),msg("Valider"))
}
function cycleValue(value){
 return '<span class="adjust"><span data-dir="-1">‹</span>'+value+'<span data-dir="1">›</span></span>'
}
function hints(){
 lastPad=padActive
 const footerChoice=$("actions").contains(focusNode)?focusNode.dataset.act:null
 $("shell").classList.toggle("using-pad",padActive)
 const index=tabs.findIndex(t=>t[0]===(page==="list"?"home":page))
 $("prevTab").textContent=padActive?"LB":"Q"
 $("nextTab").textContent=padActive?"RB":"E"
 $("prevTab").title=msg(tabs[(index+tabs.length-1)%tabs.length][2])
 $("nextTab").title=msg(tabs[(index+1)%tabs.length][2])
 const deviceIcon=icon(padActive?"pad":"keys")
 $("device").innerHTML=deviceIcon
 const guide=$("stage").querySelector('.settings [data-act="controls"] svg')
 if(guide)guide.outerHTML=deviceIcon
 $("device").title=msg("Commandes")
 $("device").setAttribute("aria-label",msg("Commandes"))
 $("hints").className=padActive?"pad":""
 const browsing=inLibrary()&&library.length
 const main=browsing&&(sessionHome()||visibleGames().length)
 const shortcut=$("shelfBar")?.querySelector(".swap kbd")
 if(shortcut)shortcut.textContent=padActive?"X":"L"
 const back=page==="home"||browsing&&!backPage?"":hint("back","B",msg("Échap"),msg("Retour"))
 const resume=current&&!sessionHome()
  ?'<button class="hint" data-command="resume" title="'+esc(current.g.title)+'">'+icon("play")+'<b>'+esc(current.g.title)+'</b><kbd>'+(padActive?"Y":"P")+'</kbd>'+msg("Reprendre")+'</button>'
  :""
 $("hints").innerHTML=resume+back+hint("confirm","A",msg("Entrée"),msg(page==="list"&&focusNode?.classList.contains("gameTile")&&!backPage?"Détails du jeu":"Valider"))
 let actions=""
 if(browsing){
  if(!current)actions='<button data-act="add">'+icon("plus")+msg("Ajouter")+'</button>'
  else if(!sessionHome())actions='<button data-act="eject">'+icon("eject")+msg("Éjecter")+'</button>'
  if(main){
   const help=padActive?msg("Maintenir X"):"C"
   const manage=msg("Gérer")+" · "+(padActive?"⧉":"M")
   actions+='<button data-act="customize" title="'+msg("Modifier le jeu")+' · '+help+'"><kbd class="'+(padActive?"editHold":"")+'">'+help+'</kbd>'+msg("Modifier")+'</button>'
   actions+='<button data-act="manage" aria-label="'+msg("Gérer")+'" title="'+manage+'">'+icon("more")+'</button>'
  }
 }
 $("actions").innerHTML=actions
 if(footerChoice&&!modal)focusOn($("actions").querySelector('[data-act="'+footerChoice+'"]'))
 if(modal?.editor)editorMode()
 if(modal?.guide)controls()
 if(modal)modalHints()
}
let lastShelf
function show(next=libraryPage(),dir=0){
 if(!library.length&&next==="list")next="home"
 if(next!=="list")backPage=""
 const transition=menuMotion.capture(next,dir)
 settleFlight()
 closeDialog(false);focusOn(null)
 page=next;focusIndex=0
 if(inLibrary()&&!backPage)lastShelf=current?"home":page
 if(sessionHome())prefs.selected=current.g.id
 const active=page==="list"?"home":page
 $("shell").classList.toggle("sub",page!=="home")
 $("shell").classList.toggle("still",!prefs.animation)
 $("tabs").innerHTML=tabs.map(([id,n,t])=>'<button class="'+(id===active?"on":"")+'" data-act="tab:'+id+'">'+icon(n)+msg(t)+'</button>').join("")
 const pages={home:scene,list:browse,systems:consoles,saves:saves,settings:settings}
 $("stage").innerHTML=(inLibrary()?shelfBar():"")+pages[page]()
 observeCovers();drawDock();drawProjection()
 if(page==="home"){dragCart();focusAt(0)}
 else{
  if(page==="systems")focusIndex=Math.max(0,systemFilters.indexOf(prefs.filter))
  if(page==="list"&&$("grid"))focusIndex=Math.max(0,[...$("grid").children].findIndex(x=>x.dataset.act==="pick:"+prefs.selected))
  focusAt(focusIndex)
 }
 hints();menuMotion.reveal(transition)
}
const systemGlow=g=>g.system==="n64"?"#88aef7":g.system==="gba"?"#bbaaff":g.system==="gbc"?"#60e3c2":"#bccedf"
function scene(){
 // A paused session owns the entire home scene, regardless of the grid cursor.
 const paused=!!current
 const games=paused?[current.g]:visibleGames()
 if(!library.length)return '<section class="welcome"><div class="family">'+Object.keys(systems).map(machine).join("")+'</div><h1>'+msg("Ta première cartouche")+'</h1><p>Game Boy · Game Boy Color · Game Boy Advance · Nintendo 64</p>'+pill("add","plus",msg("Ajouter des jeux"),"primary")+'</section>'
 if(!games.length)return emptyShelf()
 const g=games.find(game=>game.id===prefs.selected)||games[0]
 if(!paused&&(prefs.selected!==g.id||prefs.cursors?.[prefs.filter]!==g.id))selectGame(g.id)
 const index=games.indexOf(g)
 $("shell").style.setProperty("--glow",systemGlow(g))
 const side=(dir,side)=>{
  const game=games[(index+dir+games.length)%games.length]
  const behind=games[(index+dir*2+games.length)%games.length]
  const extra=games.length>4||games.length===4&&dir>0?'<button class="neighbor deep '+side+'" data-rack="'+behind.id+'" data-act="go:'+(dir*2)+'" aria-label="'+esc(behind.title)+'">'+cart(behind)+'</button>':""
  return extra+'<button aria-label="'+esc(game.title)+'" class="step '+side+'" data-act="go:'+dir+'">'+icon(dir<0?"back":"next")+'</button>'+(games.length>2||dir>0?'<button class="neighbor '+side+'" data-rack="'+game.id+'" data-act="go:'+dir+'">'+cart(game)+'</button>':"")
 }
 const center=paused?projection():'<button id="heroCart" data-rack="'+g.id+'" aria-label="'+msg("Insérer la cartouche")+'">'+cart(g)+'</button>'
 const controls=paused
  ?'<div id="sessionActions"><button id="receiver" class="pill" data-act="launch"><span class="center">'+icon("play")+msg("Reprendre")+'</span></button>'+pill("eject","eject",msg("Éjecter"))+'</div>'
  :'<button id="receiver" data-act="launch"><span class="center">'+msg("Jouer")+'</span></button>'
 return '<div id="scene" class="'+(paused?"projecting":"")+'"><div id="title"><h1>'+esc(g.title)+'</h1><div class="line">'+(g.star?icon("heart"):"")+systems[g.system]+(paused?'<span class="badge">'+msg("En pause")+'</span>':"")+'</div></div><div id="rack">'+(games.length>1?side(-1,"left")+side(1,"right"):"")+center+'</div>'+controls+'</div>'
}
// The rack ends inside the slot. Leave just the cartridge's top grip visible.
function seatDistance(b){
 const cart=b.firstElementChild,grip=cart.querySelector(".stamp")
 return b.parentElement.clientHeight-b.offsetTop-cart.offsetTop-grip.offsetTop-grip.offsetHeight-3
}
function dragCart(){
 const b=$("heroCart")
 if(!b)return
 let origin=null,seat=0,grabbed=false
 b.onpointerdown=e=>{
  if(busy||e.button!==0)return
  menuMotion.stop(b.firstElementChild)
  grabbed=false;seat=seatDistance(b)
  b.setPointerCapture(e.pointerId);origin=[e.clientX,e.clientY];b.classList.add("drag")
 }
 b.onpointermove=e=>{
  if(!origin)return
  const dy=Math.max(-25,Math.min(seat,e.clientY-origin[1]))
  const dx=(e.clientX-origin[0])*.48*Math.max(0,1-Math.max(0,dy)/(innerHeight*.09))
  if(!grabbed&&Math.hypot(dx,dy)>6){grabbed=true;uiSound("grab")}
  $("scene").classList.toggle("near",dy>innerHeight*.06)
  b.style.translate=dx+"px "+dy+"px"
 }
 b.onpointercancel=()=>{origin=null;$("scene").classList.remove("near");b.classList.remove("drag");b.style.translate=""}
 b.onpointerup=e=>{
  if(!origin)return
  const dx=e.clientX-origin[0],dy=e.clientY-origin[1]
  b.onpointercancel()
  if(Math.abs(dx)>innerWidth*.06&&Math.abs(dx)>dy)cycle(dx<0?1:-1)
  else if(dy>innerHeight*.06||Math.hypot(dx,dy)<12){
   if(dy>innerHeight*.06){
    b.classList.add("released")
    b.style.setProperty("--from",Math.min(seat,dy)+"px")
   }
   launch(selected())
  }else if(grabbed)uiSound("close")
 }
}
function cycle(dir){
 if(current)return
 const gs=visibleGames()
 if(gs.length<2)return
 uiSound("cycle",dir)
 const g=gs[(gs.indexOf(selected())+gs.length+dir)%gs.length]
 selectGame(g.id);show(page,dir)
}
function consoles(){
 return '<section class="panel"><div class="bar"><h1>'+msg("Consoles")+'</h1>'+pill("add","plus",msg("Ajouter des jeux"))+'</div><div class="consoles">'+systemFilters.map(s=>{
 const n=library.filter(g=>s==="all"||g.system===s).length
 return '<button class="console" data-act="filter:'+s+'">'+machine(s)+'<b>'+(systems[s]||msg("Toutes"))+'</b><small>'+msg(n===1?"{n} jeu":"{n} jeux",n)+'</small></button>'
 }).join("")+'</div></section>'
}
function saves(){
 const g=selected()
 if(!g)return library.length?'<section class="emptyShelf">'+icon("save")+'<h1>'+msg("Aucun jeu dans cette sélection")+'</h1>'+pill("filter:all","games",msg("Tous les jeux"),"primary")+'</section>':scene()
 return '<section class="panel"><div class="bar"><h1>'+esc(g.title)+'</h1>'+pill("tab:list","grid",msg("Changer de jeu"))+'</div><div class="split"><div class="slotgrid">'+[0,1,2,3].map(n=>{
  const slot=g.slots[n]
  return '<button class="tile" data-act="slot:'+n+'"><div class="cover">'+(slot?.preview?'<img alt="" src="'+slot.preview+'">':icon(slot?"save":n?"plus":"clock"))+'</div><b>'+(n?msg("Point {n}",n):msg("Reprise auto"))+'</b><small>'+(slot?stamp(slot.date):msg("Vide"))+'</small></button>'
 }).join("")+'</div><div class="stack">'+row("launch","play",g.slots[0]?msg("Reprendre"):msg("Jouer"),arrow,"primary")+row("restart","restart",msg("Redémarrer le jeu"))+row("exportRam","down",msg("Exporter la sauvegarde du jeu"),".sav")+row("import","up",msg("Importer une sauvegarde"),".sav / .ses")+row("helpSaves","save",msg("Comment ça marche ?"))+'</div></div></section>'
}
function settings(){
 const group=(title,rows)=>'<section class="stack"><h2>'+msg(title)+'</h2>'+rows+'</section>'
 const toggle=(enabled,label)=>'<span class="toggle" data-on="'+enabled+'">'+msg(enabled?label:"Non")+'</span>'
 const game=group("Jeu",
  row("opt:consoleMode","pad",msg("Vue de jeu"),cycleValue(msg(prefs.consoleMode?"Console 3D":"Jeu seul")))+
  (prefs.consoleMode?row("opt:cameraZoom","full",msg("Zoom 3D"),cycleValue(view3D.zoomLabel())):row("opt:sides","full",msg("Bords de l’écran"),cycleValue(msg(prefs.sides?"Floutés":"Noirs"))))+
  row("opt:volume","audio",msg("Volume"),cycleValue(prefs.volume+" %"))+
  row("opt:speed","forward",msg("Avance rapide"),cycleValue("×"+prefs.speed))+
  row("controls",padActive?"pad":"keys",msg("Commandes")))
 const system=group("Système",
  row("opt:animation","games",msg("Animations du menu"),toggle(prefs.animation,"Oui"))+
  row("opt:uiVolume","audio",msg("Sons de l’interface"),cycleValue(msg(["Désactivés","Discrets","Normaux"][prefs.uiVolume])))+
  row("opt:online","photo",msg("Jaquettes en ligne"),toggle(prefs.online,"Auto"))+
  row("language","globe",msg("Langue"),'<span>'+languages[prefs.language]+arrow+'</span>')+
  row("about","heart",msg("À propos de Super Emulation System")))
 const actions=pill("data","folder",msg("Dossier de données"))+'<small>v'+appVersion+'</small>'+(current?pill("eject","eject",msg("Éjecter")):"")+pill("exit","power",msg("Quitter SES"))
 return '<section class="panel settings"><div class="bar"><h1>'+msg("Réglages")+'</h1>'+pill("full","full",msg("Plein écran"))+'</div><div class="settingsGroups">'+game+system+'</div><div class="settingsActions">'+actions+'</div></section>'
}
function dialog(title,detail,html,callback){
 openDialog("<h2>"+esc(title)+"</h2><p>"+esc(detail)+"</p>"+html+'<div id="modalHints"></div>',{callback})
}
function openDialog(html,state){
 if(!modal?.guide)uiSound("confirm")
 modal={...state,origin:modal?.origin||focusNode?.dataset.act,cursor:modal?.cursor??focusIndex}
 $("notice").textContent=""
 $("sheet").removeAttribute("aria-label")
 $("sheet").innerHTML=html
 modalHints()
 $("dialog").hidden=false;menuMotion.openSheet();focusAt(0)
}
function modalHints(){
 if(modal?.studio)return studioHints(modal.studio)
 if(modal?.gameDetails){
  $("sheet").querySelector(".detailsPlay kbd").textContent=padActive?"A":msg("Entrée")
  $("sheet").querySelector(".detailsBack kbd").textContent=padActive?"B":msg("Échap")
  return
 }
 $("modalHints").innerHTML=confirmationHints()
}
function closeDialog(restore=true,audible=restore,force=false){
 if(restore&&!force&&modal?.sorting){
  collectionPicker();focusOn($("sheet").querySelector('[data-act="sort"]'));return
 }
 if(restore&&!force&&modal?.studio)return leaveWorkshop(modal.studio)
 if(restore&&!force&&modal?.returnStudio)return workshop(modal.returnStudio)
 $("sheet").removeAttribute("aria-label")
 if(audible&&modal)uiSound("back")
 const origin=modal?.origin
 if(modal)focusIndex=modal.cursor
 const open=!!modal
 modal=null;menuMotion.hideSheet(restore&&open)
 if(restore&&origin){
  // Controls exists both in the header and in Settings. Restore the selected row first.
  const cursor=candidates()[focusIndex]
  const previous=cursor?.dataset.act===origin?cursor:[...$("shell").querySelectorAll("[data-act]")].find(b=>b.dataset.act===origin)
  if(previous)focusOn(previous);else focusAt(0)
  menuMotion.focus(focusNode)
 }
}
const cancel=()=>row("close","back",msg("Retour"))
let letters,chars
function textEditor(kind,initial){
 const alphabet=prefs.language==="fr"?"azertyuiopqsdfghjklmwxcvbnéèàç":prefs.language==="de"?"qwertzuiopasdfghjklyxcvbnmäöüß":prefs.language==="es"?"qwertyuiopasdfghjklñzxcvbnmáéí":prefs.language==="it"?"qwertyuiopasdfghjklzxcvbnmàèìò":"qwertyuiopasdfghjklzxcvbnm.,!?"
 letters=Array.from(alphabet+"1234567890")
 chars=[...letters,msg("Maj"),msg("Espace"),"−","’","⌫"]
 const search=kind==="search",title=search?msg("Rechercher un jeu"):msg("Renommer le jeu")
 dialog(title,"",'<input type="text" id="name" aria-label="'+title+'" maxlength="80" autocomplete="off" value="'+esc(search?query:initial??selected().title)+'"><div id="letters"></div>'+row("textOK","check",search?msg("Rechercher"):msg("Enregistrer"),arrow,"primary")+cancel())
 $("name").oninput=e=>uiSound("key",e.inputType?.startsWith("delete")?-1:1)
 modal.editor=kind;modal.upper=false
 $("letters").innerHTML=chars.map((s,i)=>'<button data-act="type:'+i+'">'+s+'</button>').join("")
 editorMode();$("name").focus();$("name").select()
}
function editorMode(){
 $("letters").hidden=!padActive
 $("sheet").querySelector("p").textContent=padActive?msg("A pour saisir, X pour effacer, Menu pour valider."):msg("Entrée pour valider, Échap pour revenir.")
 focusAt(0)
}
function typeKey(i){
 uiSound("key",i===44?-1:1)
 const input=$("name")
 if(i===40){
  modal.upper=!modal.upper
  letters.forEach((s,j)=>$("letters").children[j].textContent=modal.upper?s.toUpperCase():s)
  return
 }
 let from=input.selectionStart,to=input.selectionEnd
 if(i===44&&from===to)from=Math.max(0,from-1)
 const text=i===44?"":i===41?" ":i===42?"-":modal.upper?chars[i].toUpperCase():chars[i]
 if(input.value.length-to+from+text.length<=input.maxLength)input.setRangeText(text,from,to,"end")
 input.focus({preventScroll:true})
}
function editKeys(e){
 if(e&8)return act("textOK")
 if(e&32768)return typeKey(44)
 if(e&1)return act(focusNode?.dataset.act)
 if(!(e&240))return
 const i=focusIndex,dir=e&80?-1:1
 if(e&192){
  const width=i<40?10:i<45?5:1
  return focusAt(i-i%width+(i%width+dir+width)%width)
 }
 if(i<40){
  if(dir<0&&i<10)return focusAt(46)
  if(dir>0&&i>=30)return focusAt(40+Math.floor((i-30)/2))
  return focusAt(i+10*dir)
 }
 if(i<45)return focusAt(dir<0?30+2*(i-40):45)
 focusAt(i===45&&dir<0?41:i+dir)
}
function ask(title,detail,fn){
 dialog(title,detail,row("close","close",msg("Annuler"))+row("yes","check",msg("Confirmer"),arrow,"primary"),fn)
}
function manage(){
 if(inLibrary()&&!sessionHome()&&!visibleGames().length)return add()
 if(page==="list"&&focusNode?.dataset.act?.startsWith("pick:"))selectGame(focusNode.dataset.act.slice(5))
 const g=selected()
 if(!g)return add()
 dialog(g.title,[systems[g.system],duration(g)].filter(Boolean).join(" · "),row("star","heart",g.star?msg("Retirer des favoris"):msg("Ajouter aux favoris"))+row("customize","edit",msg("Modifier le jeu"))+row("tab:saves","save",msg("Sauvegardes"))+row("remove","remove",msg("Retirer de la bibliothèque"),arrow,"danger")+cancel())
}
function add(){
 dialog(msg("Ajouter des jeux"),msg("Game Boy (.gb, .gbc), Advance (.gba) et Nintendo 64 (.z64, .n64, .v64). Super Emulation System en garde une copie sur cet appareil et ignore les doublons."),row("files","games",msg("Choisir des jeux"),arrow,"primary")+row("folder","folder",msg("Importer un dossier"))+cancel())
}
function loadPoint(n){
 const g=selected()
 ask(msg("Reprendre ce point ?"),msg("La reprise automatique sera remplacée par cette partie."),()=>launch(g,n))
}
function point(n){
 const g=selected(),s=g.slots[n]
 const write=current?.g===g||g.slots[0]
 if(!s&&!write)return warnUser(msg("Lance d’abord le jeu pour créer une reprise"))
 if(!n&&!s)return warnUser(msg("Aucune reprise disponible"))
 dialog(n?msg("Point {n}",n):msg("Reprise automatique"),s?stamp(s.date):msg("Copie de la dernière reprise"),(s?row("load:"+n,"play",msg("Reprendre")):"")+(n&&write?row("write:"+n,"save",s?msg("Remplacer par la reprise"):msg("Enregistrer ici")):"")+(s?row("export:"+n,"down",msg("Exporter"),".ses")+row("delete:"+n,"remove",msg("Supprimer"),arrow,"danger"):"")+cancel())
}
function controls(){
 let pairs=[[msg("Valider"),"A",msg("X ou Entrée")],[msg("Retour"),"B",msg("Échap ou Retour arrière")],[msg("Accueil / Reprendre"),"Y","P"],[msg("Changer de vue"),"X","L"],[msg("Changer de console"),"LT / RT","PgUp / PgDn"],[msg("Déplacement"),msg("Croix ou stick gauche"),msg("Flèches")],[msg("Ajouter / Gérer"),msg("Menu / Vue"),msg("Espace / M")],[msg("Onglets"),"LB / RB",msg("Q / E ou Tab")],[msg("Start / Select"),msg("Menu / Vue"),msg("Espace / Maj")],["L / R · GBA","LB / RB",msg("A ou Q / E")],[msg("Avancer / Revenir"),"RT / LT","Tab / R"],[msg("Point 1 · Sauver / Charger"),msg("Clic G / D"),"F5 / F9"]]
 pairs.splice(5,0,[msg("Vue en jeu"),"X","V"],[msg("Zoom 3D"),msg("Stick droit"),msg("Molette ou + / −")])
 if(selected()?.system==="n64"){
  pairs[6][1]=msg("Vue + stick droit")
  pairs.splice(10,3,[msg("Stick N64"),msg("Stick gauche"),msg("Flèches")],[msg("Croix N64"),msg("Croix"),"T F G H"],[msg("Boutons C"),msg("Stick droit"),"I J K L"],["A / B","A / B","X / Z"],["Z · L · R","LT · LB · RB","R · Q · E"],[msg("Start / Avance rapide"),"Menu / RT",msg("Espace / Tab")])
 }
 pairs.splice(4,0,[msg("Modifier le jeu"),msg("Maintenir X"),"C"])
 const column=rows=>'<div>'+rows.map(([s,a,b])=>'<div class="guide"><span>'+s+'</span><b>'+(padActive?a:b)+'</b></div>').join("")+'</div>'
 const half=Math.ceil(pairs.length/2)
 dialog(msg("Commandes")+(selected()?.system==="n64"?" · Nintendo 64":""),padActive?msg("Manette Xbox"):msg("Clavier"),'<div class="guideColumns">'+column(pairs.slice(0,half))+column(pairs.slice(half))+'</div>'+cancel())
 modal.guide=true
}
