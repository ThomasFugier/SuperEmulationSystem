// The dock belongs to the running session, independently of the library selection.
function drawDock(){
 const dock=$("dock")
 dock.hidden=!current
 if(!current){dock.replaceChildren();dock.removeAttribute("aria-label");dock.removeAttribute("title");return}
 const {g}=current
 dock.innerHTML=cart(g)
 dock.setAttribute("aria-label",msg("Reprendre")+" · "+g.title)
 dock.title=g.title
}

// Keep a single texture for the paused session. The shader works at a fixed
// 540 lines across the whole display, independent of the desktop's pixel density.
function focusPass(canvas){
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,preserveDrawingBuffer:true})
 if(!gl)throw Error("WebGL2 unavailable")
 const program=gl.createProgram()
 function attach(type,source){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,source);gl.compileShader(shader)
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 attach(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;
 void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
 }`)
 attach(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D frame;
 uniform float focus;
 uniform float time;
 uniform float screen;
 in vec2 uv;
 out vec4 color;
 // Keep the middle of the game true to size and stretch its margins to the display edge.
 float open(float t,float k,float amount){
  return mix(t/k,1.-pow(max(0.,1.-t),1./k),amount);
 }
 vec3 rainbow(float t){return .6+.4*cos(6.28318*(t+vec3(.02,.36,.68)));}
 void main(){
  vec2 size=vec2(textureSize(frame,0));
  float ratio=size.x/size.y;
  vec2 k=min(vec2(1.),vec2(ratio/screen,screen/ratio));
  vec2 s=(uv-.5)*2.,t=abs(s);
  // The rim of each lens bows inwards. Slow waves travel along it.
  float rim=t.x+.075*s.y*s.y;
  float swell=sin(s.y*3.1+time*.3)+.55*sin(s.y*5.7-time*.41+sign(s.x)*1.3);
  float side=smoothstep(.42,1.,rim+.022*swell);
  vec2 q=vec2(open(t.x,k.x,focus),open(t.y,k.y,focus));
  float inside=(1.-smoothstep(1.,1.012,q.x))*(1.-smoothstep(1.,1.012,q.y));
  vec2 g=sign(s)*q;
  g+=focus*side*vec2(.055*swell*sign(s.x)-.05*side*sign(s.x),.07*sin(s.x*4.+s.y*4.4-time*.35));
  vec2 at=clamp(g*.5+.5,.002,.998),p=at-.5;
  float edge=max(smoothstep(.15,.64,length(p)),side);
  float radius=focus*size.y*(.0062+.013*edge);
  float level=log2(max(1.,radius*1.35));
  vec2 d=radius/size;
  vec3 c=textureLod(frame,at,level).rgb*.25;
  vec2 a=vec2(1.,0.);
  for(int i=0;i<8;i++){
   c+=textureLod(frame,at+a*d,level).rgb*.09375;
   a=mat2(.707107,.707107,-.707107,.707107)*a;
  }
  // Prismatic fringes stay at the periphery, keeping the subject clear.
  vec2 shift=p*edge*.045*focus;
  c.r=mix(c.r,textureLod(frame,at-shift,level+.45).r,.75*edge*focus);
  c.b=mix(c.b,textureLod(frame,at+shift,level+.45).b,.75*edge*focus);
  vec3 glow=textureLod(frame,at,log2(size.y*.055)).rgb;
  vec3 tint=mix(vec3(.32,.92,1.),vec3(.85,.62,1.),uv.x);
  c+=focus*(.17*glow*(1.-c)+.12*tint*edge);
  // Thin holographic bands drift across the curved sides.
  float band=rim*7.5+.33*swell-time*.05;
  vec3 film=rainbow(band*.5+uv.y*.35);
  float line=pow(.5+.5*sin(band*6.28318),5.);
  c=mix(c,film,focus*side*(.17+.33*line));
  c=mix(c,vec3(1.),focus*.24*smoothstep(.86,1.02,rim));
  float top=smoothstep(.0,.33,uv.y);
  float bottom=smoothstep(.0,.24,1.-uv.y);
  float alpha=mix(1.,top*bottom*mix(.8,.68,side),focus)*inside;
  color=vec4(c*alpha,alpha);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const [focus,time,screen]=["focus","time","screen"].map(name=>gl.getUniformLocation(program,name))
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 return {
  capture(source){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.generateMipmap(gl.TEXTURE_2D)
  },
  paint(amount){
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.uniform1f(focus,amount)
   gl.uniform1f(time,canAnimate()?performance.now()/1000%3600:0)
   gl.uniform1f(screen,canvas.width/canvas.height)
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
}

let lens=null
function prepareProjection(){
 if(lens)return
 const canvas=$("projection")
 try{
  lens=focusPass(canvas)
  // Run the driver's first draw while the cartridge loads, before the first pause.
  lens.capture($("pixels"))
  lens.paint(1)
  canvas.addEventListener("webglcontextlost",useSoftFocus,{once:true})
 }catch{useSoftFocus()}
}
function useSoftFocus(){
 const canvas=document.createElement("canvas")
 canvas.id="projection";canvas.className="soft"
 $("projection").replaceWith(canvas)
 const ctx=canvas.getContext("2d",{alpha:false})
 lens={
  capture(source){
   ctx.filter="blur("+canvas.height*.007+"px)"
   ctx.drawImage(source,0,0,canvas.width,canvas.height)
  },
  paint(){}
 }
 if(current&&!$("depth").hidden)drawProjection()
}
// A new game runs live inside the hologram before the view dives into it.
// Its cover stands in until the game draws its first picture.
let preview=null
async function openPreview(){
 const {g,w,h}=current,face=document.createElement("canvas"),probe=document.createElement("canvas")
 probe.width=16;probe.height=12
 face.width=w;face.height=h
 const ctx=face.getContext("2d"),sky=ctx.createLinearGradient(0,0,w,h)
 sky.addColorStop(0,"#dff6ff");sky.addColorStop(.5,systemGlow(g));sky.addColorStop(1,"#5f86b8")
 ctx.fillStyle=sky;ctx.fillRect(0,0,w,h)
 if(g.art){
  const art=new Image()
  art.src=g.art
  try{
   await art.decode()
   const scale=Math.max(w/art.width,h/art.height)
   ctx.drawImage(art,(w-art.width*scale)/2,(h-art.height*scale)/2,art.width*scale,art.height*scale)
  }catch{}
 }
 preview={face,ctx,sample:probe.getContext("2d",{willReadFrequently:true}),drawn:0,start:performance.now()}
 // A resumed game already has its picture and never needs the cover.
 if(hasPicture())preview.drawn=-Infinity
 paintPreview(preview.start)
}
function hasPicture(){
 preview.sample.drawImage($("pixels"),0,0,16,12)
 const {data}=preview.sample.getImageData(0,0,16,12)
 return data.some((v,i)=>Math.abs(v-data[i%4])>12)
}
function paintPreview(now){
 const {face,ctx,start}=preview
 if(!preview.drawn&&hasPicture())preview.drawn=now
 if(preview.drawn){
  ctx.globalAlpha=Math.min(1,.12+(now-preview.drawn)/260)
  ctx.drawImage($("pixels"),0,0)
 }
 // While the view dives in, the live console takes over from its last picture.
 if(!flight||!prefs.consoleMode)lens.capture(view3D.picture(face)||face)
 // The lenses gain strength while the scene in front fades away.
 if(!flight)lens.paint(.3+.7*Math.min(1,Math.max(0,now-start)/750))
}
function drawProjection(){
 const depth=$("depth")
 depth.hidden=!$("hologram")
 if(depth.hidden)return
 prepareProjection()
 const canvas=$("projection"),soft=canvas.classList.contains("soft")
 // With the 3D console, the picture covers the whole display instead of the game alone.
 const wide=innerWidth/innerHeight,ratio=prefs.consoleMode?wide:current.w/current.h
 const h=soft&&!prefs.consoleMode?current.h:540,w=Math.round(h*(soft?ratio:wide))
 const view=prefs.consoleMode?[prefs.cameraZoom,wide].join():"game"
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 depth.style.setProperty("--ratio",ratio)
 // Keep the unfiltered game canvas and save screenshots untouched.
 if(current.pausedImage!==canvas||current.pausedView!==view){
  lens.capture(view3D.picture($("pixels"))||$("pixels"))
  current.pausedImage=canvas;current.pausedView=view
 }
 if(!flight)lens.paint(1)
}
// The lenses keep breathing behind the pause menu. Thirty frames are enough at this pace.
let lastDrift=0
function driftProjection(now){
 if(now-lastDrift<30||flight||modal||playing||$("depth").hidden||$("shell").hidden||!canAnimate())return
 lastDrift=now
 lens.paint(1)
}
function projection(){
 return '<button id="hologram" data-act="resume" aria-label="'+msg("Reprendre")+'"></button>'
}
function canAnimate(){
 return prefs.animation&&!document.hidden&&!matchMedia("(prefers-reduced-motion: reduce)").matches
}

// One reversible timeline for the foreground, the frozen frame and the menu.
// The compositor owns transforms and opacity. Only the small blur pass is redrawn.
let flight=null
function settleFlight(){
 if(!flight)return
 const job=flight
 flight=null
 cancelAnimationFrame(job.frame)
 for(const a of job.animations)a.cancel()
 if(job.projected&&!playing)lens.paint(1)
 $("game").classList.remove("flying")
 $("game").hidden=!playing
 $("shell").hidden=playing
 if(playing)playHud.flat()
}
async function flyToGame(enter,fromSession=true){
 const game=$("game"),shell=$("shell")
 const projected=fromSession&&!!$("hologram")&&!$("depth").hidden
 if(flight?.projected&&projected&&flight.enter!==enter){
  flight.enter=enter
  for(const a of flight.animations)a.reverse()
  return flight.done
 }
 settleFlight()
 if(!canAnimate()){
  game.hidden=!enter;shell.hidden=enter
  return
 }
 game.hidden=false;shell.hidden=false
 game.classList.add("flying")
 const job=flight={enter,projected,animations:[]}
 const duration=projected?445:280
 function move(node,frames){
  const a=node.animate(frames,{duration,direction:enter?"reverse":"normal",fill:"both",easing:"cubic-bezier(.36,0,.2,1)"})
  job.animations.push(a)
  return a
 }
 const clock=move(game,projected?[{opacity:1},{opacity:0,offset:.87},{opacity:0}]:[{opacity:1},{opacity:0}])
 if(projected){
  for(const node of [shell.querySelector("header"),$("stage"),shell.querySelector("footer"),$("dock")]){
   move(node,[{opacity:0,transform:"translateY("+(node.tagName==="HEADER"?"-.65rem":".65rem")+")"},
    {opacity:0,offset:.21},{opacity:1,transform:"none"}])
  }
  function focusFrame(){
   if(flight!==job)return
   const progress=clock.effect.getComputedTiming().progress
   if(progress!==null)lens.paint(progress)
   job.frame=requestAnimationFrame(focusFrame)
  }
  focusFrame()
 }
 job.done=Promise.all(job.animations.map(a=>a.finished.catch(()=>{}))).then(()=>{
  if(flight===job)settleFlight()
 })
 return job.done
}
window.addEventListener("resize",()=>{settleFlight();if(current&&!playing)drawProjection()})
document.addEventListener("visibilitychange",()=>{if(document.hidden)settleFlight()})
