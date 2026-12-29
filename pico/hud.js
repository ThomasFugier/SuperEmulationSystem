// Calculate the free space without changing the displayed game size.
const playHud=(()=>{
 let lastLayout="",point
 function place(left,right,bottom){
  const side=Math.floor(Math.min(left,innerWidth-right))-2
  const below=Math.floor(innerHeight-bottom)-2
  const strip=side<46&&below>=36
  const space=strip?below:side
  const layout=strip?"bottom":side>=46?"sides":"none"
  const key=layout+space
  if(key===lastLayout)return
  lastLayout=key
  const hud=$("playHud")
  hud.hidden=layout==="none"
  hud.classList.toggle("bottom",strip)
  hud.style.setProperty("--space",Math.max(0,space)+"px")
 }
 function flat(){
  if(!playing||prefs.consoleMode||$("game").classList.contains("flying"))return
  const r=$("pixels").getBoundingClientRect()
  if(r.width&&r.height)place(r.left,r.right,r.bottom)
 }
 function project({root,sw,sh,sy},camera){
  // Use the four actual LCD corners after Three updates its world matrices.
  // The drawing buffer uses device pixels, the overlays use CSS pixels.
  point??=root.position.clone()
  let left=1,right=-1,low=1
  for(let i=0;i<4;i++){
   point.set(i&1?sw/2:-sw/2,-sy+(i&2?sh/2:-sh/2),1)
    .applyMatrix4(root.matrixWorld).project(camera)
   left=Math.min(left,point.x);right=Math.max(right,point.x);low=Math.min(low,point.y)
  }
  place((1+left)*innerWidth/2,(1+right)*innerWidth/2,(1-low)*innerHeight/2)
 }
 function buttons(){
  const mode=prefs.consoleMode
  function action(id,symbol,label,key){
   const b=$(id)
   b.innerHTML=icon(symbol)+'<span class="caption"><span>'+esc(label)+'</span><kbd>'+esc(key)+'</kbd></span>'
   b.setAttribute("aria-label",label+" · "+key)
  }
  const s=current?.g.system||"gb"
  action("return","home",msg("Accueil"),padActive?profiles.padName(s,1024):msg("Échap"))
  action("viewMode",mode?"full":"pad",msg(mode?"Jeu seul":"Console 3D"),padActive?profiles.padName(s,32768):profiles.keyName(profiles.bindings(s).byBit.get(32768).key))
 }
 function wake(){
  $("game").classList.add("moving")
  clearTimeout(pointerTimer)
  pointerTimer=setTimeout(()=>$("game").classList.remove("moving"),2700)
 }
 function init(){
  const game=$("game")
  game.addEventListener("pointermove",wake)
  game.addEventListener("pointerdown",wake)
  game.addEventListener("contextmenu",e=>e.preventDefault())
  game.addEventListener("pointerup",e=>{
   if(!playing||busy||e.target.closest("#playHud"))return
   if(e.button===2)home()
   if(e.button===1)view3D.toggle()
  })
  window.addEventListener("resize",()=>{
   if(!playing)return
   if(prefs.consoleMode){lastLayout="";$("playHud").hidden=true}
   else flat()
  })
 }
 return {init,buttons,wake,flat,project}
})()
