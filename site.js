const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const motion=matchMedia("(prefers-reduced-motion: reduce)")
// The opening resolves into the real header logo, even on a narrow phone.
const brand=$("header .brand")
function boot(replay=false){
 if(motion.matches||document.hidden||!Element.prototype.animate||$(".boot"))return
 if(!replay){
  if(location.hash||scrollY)return
  try{
   if(sessionStorage.getItem("ses-intro"))return
   sessionStorage.setItem("ses-intro","seen")
  }catch{}
 }
 const layer=$("#startup").content.firstElementChild.cloneNode(true)
 const mark=layer.querySelector(".mark"),logo=$("header .brand img")
 const colors=["#ff606b","#1bbfb9","#ffbd42","#69a8fd"]
 for(let i=0;i<16;i++){
  const spark=document.createElement("i")
  spark.style.setProperty("--tone",colors[i%4])
  spark.style.setProperty("--angle",(i*22.5+8)+"deg")
  spark.style.setProperty("--distance",17+(i*5)%9+"em")
  layer.querySelector(".sparkle").append(spark)
 }
 const events=new AbortController()
 const options={signal:events.signal,passive:true}
 function finish(){
  clearTimeout(timer)
  events.abort()
  layer.remove()
  logo.style.visibility=""
 }
 function land(){
  const a=mark.getBoundingClientRect(),b=logo.getBoundingClientRect()
  if(!a.width||!b.width)return finish()
  const x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2
  layer.classList.add("landing")
  const flight=mark.animate([
   {transform:"none",color:"#ec3843"},
   {color:"#ec3843",offset:.32},
   {transform:"translate("+x+"px,"+y+"px) scale("+b.width/a.width+")",color:"#fff"}
  ],{duration:500,easing:"cubic-bezier(.58,.01,.17,1)",fill:"forwards"})
  flight.finished.then(finish,finish)
 }
 document.body.prepend(layer)
 logo.style.visibility="hidden"
 const timer=setTimeout(land,1030)
 for(const type of ["pointerdown","keydown","wheel","scroll","resize","pagehide"])
  window.addEventListener(type,finish,options)
 document.addEventListener("visibilitychange",finish,options)
 motion.addEventListener("change",finish,options)
}
boot()
brand.addEventListener("click",event=>{
 if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||motion.matches||scrollY>0)return
 event.preventDefault()
 boot(true)
})
const nav=$("#nav"),toggle=$("#menu")
function menu(on){
 nav.classList.toggle("open",on)
 toggle.setAttribute("aria-expanded",String(on))
}
toggle.onclick=()=>menu(!nav.classList.contains("open"))
document.addEventListener("click",e=>{if(!toggle.contains(e.target))menu(false)})
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&nav.classList.contains("open")){menu(false);toggle.focus()}})
const labels=all("[data-fr]").map(el=>[el,el.textContent])
const aria=all("[data-label]").map(el=>[el,el.getAttribute("aria-label")])
function describeBrand(){
 const replay=document.documentElement.lang==="fr"?"Revoir l’introduction":"Replay intro"
 brand.title=motion.matches?"Super Emulation System":"Super Emulation System · "+replay
 brand.setAttribute("aria-label",brand.title)
}
motion.addEventListener("change",describeBrand)
function language(code){
 const fr=code==="fr"
 document.documentElement.lang=code
 describeBrand()
 document.title=fr?"Super Emulation System — Quatre consoles, une manette":"Super Emulation System — Four classic systems, one controller"
 for(const [el,en] of labels)el.textContent=fr?el.dataset.fr:en
 for(const [el,en] of aria)el.setAttribute("aria-label",fr?el.dataset.label:en)
 $("#lang span").textContent=code.toUpperCase()
 $("#lang").setAttribute("aria-label",fr?"English":"Français")
 requested++
 updatePreview(chosen,false)
}
let initial="en"
try{if(localStorage.getItem("ses-site-language")==="fr")initial="fr"}catch{}
$("#lang").onclick=()=>{
 const next=document.documentElement.lang==="fr"?"en":"fr"
 language(next)
 try{localStorage.setItem("ses-site-language",next)}catch{}
}

