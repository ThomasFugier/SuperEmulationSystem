// The draft holds only display metadata. No ROM, save or running core is copied.
const shellPaints=["","#323746","#ece9df","#f04950","#ff8d38","#ffd037","#38c69b","#36bedf","#4875e9","#9662db","#f37eb2"]
const paintNames=["Auto","Graphite","Ivoire","Rouge","Orange","Jaune","Menthe","Turquoise","Bleu","Violet","Rose"]
const shellFinishes={standard:"Standard",gold:"Dorée",translucent:"Translucide"}
const shellFinish=g=>Object.hasOwn(shellFinishes,g.finish)?g.finish:"standard"
function shellColor(g){
 if(g.finish==="gold")return "#e2b442"
 if(g.finish==="translucent"&&(!g.paint||g.paint===8))return "#214ae3"
 return shellPaints[g.paint]||({gb:"#cccbd0",gbc:"#67c6b3",gba:"#555868",n64:"#91939c"})[g.system]
}
function frameStyle(f){
 if(!f)return ""
 return 'class="framed" style="--scale:'+f.z+';--cx:'+f.x*100+'%;--cy:'+f.y*100+'%"'
}
const centerFrame=()=>({z:1,x:.5,y:.5})
const limit=(n,min,max)=>Math.max(min,Math.min(max,n))
let editHold=null
function shelfButton(edge,keys,now){
 if(!padActive||busy||playing||modal||!inLibrary()||!document.hasFocus()){
  editHold=null;return edge
 }
 if(edge&32768&&(sessionHome()||visibleGames().length)){
  editHold={start:now,id:prefs.selected}
  const badge=$("actions").querySelector(".editHold")
  if(badge&&canAnimate())editHold.glow=badge.animate([{boxShadow:"inset 0 0 #92ebe6"},{boxShadow:"inset 9rem 0 #92ebe6"}],{duration:480})
  edge&=~32768
 }
 if(editHold){
  if(editHold.id!==prefs.selected||edge){editHold.glow?.cancel();editHold=null}
  else if(!(keys&32768)){editHold.glow?.cancel();edge|=32768;editHold=null}
  else if(now-editHold.start>=480){editHold=null;openWorkshop()}
 }
 return edge
}
function openWorkshop(){
 const g=selected()
 if(!g||inLibrary()&&!sessionHome()&&!visibleGames().length)return
 const draft={
  g,title:g.title,paint:g.paint||0,finish:shellFinish(g),system:g.system,art:g.art,original:g.originalArt,
  grid:page==="list",gridArt:g.gridArt,gridFrame:gridCrop(g)??null,frame:g.frame,
  get shared(){return this.gridArt===undefined},
  get image(){return this.grid?gridImage(this):this.art},
  get crop(){return this.grid?this.gridFrame:this.frame},
  set crop(value){if(this.grid)this.gridFrame=value??null;else this.frame=value}
 }
 workshop(draft)
}
function renderArtwork(d){
 const tile='<span class="gameTile '+d.system+'">'+tileContent(d,true)+'</span>'
 const shell=cart(d)
 $("workshop").querySelector(".systemTag").innerHTML=icon(d.grid?"grid":"games")+msg(d.grid?"Grille":"Cartouche")+" · "+systems[d.system]
 $("workshop").querySelectorAll(".targets button").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.act==="custom:grid")===d.grid)))
 $("workshop").querySelector(".shareArt").setAttribute("aria-pressed",String(d.shared))
 $("coverAction").textContent=msg(d.shared?"Choisir l’image commune":d.grid?"Choisir l’image de la grille":"Choisir l’image de la cartouche")
 $("sample").innerHTML=d.grid?tile:shell
 $("cartThumb").innerHTML=shell
 $("gridThumb").innerHTML=tile
 $("workshop").querySelectorAll(".face>img").forEach(img=>paintCover(img,gridImage(d)))
 refreshWorkshop(d)
}
function toggleArtwork(d){
 if(d.shared)d.gridArt=d.art||""
 else if(d.art&&d.gridArt&&d.art!==d.gridArt){
  dialog(msg("Quelle image garder ?"),msg("Chaque vue garde son cadrage."),
   row("shareArt:cart","games",msg("Cartouche"),'<img class="sharePreview" alt="" src="'+d.art+'">')+
   row("shareArt:grid","grid",msg("Grille"),'<img class="sharePreview" alt="" src="'+d.gridArt+'">')+cancel())
  modal.returnStudio=d
  return
 }else{
  d.art=d.art||d.gridArt
  d.gridArt=undefined
 }
 renderArtwork(d);uiSound("tab")
}
function shareArtwork(d,source){
 if(source==="grid")d.art=d.gridArt
 d.gridArt=undefined
 workshop(d,"share")
}
function replaceArtwork(d,art,crop){
 if(d.grid&&!d.shared)d.gridArt=art
 else d.art=art
 if(d.shared&&!art){d.frame=undefined;d.gridFrame=null}
 d.crop=crop
 d.moving=null
 renderArtwork(d)
 menuMotion.pop($("sample"),.82,355)
}
function workshop(d,initial="name"){
 const btn=(action,body,cls="",label="")=>'<button class="'+cls+'" data-act="custom:'+action+'"'+(label?' aria-label="'+esc(label)+'" title="'+esc(label)+'"':"")+'>'+body+'</button>'
 const paints=shellPaints.map((color,i)=>'<button data-act="paint:'+i+'" style="--swatch:'+(color||shellColor({system:d.system}))+'" aria-label="'+msg(paintNames[i])+'" title="'+msg(paintNames[i])+'" aria-pressed="'+(d.paint===i)+'">'+(i?icon("check"):icon("restart"))+'</button>').join("")
 const finishes=Object.entries(shellFinishes).map(([id,name])=>btn(id,'<i aria-hidden="true"></i>'+msg(name),id)).join("")
 const preview='<div class="bench"><span class="systemTag"></span><div id="sample"></div><div id="dragHint"></div></div>'
 const form='<div class="kit"><h2>'+msg("Modifier le jeu")+'</h2>'+
  '<div class="lane">'+btn("name",'<b>'+esc(d.title)+'</b>'+icon("edit"),"editTitle",msg("Renommer le jeu"))+'</div>'+
  '<div class="colorTitle">'+msg("Couleur")+'<span id="paintName"></span></div><div class="lane pigments">'+paints+'</div>'+
  '<div class="lane materials">'+finishes+'</div>'+
  '<div class="lane targets">'+btn("cart",'<span id="cartThumb" aria-hidden="true"></span>'+msg("Cartouche"),"",msg("Cartouche"))+
   btn("grid",'<span id="gridThumb" aria-hidden="true"></span>'+msg("Grille"),"",msg("Grille"))+'</div>'+
  '<div class="lane">'+btn("share",'<span>'+msg("Même image pour les deux")+'<small>'+msg("Chaque vue garde son cadrage.")+'</small></span><i></i>',"shareArt")+'</div>'+
  '<div class="lane artTools">'+btn("cover",icon("photo")+'<span id="coverAction"></span>')+btn("original",icon("restart"),"restoreArt",msg("Jaquette d’origine"))+'</div>'+
  '<div class="lane zoomTools"><output id="zoomRead"></output>'+btn("less","−","",msg("Zoom arrière"))+'<input type="range" min="100" max="300" step="1" id="artZoom" aria-label="Zoom">'+btn("more","+","",msg("Zoom avant"))+'</div>'+
  '<div class="lane frameTools">'+btn("move",icon("move")+msg("Déplacer"))+btn("center",icon("full")+msg("Recadrage initial"))+'</div>'+
  '<div class="lane finish">'+btn("cancel",msg("Annuler"))+btn("save",icon("check")+msg("Enregistrer"),"primary")+'</div></div>'
 dialog(msg("Modifier le jeu"),"",'<div id="workshop">'+preview+form+'</div>')
 modal.studio=d
 $("sheet").setAttribute("aria-label",msg("Modifier le jeu"))
 $("artZoom").oninput=e=>zoomArt(d,Number(e.target.value)/100)
 $("artZoom").onchange=e=>e.target.blur()
 $("workshop").querySelector(".kit").addEventListener("pointerdown",e=>{
  const button=e.target.closest("button")
  if(button&&!button.disabled)focusOn(button)
 })
 const sample=$("sample")
 sample.onwheel=e=>{
  if(!d.image||!e.deltaY||e.ctrlKey)return
  e.preventDefault();zoomArt(d,(d.crop?.z||1)-Math.sign(e.deltaY)*.1)
 }
 let drag=null
 sample.onpointerdown=e=>{
  if(e.button!==0||!d.image)return
  e.preventDefault();sample.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY};sample.classList.add("dragging")
 }
 sample.onpointermove=e=>{
  if(!drag)return
  panArt(d,e.clientX-drag.x,e.clientY-drag.y)
  drag={x:e.clientX,y:e.clientY}
 }
 sample.onlostpointercapture=()=>{drag=null;sample.classList.remove("dragging")}
 renderArtwork(d)
 focusOn($("workshop").querySelector('[data-act="custom:'+initial+'"]'))
}
function studioHints(d){
 const nudge=(cmd,arrow)=>'<button data-command="'+cmd+'">'+arrow+'</button>'
 const drag=!d.image?'<button data-command="cover">'+msg("Choisir une jaquette")+'</button>':
  d.moving?nudge("left","←")+nudge("up","↑")+nudge("down","↓")+nudge("right","→"):
  padActive?hint("less","LT","","−")+hint("more","RT","","+")+hint("move",msg("Stick droit"),"",msg("Déplacer")):
  msg("Glisse l’image · Molette pour zoomer")
 $("dragHint").innerHTML=drag
 const swap=hint("next","LB / RB",msg("Tab"),msg(d.grid?"Cartouche":"Grille"))
 $("modalHints").innerHTML=confirmationHints()+(d.moving?"":swap+hint("save","Y","Ctrl + S",msg("Enregistrer")))
}
function updateCrop(img,frame){
 if(!img)return
 const f=frame||centerFrame()
 img.classList.toggle("framed",!!frame)
 img.style.setProperty("--scale",f.z)
 img.style.setProperty("--cx",f.x*100+"%");img.style.setProperty("--cy",f.y*100+"%")
}
function refreshWorkshop(d){
 const sample=$("sample"),f=d.crop||centerFrame()
 updateCrop(sample.querySelector("img"),d.crop)
 updateCrop($("cartThumb").querySelector("img"),d.frame)
 updateCrop($("gridThumb").querySelector("img"),d.gridFrame)
 $("workshop").classList.toggle("adjusting",!!d.moving)
 $("workshop").style.setProperty("--paint",shellColor(d))
 const gold=d.finish==="gold"
 $("paintName").textContent=msg(gold?"Dorée":d.finish==="translucent"&&!d.paint?"Bleu saphir":paintNames[d.paint]||"Auto")
 $("workshop").querySelector(".pigments button").style.setProperty("--swatch",shellColor({system:d.system,finish:gold?"standard":d.finish}))
 $("workshop").querySelectorAll(".materials button").forEach(b=>b.setAttribute("aria-pressed",String(b.classList.contains(d.finish))))
 sample.classList.toggle("editable",!!d.image)
 $("workshop").querySelectorAll(".pigments button").forEach((b,i)=>b.setAttribute("aria-pressed",String(!gold&&i===d.paint)))
 $("workshop").querySelectorAll(".zoomTools button,.frameTools button,#artZoom").forEach(b=>b.disabled=!d.image)
 $("workshop").querySelector(".restoreArt").disabled=d.original===undefined||d.image===d.original
 $("artZoom").value=Math.round(f.z*100);$("zoomRead").textContent=Math.round(f.z*100)+"%"
 $("artZoom").style.setProperty("--progress",(f.z-1)*50+"%")
 studioHints(d)
}
function zoomArt(d,z){
 if(!d.image)return
 const frame=d.crop||centerFrame()
 const next=limit(Math.round(z*100)/100,1,3)
 if(next===frame.z)return
 if(Math.round(next*10)!==Math.round(frame.z*10))uiSound("zoom",(next-1)/2)
 d.crop={...frame,z:next};refreshWorkshop(d)
 if(Math.abs(next-frame.z)>.045)menuMotion.pop($("zoomRead"),.85,205)
}
function panArt(d,dx,dy){
 const img=$("sample")?.querySelector("img")
 if(!img?.naturalWidth||(!dx&&!dy))return
 const {width:w,height:h}=img.parentElement.getBoundingClientRect()
 const factor=Math.max(w/img.naturalWidth,h/img.naturalHeight)
 if((d.crop?.z||1)===1&&(dx||dy))zoomArt(d,1.15)
 const f=d.crop||centerFrame()
 const spillX=img.naturalWidth*factor*f.z-w,spillY=img.naturalHeight*factor*f.z-h
 if((!dx||spillX<1)&&(!dy||spillY<1))return
 d.crop={z:f.z,x:spillX<1?f.x:limit(f.x-dx/spillX,0,1),y:spillY<1?f.y:limit(f.y-dy/spillY,0,1)}
 refreshWorkshop(d)
}
function moveWithStick(d,x,y){
 const now=performance.now(),dt=Math.min(40,now-(d.lastPan||now))
 d.lastPan=now
 if(!d.image||busy||Math.hypot(x,y)<.25)return
 const factor=$("sample").querySelector(".label,.face").clientWidth*dt*.00082
 panArt(d,x*factor,y*factor)
}
function previewShell(d){
 d.moving=null
 if(d.grid){
  d.grid=false;renderArtwork(d)
 }else{
  // Keep the decoded labels mounted when cycling quickly through finishes.
  $("workshop").querySelectorAll(".cart").forEach(el=>{
   el.style.setProperty("--base",shellColor(d))
   el.classList.toggle("painted",!!d.paint)
   for(const finish of Object.keys(shellFinishes))el.classList.toggle(finish,d.finish===finish)
  })
  refreshWorkshop(d)
 }
 menuMotion.paint()
}
function setPaint(d,index){
 if(index===d.paint&&d.finish!=="gold"&&!d.grid)return
 if(d.finish==="gold")d.finish="standard"
 d.paint=index;uiSound("adjust",index/shellPaints.length)
 previewShell(d)
}
function leaveWorkshop(d){
 if(d.moving){
  d.crop=d.moving.frame;d.moving=null;refreshWorkshop(d);uiSound("back")
  return
 }
 const g=d.g
 if(d.title===g.title&&d.paint===(g.paint||0)&&d.finish===shellFinish(g)&&d.art===g.art&&d.gridArt===g.gridArt&&
    JSON.stringify([d.frame,d.gridFrame])===JSON.stringify([g.frame,gridCrop(g)])){
  closeDialog(true,true,true);return
 }
 dialog(msg("Annuler les modifications ?"),d.title,row("close","back",msg("Retour"))+row("discard","close",msg("Annuler les modifications"),"","danger"))
 modal.returnStudio=d
}
async function loadWorkshopCover(file){
 const d=modal?.studio
 if(!d||busy)return
 const token=d.loading={}
 try{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error()
  const art=await picture(file)
  if(d!==modal?.studio||d.loading!==token)return
  if(d.original===undefined)d.original=d.art||""
  replaceArtwork(d,art,centerFrame());uiSound("success")
 }catch{
  if(d===modal?.studio)warnUser(msg(file.size>15000000?"Image trop volumineuse":"Image illisible"))
 }finally{if(d.loading===token)d.loading=null}
}
async function saveWorkshop(d){
 if(d.loading)return
 const g=d.g
 const changes={title:d.title,paint:d.paint,finish:d.finish,frame:d.frame,gridFrame:d.gridFrame,gridArt:d.gridArt}
 if(d.original!==undefined||g.originalArt!==undefined||d.art){
  changes.art=d.art;changes.originalArt=d.shared&&d.original===d.art?undefined:d.original
 }
 busy=true
 try{
  await saveMeta({...g,...changes})
  Object.assign(g,changes)
  if(query&&!visibleGames().includes(g))query=""
  selectGame(g.id);show(page);menuMotion.saved($("heroCart")?.firstElementChild||focusNode);uiSound("success");toast(msg("Modifications enregistrées"))
 }finally{busy=false}
}
function workshopAction(d,key){
 if(!d||d.loading)return
 if(d.moving&&["name","cover","original","center","cart","grid","share"].includes(key)){d.moving=null;refreshWorkshop(d)}
 switch(key){
  case "standard":case "gold":case "translucent":
   d.finish=key;uiSound("adjust",key==="gold" ? .85:key==="translucent" ? .65:.3)
   previewShell(d);break
  case "name":textEditor("customName",d.title);modal.returnStudio=d;break
  case "cart":case "grid":
   if(d.grid===(key==="grid"))return
   d.grid=key==="grid";renderArtwork(d)
   if(focusNode?.disabled||focusNode?.closest(".targets"))focusOn($("workshop").querySelector('.targets [aria-pressed="true"]'))
   menuMotion.pop($("sample"),.91,260);uiSound("tab");break
  case "share":toggleArtwork(d);break
  case "cover":act("art");break
  case "original":
   if(d.original===undefined)return
   replaceArtwork(d,d.original);uiSound("back")
   focusOn($("workshop").querySelector('[data-act="custom:cover"]'));break
  case "move":
   if(!d.image)return
   if(d.moving)d.moving=null
   else{
    d.moving={frame:d.crop}
    if(!d.crop||d.crop.z===1)zoomArt(d,1.25)
   }
   refreshWorkshop(d);uiSound("grab");break
  case "center":d.crop=undefined;refreshWorkshop(d);menuMotion.pop($("sample"),.94);uiSound("back");break
  case "less":case "more":zoomArt(d,(d.crop?.z||1)+(key==="more" ? .1 : -.1));break
  case "cancel":leaveWorkshop(d);break
  case "save":return saveWorkshop(d)
 }
}
function workshopKeys(d,e){
 if((e&768)&&!d.moving)return workshopAction(d,d.grid?"cart":"grid")
 if(e&(2|262144)||!padActive&&(e&1024))return leaveWorkshop(d)
 if(e&1024)return act("custom:save")
 if(e&6144)return zoomArt(d,(d.crop?.z||1)+(e&2048 ? .1 : -.1))
 if(d.moving){
  if(e&1)return workshopAction(d,"move")
  const step=$("sample").querySelector(".label,.face").clientWidth*.045
  return panArt(d,e&64?-step:e&128?step:0,e&16?-step:e&32?step:0)
 }
 if(e&1)return act(focusNode?.dataset.act)
 if(!(e&240))return
 const lane=focusNode.closest(".lane")
 const dir=e&80?-1:1
 const lanes=[...$("workshop").querySelectorAll(".lane")].filter(l=>l.querySelector("button:enabled"))
 const next=e&192?lane:lanes[(lanes.indexOf(lane)+dir+lanes.length)%lanes.length]
 const items=[...next.querySelectorAll("button:enabled")]
 if(next===lane){
  const button=items[(items.indexOf(focusNode)+dir+items.length)%items.length]
  focusOn(button)
  if(lane.matches(".targets,.materials"))act(button.dataset.act)
  if(lane.classList.contains("pigments"))setPaint(d,Number(button.dataset.act.split(":")[1]))
 }else focusOn(next.querySelector('[aria-pressed="true"],.primary')||items[0])
}
