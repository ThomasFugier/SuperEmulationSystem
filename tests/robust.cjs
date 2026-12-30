// Failures the player should never notice: damaged data, lost devices, large libraries.
const assert=require("node:assert/strict"),path=require("node:path")
const {chromium}=require(path.resolve(process.argv[2],"node_modules/playwright-core"))
const html=require("../pico/build.cjs")
;(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true})
 try{
  const p=await b.newPage({viewport:{width:1366,height:768},reducedMotion:"reduce"})
  const errors=[]
  p.on("pageerror",err=>errors.push(err.message))
  await p.route("**/*",route=>route.request().url()==="https://ses.localhost/"?route.fulfill({contentType:"text/html",body:html}):route.abort())
  await p.addInitScript(()=>{
   window.chrome.webview=new EventTarget()
   window.messages=[]
   window.effects=[]
   window.pad={vibrationActuator:{playEffect:(type,e)=>{effects.push([type,e.strongMagnitude,e.weakMagnitude]);return Promise.reject(Error("busy"))}},connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
   navigator.getGamepads=()=>[pad]
   chrome.webview.postMessage=s=>{
    messages.push(s)
    if(s.startsWith("save|"))setTimeout(()=>chrome.webview.dispatchEvent(new MessageEvent("message",{data:(window.failSave?"disk-error|":"saved|")+s.split("|")[2]})),5)
   }
  })
  await p.goto("https://ses.localhost/")
  await p.waitForSelector(".welcome")
  const file=Buffer.alloc(32768)
  file.writeUInt32LE(0xeafffffe,0);file[178]=0x96
  await p.setInputFiles("#files",{name:"Test.gba",buffer:file,mimeType:"application/octet-stream"})
  await p.waitForSelector("#receiver")
  const play=()=>p.evaluate(async()=>{await launch(selected());return playing})
  assert(await play())
  assert(await p.evaluate(()=>messages.at(-1)==="awake|1"))

  // A controller that disconnects pauses the game instead of leaving it running.
  await p.evaluate(()=>{pad.buttons[0].pressed=true})
  await p.waitForFunction(()=>padActive)
  await p.evaluate(()=>{pad.buttons[0].pressed=false;pad.connected=false})
  await p.waitForFunction(()=>!playing&&!!$("hologram")&&!padActive)
  assert(await p.evaluate(()=>messages.includes("awake|0")))
  await p.evaluate(()=>{pad.connected=true})

  // Windows learns at once that the page received a close request.
  await p.evaluate(()=>chrome.webview.dispatchEvent(new MessageEvent("message",{data:"closing"})))
  assert(await p.evaluate(()=>messages.includes("closing-ack")&&modal?.quit))

  // A disk that refuses every save must not trap the player in the game.
  await p.evaluate(()=>{window.failSave=true;act("eject-confirm")})
  await p.waitForSelector('[data-act="eject-unsaved"]')
  assert(await p.evaluate(()=>!busy&&!!current&&$("sheet").scrollHeight<=$("sheet").clientHeight+1))
  await p.evaluate(()=>{window.failSave=false;closeDialog();requestEject()})
  await p.locator('[data-act="eject-confirm"]').click()
  await p.waitForFunction(()=>!current&&!busy)

  // The controller rumbles when a cartridge goes in or out, unless the player turned it off.
  const felt=job=>p.evaluate(async source=>{
   effects.length=0
   await eval(source)
   await new Promise(ok=>setTimeout(ok,300))
   return effects.map(([type,strong,weak])=>type+(strong>weak?" heavy":" light"))
  },job)
  const swap=async()=>[await felt("launch(selected())"),await felt('home(),requestEject(),confirmExit()')]
  await p.evaluate(()=>{pad.buttons[0].pressed=true})
  await p.waitForFunction(()=>padActive)
  await p.evaluate(()=>{pad.buttons[0].pressed=false})
  await p.waitForFunction(()=>!busy&&!modal&&!input())
  const [into,out]=[["dual-rumble heavy","dual-rumble light"],["dual-rumble light","dual-rumble heavy"]]
  await p.evaluate(()=>{if(playing)home();if(current)release();closeDialog(false);show("home")})
  assert.deepEqual(await swap(),[into,out])
  await p.evaluate(()=>{profiles.open("gba",2);act("bind:rumble")})
  assert.equal(await p.locator('[data-act="bind:rumble"]').getAttribute("aria-pressed"),"false")
  await p.evaluate(()=>closeDialog())
  assert.deepEqual(await swap(),[[],[]])
  await p.evaluate(()=>{prefs.rumble=true;remember()})
  await p.evaluate(()=>{pad.vibrationActuator=null})
  assert.deepEqual(await swap(),[[],[]])

  // Pieces of sound from every engine join without a seam, an overlap or a wrong pitch.
  for(const rate of [32768,44100,48000,65536])for(const tone of [440,8000])assert(await p.evaluate(([rate,tone])=>{
   const out=48000,starts=[],sound=new SoundStream(rate),heard=new Float64Array(out)
   let now=1,sent=0
   const ctx={state:"running",sampleRate:out,destination:{},get currentTime(){return now},
    createBuffer:(channels,length)=>{const data=[...Array(channels)].map(()=>new Float32Array(length));return {data,length,getChannelData:ch=>data[ch]}},
    createBufferSource:()=>({connect(){},stop(){},start(at){starts.push([at,this.buffer])}})}
   for(let k=0;k<40;k++){
    now=1+k/60
    const count=Math.round((k+1)*rate/60)-sent,from=sent
    sound.push(ctx,1,count,(i,ch)=>Math.sin((from+i)*2*Math.PI*tone/rate)*(ch?-1:1))
    sent+=count
   }
   let end=Math.round(starts[0][0]*out)
   const first=end
   for(const [at,{data,length}] of starts){
    if(Math.abs(at*out-end)>1e-6)return false
    heard.set(data[0],end-first);end+=length
    if(data[1].some((v,i)=>v!==-data[0][i]))return false
   }
   // A constant delay, then the original tone, including in the treble.
   const worst=Math.max(...Array.from({length:end-first-100},(_,i)=>Math.abs(heard[i+50]-Math.sin(((i+50)/out-soundTaps/2/rate)*2*Math.PI*tone))))
   for(let k=0;k<200;k++)sound.push(ctx,1,rate/60|0,()=>0)
   return worst<.008&&starts.length>=40&&sound.next<now+.2
  },[rate,tone]),"Broken sound: "+tone+" Hz from "+rate)

  // An automatic save from an incompatible engine is set aside. The game still starts.
  await p.evaluate(()=>batch([[stateKey(selected(),0),{data:new Uint8Array(99),ram:null,date:1}]]))
  assert(await play())
  assert.match(await p.locator("#playNotice").textContent(),/Auto-save unreadable/)
  assert.equal(await p.evaluate(async()=>(await read("old:"+stateKey(selected(),0))).data.length),99)
  await p.evaluate(async()=>{home();await checkpoint();release();show()})
  assert(await play())
  await p.evaluate(()=>{home();release();show()})

  // Damaged or foreign entries fall back one by one. The valid game survives.
  await p.evaluate(async()=>{
   const real=library[0].id
   await batch([["game:bad",{id:"bad",system:"saturn"}],["game:odd",{id:"odd",system:"gb",added:1}],
    ["index",["missing","bad",real,"odd"]],["prefs",{volume:"loud",uiVolume:9,speed:NaN,sort:"??",filter:"saturn",language:"xx",cursors:4,inputProfiles:null,sides:false,future:1}]])
  })
  await p.reload()
  await p.waitForFunction(()=>library.length===2&&!$("splash")&&!!$("receiver"))
  assert.deepEqual(await p.evaluate(()=>[prefs.volume,prefs.uiVolume,prefs.speed,prefs.sort,prefs.filter,prefs.language,prefs.sides,prefs.future]),[60,2,3,"recent","all","en",false,1])
  assert(await p.evaluate(()=>{const odd=library.find(g=>g.id==="odd");return !!odd.title&&!!odd.slots}))
  await p.evaluate(()=>{for(const target of ["list","systems","settings","saves","space","home"])show(target)})

  // Two thousand games stay fluid in every view.
  const times=await p.evaluate(async()=>{
   const art=(()=>{const c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d");for(let i=0;i<400;i++){x.fillStyle="hsl("+i*7+" 70% 50%)";x.fillRect(i%20*13,(i/20|0)*13,13,13)}return c.toDataURL("image/webp")})()
   library=Array.from({length:2000},(_,i)=>({id:String(i).padStart(64,"0"),system:Object.keys(systems)[i%4],title:"Game "+i,art,added:i,size:1048576*(1+i%32),slots:{}}))
   const out={}
   for(const target of ["home","list","space"]){
    const start=performance.now()
    show(target);document.body.offsetHeight
    out[target]=Math.round(performance.now()-start)
   }
   const start=performance.now()
   focusAt(1200);document.body.offsetHeight
   out.jump=Math.round(performance.now()-start)
   return out
  })
  console.log("2000 games, ms:",JSON.stringify(times))
  assert(Object.values(times).every(ms=>ms<1500),"The library is too slow")
  assert.deepEqual(errors,[])
  console.log("OK · Lost controller, close handshake, failing disk, incompatible auto-save, damaged data, 2000 games")
 }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,900));process.exitCode=1})
