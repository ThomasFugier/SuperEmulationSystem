let page="home",modal=null,busy=false,focusIndex=0,lastPad=false,toastTimer,query="",backPage="home",pointerTimer
const tabs=[["home","games","Jeux"],["systems","pad","Consoles"],["saves","save","Sauvegardes"],["settings","settings","Réglages"]]
const duration=g=>g.seconds>=3600?msg("{n} h {m} min",Math.floor(g.seconds/3600),Math.floor(g.seconds/60%60)):g.seconds>=60?msg("{n} min",Math.floor(g.seconds/60)):g.seconds?msg("Moins d’une minute"):""
const stamp=date=>new Date(date).toLocaleString(prefs.language,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})
const selected=()=>library.find(g=>g.id===prefs.selected)||visibleGames()[0]||library[0]
const arrow=icon("next")
const row=(action,symbol,title,value=arrow,cls="")=>'<button class="row '+cls+'" data-act="'+action+'"><span>'+icon(symbol)+title+'</span><strong>'+value+'</strong></button>'
const pill=(action,symbol,title,cls="")=>'<button class="pill '+cls+'" data-act="'+action+'">'+icon(symbol)+title+'</button>'
function warnUser(s){uiSound("error");toast(s)}
function toast(s){
 $("notice").textContent=s;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$("notice").textContent="",2600)
}
function visibleGames(){
 let games=library.filter(g=>prefs.filter==="all"||prefs.filter===g.system||prefs.filter==="favorites"&&g.star)
 return games.sort((a,b)=>prefs.sort==="name"?a.title.localeCompare(b.title,prefs.language):prefs.sort==="added"?b.added-a.added:(b.last||0)-(a.last||0)||b.added-a.added)
}
function cart(g){
 const tone=g.system==="n64"?"#91939c":g.system==="gba"?"#555868":g.system==="gbc"?"#67c6b3":"#cccbd0"
 const stamp={gb:"GAME BOY",gbc:"GAME BOY COLOR",gba:"GAME BOY ADVANCE",n64:"NINTENDO 64"}[g.system]
 return '<span class="cart '+g.system+'" style="--base:'+tone+'"><span class="stamp"><b>'+stamp+'</b></span><i class="groove"></i><span class="label">'+(g.art?'<img alt="" src="'+g.art+'">':'<strong>'+esc(g.title)+'</strong>')+'</span><i class="arrow"></i></span>'
}
function hints(){
 lastPad=padActive
 const footerChoice=$("actions").contains(focusNode)?focusNode.dataset.act:null
 $("shell").classList.toggle("using-pad",padActive)
 $("tabs").dataset.prev=padActive?"LB":"Q"
 $("tabs").dataset.next=padActive?"RB":"E"
 const key=(a,b,c)=>'<span class="hint"><kbd>'+(padActive?a:b)+'</kbd>'+c+'</span>'
 $("device").innerHTML=icon(padActive?"pad":"keys")
 $("hints").className=padActive?"pad":""
 $("hints").innerHTML=(current?key("Y","P",msg("Reprendre")):"")+(page==="home"?key("X","L",msg("Bibliothèque")):key("B",msg("Échap"),msg("Retour")))+key("A",msg("Entrée"),msg("Valider"))
 const main=page==="home"&&visibleGames().length
 $("actions").innerHTML='<button data-act="add">'+(main?'<kbd>'+(padActive?"☰":msg("Espace"))+'</kbd>':icon("plus"))+msg("Ajouter")+'</button>'+(library.length?'<button data-act="manage"><kbd>'+(padActive?"⧉":"M")+'</kbd>'+msg("Gérer")+'</button>':"")+(page==="home"&&current&&selected()!==current.g?'<button data-act="resume">'+icon("pause")+esc(current.g.title.slice(0,16))+'</button>':"")
 if(main&&current){
  if(selected()!==current.g)$("actions").querySelector('[data-act="add"]').remove()
  $("actions").insertAdjacentHTML("afterbegin",'<button data-act="eject">'+icon("eject")+msg("Éjecter et quitter")+'</button>')
 }
 if(footerChoice)focusOn($("actions").querySelector('[data-act="'+footerChoice+'"]'))
 if(modal?.editor)editorMode()
 if(modal?.guide)controls()
 if(modal)modalHints()
}
function show(next="home"){
 settleFlight()
 closeDialog(false);focusOn(null)
 page=next;focusIndex=0
 const active=page==="list"?"home":page
 $("shell").classList.toggle("sub",page!=="home")
 $("shell").classList.toggle("still",!prefs.animation)
 $("tabs").innerHTML=tabs.map(([id,n,t])=>'<button class="'+(id===active?"on":"")+'" data-act="tab:'+id+'">'+icon(n)+msg(t)+'</button>').join("")
 const pages={home:scene,list:browse,systems:consoles,saves:saves,settings:settings}
 $("stage").innerHTML=pages[page]()
 drawDock();drawProjection()
 if(page==="home"){dragCart();focusAt(0)}
 else{
  if(page==="systems")focusIndex=Math.max(0,systemFilters.indexOf(prefs.filter))
  if(page==="list")focusIndex=Math.max(0,[...$("grid").children].findIndex(x=>x.dataset.act==="pick:"+prefs.selected))
  focusAt(focusIndex)
 }
 hints()
}
function scene(){
 const games=visibleGames()
 if(!library.length)return '<section class="welcome"><div class="family">'+Object.keys(systems).map(machine).join("")+'</div><h1>'+msg("Ta première cartouche")+'</h1><p>Game Boy · Game Boy Color · Game Boy Advance · Nintendo 64</p>'+pill("add","plus",msg("Ajouter des jeux"),"primary")+'</section>'
 if(!games.length)return '<section class="panel settings"><div class="stack" style="margin:auto;width:33rem;padding:2rem"><h1 style="font-size:2rem;margin-bottom:1.5rem">'+(library.length?msg("Aucun jeu dans cette sélection"):msg("Ta première cartouche"))+'</h1>'+row("add","plus",msg("Ajouter des jeux"),arrow,"primary")+(library.length?row("filter:all","games",msg("Tous les jeux")):"")+'</div></section>'
 let g=selected()
 if(!games.includes(g))g=games[0]
 prefs.selected=g.id
 const index=games.indexOf(g),paused=current?.g===g
 $("shell").style.setProperty("--glow",g.system==="n64"?"#88aef7":g.system==="gba"?"#bbaaff":g.system==="gbc"?"#60e3c2":"#bccedf")
 const side=(dir,side)=>{
  const game=games[(index+dir+games.length)%games.length]
  return '<button aria-label="'+esc(game.title)+'" class="step '+side+'" data-act="go:'+dir+'">'+icon(dir<0?"back":"next")+'</button>'+(game!==current?.g&&(games.length>2||dir>0)?'<button class="neighbor '+side+'" data-act="go:'+dir+'">'+cart(game)+'</button>':"")
 }
 const center=paused?projection():'<button id="heroCart" aria-label="'+msg("Insérer la cartouche")+'">'+cart(g)+'</button>'
 return '<div id="scene" class="'+(paused?"projecting":"")+'"><div id="title"><h1>'+esc(g.title)+'</h1><div class="line">'+(g.star?icon("heart"):"")+systems[g.system]+(duration(g)?'<i></i>'+duration(g):"")+(paused?'<span class="badge">'+msg("En pause")+'</span>':"")+'</div></div><div id="rack">'+(games.length>1?side(-1,"left")+side(1,"right"):"")+center+'</div><button id="receiver" data-act="launch"><span class="center">'+(current?icon("play"):"")+(paused||g.slots[0]?msg("Reprendre"):msg("Jouer"))+'</span></button></div>'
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
 const gs=visibleGames()
 if(gs.length<2)return
 uiSound("cycle",dir)
 const g=gs[(gs.indexOf(selected())+gs.length+dir)%gs.length]
 prefs.selected=g.id;remember();show(page)
}
function tiles(){
 const q=query.trim().toLocaleLowerCase(prefs.language)
 return visibleGames().filter(g=>g.title.toLocaleLowerCase(prefs.language).includes(q)).map(g=>'<button class="tile" data-act="pick:'+g.id+'"><div class="cover">'+(g.art?'<img alt="" src="'+g.art+'">':cart(g))+'</div><b>'+esc(g.title)+'</b><small>'+(current?.g===g?msg("En pause")+" · ":"")+(g.star?"♥  ":"")+systems[g.system]+'</small></button>').join("")||'<p>'+msg("Aucun jeu trouvé.")+'</p>'
}
function browse(){
 return '<section class="panel"><div class="bar"><h1>'+msg("Bibliothèque")+'</h1><div class="line">'+pill("search","search",esc(query||msg("Rechercher un jeu")))+pill("filters","games",systems[prefs.filter]||({favorites:msg("Favoris"),all:msg("Tout")})[prefs.filter])+pill("sort","list",({recent:msg("Récents"),name:msg("Nom"),added:msg("Ajout")})[prefs.sort])+'</div></div><div class="grid" id="grid">'+tiles()+'</div></section>'
}
function consoles(){
 return '<section class="panel"><div class="bar"><h1>'+msg("Consoles")+'</h1>'+pill("add","plus",msg("Ajouter des jeux"))+'</div><div class="consoles">'+systemFilters.map(s=>{
 const n=library.filter(g=>s==="all"||g.system===s).length
 return '<button class="console" data-act="filter:'+s+'">'+machine(s)+'<b>'+(systems[s]||msg("Toutes"))+'</b><small>'+msg(n===1?"{n} jeu":"{n} jeux",n)+'</small></button>'
 }).join("")+'</div></section>'
}
function saves(){
 const g=selected()
 if(!g)return scene()
 return '<section class="panel"><div class="bar"><h1>'+esc(g.title)+'</h1>'+pill("tab:list","grid",msg("Changer de jeu"))+'</div><div class="split"><div class="slotgrid">'+[0,1,2,3].map(n=>{
  const slot=g.slots[n]
  return '<button class="tile" data-act="slot:'+n+'"><div class="cover">'+(slot?.preview?'<img alt="" src="'+slot.preview+'">':icon(slot?"save":n?"plus":"clock"))+'</div><b>'+(n?msg("Point {n}",n):msg("Reprise auto"))+'</b><small>'+(slot?stamp(slot.date):msg("Vide"))+'</small></button>'
 }).join("")+'</div><div class="stack">'+row("launch","play",g.slots[0]?msg("Reprendre"):msg("Jouer"),arrow,"primary")+row("restart","restart",msg("Redémarrer le jeu"))+row("exportRam","down",msg("Exporter la sauvegarde du jeu"),".sav")+row("import","up",msg("Importer une sauvegarde"),".sav / .ses")+row("helpSaves","save",msg("Comment ça marche ?"))+'</div></div></section>'
}
function settings(){
 return '<section class="panel settings"><div class="bar"><h1>'+msg("Réglages")+'</h1>'+pill("full","full",msg("Plein écran"))+'</div><div class="stack">'+
 row("opt:consoleMode","pad",msg("Vue de jeu"),prefs.consoleMode?"‹　"+msg("Console 3D")+"　›":"‹　"+msg("Jeu seul")+"　›")+
 (prefs.consoleMode?row("opt:cameraZoom","full",msg("Zoom sur l’écran"),"‹　"+(prefs.cameraZoom?Math.round(prefs.cameraZoom*100)+" %":msg("Console entière"))+"　›"):row("opt:sides","full",msg("Bords de l’écran"),prefs.sides?msg("Floutés"):msg("Noirs")))+
 row("opt:volume","audio",msg("Volume"),"‹　"+prefs.volume+" %　›")+row("opt:speed","play",msg("Avance rapide"),"‹　×"+prefs.speed+"　›")+row("opt:animation","games",msg("Animation de la cartouche"),prefs.animation?msg("Oui"):msg("Non"))+row("opt:online","photo",msg("Jaquettes en ligne"),prefs.online?msg("Auto"):msg("Non"))+row("controls","pad",msg("Commandes"))+
 row("opt:uiVolume","audio",msg("Sons de l’interface"),"‹　"+msg(["Désactivés","Discrets","Normaux"][prefs.uiVolume])+"　›")+row("language","globe",msg("Langue"),languages[prefs.language])+row("about","heart",msg("À propos de Super Emulation System"))+(current?row("eject","eject",msg("Éjecter et quitter")):desktop?row("exit","close",msg("Quitter")):"")+'</div></section>'
}
function dialog(title,detail,html,callback){
 if(!modal?.guide)uiSound("confirm")
 modal={callback,origin:modal?.origin||focusNode?.dataset.act}
 $("notice").textContent=""
 $("sheet").innerHTML="<h2>"+esc(title)+"</h2><p>"+esc(detail)+"</p>"+html+'<div id="modalHints"></div>'
 modalHints()
 $("dialog").hidden=false;focusAt(0)
}
function modalHints(){
 $("modalHints").innerHTML='<kbd>'+(padActive?"B":msg("Échap"))+'</kbd> '+msg("Retour")+' <kbd>'+(padActive?"A":msg("Entrée"))+'</kbd> '+msg("Valider")
}
function closeDialog(restore=true,audible=restore){
 if(audible&&modal)uiSound("back")
 const origin=modal?.origin
 modal=null;$("dialog").hidden=true;$("sheet").innerHTML=""
 if(restore&&origin){
  const previous=[...$("shell").querySelectorAll("[data-act]")].find(b=>b.dataset.act===origin)
  if(previous)focusOn(previous);else focusAt(0)
 }
}
const cancel=()=>row("close","back",msg("Retour"))
let letters,chars
function textEditor(kind){
 const alphabet=prefs.language==="fr"?"azertyuiopqsdfghjklmwxcvbnéèàç":prefs.language==="de"?"qwertzuiopasdfghjklyxcvbnmäöüß":prefs.language==="es"?"qwertyuiopasdfghjklñzxcvbnmáéí":prefs.language==="it"?"qwertyuiopasdfghjklzxcvbnmàèìò":"qwertyuiopasdfghjklzxcvbnm.,!?"
 letters=Array.from(alphabet+"1234567890")
 chars=[...letters,msg("Maj"),msg("Espace"),"−","’","⌫"]
 const search=kind==="search",title=search?msg("Rechercher un jeu"):msg("Renommer le jeu")
 dialog(title,"",'<input type="text" id="name" aria-label="'+title+'" maxlength="80" autocomplete="off" value="'+esc(search?query:selected().title)+'"><div id="letters"></div>'+row("textOK","check",search?msg("Rechercher"):msg("Enregistrer"),arrow,"primary")+cancel())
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
 if(page==="list"&&focusNode?.dataset.act?.startsWith("pick:"))prefs.selected=focusNode.dataset.act.slice(5)
 const g=selected()
 if(!g)return add()
 dialog(g.title,systems[g.system],row("star","heart",g.star?msg("Retirer des favoris"):msg("Ajouter aux favoris"))+row("rename","edit",msg("Renommer"))+row("art","photo",msg("Choisir une jaquette"))+row("tab:saves","save",msg("Sauvegardes"))+row("remove","remove",msg("Retirer de la bibliothèque"),arrow,"danger")+cancel())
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
 let pairs=[[msg("Valider"),"A",msg("X ou Entrée")],[msg("Retour"),"B",msg("Échap ou Retour arrière")],[msg("Accueil / Reprendre"),"Y","P"],[msg("Bibliothèque"),"X","L"],[msg("Déplacement"),msg("Croix ou stick gauche"),msg("Flèches")],[msg("Ajouter / Gérer"),msg("Menu / Vue"),msg("Espace / M")],[msg("Onglets"),"LB / RB",msg("Q / E ou Tab")],[msg("Start / Select"),msg("Menu / Vue"),msg("Espace / Maj")],["L / R · GBA","LB / RB",msg("A ou Q / E")],[msg("Avancer / Revenir"),"RT / LT","Tab / R"],[msg("Point 1 · Sauver / Charger"),msg("Clic G / D"),"F5 / F9"]]
 pairs.splice(4,0,[msg("Vue en jeu"),"X","V"],[msg("Zoom 3D"),msg("Stick droit"),msg("Molette ou + / −")])
 if(selected()?.system==="n64"){
  pairs[5][1]=msg("Vue + stick droit")
  pairs.splice(9,3,[msg("Stick N64"),msg("Stick gauche"),msg("Flèches")],[msg("Croix N64"),msg("Croix"),"T F G H"],[msg("Boutons C"),msg("Stick droit"),"I J K L"],["A / B","A / B","X / Z"],["Z · L · R","LT · LB · RB","R · Q · E"],[msg("Start / Avance rapide"),"Menu / RT",msg("Espace / Tab")])
 }
 dialog(msg("Commandes")+(selected()?.system==="n64"?" · Nintendo 64":""),padActive?msg("Manette Xbox"):msg("Clavier"),pairs.map(([s,a,b])=>'<div class="guide"><span>'+s+'</span><b>'+(padActive?a:b)+'</b></div>').join("")+cancel())
 modal.guide=true
}
