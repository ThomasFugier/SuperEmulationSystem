// Both layouts share the same collection, search, ordering and cursor.
const collections=[...systemFilters,"favorites"]
const inLibrary=()=>page==="home"||page==="list"
const sessionHome=()=>page==="home"&&!!current
const alternateLayout=()=>page!=="list"?"grid":current?"home":"rack"
const libraryPage=()=>!current&&library.length&&prefs.layout==="grid"?"list":"home"
let selectionTimer
function selectGame(id){
 prefs.selected=id
 if(!id)return
 prefs.cursors??={}
 prefs.cursors[prefs.filter]=id
 clearTimeout(selectionTimer)
 selectionTimer=setTimeout(remember,240)
}
function collectionName(s){
 return systems[s]||msg(s==="favorites"?"Favoris":"Tous les jeux")
}
function chooseCollection(filter){
 if(sessionHome()||!collections.includes(filter))return
 const previous=prefs.selected
 prefs.filter=filter;query=""
 const games=visibleGames(),last=prefs.cursors?.[filter]
 selectGame(games.find(g=>g.id===last)?.id||games.find(g=>g.id===previous)?.id||games[0]?.id||"")
 uiSound("tab")
 show(current?"list":inLibrary()?page:lastShelf);remember()
}
function switchLayout(layout){
 if(!library.length)return
 uiSound("view",layout==="grid")
 // A visit to the grid during a game never changes the preferred library view.
 if(current){show(layout==="grid"?"list":"home");return}
 prefs.layout=layout
 show(libraryPage());remember()
}
const orders={recent:"Récents",name:"Nom",added:"Ajout"}
function shelfBar(){
 if(!library.length)return ""
 const other=alternateLayout()
 const label=msg(other==="home"?"Accueil":other==="rack"?"Cartouches":"Grille")
 const swap='<button class="swap" data-act="layout:'+other+'"><kbd aria-hidden="true"></kbd>'+label+'</button>'
 if(sessionHome())return '<div id="shelfBar">'+swap+'</div>'
 const picker='<button data-act="collections" aria-haspopup="dialog">'+collectionName(prefs.filter)+icon("next")+'</button>'
 const search='<button data-act="search" aria-label="'+msg("Rechercher un jeu")+'" title="'+msg("Rechercher un jeu")+' · /">'+icon("search")+'</button>'
 const clear=query?'<button class="clearQuery" data-act="clear" aria-label="'+msg("Effacer la recherche")+'"><span>'+esc(query)+'</span>'+icon("close")+'</button>':""
 return '<div id="shelfBar">'+picker+'<div>'+clear+swap+search+'</div></div>'
}
function collectionPicker(){
 const count=s=>library.filter(g=>s==="all"||(s==="favorites"?g.star:g.system===s)).length
 const mark=s=>systems[s]?machine(s):icon(s==="favorites"?"heart":"grid")
 // Skip consoles without games, but always show where the player is.
 const groups=collections.filter(s=>s==="all"||s===prefs.filter||count(s)).map(s=>
  '<button class="shelfChoice'+(s===prefs.filter?' chosen':"")+'" data-act="filter:'+s+'"><span class="shelfMark">'+mark(s)+'</span><b>'+collectionName(s)+'</b><small>'+count(s)+'</small></button>').join("")
 const sorts=Object.keys(orders).map(key=>'<button class="'+(prefs.sort===key?"chosen":"")+'" data-act="sort:'+key+'">'+msg(orders[key])+'</button>').join("")
 const anchor=$("shelfBar").firstElementChild.getBoundingClientRect()
 openDialog('<div class="shelfMenu">'+groups+'<h3>'+msg("Trier par")+'</h3><div class="shelfSort">'+sorts+'</div></div>',{shelf:true})
 $("sheet").setAttribute("aria-label",msg("Bibliothèque"))
 $("sheet").style.setProperty("--x",anchor.left+"px")
 $("sheet").style.setProperty("--y",anchor.bottom+"px")
 focusOn($("sheet").querySelector(".shelfChoice.chosen"))
}
function moveShelfMenu(e){
 const choices=[...$("sheet").querySelectorAll(".shelfChoice")],sorts=[...$("sheet").querySelectorAll(".shelfSort button")]
 const dir=e&80?-1:1,row=choices.indexOf(focusNode),sort=sorts.indexOf(focusNode)
 if(e&192){
  if(sort>=0)focusOn(sorts[(sort+dir+sorts.length)%sorts.length])
  return
 }
 const chosen=sorts.find(b=>b.classList.contains("chosen"))||sorts[0]
 if(sort>=0)focusOn(dir<0?choices.at(-1):choices[0])
 else focusOn(choices[row+dir]||chosen)
}
function emptyShelf(){
 const clear=query?'clear':'filter:all'
 return '<section class="emptyShelf">'+icon(query?"search":"games")+'<h1>'+msg(query?"Aucun jeu trouvé.":"Aucun jeu dans cette sélection")+'</h1><div class="line">'+pill(clear,"back",msg(query?"Effacer la recherche":"Tous les jeux"))+pill("add","plus",msg("Ajouter des jeux"),"primary")+'</div></section>'
}
// Older libraries used one crop for both views. Null explicitly resets the grid.
const gridImage=g=>g.gridArt??g.art
const gridCrop=g=>g.gridFrame===undefined?g.frame:g.gridFrame
function tileContent(g,preview=false){
 const system={gb:"GB",gbc:"GBC",gba:"GBA",n64:"N64"}[g.system]
 const art=gridImage(g)?'<img '+frameStyle(gridCrop(g))+' decoding="async" alt="">':cart({...g,art:""})
 const pause=!preview&&current?.g===g?'<span class="pausedTag">'+icon("pause")+msg("En pause")+'</span>':""
 return '<span class="face">'+art+pause+(g.star?'<span class="favorite">'+icon("heart")+'</span>':"")+'</span><span class="tileName"><strong>'+esc(g.title)+'</strong><small>'+system+'</small></span>'
}
function gameTile(g){
 return '<button class="gameTile '+g.system+'" data-act="pick:'+g.id+'"'+' aria-haspopup="dialog" title="'+esc(g.title)+'" aria-label="'+esc(g.title)+' · '+systems[g.system]+'">'+tileContent(g)+'</button>'
}
function gameDetails(game){
 const saved=game.slots[0]
 const paused=current?.g===game
 const time=duration(game)
 const status=paused?icon("pause")+msg("En pause"):saved?icon("save")+msg("Reprise auto")+" · "+stamp(saved.date):""
 const metadata=[status,time?icon("clock")+time:""].filter(Boolean).map(item=>'<span>'+item+'</span>').join("")
 openDialog('<div class="gameDetails" style="--glow:'+systemGlow(game)+'"><div class="detailsVisual" aria-hidden="true">'+
  '<div class="detailsCart">'+cart(game)+'</div></div><div class="detailsContent"><div class="detailsSystem">'+
  machine(game.system)+esc(systems[game.system])+'</div><h2>'+esc(game.title)+'</h2>'+
  (metadata?'<div class="detailsMetadata">'+metadata+'</div>':"")+
  '<div class="detailsActions"><button type="button" class="detailsPlay" data-act="play-detail">'+icon("play")+
  '<span>'+msg("Jouer")+'</span><kbd></kbd></button><button type="button" class="detailsSaves" data-act="saves">'+icon("save")+'<span>'+msg("Sauvegardes")+'</span></button><button type="button" class="detailsBack" data-act="close">'+
  icon("back")+'<span>'+msg("Retour")+'</span><kbd></kbd></button></div></div></div>',{gameDetails:game})
 $("sheet").setAttribute("aria-label",game.title)
}

