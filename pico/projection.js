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

// Keep a single texture for the paused session. The shader works at the console's
// resolution (at most 640 x 480), independent of the desktop's pixel density.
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
 in vec2 uv;
 out vec4 color;
 void main(){
  vec2 size=vec2(textureSize(frame,0));
  vec2 p=uv-.5;
  float edge=smoothstep(.15,.64,length(p));
  // A soft central focus with a larger circle of confusion around the edges.
  float radius=focus*size.y*(.0068+.009*edge);
  float level=log2(max(1.,radius*1.35));
  vec2 d=radius/size;
  vec3 c=textureLod(frame,uv,level).rgb*.25;
  vec2 a=vec2(1.,0.);
  for(int i=0;i<8;i++){
   c+=textureLod(frame,uv+a*d,level).rgb*.09375;
   a=mat2(.707107,.707107,-.707107,.707107)*a;
  }
  // Restrict prismatic fringes to the periphery, keeping the subject clear.
  vec2 shift=p*edge*.024*focus;
  c.r=mix(c.r,textureLod(frame,uv-shift,level+.45).r,.67*edge*focus);
  c.b=mix(c.b,textureLod(frame,uv+shift,level+.45).b,.67*edge*focus);
  vec3 glow=textureLod(frame,uv,log2(size.y*.055)).rgb;
  vec3 tint=mix(vec3(.32,.92,1.),vec3(.85,.62,1.),uv.x);
  c+=focus*(.17*glow*(1.-c)+.15*tint*edge);
  // Composite a frosted perimeter in the same pass, without full-screen masks.
  float sides=smoothstep(.0,.21,min(uv.x,1.-uv.x));
  float top=smoothstep(.045,.425,uv.y);
  float bottom=smoothstep(.015,.31,1.-uv.y);
  float alpha=sides*top*bottom;
  float sheen=(1.-sides)*.55+.065;
  c=mix(c,tint,sheen*focus);
  alpha*=.78;
  color=vec4(c*alpha,alpha);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const focus=gl.getUniformLocation(program,"focus")
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 return {
  capture(source){
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
   gl.generateMipmap(gl.TEXTURE_2D)
  },
  paint(amount){
   gl.uniform1f(focus,amount)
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
   ctx.drawImage(source,0,0)
  },
  paint(){}
 }
 if(current&&!$("depth").hidden)drawProjection()
}
function drawProjection(){
 const depth=$("depth")
 depth.hidden=!$("hologram")
 if(depth.hidden)return
 prepareProjection()
 const canvas=$("projection"),{w,h}=current
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 depth.style.setProperty("--ratio",w/h)
 // Keep the unfiltered game canvas and save screenshots untouched.
 if(current.pausedImage!==canvas){
  lens.capture($("pixels"))
  current.pausedImage=canvas
 }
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
  if(!prefs.consoleMode)move($("pixels"),{transform:["scale(1)","scale(.94)"]})
  move($("projection"),{transform:["scale("+1/.94+")","scale(1)"]})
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
window.addEventListener("resize",settleFlight)
document.addEventListener("visibilitychange",()=>{if(document.hidden)settleFlight()})
