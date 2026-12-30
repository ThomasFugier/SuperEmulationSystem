// Storage: what each game weighs, and a quick way to remove several at once.
let spaceFrom="settings",spaceOrder="size",spaceFree=0,measuring=false
const marked=new Set()
const spaceOrders={size:"Taille",last:"Moins récents",name:"Nom"}
const gamesSize=games=>games.reduce((sum,g)=>sum+(g.size||0),0)
function weight(bytes){
 const [unit,size]=bytes>=2**30?["gigabyte",2**30]:bytes>=2**20?["megabyte",2**20]:["kilobyte",1024]
 const value=bytes/size
 return new Intl.NumberFormat(prefs.language,{style:"unit",unit,maximumFractionDigits:value<10?1:0}).format(value)
}
function openSpace(){
 if(page!=="space")spaceFrom=page
 marked.clear()
 uiSound("confirm")
 show("space")
 desktop.postMessage("space-info")
 void measureGames()
}
function leaveSpace(){
 uiSound("back")
 show(spaceFrom==="home"?libraryPage():spaceFrom)
 if(spaceFrom==="settings")focusOn($("stage").querySelector('[data-act="space"]'))
}
desktop.addEventListener("message",({data})=>{
 if(typeof data!=="string"||!data.startsWith("space|"))return
 spaceFree=Number(data.slice(6))||0
 drawSpace()
})
// Libraries from earlier versions did not record sizes. Read each cartridge once.
async function measureGames(){
 if(measuring||library.every(g=>g.size))return
 measuring=true
 try{
  for(const g of [...library]){
   if(page!=="space"||playing)return
   if(g.size)continue
   const size=(await read("rom:"+g.id))?.length
   if(!size||!library.includes(g))continue
   g.size=size
   await saveMeta(g)
   drawSpace()
  }
  if(page==="space"&&!modal){
   const id=focusNode?.dataset.act
   show("space")
   focusOn($("stage").querySelector('[data-act="'+id+'"]')||candidates()[0])
  }
 }catch(error){storageError(error)}
 finally{measuring=false}
}
function playedAgo(g){
 if(!g.last)return msg("Jamais joué")
 const midnight=d=>new Date(d).setHours(0,0,0,0)
 const days=Math.round((midnight(Date.now())-midnight(g.last))/864e5)
 const [n,unit]=days<31?[days,"day"]:days<365?[Math.floor(days/30.5),"month"]:[Math.floor(days/365),"year"]
 return new Intl.RelativeTimeFormat(prefs.language,{numeric:"auto"}).format(-n,unit)
}
function spaceRow(g){
 const art=gridImage(g)?'<img decoding="async" alt="">':machine(g.system)
 return '<button class="spaceRow" role="checkbox" aria-checked="'+marked.has(g.id)+'" data-act="mark:'+g.id+'"><i class="spaceCheck">'+icon("check")+'</i>'+
  '<span class="spaceCover">'+art+'</span><span class="spaceName"><b>'+esc(g.title)+'</b><small>'+systems[g.system]+' · '+(current?.g===g?msg("En pause"):playedAgo(g))+'</small></span>'+
  '<span class="spaceWeight"><b></b><i></i></span></button>'
}
function space(){
 const by={size:(a,b)=>(b.size||0)-(a.size||0),last:(a,b)=>(a.last||0)-(b.last||0),name:()=>0}[spaceOrder]
 const games=[...library].sort((a,b)=>by(a,b)||a.title.localeCompare(b.title,prefs.language))
 const sorts=Object.entries(spaceOrders).map(([key,name])=>'<button class="'+(spaceOrder===key?"chosen":"")+'" data-act="weigh:'+key+'">'+msg(name)+'</button>').join("")
 // Fill in the numbers once the page is in place.
 queueMicrotask(drawSpace)
 return '<section class="space"><div class="spaceHead"><button class="savesBack" data-command="back" aria-label="'+msg("Retour")+'">'+icon("back")+'</button><h1>'+msg("Stockage")+'</h1>'+(games.length?'<div class="spaceSort">'+sorts+'</div>':"")+'</div>'+
  '<div class="spaceBody"><div class="spaceSummary"><div id="spaceTotal"></div><button class="pill spaceFreeUp" data-act="free">'+icon("remove")+'<span></span></button></div>'+
  (games.length?'<div id="spaceList" class="stack">'+games.map(spaceRow).join("")+'</div>':'<div class="spaceNone">'+pill("add","plus",msg("Ajouter des jeux"),"primary")+'</div>')+'</div></section>'
}
function drawSpace(){
 const box=$("spaceTotal")
 if(!box)return
 const total=gamesSize(library),pending=library.some(g=>!g.size)
 const parts=Object.keys(systems).map(system=>[system,gamesSize(library.filter(g=>g.system===system))]).filter(([,size])=>size)
 box.innerHTML='<strong>'+weight(total)+'</strong><p>'+msg(library.length===1?"{n} jeu":"{n} jeux",library.length)+(pending?" · "+msg("Calcul en cours…"):"")+'</p>'+
  '<div class="spaceBar">'+parts.map(([system,size])=>'<i class="'+system+'" style="flex-grow:'+size/total+'"></i>').join("")+'</div>'+
  parts.map(([system,size])=>'<div class="spacePart '+system+'"><i></i><span>'+systems[system]+'</span><b>'+weight(size)+'</b></div>').join("")+
  (spaceFree?'<div class="spaceDisk">'+icon("disk")+'<span>'+msg("Libre sur le disque")+'</span><b>'+weight(spaceFree)+'</b></div>':"")
 const most=Math.max(1,...library.map(g=>g.size||0)),games=new Map(library.map(g=>[g.id,g]))
 for(const row of $("stage").querySelectorAll(".spaceRow")){
  const size=games.get(row.dataset.act.slice(5))?.size,node=row.querySelector(".spaceWeight")
  node.firstElementChild.textContent=size?weight(size):"…"
  node.lastElementChild.style.setProperty("--part",(size||0)/most)
 }
 drawMarked()
}
function drawMarked(){
 const button=$("stage").querySelector(".spaceFreeUp"),games=library.filter(g=>marked.has(g.id))
 button.disabled=!games.length
 button.classList.toggle("ready",!!games.length)
 button.lastElementChild.textContent=games.length
  ?msg(games.length===1?"Retirer {n} jeu":"Retirer {n} jeux",games.length)+" · "+weight(gamesSize(games))
  :msg("Coche les jeux à retirer")
}
function markGame(id){
 const on=!marked.has(id)
 if(on)marked.add(id)
 else marked.delete(id)
 uiSound("switch",on)
 const row=$("stage").querySelector('[data-act="mark:'+id+'"]')
 row.setAttribute("aria-checked",on)
 focusOn(row)
 drawMarked()
}
function freeSpace(){
 const games=library.filter(g=>marked.has(g.id)),size=weight(gamesSize(games))
 if(!games.length)return
 ask(games.length===1?msg("Retirer ce jeu ?"):msg("Retirer {n} jeux ?",games.length),
  msg("Tes sauvegardes seront conservées. Tu pourras réimporter la même cartouche à tout moment."),async()=>{
  await removeGames(games)
  if(games.includes(current?.g))release()
  marked.clear()
  if(!library.length){prefs.filter="all";query=""}
  show("space");remember()
  uiSound("success");toast(msg("{n} libérés",size))
  desktop.postMessage("space-info")
 })
}
function spaceCandidates(){
 const rows=[...$("stage").querySelectorAll(".spaceRow")]
 return rows.length?rows:[...$("stage").querySelectorAll(".spaceNone button")]
}
function moveSpace(e){
 const rows=spaceCandidates(),sorts=[...$("stage").querySelectorAll(".spaceSort button")],free=$("stage").querySelector(".spaceFreeUp")
 const dir=e&80?-1:1,sort=sorts.indexOf(focusNode),here=Math.min(focusIndex,rows.length-1)
 if(sort>=0){
  if(e&192)focusOn(sorts[(sort+dir+sorts.length)%sorts.length])
  else focusAt(dir>0?0:rows.length-1)
 }else if(focusNode===free)focusAt(here)
 else if(e&192){
  // Either side leads to the action, without crossing a long list.
  if(!free.disabled)focusOn(free)
 }else if(rows[here+dir])focusAt(here+dir)
 else if(dir>0&&!free.disabled)focusOn(free)
 else focusOn(sorts.find(b=>b.classList.contains("chosen"))||rows[0])
}
