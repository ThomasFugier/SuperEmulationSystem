// Short, interruptible feedback. Never wait for animation before accepting input.
const menuMotion=(()=>{
 const spring="cubic-bezier(.2,1.42,.34,1)",glide="cubic-bezier(.22,1.14,.32,1)"
 const running=new Set(),byNode=new WeakMap()
 const prefersLess=matchMedia("(prefers-reduced-motion: reduce)")
 let last=null
 const allowed=()=>prefs.animation&&!prefersLess.matches&&!document.hidden&&!playing&&!flight&&!$("shell").inert
 function stop(node){byNode.get(node)?.cancel()}
 function clear(){
  for(const a of running)a.cancel()
  running.clear()
 }
 prefersLess.addEventListener("change",clear)
 document.addEventListener("visibilitychange",clear)
 function play(node,frames,duration=280,easing=spring,delay=0){
  if(!node?.isConnected||!allowed())return
  stop(node)
  const a=node.animate(frames,{duration,easing,delay,fill:"backwards"})
  byNode.set(node,a)
  running.add(a)
  a.oncancel=a.onfinish=()=>{
   running.delete(a)
   if(byNode.get(node)===a)byNode.delete(node)
  }
  return a
 }
 function pop(node,amount=.89,time=275){
  play(node,[{transform:"scale("+amount+")"},{transform:"scale(1)"}],time)
 }
 function focus(node){
  if(!node||node.matches("#heroCart,.neighbor,#hologram,#dock"))return
  if(node.id==="receiver")return pop(node.querySelector(".center"),.83)
  if(node.matches(".gameTile,.saveSlot,.console,.shelfChoice")){
   play(node,[{transform:"translateY(.18rem) scale(.958)"},{transform:"none"}],270)
   const image=node.querySelector(".machine,.face>img,.face>.cart,.saveShot>svg,.shelfMark>svg")
   play(image,[{transform:"translateY(.2rem) scale(.95)"},{transform:"none"}],340)
  }else if(node.matches(".row,.editTitle")){
   play(node,[{transform:"translateX(-.36rem)"},{transform:"none"}],255)
   pop(node.querySelector("svg"),.64)
  }else pop(node,node.matches("#letters button,.pigments button") ? .78 : .91,235)
 }
 function press(node){
  if(!node||node.disabled||!allowed()||node.matches("#heroCart,.neighbor,#receiver,#dock,#hologram"))return
  const depth=node.matches(".row,.editTitle,.saveHero,.saveSlot,.gameTile,.ejectChoice,.shelfChoice,.spaceRow") ? .966 : .88
  pop(node,depth,240)
 }
 // Only measure visible rows. A library may contain thousands of titles.
 function tiles(){
  const grid=$("grid")
  if(!grid?.firstElementChild)return []
  const cols=gridColumns(grid),items=grid.children
  const stride=items[0].offsetHeight+parseFloat(getComputedStyle(grid).rowGap)
  const start=Math.max(0,Math.floor(grid.scrollTop/stride)-1)*cols
  const end=Math.min(items.length,start+cols*(Math.ceil(grid.clientHeight/stride)+2))
  const visible=[]
  for(let i=start;i<end;i++){
   const item=items[i],top=item.offsetTop-grid.offsetTop-grid.scrollTop
   if(top+item.offsetHeight>0&&top<grid.clientHeight)visible.push(item)
  }
  return visible
 }
 const box=node=>node?.getBoundingClientRect()
 const x=r=>r.left+r.width/2,y=r=>r.top+r.height/2
 const px=n=>n.toFixed(2)+"px"
 const activeTab=()=>$("tabs").querySelector(".on")
 function capture(next,dir){
  const before=last
  last={page:next,filter:prefs.filter,sort:prefs.sort,query}
  if(!prefs.animation)clear()
  if(!before||!allowed())return
  const changed=before.page!==next,filtered=before.filter!==prefs.filter
  if(!changed&&!filtered&&!dir&&before.sort===prefs.sort&&before.query===query)return
  const positions=new Map()
  if(before.page==="home"){
   for(const node of $("stage").querySelectorAll("[data-rack]")){
    const r=box(node.querySelector(".cart"))
    if(r?.width)positions.set(node.dataset.rack,r)
   }
  }else if(before.page==="list"){
   for(const tile of tiles())positions.set(tile.dataset.act.slice(5),box(tile))
  }
  return {before,dir,changed,filtered,positions,tab:box(activeTab())}
 }
 function indicator(button,from){
  if(!button||!from)return
  const to=box(button),dx=x(from)-x(to)
  if(Math.abs(dx)<1)return
  // The colored backing moves independently of the caption and the hit target.
  const ink=document.createElement("i")
  ink.className="travelInk"
  button.prepend(ink)
  const ratio=from.width/to.width
  const a=play(ink,[
   {transform:"translateX("+px(dx)+") scaleX("+ratio+")",opacity:.24},
   {transform:"translateX("+px(dx*.35)+") scaleX("+Math.min(1.7,(1+ratio)*.65)+")",opacity:.45,offset:.42},
   {transform:"none",opacity:1}
  ],320,glide)
  if(a)a.finished.then(()=>ink.remove(),()=>ink.remove())
  else ink.remove()
  pop(button.querySelector("svg"),.64,320)
 }
 function enter(node,dx=0,dy=.85,delay=0){
  play(node,[{opacity:.22,transform:"translate("+dx+"rem,"+dy+"rem) scale(.948)"},{opacity:1,transform:"none"}],310,spring,delay)
 }
 function deal(s){
  const visible=tiles(),cols=gridColumns($("grid"))
  for(const [i,tile] of visible.entries()){
   const prev=s.positions.get(tile.dataset.act.slice(5))
   const here=box(tile)
   const delay=(i%cols)*15+Math.floor(i/cols)*24
   if(prev&&s.before.page==="list"){
    const dx=x(prev)-x(here),dy=y(prev)-y(here)
    if(Math.abs(dx)+Math.abs(dy)>2)
     play(tile,[{transform:"translate("+px(dx)+","+px(dy)+") scale(.96)"},{transform:"none"}],345,glide)
   }else if(prev&&tile.classList.contains("onFocus")){
    play(tile,[{transform:"translate("+px(x(prev)-x(here))+","+px(y(prev)-y(here))+") scale(1.13)"},{transform:"none"}],370,glide)
   }else enter(tile,0,1.22,delay)
  }
  enter($("reading"),0,.4,45)
 }
 function rack(s){
  const dir=Math.sign(s.dir||0)
  for(const button of $("stage").querySelectorAll("[data-rack]")){
   const node=button.querySelector(".cart"),here=box(node)
   if(!here.width)continue
   const prev=s.positions.get(button.dataset.rack),center=button.id==="heroCart"
   if(!prev||(!center&&s.before.page!=="home")){
    enter(node,center?0:button.classList.contains("left")?-2.8:2.8,center?1.1:.25,center?0:35)
    continue
   }
   const dx=x(prev)-x(here),dy=y(prev)-y(here)
   // At the seam of a circular rack the far neighbor re-enters from its own side.
   if(!center&&Math.abs(dx)>innerWidth*.46){
    enter(node,button.classList.contains("left")?-3:3,.25)
    continue
   }
   if(Math.abs(dx)+Math.abs(dy)<2)continue
   const scale=Math.max(.46,Math.min(1.58,prev.width/here.width))
   const tilt=Math.sign(dx)*(center?5:3)
   const duration=center?340:295
   const move="cubic-bezier(.22,.68,.26,1)",settle="cubic-bezier(.2,.8,.25,1)"
   // Translate outside the side buttons' perspective to keep travel in screen pixels.
   if(!center)play(button,[
    {translate:px(dx)+" "+px(dy),easing:move},
    {translate:px(-dx*.035)+" -.27rem",offset:.64,easing:settle},
    {translate:"none"}
   ],duration,"linear")
   const start=center?"translate("+px(dx)+","+px(dy)+") ":""
   const end=center?"translate("+px(-dx*.035)+",-.27rem) ":""
   play(node,[
    {transform:start+"rotate("+tilt+"deg) scale("+scale+")",easing:move},
    {transform:end+"rotate("+(-tilt*.3)+"deg) scale(1.022)",offset:.64,easing:settle},
    {transform:"none"}
   ],duration,"linear")
  }
  enter($("title"),dir*1.35,.2)
  pop($("receiver")?.querySelector(".center"),.87)
 }
 function reveal(s){
  if(!s||!allowed())return
  if(s.changed)indicator(activeTab(),s.tab)
  if(s.filtered)pop($("shelfBar")?.firstElementChild,.89)
  if($("grid"))deal(s)
  else if($("scene"))rack(s)
  else{
   const index=p=>tabs.findIndex(t=>t[0]===section(p))
   const dir=Math.sign(index(page)-index(s.before.page))
   const stage=$("stage")
   enter(stage.querySelector(".bar,.savesHead,.spaceHead,.emptyShelf,.welcome"),dir*.85,.35)
   for(const [i,b] of stage.querySelectorAll(".console,.saveFrame,.saveSlot,.spaceSummary").entries())enter(b,dir*.75,1.1,30*i)
   for(const [i,group] of stage.querySelectorAll(".stack,.settingsActions,.saveTools").entries())enter(group,dir*1.25,1.1,28+i*38)
  }
  if(s.changed)pop($("shelfBar")?.querySelector(".swap kbd"),.64)
 }
 let closing
 function openSheet(){
  closing=null
  $("dialog").inert=false
  stop($("dialog"))
  play($("sheet"),[{opacity:.44,transform:"translateY(1.05rem) scale(.93)"},{opacity:1,transform:"none"}],320,spring)
  if($("sample"))enter($("sample"),-.6,1,55)
  const cartridge=$("sheet").querySelector(".detailsCart")
  if(cartridge)enter(cartridge,-1.15,.85,55)
  for(const [i,card] of $("sheet").querySelectorAll(".shelfChoice").entries())enter(card,0,2.4,i*28)
 }
 function hideSheet(soft){
  const dialog=$("dialog"),sheet=$("sheet")
  closing=null
  const finish=()=>{
   dialog.hidden=true;dialog.inert=false
   sheet.replaceChildren()
  }
  if(!soft||dialog.hidden||!allowed()){stop(dialog);stop(sheet);finish();return}
  // Release input immediately. A subsequent dialog can interrupt this exit.
  dialog.inert=true
  play(sheet,[{transform:"none"},{transform:"translateY(.6rem) scale(.945)"}],125,"ease-in")
  const a=closing=play(dialog,[{opacity:1},{opacity:0}],130,"ease-out")
  const done=()=>{if(a===closing){closing=null;finish()}}
  a.finished.then(done,done)
 }
 function paint(){
  const swatch=$("workshop")?.querySelector('.pigments [aria-pressed="true"],.materials .gold[aria-pressed="true"]')
  pop(swatch,.73,320);pop($("paintName"),.88)
  play($("sample"),[
   {transform:"scale(.96) rotate(-1.6deg)"},{transform:"scale(1.045) rotate(1deg)",offset:.43},{transform:"none"}
  ],310,"ease-out")
 }
 function saved(node){
  if(!node||!allowed())return
  pop(node,.93,340)
  const r=box(node)
  if(!r?.width)return
  const stars=document.createElement("div")
  stars.className="reward"
  stars.style.left=px(x(r));stars.style.top=px(y(r))
  document.body.append(stars)
  const animations=[]
  for(let i=0;i<8;i++){
   const star=document.createElement("i")
   stars.append(star)
   const angle=Math.PI*(i+.48)/4
   const dx=Math.cos(angle)*(r.width*.62+14),dy=Math.sin(angle)*(r.height*.6+20)
   const move=f=>"translate("+px(dx*f)+","+px(dy*f)+")"
   const a=play(star,[
    {opacity:0,transform:move(.59)+" scale(.3)"},
    {opacity:1,transform:move(.9)+" scale(1.15)",offset:.34},
    {opacity:0,transform:move(1.24)+" rotate(55deg) scale(.24)"}
   ],410,"ease-out",i%3*24)
   if(a)animations.push(a.finished)
  }
  Promise.allSettled(animations).then(()=>stars.remove())
 }
 function liftText(node,dir){
  play(node,[{opacity:.55,transform:"translateX("+(dir*.48)+"rem) scale(.87)"},{opacity:1,transform:"none"}],260)
 }
 return {focus,press,capture,reveal,openSheet,hideSheet,stop,pop,paint,saved,liftText,clear}
})()
