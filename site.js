const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const motion=matchMedia("(prefers-reduced-motion: reduce)")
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
function language(code){
 const fr=code==="fr"
 document.documentElement.lang=code
 document.title=fr?"Super Emulation System — Retrouve tes classiques":"Super Emulation System — A home for your classics"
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
 picture.alt="Super Emulation System · "+label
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
