// Bindings are scoped to gameplay. The library always keeps its own controls.
const profiles=(()=>{
 const dirs=["↑","↓","←","→"]
 const padNames=["A","B","X","Y","LB","RB","LT","RT","View","Menu","LS","RS",...["D","RS","LS"].flatMap(name=>dirs.map(dir=>name+" "+dir))]
 const arrows=["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]
 const reserved=new Set(["F11","Digit0","Numpad0","Minus","Equal","NumpadAdd","NumpadSubtract"])
 const defaults={}
 function layout(system){
  const n64=system==="n64",gba=system==="gba"
  const rows=[]
  function add(bit,name,pad,key,aliases=[]){rows.push({bit,name,pad,key,aliases})}
  add(1,"A",0,"KeyX",n64?[]:["Enter","NumpadEnter"])
  add(2,"B",1,"KeyZ",["KeyW","Backspace"])
  add(8,"Start",9,"Space",n64?["Enter","NumpadEnter"]:[])
  if(!n64)add(4,"Select",8,"ShiftLeft",["ShiftRight"])
  if(n64)add(4096,"Z",6,"KeyR")
  if(gba||n64){
   add(256,"L",4,"KeyQ",["KeyA"])
   add(512,"R",5,"KeyE")
  }
  for(let i=0;i<4;i++)add(16<<i,(n64?"Stick ":"")+dirs[i],(n64?20:12)+i,arrows[i])
  if(n64){
   for(let i=0;i<4;i++)add(1<<(20+i),"D "+dirs[i],12+i,["KeyT","KeyG","KeyF","KeyH"][i])
   for(let i=0;i<4;i++)add(1<<(24+i),"C "+dirs[i],16+i,["KeyI","KeyK","KeyJ","KeyL"][i])
  }
  const split=rows.length
  add(1024,"Accueil",3,"KeyP")
  add(32768,"Vue en jeu",2,"KeyV",n64?[]:["KeyL"])
  add(2048,"Avance rapide",7,"Tab")
  if(n64)add(4,"Zoom 3D",8,null)
  else add(4096,"Retour rapide",6,"KeyR")
  add(8192,"Sauver · 1",10,"F5")
  add(16384,"Charger · 1",11,"F9")
  return {rows,split}
 }
 for(const system of Object.keys(systems))defaults[system]=layout(system)
 const state=s=>prefs.inputProfiles?.[s]||{}
 const slot=s=>state(s).active||0
 const cache={}
 function bindings(s){
  if(cache[s])return cache[s]
  const n=slot(s),custom=state(s)[n]
  const rows=defaults[s].rows.map(r=>({...r,...custom?.[r.bit]}))
  const keys=new Map(),pads=new Map(),byBit=new Map()
  for(const r of rows){
   if(r.key)keys.set(r.key,r.bit)
   pads.set(r.pad,r.bit);byBit.set(r.bit,r)
  }
  for(const [i,r] of rows.entries()){
   r.extra=[]
   if(r.key===defaults[s].rows[i].key)for(const code of r.aliases){
    if(!keys.has(code)){keys.set(code,r.bit);r.extra.push(code)}
   }
  }
  if(s!=="n64"&&!keys.has("KeyF"))keys.set("KeyF",65536)
  keys.set("Escape",1024)
  return cache[s]={rows,keys,pads,byBit}
 }
 function keyName(code){
  const labels={Space:"Espace",Enter:"Entrée",NumpadEnter:"Entrée",ShiftLeft:"Maj",ShiftRight:"Maj",Backspace:"⌫",Tab:"Tab"}
  return labels[code]?msg(labels[code]):dirs[arrows.indexOf(code)]||code.replace(/^Key|^Digit/,"").replace("Numpad","Num ")
 }
 function padName(s,bit){return padNames[bindings(s).byBit.get(bit).pad]}
 function key(s,code){return bindings(s).keys.get(code)||0}
 function padMask(s,pad,old=0){
  const {pads}=bindings(s)
  let mask=0
  for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed)mask|=pads.get(i)||0
  if(s==="n64"){
   const zoom=prefs.consoleMode&&!!(mask&4)
   for(let i=zoom?20:16;i<24;i++){
    const bit=pads.get(i)
    if(axis(pad,i)>(bit>=16&&bit<=128 ? .15:.48))mask|=bit
   }
  }else{
   const [x,y]=pad.axes
   mask|=stick(x,64,128,old)|stick(y,16,32,old)
  }
  return mask
 }
 function axis(pad,i){
  const j=(i-16)%4
  return (pad.axes[(i<20?2:0)+(j<2?1:0)]||0)*(j%2?1:-1)
 }
 function analog(pad,k,bit){
  if(!(k&bit))return 0
  const i=bindings("n64").byBit.get(bit).pad
  return pad&&i>=16?Math.max(0,axis(pad,i)):1
 }
 const tabs=["Jeu","Raccourcis","Menu"]
 const fixed=[
  ["Valider","A","X ou Entrée"],["Retour","B","Échap ou Retour arrière"],["Accueil / Reprendre","Y","P"],
  ["Changer de vue","X","L"],["Modifier le jeu","Maintenir X","C"],["Changer de console","LT / RT","PgUp / PgDn"],
  ["Déplacement","Croix ou stick gauche","Flèches"],["Ajouter / Gérer","Menu / Vue","Espace / M"],["Onglets","LB / RB","Q / E ou Tab"]
 ]
 const profileName=n=>n?msg("Profil {n}",n):msg("Standard")
 const button=(act,body,selected)=>'<button data-act="bind:'+act+'"'+(selected===undefined?"":' aria-pressed="'+selected+'"')+'>'+body+'</button>'
 function open(s=current?.g.system||selected()?.system||"gb",tab=0,focus="input8"){
  const n=slot(s),{rows}=bindings(s),split=defaults[s].split
  const list=tab===2?fixed:tab?rows.slice(split):rows.slice(0,split)
  const half=Math.ceil(list.length/2)
  const consoles=Object.keys(systems).map(id=>button(id,machine(id)+systems[id],s===id)).join("")
  const options=[0,1,2].map(i=>button("slot"+i,profileName(i),i===n)).join("")
  const sections=tabs.map((name,i)=>button("tab"+i,msg(name),i===tab)).join("")
  function line(r){
   if(!r)return ""
   if(tab===2)return '<div class="fixedInput">'+r.map(v=>'<span>'+msg(v)+'</span>').join("")+'</div>'
   const pad=padNames[r.pad]+(r.key===null?" + RS":"")
   const codes=[r.key,...r.extra].filter(k=>k&&k!=="NumpadEnter"&&k!=="ShiftRight")
   const label=codes.length?codes.map(keyName).join(" / "):"＋ / −"
   return button("input"+r.bit,'<span>'+msg(r.name)+'</span><b>'+pad+'</b><span>'+esc(label)+'</span>')
  }
  const header='<div class="inputLegend"><span>'+msg("Commandes")+'</span><b>'+icon("pad")+'Xbox</b><span>'+icon("keys")+msg("Clavier")+'</span></div>'
  const table=list.slice(0,half).map((r,i)=>'<div class="inputPair">'+line(r)+line(list[i+half])+'</div>').join("")
  const tip=tab===2?"":tab===1?padName(s,32768)+" / "+(s==="n64"?padName(s,4)+" + ":"")+msg("Stick droit")+" · "+msg("Zoom 3D")+" · "+msg("Molette ou + / −"):
   msg("Choisis une action, puis appuie sur une touche ou un bouton.")
  openDialog('<div class="mapping"><div class="inputSystems">'+consoles+'</div>'+
   '<div class="inputBar"><div>'+sections+'</div>'+(tab!==2?'<div>'+options+(n?button("reset",icon("restart")+msg("Réinitialiser")):"")+'</div>':button("rumble",icon("pad")+msg("Vibrations")+" · "+msg(prefs.rumble?"Oui":"Non"),prefs.rumble))+'</div>'+
   '<div class="inputTable">'+header+header+table+'</div><div class="inputFoot"><span>'+tip+'</span><div id="modalHints"></div></div></div>',
   {guide:true,mapping:{s,tab}})
  $("sheet").setAttribute("aria-label",msg("Commandes"))
  focusOn($("sheet").querySelector('[data-act="bind:'+focus+'"]')||$("sheet").querySelector('[data-act="bind:tab'+tab+'"]'))
 }
 // Show the gameplay bindings even while navigation uses the fixed menu buttons.
 function monitor(panel,pads){
  if(panel.tab===2)return
  let mask=0
  for(const pad of pads)if(pad?.connected)mask|=padMask(panel.s,pad)
  if(panel.mask===mask)return
  const changed=(panel.mask||0)^mask
  panel.mask=mask
  for(const r of bindings(panel.s).rows){
   if(changed&r.bit)$("sheet").querySelector('[data-act="bind:input'+r.bit+'"]')?.classList.toggle("padDown",!!(mask&r.bit))
  }
 }
 function move(e){
  const {s,tab}=modal.mapping
  if(e&(2|1024))return closeDialog()
  if(e&768){
   const ids=Object.keys(systems),id=ids[(ids.indexOf(s)+(e&256?3:1))%4]
   return open(id,tab,tab===2?id:focusNode.dataset.act.slice(5))
  }
  if(e&1)return act(focusNode.dataset.act)
  if(!(e&240))return
  const lines=[...$("sheet").querySelectorAll(".inputSystems,.inputBar,.inputPair")].filter(el=>el.querySelector("button"))
  const lane=lines.find(el=>el.contains(focusNode))
  if(!lane)return
  const items=[...lane.querySelectorAll("button")],i=items.indexOf(focusNode),dir=e&80?-1:1
  if(e&192)return focusOn(items[(i+items.length+dir)%items.length])
  const next=lines[(lines.indexOf(lane)+lines.length+dir)%lines.length]
  const targets=next.querySelectorAll("button")
  focusOn(next.querySelector('[aria-pressed="true"]')||targets[Math.min(i,targets.length-1)])
 }
 function save(s,n,changes={}){
  prefs.inputProfiles??={}
  prefs.inputProfiles[s]={...state(s),...changes,active:n}
  delete cache[s]
  remember()
 }
 function action(id){
  const {s,tab}=modal.mapping
  if(defaults[id])return open(id,tab,id)
  if(id.startsWith("tab"))return open(s,Number(id.slice(3)),id)
  if(id==="rumble"){
   prefs.rumble=!prefs.rumble;remember();uiSound("switch",prefs.rumble);rumble("clip")
   return open(s,tab,id)
  }
  const n=slot(s)
  if(id.startsWith("slot")){
   save(s,Number(id.slice(4)));uiSound("tab");return open(s,tab,id)
  }
  const back=()=>open(s,tab,id)
  if(id==="reset"&&n){
   dialog(msg("Réinitialiser le profil ?"),systems[s]+" · "+profileName(n),cancel()+row("bindApply","restart",msg("Réinitialiser")))
   modal.bindingBack=back
   modal.applyBinding=()=>{save(s,n,{[n]:undefined});back()}
   return
  }
  const r=bindings(s).byBit.get(Number(id.slice(5)))
  if(!r)return
  const dest=n||[1,2].find(i=>!state(s)[i])
  if(!dest)return warnUser(msg("Choisis un profil à modifier."))
  const tip=msg(r.key?"Appuie sur une touche ou un bouton.":"Appuie sur un bouton de la manette.")
  openDialog('<div class="listening">'+icon("pad")+'<small>'+systems[s]+' · '+profileName(dest)+'</small><h2>'+msg(r.name)+'</h2><p>'+tip+'</p>'+
   '<div class="waitBar"></div>'+cancel()+'</div><div id="modalHints" hidden></div>',{bindingBack:back})
  modal.capture={s,r,dest,back,until:performance.now()+10000,held:pressed(s)}
  held.clear();tapped=0
 }
 function assign(c,kind,value){
  const {s,r,dest,back}=c
  const other=bindings(s).rows.find(item=>item[kind]===value)
  if(other===r)return back()
  const apply=()=>{
   const edits={...state(s)[dest]}
   const set=(bit,v)=>edits[bit]={...edits[bit],[kind]:v}
   set(r.bit,value)
   if(other)set(other.bit,r[kind])
   save(s,dest,{[dest]:edits})
   back();uiSound("success");toast(profileName(dest)+" · "+msg("Modifications enregistrées"))
  }
  if(!other)return apply()
  const show=v=>kind==="pad"?padNames[v]:keyName(v)
  const pair=(item,v)=>'<div class="swapLine"><span>'+msg(item.name)+'</span><b>'+esc(show(v))+'</b></div>'
  dialog(msg("Échanger les commandes ?"),systems[s]+" · "+profileName(dest),
   pair(r,value)+pair(other,r[kind])+row("bindApply","check",msg("Échanger"),"","primary")+cancel())
  modal.bindingBack=back;modal.applyBinding=apply
 }
 function captureKey(ev){
  const c=modal?.capture
  if(!c)return false
  ev.preventDefault()
  if(ev.repeat)return true
  if(ev.code==="Escape"){c.back();return true}
  if(!c.r.key||reserved.has(ev.code)||ev.ctrlKey||ev.metaKey||ev.altKey||
   !/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Up|Down|Left|Right)|Enter|NumpadEnter|Shift(Left|Right)|Space|Backspace|Tab|F[1-9]|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight)$/.test(ev.code)){
   warnUser(msg("Commande réservée. Essaie une autre touche."));return true
  }
  device(false);assign(c,"key",ev.code);return true
 }
 function pressed(s){
  const active=new Set()
  for(const pad of navigator.getGamepads?.()||[]){
   if(!pad?.connected)continue
   for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed)active.add(i)
   if(s==="n64")for(let i=16;i<24;i++)if(axis(pad,i)>.65)active.add(i)
  }
  return active
 }
 let releasing
 function poll(now){
  if(releasing){
   if(!playing&&modal&&pressed(releasing.s).has(releasing.value)&&now<releasing.until)return true
   releasing=null
  }
  const c=modal?.capture
  if(!c)return false
  if(now>=c.until){c.back();return true}
  if(!document.hasFocus())return true
  const down=pressed(c.s)
  const value=[...down].find(i=>!c.held.has(i))
  c.held=down
  if(value!==undefined){
   if(c.s==="n64"&&((value>=16&&c.r.bit===4)||(c.r.pad>=16&&bindings(c.s).pads.get(value)===4))){
    warnUser(msg("Appuie sur un bouton de la manette."));return true
   }
   releasing={s:c.s,value,until:now+1500}
   assign(c,"pad",value)
  }
  return true
 }
 return {open,move,action,captureKey,poll,monitor,key,padMask,padName,keyName,analog,bindings}
})()
