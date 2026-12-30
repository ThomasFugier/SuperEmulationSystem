// Saves belong to a game. This page opens from that game and returns to where it was opened.
let savesFrom={page:"home"}
function openSaves(){
 const details=modal?.gameDetails
 if(details)selectGame(details.id)
 if(page!=="saves")savesFrom={page,details}
 uiSound("confirm")
 show("saves")
}
function leaveSaves(){
 const {page:target,details}=savesFrom
 show(target==="list"?"list":target==="home"?libraryPage():target)
 if(details&&library.includes(details)&&page==="list")gameDetails(details)
 else uiSound("back")
}
function savedAt(date){
 const midnight=d=>new Date(d).setHours(0,0,0,0)
 const day=new Date(date),days=Math.round((midnight(day)-midnight(Date.now()))/864e5)
 const time=day.toLocaleTimeString(prefs.language,{hour:"2-digit",minute:"2-digit"})
 if(days!==0&&days!==-1)return day.toLocaleDateString(prefs.language,{day:"numeric",month:"short",year:"numeric"})+" · "+time
 const name=new Intl.RelativeTimeFormat(prefs.language,{numeric:"auto"}).format(days,"day")
 return name[0].toLocaleUpperCase(prefs.language)+name.slice(1)+" · "+time
}
const canWrite=g=>current?.g===g||!!g.slots[0]
const focusSlot=n=>focusOn($("stage").querySelector('[data-act="'+(n?"slot:"+n:"launch")+'"]'))
function saves(){
 const g=selected()
 if(!g)return scene()
 const auto=g.slots[0],writable=canWrite(g)
 const shot=(slot,empty)=>'<span class="saveShot">'+(slot?.preview?'<img alt="" src="'+slot.preview+'">':empty)+'</span>'
 const slots=[1,2,3].map(n=>{
  const slot=g.slots[n]
  const state=slot?savedAt(slot.date):msg(writable?"Sauvegarder ma position ici":"Joue d’abord pour utiliser ce point")
  return '<button class="saveSlot'+(slot?"":" empty")+'" data-act="slot:'+n+'">'+shot(slot,icon(slot?"save":"plus"))+
   '<span class="saveText"><b>'+msg("Point {n}",n)+'</b><small>'+state+'</small></span>'+(slot?arrow:"")+'</button>'
 }).join("")
 const info=[systems[g.system],duration(g)].filter(Boolean).join(" · ")
 return '<section class="saves" style="--glow:'+systemGlow(g)+'"><div class="savesHead"><button class="savesBack" data-command="back" aria-label="'+msg("Retour")+'">'+icon("back")+'</button>'+
  '<span class="savesCart" aria-hidden="true">'+cart(g)+'</span><div><h1>'+esc(g.title)+'</h1><p><b>'+msg("Sauvegardes")+'</b>'+info+'</p></div></div>'+
  '<div class="savesBody"><div class="saveAuto"><h2>'+msg("Reprise auto")+'<small>'+msg("Se fait toute seule pendant que tu joues")+'</small></h2>'+
  '<div class="saveFrame"><button class="saveHero" data-act="launch">'+shot(auto,auto?icon("save"):cart(g))+
  '<span class="heroBar"><span>'+(auto?savedAt(auto.date):msg("Pas encore commencé"))+'</span><strong>'+icon("play")+msg(auto?"Reprendre":"Jouer")+'</strong></span></button>'+
  (auto?'<button class="saveMore" data-act="slot:0" aria-label="'+msg("Options de la reprise auto")+'">'+icon("more")+'</button>':"")+'</div></div>'+
  '<div class="saveSlots"><h2>'+msg("Mes points de sauvegarde")+'<small>'+msg("Garde un moment pour y revenir quand tu veux")+'</small></h2>'+slots+'</div></div>'+
  '<div class="saveTools">'+pill("restart","restart",msg("Redémarrer le jeu"))+pill("import","up",msg("Importer une sauvegarde"))+
  pill("exportRam","down",msg("Exporter la sauvegarde du jeu"))+pill("helpSaves","save",msg("Comment ça marche ?"))+'</div></section>'
}
function saveCandidates(){
 return [...$("stage").querySelectorAll(".saveMore,.saveHero,.saveSlot,.saveTools button")]
}
function moveSaves(e){
 const stage=$("stage"),find=s=>stage.querySelector(s)
 const slots=[...stage.querySelectorAll(".saveSlot")],tools=[...find(".saveTools").children]
 const slot=slots.indexOf(focusNode),tool=tools.indexOf(focusNode)
 const back=e&80,horizontal=e&192
 if(tool>=0){
  if(horizontal)return focusOn(tools[(tool+(back?-1:1)+tools.length)%tools.length])
  const right=tool>=tools.length/2
  return focusOn(right?slots[back?2:0]:back?find(".saveHero"):find(".saveMore")||find(".saveHero"))
 }
 if(slot>=0){
  if(horizontal)return focusOn(find(".saveHero"))
  return focusOn(slots[slot+(back?-1:1)]||tools[2])
 }
 if(horizontal)return focusOn(slots[focusNode?.matches(".saveMore")?0:1])
 if(focusNode?.matches(".saveMore"))return focusOn(back?tools[0]:find(".saveHero"))
 focusOn(back&&find(".saveMore")||tools[0])
}
function loadPoint(n){
 const g=selected()
 ask(msg("Reprendre ce point ?"),msg("La reprise automatique sera remplacée par cette partie."),()=>launch(g,n))
}
async function point(n){
 const g=selected(),s=g.slots[n],write=canWrite(g)
 if(!s){
  // An empty slot has a single purpose, so fill it straight away.
  if(n&&write)return writePoint(n)
  return warnUser(msg("Lance d’abord le jeu pour créer une reprise"))
 }
 dialog(n?msg("Point {n}",n):msg("Reprise auto"),savedAt(s.date),
  row("load:"+n,"play",n?msg("Jouer depuis ce point"):msg("Reprendre"),arrow,"primary")+
  (n&&write?row("write:"+n,"save",msg("Remplacer par ma position actuelle")):"")+
  row("export:"+n,"down",msg("Exporter"),".ses")+row("delete:"+n,"remove",msg("Supprimer"),arrow,"danger")+cancel())
 if(!s.preview)return
 const preview=new Image()
 preview.className="pointPreview";preview.alt="";preview.src=s.preview
 $("sheet").prepend(preview)
}
async function writePoint(n){
 const g=selected()
 const write=async()=>{
  if(current?.g===g)await checkpoint(n)
  else{
   const copy=await read(stateKey(g,0))
   if(!copy)throw Error()
   g.slots[n]={...g.slots[0]}
   await batch([[gameKey(g),g],[stateKey(g,n),copy]])
  }
  show("saves");focusSlot(n);menuMotion.saved(focusNode);uiSound("success");toast(msg("Point {n} enregistré",n))
 }
 if(g.slots[n])ask(msg("Remplacer le point {n} ?",n),msg("Tu perdras le point précédent."),write)
 else await write()
}