function browse(){
 const games=visibleGames()
 if(!games.length)return emptyShelf()
 return '<section class="mosaic"><div id="grid" class="grid">'+games.map(gameTile).join("")+'</div><div id="reading" aria-live="polite"></div></section>'
}
// Decode only the covers near the visible rows, even with a large collection.
let coverObserver
function paintCover(img,art){
 if(art){
  img.src=art
  img.parentElement.style.setProperty("--art",'url("'+art+'")')
 }else{
  img.removeAttribute("src")
  img.parentElement.style.removeProperty("--art")
 }
}
function observeCovers(){
 coverObserver?.disconnect();coverObserver=null
 const grid=$("grid")
 if(!grid)return
 const covers=new Map(library.map(g=>[g.id,gridImage(g)]))
 coverObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const img=entry.target
   if(!img.isConnected)continue
   paintCover(img,entry.isIntersecting&&covers.get(img.closest("button").dataset.act.slice(5)))
  }
 },{root:grid,rootMargin:"65% 0px"})
 grid.querySelectorAll(".face>img").forEach(img=>coverObserver.observe(img))
}
function readTile(node){
 const g=library.find(g=>g.id===node.dataset.act.slice(5))
 if(!g)return
 selectGame(g.id)
 const count=$("grid").childElementCount
 $("reading").innerHTML='<b>'+esc(g.title)+'</b><span>'+systems[g.system]+'</span>'+(duration(g)?'<span>'+duration(g)+'</span>':"")+'<small>'+(focusIndex+1)+' / '+count+'</small>'
}
function moveShelf(e){
 const bar=$("shelfBar")
 if(!bar)return false
 const horizontal=e&192,dir=e&80?-1:1
 if($("actions").contains(focusNode)&&!$("receiver")){
  const buttons=[...$("actions").children]
  if(horizontal)focusOn(buttons[(buttons.indexOf(focusNode)+dir+buttons.length)%buttons.length])
  else focusAt(focusIndex)
  return true
 }
 if(bar.contains(focusNode)){
  const buttons=[...bar.querySelectorAll("button")]
  if(horizontal)focusOn(buttons[(buttons.indexOf(focusNode)+dir+buttons.length)%buttons.length])
  else if(dir<0)focusOn($("tabs").querySelector(".on"))
  else focusAt(focusIndex)
  return true
 }
 if($("tabs").contains(focusNode)){
  const buttons=[...$("tabs").children]
  if(horizontal)focusOn(buttons[(buttons.indexOf(focusNode)+dir+buttons.length)%buttons.length])
  else focusOn(bar.firstElementChild)
  return true
 }
 const grid=$("grid")
 if(e&16&&(!grid||focusIndex<gridColumns(grid))&&!$("actions").contains(focusNode)){
  focusOn(bar.firstElementChild)
  return true
 }
 if(!grid){
  if(e&32&&$("stage").querySelector(".emptyShelf")&&focusIndex===candidates().length-1){
   focusOn($("actions").firstElementChild)
   return true
  }
  return false
 }
 const count=grid.childElementCount,cols=gridColumns(grid)
 if(horizontal)focusAt((focusIndex+dir+count)%count)
 else if(dir<0)focusAt(focusIndex-cols)
 else if(Math.floor(focusIndex/cols)<Math.floor((count-1)/cols))focusAt(Math.min(count-1,focusIndex+cols))
 else focusOn($("actions").firstElementChild)
 return true
}
function gridColumns(grid){
 return getComputedStyle(grid).gridTemplateColumns.split(" ").length
}
let lastTurn=0
$("stage").addEventListener("wheel",e=>{
 if(page!=="home"||current||!$("receiver")||busy||playing||modal||e.ctrlKey)return
 const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
 if(Math.abs(delta)<3||performance.now()-lastTurn<145)return
 lastTurn=performance.now()
 cycle(Math.sign(delta))
},{passive:true})
