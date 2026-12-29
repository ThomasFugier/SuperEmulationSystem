// The dock belongs to the running session, independently of the library selection.
function drawDock(){
 const dock=$("dock")
 dock.hidden=!current
 if(!current){dock.replaceChildren();return}
 const {g}=current
 dock.innerHTML=cart(g)
 dock.setAttribute("aria-label",msg("Reprendre")+" · "+g.title)
 dock.title=g.title
}

// Split the red and blue channels of the frozen framebuffer, increasingly
// towards the edges. The untouched #pixels canvas remains the save preview.
function drawProjection(){
 const canvas=$("projection")
 if(!canvas)return
 const {w,h}=current
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext("2d")
 ctx.drawImage($("pixels"),0,0)
 const frame=ctx.getImageData(0,0,w,h),src=frame.data.slice()
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x)
  const d=Math.round(w*(.003+.013*((x/w-.5)**2+(y/h-.5)**2)*2))
  frame.data[i]=src[i-4*Math.min(x,d)]
  frame.data[i+2]=src[i+2+4*Math.min(w-1-x,d)]
 }
 ctx.putImageData(frame,0,0)
 const glow=$("bloom")
 glow.width=w;glow.height=h
 glow.getContext("2d").drawImage(canvas,0,0)
}
function projection(){
 // Stable particle positions keep the projection continuous when the menu refreshes.
 let dust=""
 for(let i=0;i<32;i++){
  const x=(i*37)%101,y=(i*71)%97
  dust+='<i style="left:'+x+'%;top:'+y+'%;--delay:-'+(i*.73).toFixed(2)+'s"></i>'
 }
 return '<button id="hologram" data-act="resume" aria-label="'+msg("Reprendre")+'" style="--ratio:'+current.w/current.h+'">'+
  '<span class="aura"></span><span class="orbit"></span><span class="beam"></span>'+
  '<canvas id="bloom"></canvas><span class="signal"><canvas id="projection"></canvas></span>'+
  '<span class="dust">'+dust+'</span><span class="halo"></span></button>'
}
function canAnimate(){
 return prefs.animation&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches
}

// Animate a separate copy rather than changing the resolution or camera of the core.
// Cancelling a flight settles the two layers immediately, even during rapid Y presses.
let flight=null
function settleFlight(){
 if(!flight)return
 for(const a of flight.animations)a.cancel()
 flight.layer?.remove()
 flight=null
 $("game").classList.remove("flying")
 $("game").hidden=!playing
 $("shell").hidden=playing
}
async function flyToGame(enter,fromSession=true){
 settleFlight()
 const game=$("game"),shell=$("shell")
 if(!canAnimate()){
  game.hidden=!enter;shell.hidden=enter
  return
 }
 game.hidden=false;shell.hidden=false
 game.classList.add("flying")
 const preview=fromSession&&$("projection")
 const duration=fromSession?(enter?430:540):280
 const source=$("pixels").getBoundingClientRect()
 const dest=(preview||$("dock")).getBoundingClientRect()
 const job=flight={animations:[],layer:null}
 const move=(node,frames)=>job.animations.push(node.animate(frames,{
  duration,direction:enter?"reverse":"normal",fill:"both",easing:"cubic-bezier(.43,.02,.28,1)"
 }))
 try{
  move(game,[
   {opacity:1,transform:"scale(1)"},
   {opacity:0,transform:preview?"scale(.86)":"scale(.94)",offset:.72},
   {opacity:0,transform:"scale(.92)"}
  ])
  if(fromSession){
   const layer=job.layer=document.createElement("canvas")
   layer.id="passingFrame";layer.width=current.w;layer.height=current.h
   layer.getContext("2d").drawImage($("pixels"),0,0)
   layer.style.width=source.width+"px";layer.style.height=source.height+"px"
   document.body.append(layer)
   const scale=preview?dest.width/source.width:.22,dy=dest.top+dest.height/2-innerHeight/2
   const middle=(scale+1)*.5
   move(layer,[
    {opacity:prefs.consoleMode?0:1,transform:"translateY(0px) scale(1)",filter:"blur(0px)"},
    {opacity:1,transform:"translateY("+dy/2+"px) scale("+middle+")",filter:"blur(1px) saturate(1.3)",offset:.43},
    {opacity:.78,transform:"translateY("+dy+"px) scale("+scale+")",filter:"blur(5px) saturate(1.6)",offset:.8},
    {opacity:0,transform:"translateY("+dy+"px) scale("+scale+")",filter:"blur(11px) saturate(1.8)"}
   ])
  }
  if(preview){
   move($("hologram"),[{opacity:0},{opacity:0,offset:.46},{opacity:1}])
   move($("title"),[{opacity:0,transform:"translateY(-.8rem)"},{opacity:1,transform:"none"}])
  }
  await Promise.all(job.animations.map(a=>a.finished.catch(()=>{})))
 }finally{if(flight===job)settleFlight()}
}
window.addEventListener("resize",settleFlight)
document.addEventListener("visibilitychange",()=>{if(document.hidden)settleFlight()})