const gallery=$(".showcase"),cards=all(".cart"),dots=all(".dots button")
let active=0,swiped=false,down=null
function select(i){
 active=(i+3)%3
 cards.forEach(card=>card.dataset.position=["front","left","right"][(Number(card.dataset.game)-active+3)%3])
 dots.forEach((dot,id)=>dot.setAttribute("aria-current",String(id===active)))
 if(!motion.matches)$(".slot").animate([{opacity:1},{opacity:.4,scale:".83"},{opacity:1,scale:"1"}],{duration:480})
}
cards.forEach(card=>card.onclick=()=>{
 const i=Number(card.dataset.game)
 if(!swiped)select(i===active?i+1:i)
 swiped=false
})
dots.forEach((dot,i)=>dot.onclick=()=>select(i))
all("[data-cycle]").forEach(b=>b.onclick=()=>select(active+Number(b.dataset.cycle)))
gallery.addEventListener("keydown",e=>{
 swiped=false
 if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();select(active+(e.key==="ArrowLeft"?-1:1))}
})
gallery.addEventListener("pointerdown",e=>{swiped=false;down=e.clientX})
gallery.addEventListener("pointercancel",()=>{down=null})
gallery.addEventListener("pointerup",e=>{
 if(down!==null&&Math.abs(e.clientX-down)>44){
  swiped=true;select(active+(e.clientX<down?1:-1))
 }
 down=null
})
// The trailer loops silently while it is on screen. It stops as soon as it leaves
// the view, and a manual pause is respected when it comes back.
{
 const section=$("#trailer"),film=section.querySelector("video"),glow=section.querySelector(".glow"),paint=glow.getContext("2d")
 const bar=section.querySelector(".seek")
 let held=motion.matches||Boolean(navigator.connection?.saveData),frame=0,last=0
 film.controls=false
 film.muted=true
 section.classList.add("ready")
 function start(){return film.play().catch(error=>{if(error.name!=="AbortError"){held=true;state()}})}
 function state(){
  section.classList.toggle("loud",!film.muted)
  section.classList.toggle("running",!film.paused)
 }
 function tick(now){
  frame=film.paused?0:requestAnimationFrame(tick)
  bar.value=film.currentTime
  bar.style.setProperty("--done",film.currentTime/bar.max)
  // A 32-pixel copy of the picture, blurred in CSS, lights the page around it.
  if((now-last>90||film.paused)&&film.readyState>1){last=now;paint.drawImage(film,0,0,32,18)}
 }
 function refresh(){state();if(!frame)frame=requestAnimationFrame(tick)}
 for(const type of ["play","pause","volumechange","seeked"])film.addEventListener(type,refresh)
 function hold(){if(film.paused){held=false;start()}else{held=true;film.pause()}}
 section.querySelector(".hold").onclick=hold
 film.onclick=hold
 section.querySelector(".sound").onclick=()=>{
  if(film.muted){film.muted=false;film.currentTime=0;held=false;start()}
  else film.muted=true
 }
 bar.oninput=()=>{
  const time=Number(bar.value)
  bar.style.setProperty("--done",time/bar.max)
  if(film.readyState)film.currentTime=time
  else{film.addEventListener("loadedmetadata",()=>{film.currentTime=time},{once:true});film.load()}
 }
 const full=section.querySelector(".full")
 full.hidden=!film.requestFullscreen&&!film.webkitEnterFullscreen
 full.onclick=()=>film.requestFullscreen?film.requestFullscreen().catch(()=>{}):film.webkitEnterFullscreen()
 document.addEventListener("fullscreenchange",()=>{film.controls=document.fullscreenElement===film})
 if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{
  if(!entry.isIntersecting)film.pause();else if(!held)start()
 },{threshold:.2}).observe(section.querySelector(".player"))
 motion.addEventListener("change",()=>{if(motion.matches){held=true;film.pause()}})
 // It leans back under the header, then straightens up as it scrolls into view.
 let waiting=0
 function lean(){
  waiting=0
  const box=section.getBoundingClientRect(),k=(innerHeight-box.top)/Math.min(box.height+40,innerHeight)
  section.style.setProperty("--lean",motion.matches?0:Math.min(1,Math.max(0,1-k)).toFixed(4))
 }
 const queue=()=>{if(!waiting)waiting=requestAnimationFrame(lean)}
 addEventListener("scroll",queue,{passive:true})
 addEventListener("resize",queue)
 motion.addEventListener("change",queue)
 lean()
}
// A spring brings the hologram back to rest when the pointer leaves.
for(const section of [$(".red"),$(".experience")]){
 let frame,x=0,y=0,tx=0,ty=0
 function paint(){
  frame=0
  x+=(tx-x)*.12;y+=(ty-y)*.12
  const style=section.style
  style.setProperty("--mouse-x",50+x*50+"%");style.setProperty("--mouse-y",50+y*50+"%")
  style.setProperty("--px",x);style.setProperty("--py",y)
  if(section.classList.contains("red")){
   gallery.style.setProperty("--dx",x)
   gallery.style.setProperty("--dy",y)
   gallery.style.setProperty("--shine",45+x*40-y*12+"%")
  }
  if(Math.abs(x-tx)+Math.abs(y-ty)>.005)frame=requestAnimationFrame(paint)
 }
 function move(a,b){if(motion.matches)return;tx=a;ty=b;if(!frame)frame=requestAnimationFrame(paint)}
 section.addEventListener("pointermove",e=>{
  if(e.pointerType==="touch")return
  const box=section.getBoundingClientRect()
  move(2*(e.clientX-box.left)/box.width-1,2*(e.clientY-box.top)/box.height-1)
 })
 section.addEventListener("pointerleave",()=>move(0,0))
}
const view=$(".view"),picture=$(".view img"),panels=all(".choices button"),zoom=$("#zoom")
let requested=0,chosen=0
function screenshot(i){
 return "assets/"+panels[i].dataset.panel+(document.documentElement.lang==="fr"?"-fr":"")+".jpg"
}
function updatePreview(i,animate){
 const btn=panels[i],label=btn.querySelector("b").textContent
 const count=String(i+1).padStart(2,"0")+" / "+String(panels.length).padStart(2,"0")
 panels.forEach(b=>b.setAttribute("aria-pressed",String(b===btn)))
 picture.src=screenshot(i)
 const descriptions=document.documentElement.lang==="fr"?
  ["Bibliothèque de jeux avec filtres par console","Cartouche de Pokémon Jaune entre deux autres jeux","Partie de Pokémon Jaune en pause derrière la cartouche insérée","Aperçus des sauvegardes de Pokémon Jaune"]:
  ["Game library with console filters","Pokémon Yellow cartridge between two other games","Pokémon Yellow paused behind the inserted cartridge","Pokémon Yellow save previews"]
 picture.alt=$("#zoom img").alt=descriptions[i]
 $("#counter").textContent=$("#zoomCounter").textContent=count
 $("#shotTitle").textContent=label
 if(zoom.open)$("#zoom img").src=picture.src
 if(animate&&!motion.matches){
  const target=zoom.open?$("#zoom img"):picture
  target.animate([{opacity:.55,transform:"scale(1.02)"},{opacity:1,transform:"none"}],{duration:280,easing:"ease-out"})
 }
}
async function choosePanel(i){
 const order=++requested
 chosen=(i+panels.length)%panels.length
 const next=new Image()
 next.src=screenshot(chosen)
 await next.decode().catch(()=>{})
 if(order===requested)updatePreview(chosen,true)
}
function step(n){choosePanel(chosen+n)}
panels.forEach((btn,i)=>btn.onclick=()=>choosePanel(i))
all("[data-step]").forEach(b=>b.onclick=()=>step(Number(b.dataset.step)))
for(const area of [$(".story"),zoom]){
 area.addEventListener("keydown",e=>{
  if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return
  e.preventDefault()
  step(e.key==="ArrowLeft"?-1:1)
  if(e.target.closest(".choices"))panels[chosen].focus({preventScroll:true})
 })
}
view.onclick=()=>{$("#zoom img").src=picture.src;zoom.showModal()}
$(".dismiss").onclick=()=>zoom.close()
zoom.onclick=e=>{if(e.target===zoom)zoom.close()}
for(const area of [view,$("#zoom img")]){
 let start
 area.addEventListener("touchstart",e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 area.addEventListener("touchend",e=>{
  if(!start)return
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
  start=null
  if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)){
   if(e.cancelable)e.preventDefault()
   step(dx<0?1:-1)
  }
 },{passive:false})
}
language(initial)
if("IntersectionObserver" in window&&!motion.matches){
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   entry.target.animate([{opacity:0,translate:"0 26px"},{opacity:1,translate:"none"}],{duration:620,easing:"cubic-bezier(.16,.76,.25,1)"})
   observer.unobserve(entry.target)
  }
 },{threshold:.1})
 all(".caption,.preview,#faq,.outro").forEach(el=>observer.observe(el))
}
