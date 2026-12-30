"use strict"
const $=id=>document.getElementById(id)
const esc=s=>String(s??"").replace(/[&<>"']/g,v=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[v]))
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const systems={gb:"Game Boy",gbc:"Game Boy Color",gba:"Game Boy Advance",n64:"Nintendo 64"}
const systemFilters=["all",...Object.keys(systems)]
const crcTable=Uint32Array.from({length:256},(_,c)=>{
 for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)
 return c>>>0
})
function checksum(b){
 let c=-1
 for(const x of b)c=crcTable[(c^x)&255]^(c>>>8)
 return ((~c)>>>0).toString(16).padStart(8,"0").toUpperCase()
}
async function fingerprint(bytes){
 const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))
 return Array.from(hash,x=>x.toString(16).padStart(2,"0")).join("")
}
let db,library=[],prefs={language:"en",volume:60,uiVolume:2,speed:3,sides:true,online:true,animation:true,rumble:true,sort:"recent",selected:"",filter:"all"}
function read(key){
 return new Promise((ok,no)=>{
  const req=db.transaction("shelf").objectStore("shelf").get(key)
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>no(req.error)
 })
}
function batch(entries){
 return new Promise((ok,no)=>{
  // Saves and games must reach the disk before they count as stored.
  const durability=entries.every(([key])=>key==="prefs")?"relaxed":"strict"
  const tx=db.transaction("shelf","readwrite",{durability}),s=tx.objectStore("shelf")
  tx.oncomplete=()=>ok(mirrorSaves(entries));tx.onabort=()=>no(tx.error)
  for(const [k,v] of entries)v===null?s.delete(k):s.put(v,k)
 })
}
function remember(){
 return batch([["prefs",prefs]]).catch(storageError)
}
function storageError(error){
 uiSound("error")
 console.warn(error)
 toast(msg("Stockage indisponible. Exporte ta sauvegarde avant de quitter."))
}
const gameKey=g=>"game:"+g.id
const stateKey=(g,n)=>g.id+":s"+n
const saveMeta=g=>batch([[gameKey(g),g]])
// Data can come from another version. One damaged entry must never block the library.
function restorePrefs(saved){
 if(!saved||typeof saved!=="object")return
 const choices={volume:v=>v>=0&&v<=100,uiVolume:v=>[0,1,2].includes(v),speed:v=>[2,3,4,6].includes(v),
  sort:v=>["recent","name","added"].includes(v),filter:v=>v==="favorites"||systemFilters.includes(v)}
 for(const [key,value] of Object.entries(saved)){
  const known=Object.hasOwn(prefs,key)
  if(known&&(typeof value!==typeof prefs[key]||choices[key]&&!choices[key](value)))continue
  if(["cursors","inputProfiles"].includes(key)&&(!value||typeof value!=="object"))continue
  prefs[key]=value
 }
}
function validGame(g){
 if(!g||typeof g.id!=="string"||!Object.hasOwn(systems,g.system))return false
 if(typeof g.title!=="string"||!g.title)g.title=msg("Sans titre")
 if(!g.slots||typeof g.slots!=="object")g.slots={}
 return true
}
async function initStore(){
 db=await new Promise((ok,no)=>{
  // Keep the original database name and save header across the SES rebrand.
  const q=indexedDB.open("Pico.Console",1)
  q.onupgradeneeded=()=>q.result.createObjectStore("shelf")
  q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
 })
 const index=await read("index")
 restorePrefs(await read("prefs"))
 library=(await Promise.all((index||[]).map(id=>read("game:"+id)))).filter(validGame)
}
async function readROM(file){
 const ext=file.name.split(".").pop().toLowerCase()
 const system=["z64","v64","n64"].includes(ext)?"n64":ext
 if(!Object.hasOwn(systems,system)||file.size<(system==="gba"?192:336)||file.size>(system==="n64"?64:system==="gba"?32:8)*1048576)throw Error("Format inconnu")
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(system==="n64"){
  // Canonical big-endian order gives all three dump formats one ID and save set.
  const magic=new DataView(bytes.buffer).getUint32(0)
  const flip=magic===0x80371240?0:magic===0x37804012?1:magic===0x40123780?3:-1
  if(flip<0||bytes.length%4||bytes.length<4096)throw Error("En-tête N64 invalide")
  if(flip)for(let i=0;i<bytes.length;i++){
   const j=i^flip
   if(i<j){const t=bytes[i];bytes[i]=bytes[j];bytes[j]=t}
  }
 }else if(system==="gba"){
  if(bytes[178]!==150||bytes[3]!==234)throw Error("En-tête GBA invalide")
 }else{
  let h=0
  for(let i=0x134;i<=0x14c;i++)h=(h-bytes[i]-1)&255
  if(h!==bytes[0x14d]||bytes.length%16384!==0)throw Error("En-tête Game Boy invalide")
 }
 const id=await fingerprint(bytes)
 if(library.some(g=>g.id===id))return null
 const crc=checksum(bytes),ref=catalog[crc]
 const name=(ref?.[0]||file.name.replace(/\.[^.]+$/,"")).replace(/\s+\(.*/,"").replace(/_/g," ").trim().slice(0,100)
 const previous=await read("removed:"+id)
 const g=previous||{id,system,title:name||msg("Sans titre"),art:"",crc,slots:{},seconds:0}
 g.added=Date.now();g.size=bytes.length
 await batch([["rom:"+id,bytes],[gameKey(g),g],["removed:"+id,null],["index",[...library.map(x=>x.id),id]]])
 library.push(g)
 return g
}
async function removeGames(games){
 const rest=library.filter(x=>!games.includes(x))
 await batch([["index",rest.map(x=>x.id)],...games.flatMap(g=>[["rom:"+g.id,null],[gameKey(g),null],["removed:"+g.id,g]])])
 library=rest
}
async function picture(blob){
 if(!blob||blob.size>15000000)throw Error(msg("Image trop volumineuse"))
 const img=await createImageBitmap(blob)
 const c=document.createElement("canvas"),ratio=Math.min(1,768/Math.max(img.height,img.width))
 c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio))
 c.getContext("2d").drawImage(img,0,0,c.width,c.height)
 img.close()
 return c.toDataURL("image/webp",.92)
}
async function getArt(g){
 const row=catalog[g.crc]
 if(!row?.[1]||g.art||!prefs.online)return false
 const name=row[1]===1?row[0]:row[1],tag=systems[g.system].replaceAll(" ","_")
 const url="https://raw.githubusercontent.com/libretro-thumbnails/Nintendo_-_"+tag+"/master/Named_Boxarts/"+encodeURIComponent(name)+".png"
 try{
  const resp=await fetch(url,{referrerPolicy:"no-referrer",credentials:"omit",signal:AbortSignal.timeout(7000)})
  if(!resp.ok)return false
  const data=await picture(await resp.blob())
  if(g.art||!library.includes(g))return false
  g.art=data;await saveMeta(g);return true
 }catch{return false}
}
function saveFile(name,data){
 const a=document.createElement("a")
 a.href=URL.createObjectURL(new Blob([data],{type:"application/octet-stream"}))
 a.download=name.replace(/[\\/:*?"<>|]/g,"_")
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function usableRam(g,bytes){
 if(!bytes?.length)return false
 return bytes.some(v=>v!==255&&v!==0)
}
async function checkpoint(n=0){
 if(!current)return
 const {g,core}=current
 const data=core.snapshot(),ram=core.sram(),date=Date.now()
 const preview=$("pixels").toDataURL("image/png")
 const details={date,preview}
 const record={data,ram,date}
 const updated={...g,slots:{...g.slots,[n]:details},last:date}
 const changes=[[stateKey(g,n),record],[gameKey(g),updated]]
 if(usableRam(g,ram))changes.push(["sav:"+g.id,ram])
 const pending=batch(changes)
 Object.assign(g,updated)
 await pending
}
async function exportSlot(g,n){
 const s=await read(stateKey(g,n))
 if(!s)return toast(msg("Aucune sauvegarde"))
 saveFile(g.title+" - "+(n?msg("Point {n}",n):msg("Reprise auto"))+".ses",slotBytes(g.id,s))
}
function slotBytes(id,s){
 const header=new TextEncoder().encode("PICO1"+id+s.data.length.toString(16).padStart(8,"0"))
 const body=new Uint8Array(header.length+s.data.length+(s.ram?.length||0))
 body.set(header);body.set(s.data,header.length);if(s.ram)body.set(s.ram,header.length+s.data.length)
 return body
}
async function importSave(g,file){
 if(file.size>(g.system==="n64"?18*1048576:1100000))throw Error(msg("Fichier trop volumineux"))
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(/\.(?:ses|pico)$/i.test(file.name)){
  const s=new TextDecoder().decode(bytes.subarray(0,77)),len=parseInt(s.slice(69),16)
  const valid=g.system==="n64"?n64State(bytes.subarray(77,77+len))&&[0,n64RamSize].includes(bytes.length-77-len):len===(g.system==="gba"?397312:199608)
  if(s.slice(0,69)!=="PICO1"+g.id||!valid||len+77>bytes.length)throw Error(msg("Ce point ne correspond pas à ce jeu"))
  let n=[1,2,3].find(i=>!g.slots[i])||3
  return ask(msg("Importer le point {n} ?",n),g.slots[n]?msg("Le point actuel sera remplacé."):msg("La partie en cours reste intacte."),async()=>{
   let date=Date.now()
   g.slots[n]={date}
   await batch([[stateKey(g,n),{date,data:bytes.slice(77,77+len),ram:bytes.slice(77+len)}],[gameKey(g),g]])
   show("saves");uiSound("success");toast(msg("Point importé"))
  })
 }
 if(!/\.sav$/i.test(file.name)||!usableRam(g,bytes))throw Error(msg("Sauvegarde incompatible"))
 if(g.system==="gba"?![512,8192,32768,65536,131072].includes(bytes.length):bytes.length!==await ramLength(g))throw Error(msg("Taille de sauvegarde incompatible"))
 ask(msg("Importer la partie ?"),msg("Le jeu redémarrera sur cette sauvegarde. Les points manuels restent disponibles."),async()=>{
  if(current?.g===g)release()
  const old=await read("sav:"+g.id)
  const pending=[["sav:"+g.id,bytes],[stateKey(g,0),null]]
  if(old)pending.push(["old:"+g.id,old])
  delete g.slots[0]
  await batch([...pending,[gameKey(g),g]])
  show("saves");uiSound("success");toast(msg("Partie importée"))
 })
}
