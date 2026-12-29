// N64Wasm has one SDL window, filesystem and GL context per JS global.
// Keep them in a private blank document for the lifetime of a cartridge.
const n64RamSize=0x48800
const n64Keys={KeyT:1<<20,KeyG:1<<21,KeyF:1<<22,KeyH:1<<23,KeyI:1<<24,KeyK:1<<25,KeyJ:1<<26,KeyL:1<<27}
function n64State(bytes){
 return bytes.length>=18&&bytes[0]===31&&bytes[1]===139&&bytes[2]===8&&
  new DataView(bytes.buffer,bytes.byteOffset+bytes.length-4,4).getUint32(0,true)===16789312
}
class Nintendo64{
 static async create(bytes){
  const core=new Nintendo64()
  try{await core.init(bytes);return core}
  catch(e){core.dispose();throw e}
 }
 async init(bytes){
  this.rate="DFIPSUXY".includes(String.fromCharCode(bytes[62]))?50:60
  const host=this.host=document.createElement("iframe")
  host.tabIndex=-1;host.setAttribute("aria-hidden","true")
  host.style.cssText="position:fixed;left:-1000px;top:0;width:640px;height:480px;pointer-events:none;border:0"
  document.body.append(host)
  const w=host.contentWindow,d=w.document
  const canvas=this.canvas=d.createElement("canvas")
  canvas.id="canvas";canvas.width=640;canvas.height=480;d.body.append(canvas)
  const get=canvas.getContext.bind(canvas)
  canvas.getContext=(type,options)=>get(type,{...options,preserveDrawingBuffer:true})
  // SES owns input. SDL must not also open the physical pad and consume X/Y.
  Object.defineProperty(w.navigator,"getGamepads",{value:()=>[]})
  w.myApp={localCallback(){},SaveStateEvent(){},rivetsData:{inputController:{updateMobileControls:()=>this.controls()}}}
  await new Promise((ok,no)=>{
   const timeout=setTimeout(()=>no(Error("Initialisation N64")),12000)
   const ready=()=>{clearTimeout(timeout);ok()}
   const fail=()=>{clearTimeout(timeout);no(Error("Moteur N64 indisponible"))}
   w.addEventListener("error",fail,{once:true})
   this.m=w.Module={canvas,wasmBinary:decode(n64Binary),noInitialRun:true,
    onRuntimeInitialized:ready,onAbort:fail,print(){},printErr(){}}
   const loader=d.createElement("script");loader.textContent=n64Loader;d.head.append(loader)
  })
  this.fs=w.FS
  this.fs.writeFile("assets.zip",decode(n64Assets))
  this.fs.mkdir("/res");this.fs.writeFile("/res/arial.ttf",decode(n64Font))
  this.fs.writeFile("custom.v64",bytes)
  this.fs.writeFile("cheat.txt","")
  // 15 joystick and 19 keyboard bindings. Use the mobile callback for unified
  // inputs, Angrylion for direct framebuffer games, no autonomous SDL loop.
  const config=[...Array(15).fill(0),...Array(19).fill("a"),0,0,0,0,0,0,0,0,0,1,1,0,0,0,""]
  this.fs.writeFile("config.txt",config.join("\r\n"))
  this.send=this.m.cwrap("neil_send_mobile_controls",null,["string","string","string"])
  this.sources=new Set();this.cursor=0;this.next=0;this.keys=0
 }
 start(){
  if(this.started)return
  this.m.callMain(["custom.v64"])
  this.started=true
  this.fs.unlink("custom.v64")
 }
 controls(){
  const k=this.keys
  const pad=padActive?navigator.getGamepads?.()[activeSlot]:null
  const [x,y,rx,ry]=pad?.axes||[]
  const camera=prefs.consoleMode&&(k&4)
  const c=pad&&!camera?[ry<-.48,ry>.48,rx<-.48,rx>.48]:[24,25,26,27].map(i=>k&(1<<i))
  const bits=[20,21,22,23].map(i=>k&(1<<i)).concat([1,2,8,4096,256,512].map(b=>k&b),c)
  const axis=v=>Math.abs(v)>.15?v:0
  const sx=pad?axis(x):Number(!!(k&128))-Number(!!(k&64))
  const sy=pad?-axis(y):Number(!!(k&16))-Number(!!(k&32))
  this.send(bits.map(v=>v?"1":"0").join(""),String(sx),String(sy))
 }
 frame(keys,quiet){
  this.start()
  this.keys=keys
  this.m._runMainLoop()
  const end=this.m._neilGetAudioWritePosition(),start=this.cursor
  this.cursor=end
  const count=((end-start+64000)%64000)/2
  const ctx=this.audio
  if(!count||quiet||!this.volume||!ctx||ctx.state!=="running"||this.next>ctx.currentTime+.14)return
  const samples=new Int16Array(this.m.HEAP16.buffer,this.m._neilGetSoundBufferResampledAddress(),64000)
  const buf=ctx.createBuffer(2,count,44100)
  for(let ch=0;ch<2;ch++){
   const out=buf.getChannelData(ch)
   for(let i=0;i<count;i++)out[i]=samples[(start+2*i+ch)%64000]*this.volume/32768
  }
  const node=ctx.createBufferSource()
  node.buffer=buf;node.connect(ctx.destination)
  this.sources.add(node);node.onended=()=>this.sources.delete(node)
  if(this.next<ctx.currentTime)this.next=ctx.currentTime+.04
  node.start(this.next);this.next+=buf.duration
 }
 mute(){
  for(const node of this.sources||[])node.stop()
  this.sources?.clear();this.next=0
 }
 snapshot(){
  if(!this.m._neil_serialize())throw Error("Point N64 indisponible")
  return new Uint8Array(this.fs.readFile("/savestate.gz"))
 }
 restore(data){
  if(!n64State(data))return false
  // Mupen initializes the interpreter and graphics callbacks on its first VI.
  if(!this.started)for(let i=0;i<3;i++)this.frame(0,true)
  this.fs.writeFile("/savestate.gz",data)
  return !!this.m._neil_unserialize()
 }
 sram(){
  return this.fs.analyzePath("/game.savememory").exists?new Uint8Array(this.fs.readFile("/game.savememory")):new Uint8Array()
 }
 loadSram(bytes){
  if(this.started||bytes.length!==n64RamSize)return false
  this.fs.writeFile("/game.savememory",bytes)
  return true
 }
 dispose(){
  this.mute()
  this.host?.remove()
  this.host=this.canvas=this.m=this.fs=this.send=null
 }
}
