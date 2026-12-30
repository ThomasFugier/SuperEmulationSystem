// A new game waits above the slot until the player clips its cartridge in.
let insertion=null
function openInsertion(g,dropped){
 const source=$("heroCart")?.querySelector(".cart")||$("grid")?.querySelector('[data-act="pick:'+g.id+'"] .face')||$("stage").querySelector(".savesCart .cart")
 const from=dropped||source?.getBoundingClientRect()
 const stage=document.createElement("div")
 stage.id="insertion"
 stage.className=g.system
 stage.style.setProperty("--glow",systemGlow(g))
 stage.innerHTML='<div class="insertRays" aria-hidden="true"></div><div class="insertTitle"><h2>'+esc(g.title)+'</h2><span>'+systems[g.system]+'</span></div>'+
  '<div class="insertConsole"><i class="insertSlot"></i><i class="insertLight"></i><button type="button" class="insertPrompt"><kbd></kbd><span><b>'+msg("Insérer la cartouche")+'</b><small>'+msg("ou glisse-la vers le bas")+'</small></span></button></div>'+
  '<div class="insertGuide" aria-hidden="true">'+icon("next").repeat(3)+'</div><div class="insertBeam"></div>'+
  '<div class="insertBay"><div class="insertCart" role="button" aria-label="'+msg("Insérer la cartouche")+'"><div class="insertFloat">'+cart(g)+'</div></div></div>'+
  '<button type="button" class="hint insertBack"></button><div class="insertFlash"></div>'
 $("notice").textContent=""
 document.body.append(stage)
 const find=s=>stage.querySelector(s)
 const body=find(".insertCart"),float=find(".insertFloat"),deck=find(".insertConsole"),bay=find(".insertBay")
 const shell=float.firstElementChild
 stage.style.setProperty("--slot",shell.offsetWidth+"px")
 const rem=parseFloat(getComputedStyle(document.documentElement).fontSize)
 // Layout positions, unaffected by the running transforms.
 const rest=body.offsetTop+body.offsetHeight
 const contact=bay.clientHeight-rest,seat=contact+body.offsetHeight*.6
 const vector=(y,sx=1,sy=1)=>"translateY("+y+"px) scale("+sx+","+sy+")"
 let state="enter",y=0,bob=null,drag=null
 let answer,landed
 const clipped=new Promise(ok=>answer=ok),seated=new Promise(ok=>landed=ok)
 const animate=(node,frames,options)=>node.animate(frames,{fill:"backwards",...options})
 function float0(){
  bob=float.animate([{transform:"translateY(-.45rem) rotate(-.7deg)"},{transform:"translateY(.45rem) rotate(.7deg)"}],{duration:1700,direction:"alternate",iterations:Infinity,easing:"ease-in-out"})
 }
 function settle(){
  // Fold the idle movement into the cartridge's real position before taking over.
  if(!bob)return
  y+=new DOMMatrix(getComputedStyle(float).transform).m42
  bob.cancel();bob=null
 }
 function place(stretch=0){body.style.transform=vector(y,1-stretch*.55,1+stretch)}
 const start=from?.width?{
  x:from.left+from.width/2-innerWidth/2,
  y:from.bottom-(body.offsetTop+body.offsetHeight),
  s:from.width/shell.offsetWidth
 }:{x:0,y:rem*4,s:.7}
 animate(stage,[{opacity:0},{opacity:1}],{duration:dropped?90:190,easing:"ease-out"})
 animate(deck,[{transform:"translate(-50%,115%)"},{transform:"translate(-50%,-6%)",offset:.68},{transform:"translate(-50%,0)"}],{duration:dropped?190:460,easing:"cubic-bezier(.2,.8,.3,1)"})
 const entered=animate(body,[
  {transform:"translate("+start.x+"px,"+start.y+"px) scale("+start.s+")"},
  ...(dropped?[]:[{transform:"translate(0,-1.1rem) scale(1.05)",offset:.66}]),{transform:"none"}
 ],{duration:dropped?170:470,easing:"cubic-bezier(.22,.8,.28,1)"}).finished.catch(()=>{})
 if(!dropped)uiSound("arrive")
 function prompt(){
  const key=find(".insertPrompt kbd")
  key.textContent=padActive?"A":msg("Entrée")
  stage.classList.toggle("pad",padActive)
  find(".insertBack").innerHTML="<kbd>"+(padActive?"B":msg("Échap"))+"</kbd>"+msg("Retour")
 }
 function rumble(strong,weak,duration){
  const pad=padActive&&navigator.getGamepads?.()[activeSlot]
  pad?.vibrationActuator?.playEffect?.("dual-rumble",{duration,strongMagnitude:strong,weakMagnitude:weak}).catch(()=>{})
 }
 function burst(){
  const box=deck.getBoundingClientRect(),slot=find(".insertSlot").getBoundingClientRect()
  const layer=document.createElement("div")
  layer.className="insertBurst"
  layer.style.top=slot.top+slot.height*.6+"px"
  stage.append(layer)
  for(let i=0;i<2;i++){
   const ring=document.createElement("b")
   layer.append(ring)
   animate(ring,[{opacity:.95,transform:"translate(-50%,-50%) scale(.35)"},{opacity:0,transform:"translate(-50%,-50%) scale("+(1.75+i*.7)+")"}],{duration:430+i*130,delay:i*55,easing:"cubic-bezier(.12,.75,.3,1)",fill:"both"})
  }
  for(let i=0;i<26;i++){
   const spark=document.createElement("i"),side=i%2?1:-1
   layer.append(spark)
   const x=side*slot.width*(.3+Math.random()*.24),dx=side*rem*(3+Math.random()*17),dy=-rem*(5+Math.random()*17)
   const size=.55+Math.random()*.9
   animate(spark,[
    {opacity:1,transform:"translate("+x+"px,0) scale("+size+")",easing:"cubic-bezier(.12,.7,.4,1)"},
    {opacity:1,transform:"translate("+(x+dx*.75)+"px,"+dy+"px) rotate("+side*150+"deg) scale("+size+")",offset:.5,easing:"cubic-bezier(.5,0,.9,.6)"},
    {opacity:0,transform:"translate("+(x+dx)+"px,"+(dy+rem*13)+"px) rotate("+side*330+"deg) scale("+size*.3+")"}
   ],{duration:560+Math.random()*260,fill:"both"})
  }
  const k=Math.min(1,box.width/900)*rem
  animate(stage,[0,.85,-.55,.32,-.16,0].map(v=>({transform:"translate("+v*k*.35+"px,"+v*k+"px)"})),{duration:300,easing:"linear"})
  animate(deck,[{transform:"translate(-50%,0)"},{transform:"translate(-50%,1.5rem) scale(1.03,.95)",offset:.16},{transform:"translate(-50%,-.55rem) scale(.99,1.02)",offset:.52},{transform:"translate(-50%,0)"}],{duration:420,easing:"ease-out"})
  animate(find(".insertBeam"),[{opacity:0,transform:"translateX(-50%) scale(.7,0)"},{opacity:.95,transform:"translateX(-50%) scale(1,1)",offset:.28},{opacity:0,transform:"translateX(-50%) scale(1.25,1.08)"}],{duration:620,easing:"ease-out"})
 }
 async function clip(){
  if(state==="clip"||state==="closed"||drag?.held)return
  state="clip";drag=null
  await entered
  if(state!=="clip")return
  settle()
  stage.classList.add("going")
  answer(true)
  const pressed=y>contact*.4,down=Math.max(90,165*(seat-y)/seat)
  if(!pressed){
   uiSound("lift")
   await animate(body,[{transform:vector(y)},{transform:vector(y-rem*3.1,1.05,.96)}],{duration:165,easing:"cubic-bezier(.2,.8,.4,1)",fill:"forwards"}).finished
  }
  const top=pressed?y:y-rem*3.1
  await animate(body,[{transform:pressed?vector(y):vector(top,1.05,.96)},{transform:vector(seat,.95,1.09)}],{duration:down,easing:"cubic-bezier(.62,.02,.95,.62)",fill:"forwards"}).finished
  uiSound("clip");rumble(1,.8,110)
  stage.classList.add("seated")
  burst()
  y=seat;place()
  setTimeout(()=>rumble(.15,.55,120),150)
  for(const a of body.getAnimations())a.cancel()
  await animate(body,[
   {transform:vector(seat+rem*1.35,1.075,.9),easing:"cubic-bezier(.2,.7,.4,1)"},
   {transform:vector(seat-rem*.85,.98,1.035),offset:.4,easing:"cubic-bezier(.4,0,.5,1)"},
   {transform:vector(seat+rem*.2,1.01,.99),offset:.72},{transform:vector(seat)}
  ],{duration:400}).finished
  landed()
 }
 function cancel(){
  if(state==="clip"||state==="closed")return
  uiSound("back")
  answer(false)
 }
 body.onpointerdown=e=>{
  if(state!=="ready"||e.button!==0)return
  settle();place()
  for(const a of body.getAnimations())a.cancel()
  body.setPointerCapture(e.pointerId)
  drag={held:true,at:e.clientY-y,origin:e.clientY,last:e.clientY,moved:false}
  stage.classList.add("held")
  uiSound("grab")
 }
 body.onpointermove=e=>{
  if(!drag?.held)return
  // Follow the pointer on the vertical axis only, with resistance above rest.
  const wanted=e.clientY-drag.at,speed=e.clientY-drag.last
  drag.last=e.clientY
  if(Math.abs(e.clientY-drag.origin)>6)drag.moved=true
  y=wanted<0?wanted*.28:Math.min(seat,wanted)
  const near=y>contact*.62
  if(near&&!stage.classList.contains("near")){uiSound("tick",1);rumble(0,.3,40)}
  stage.classList.toggle("near",near)
  place(Math.max(-.05,Math.min(.09,speed/rem*.05)))
  // Once the edge enters the slot, the magnet takes the cartridge from the hand.
  if(y>contact+rem*1.4){drag.held=false;stage.classList.remove("held");void clip()}
 }
 body.onpointerup=body.onpointercancel=e=>{
  if(!drag?.held)return
  drag.held=false
  stage.classList.remove("held")
  if(e.type==="pointerup"&&(!drag.moved||y>contact*.55))return void clip()
  stage.classList.remove("near")
  const back=y
  y=0;place()
  uiSound("close")
  animate(body,[{transform:vector(back)},{transform:vector(-back*.12),offset:.55},{transform:vector(0)}],{duration:380,easing:"cubic-bezier(.25,.8,.35,1)"})
  float0()
 }
 find(".insertPrompt").onclick=()=>void clip()
 find(".insertBack").onclick=cancel
 prompt()
 entered.then(()=>{if(state==="enter"){state="ready";stage.classList.add("ready");float0()}})
 if(dropped)void clip()
 return insertion={
  entered,clipped,seated,clip,cancel,prompt,
  // A failed cartridge must return control to the caller, which reports the error.
  fail:()=>answer(true),
  input(edge){
   if(edge&(2|1024|262144))cancel()
   else if(edge&33)void clip()
  },
  async leave(){
   uiSound("resume")
   animate(find(".insertFlash"),[{opacity:0},{opacity:.8}],{duration:170,easing:"ease-in",fill:"forwards"})
   await animate(stage,[{opacity:1},{opacity:1,offset:.38},{opacity:0}],{duration:430,easing:"ease-in-out",fill:"forwards"}).finished.catch(()=>{})
  },
  close(){
   if(state==="closed")return
   const soft=state!=="clip"
   state="closed";insertion=null
   if(!soft||!canAnimate())return stage.remove()
   stage.inert=true;stage.style.pointerEvents="none"
   const done=()=>stage.remove()
   animate(stage,[{opacity:1},{opacity:0}],{duration:150,fill:"forwards"}).finished.then(done,done)
  }
 }
}
