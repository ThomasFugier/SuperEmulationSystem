// Both layouts share the same collection, search, ordering and cursor.
const collections=[...systemFilters,"favorites"]
const inLibrary=()=>page==="home"||page==="list"
const libraryPage=()=>library.length&&prefs.layout==="grid"?"list":"home"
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
 if(!collections.includes(filter))return
 const previous=prefs.selected
 prefs.filter=filter;query=""
 const games=visibleGames(),last=prefs.cursors?.[filter]
 selectGame(games.find(g=>g.id===last)?.id||games.find(g=>g.id===previous)?.id||games[0]?.id||"")
 uiSound("tab")
 show(inLibrary()?page:lastShelf);remember()
}
function switchLayout(layout){
 if(!library.length)return
 if(backPage&&layout==="rack"){show(backPage);return}
 if(backPage)return
 uiSound("view",layout==="grid")
 prefs.layout=layout
 show(libraryPage());remember()
}
function shelfBar(){
 if(!library.length)return ""
 const counts={all:library.length,favorites:0,gb:0,gbc:0,gba:0,n64:0}
 for(const g of library){counts[g.system]++;if(g.star)counts.favorites++}
 const groups=collections.map(s=>{
  const label=collectionName(s)
  return '<button data-act="filter:'+s+'" aria-pressed="'+(prefs.filter===s)+'" aria-label="'+label+' · '+counts[s]+'" title="'+label+'">'+(s==="favorites"?icon("heart"):s==="all"?msg("Tout"):label)+'<span>'+counts[s]+'</span></button>'
 }).join("")
 const tool=(action,symbol,label,active)=>'<button data-act="'+action+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+(active===undefined?"":' aria-pressed="'+active+'"')+'>'+icon(symbol)+'</button>'
 const sort=msg(({recent:"Récents",name:"Nom",added:"Ajout"})[prefs.sort])
 const search=tool("search","search",msg("Rechercher un jeu"))+(query?'<button class="clearQuery" data-act="clear" title="'+msg("Effacer la recherche")+'"><span>'+esc(query)+'</span>'+icon("close")+'</button>':"")
 return '<div id="shelfBar" class="bar"><div class="collections"><kbd class="prevSystem"></kbd>'+groups+'<kbd class="nextSystem"></kbd></div><div class="browseTools">'+search+'<button data-act="sort">'+icon("list")+sort+'</button><div class="layouts">'+tool("layout:rack","games",msg("Cartouches"),page==="home")+tool("layout:grid","grid",msg("Grille"),page==="list")+'</div></div></div>'
}
function emptyShelf(){
 const clear=query?'clear':'filter:all'
 return '<section class="emptyShelf">'+icon(query?"search":"games")+'<h1>'+msg(query?"Aucun jeu trouvé.":"Aucun jeu dans cette sélection")+'</h1><div class="line">'+pill(clear,"back",msg(query?"Effacer la recherche":"Tous les jeux"))+pill("add","plus",msg("Ajouter des jeux"),"primary")+'</div></section>'
}
function gameTile(g){
 const system={gb:"GB",gbc:"GBC",gba:"GBA",n64:"N64"}[g.system]
 const art=g.art?'<img '+frameStyle(g.frame)+' decoding="async" alt="">':cart(g)
 const pause=current?.g===g?'<span class="pausedTag">'+icon("pause")+msg("En pause")+'</span>':""
 return '<button class="gameTile '+g.system+'" data-act="pick:'+g.id+'" title="'+esc(g.title)+'" aria-label="'+esc(g.title)+' · '+systems[g.system]+'"><span class="face">'+art+pause+(g.star?'<span class="favorite">'+icon("heart")+'</span>':"")+'</span><span class="tileName"><strong>'+esc(g.title)+'</strong><small>'+system+'</small></span></button>'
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
 const covers=new Map(library.map(g=>[g.id,g]))
 coverObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const img=entry.target
   if(!img.isConnected)continue
   paintCover(img,entry.isIntersecting&&covers.get(img.closest("button").dataset.act.slice(5))?.art)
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
 if($("actions").contains(focusNode)&&page==="list"){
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
  else focusOn(bar.querySelector('.collections [aria-pressed="true"]'))
  return true
 }
 const grid=$("grid")
 if(e&16&&(!grid||focusIndex<gridColumns(grid))&&!$("actions").contains(focusNode)){
  focusOn(bar.querySelector('.collections [aria-pressed="true"]'))
  return true
 }
 if(!grid)return false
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
 if(page!=="home"||!$("receiver")||busy||playing||modal||e.ctrlKey)return
 const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
 if(Math.abs(delta)<3||performance.now()-lastTurn<145)return
 lastTurn=performance.now()
 cycle(Math.sign(delta))
},{passive:true})
