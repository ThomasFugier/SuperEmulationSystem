// A new game waits above the slot until the player clips its cartridge in.
let insertion=null
function openInsertion(g,dropped){
 const source=$("heroCart")?.querySelector(".cart")||$("grid")?.querySelector('[data-act="pick:'+g.id+'"] .face')||$("stage").querySelector(".savesCart .cart")
 const from=dropped||source?.getBoundingClientRect()
 const stage=document.createElement("div")
 stage.id="insertion"
 stage.className=g.system
 stage.style.setProperty("--glow",systemGlow(g))
 stage.innerHTML='<div class="insertBackdrop"></div><div class="insertTitle"><h1>'+esc(g.title)+'</h1><div class="line">'+(g.star?icon("heart"):"")+systems[g.system]+'</div></div>'+
  '<div class="insertConsole"><i class="insertSlot"></i><i class="insertLight"></i><button type="button" class="insertPrompt"><kbd></kbd><span><b>'+msg("Insérer la cartouche")+'</b><small>'+msg("ou glisse-la vers le bas")+'</small></span></button></div>'+
  '<div class="insertGuide" aria-hidden="true">'+icon("next").repeat(3)+'</div>'+
  '<div class="insertBay"><div class="insertCart" role="button" aria-label="'+msg("Insérer la cartouche")+'"><div class="insertFloat">'+cart(g)+'</div></div></div>'+
  '<button type="button" class="hint insertBack"></button>'
 $("notice").textContent=""
 // The scene belongs to the menu: the header stays in place above it.
 $("shell").append(stage)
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
  const slot=find(".insertSlot").getBoundingClientRect()
  const layer=document.createElement("div")
  layer.className="insertBurst"
  layer.style.top=slot.top+slot.height*.6+"px"
  stage.append(layer)
  const ring=document.createElement("b")
  layer.append(ring)
  animate(ring,[{opacity:.8,transform:"translate(-50%,-50%) scale(.5)"},{opacity:0,transform:"translate(-50%,-50%) scale(1.45)"}],{duration:420,easing:"cubic-bezier(.12,.75,.3,1)",fill:"both"})
  for(let i=0;i<10;i++){
   const spark=document.createElement("i"),side=i%2?1:-1
   layer.append(spark)
   const x=side*slot.width*(.3+Math.random()*.24),dx=side*rem*(2+Math.random()*8),dy=-rem*(3+Math.random()*7)
   const size=.5+Math.random()*.4
   animate(spark,[
    {opacity:1,transform:"translate("+x+"px,0) scale("+size+")",easing:"cubic-bezier(.12,.7,.4,1)"},
    {opacity:1,transform:"translate("+(x+dx*.75)+"px,"+dy+"px) rotate("+side*150+"deg) scale("+size+")",offset:.5,easing:"cubic-bezier(.5,0,.9,.6)"},
    {opacity:0,transform:"translate("+(x+dx)+"px,"+(dy+rem*7)+"px) rotate("+side*330+"deg) scale("+size*.3+")"}
   ],{duration:460+Math.random()*160,fill:"both"})
  }
  animate(deck,[{transform:"translate(-50%,0)"},{transform:"translate(-50%,.75rem) scale(1.012,.98)",offset:.2},{transform:"translate(-50%,0)"}],{duration:320,easing:"ease-out"})
 }
 async function clip(){
  if(state==="clip"||state==="closed"||drag?.held)return
  state="clip";drag=null
  await entered
  if(state!=="clip")return
  settle()
  stage.classList.add("going")
  answer(true)
  const pressed=y>contact*.4,down=Math.max(80,140*(seat-y)/seat)
  if(!pressed){
   uiSound("lift")
   await animate(body,[{transform:vector(y)},{transform:vector(y-rem*1.5,1.02,.985)}],{duration:105,easing:"cubic-bezier(.2,.8,.4,1)",fill:"forwards"}).finished
  }
  const top=pressed?y:y-rem*1.5
  await animate(body,[{transform:pressed?vector(y):vector(top,1.02,.985)},{transform:vector(seat,.98,1.035)}],{duration:down,easing:"cubic-bezier(.62,.02,.95,.62)",fill:"forwards"}).finished
  uiSound("clip");rumble(.8,.6,90)
  stage.classList.add("seated")
  burst()
  y=seat;place()
  for(const a of body.getAnimations())a.cancel()
  await animate(body,[
   {transform:vector(seat+rem*.6,1.025,.965),easing:"cubic-bezier(.2,.7,.4,1)"},
   {transform:vector(seat-rem*.25,.995,1.01),offset:.5,easing:"ease-in-out"},{transform:vector(seat)}
  ],{duration:190}).finished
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
  // Dissolve the backdrop over the running game and seat the cartridge in the dock.
  // The last picture is the pause screen itself, so the usual resume takes over.
  async leave(){
   const move={duration:520,easing:"cubic-bezier(.36,0,.2,1)",fill:"forwards"},sink=rem*8.2
   const dock=$("dock").querySelector(".cart"),target=dock.getBoundingClientRect(),scale=dock.offsetWidth/shell.offsetWidth
   animate(deck,[{transform:"translate(-50%,0)",opacity:1},{opacity:1,offset:.45},{transform:"translate(-50%,"+sink+"px)",opacity:0}],move)
   animate(bay,[{transform:"none"},{transform:"translateY("+sink+"px)"}],move)
   animate(float,[{filter:getComputedStyle(float).filter},{filter:"drop-shadow(0 0 0 #24405a00)"}],move)
   animate(body,[{transform:vector(seat)},{transform:vector(target.top-sink-rest+body.offsetHeight*scale,scale,scale)}],move)
   await animate(find(".insertBackdrop"),[{opacity:1},{opacity:0}],{...move,easing:"ease-in-out"}).finished.catch(()=>{})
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
