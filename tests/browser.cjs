// Run against the packaged page with Playwright in an isolated profile.
const assert=require("node:assert/strict")
const path=require("node:path")
const {chromium}=require(path.resolve(process.argv[2],"node_modules/playwright-core"))
const dir=process.argv[3]
const html=require("../pico/build.cjs")
require("../tools/check-assets.cjs")(html)
;(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true})
 try{
  const p=await b.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  p.on("pageerror",err=>errors.push(err.message))
  p.on("console",m=>{if(m.type()==="warning")console.log(m.text().slice(0,120))})
  await p.route("**/*",route=>route.request().url()==="https://ses.localhost/"?route.fulfill({contentType:"text/html",body:html}):route.abort())
  await p.addInitScript(()=>{
   window.chrome.webview=new EventTarget()
   window.messages=[]
   window.sounds=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
    if(this.buffer?.sampleRate===32000&&this.buffer.numberOfChannels===1){
     sounds.push(this.buffer.getChannelData(0).some(x=>Math.abs(x)>.01))
    }
    return start.apply(this,args)
   }
   window.chrome.webview.postMessage=s=>{
    messages.push(s)
    if(!s.startsWith("save|"))return
    const id=s.split("|")[2]
    const result=(window.failSave?"disk-error|":"saved|")+id
    setTimeout(()=>chrome.webview.dispatchEvent(new MessageEvent("message",{data:result})),30)
   }
  })
  await p.goto("https://ses.localhost/")
  await p.waitForSelector(".welcome",{timeout:5000})
  assert(await p.evaluate(()=>!$("splash")&&!$("shell").inert))
  assert.deepEqual(await p.evaluate(()=>[library.length,prefs.language,focusNode.dataset.act]),[0,"en","add"])
  if(dir)await p.screenshot({path:path.join(dir,"SES-clean.png")})
  await p.keyboard.press("Enter")
  await p.waitForSelector("#sheet .row",{timeout:3000})
  await p.keyboard.press("Escape")
  await p.waitForFunction(()=>!modal)
  assert.deepEqual(await p.evaluate(()=>sounds.splice(0)),[true,true])
  await p.evaluate(()=>{show("settings");act("opt:uiVolume");uiSound("success")})
  assert.deepEqual(await p.evaluate(()=>[prefs.uiVolume,prefs.volume,sounds.length]),[0,60,0])
  await p.evaluate(()=>{act("opt:uiVolume");show("home")})
  assert.deepEqual(await p.evaluate(()=>sounds.splice(0)),[true])
  const file=Buffer.alloc(32768)
  file.writeUInt32LE(0xeafffffe,0);file[178]=0x96
  await p.setInputFiles("#files",{name:"Test.gba",buffer:file,mimeType:"application/octet-stream"})
  await p.waitForSelector("#receiver",{timeout:5000})
  // Multi-system library fixtures stay in memory and never enter a release.
  await p.evaluate(()=>{
   const real=library[0]
   window.libraryFixture=real
   library=[real,...Array.from({length:28},(_,i)=>({
    id:String(i+1).padStart(64,"0"),title:"Shelf "+String(i+1).padStart(2,"0"),
    system:["gb","gba","gbc"][i%3],added:1000-i,star:i%5===1,slots:{},
    art:i%2?"":document.createElement("canvas").toDataURL()
   }))]
   query="";prefs.filter="all";prefs.sort="recent";show()
   window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
   navigator.getGamepads=()=>[pad]
  })
  const press=async key=>{
   await p.keyboard.press(key)
   await p.waitForFunction(()=>prev===0&&!tapped)
  }
  const gamepad=async i=>{
   await p.evaluate(i=>pad.buttons[i].pressed=true,i)
   await p.waitForFunction(i=>padActive&&(prev&buttons[i]),i)
   await p.evaluate(i=>pad.buttons[i].pressed=false,i)
   await p.waitForFunction(()=>prev===0)
  }
  await press("l")
  assert.deepEqual(await p.evaluate(()=>[page,$("grid").childElementCount,gridColumns($("grid"))]),["list",29,6])
  await p.waitForFunction(()=>$("grid").querySelector("img[src]")?.naturalWidth)
  await press("ArrowRight")
  await press("ArrowDown")
  const cursor=await p.evaluate(()=>prefs.selected)
  assert.equal(await p.evaluate(()=>focusIndex),7)
  await gamepad(2)
  assert(await p.evaluate(()=>page==="home"&&prefs.selected===prefs.cursors.all&&$("hints").textContent.includes("Grid")))
  await gamepad(2)
  await gamepad(7)
  assert.deepEqual(await p.evaluate(()=>[prefs.filter,$("grid").childElementCount,$("shelfBar").querySelector(".prevSystem").textContent]),["gb",10,"LT"])
  await gamepad(15)
  const gbCursor=await p.evaluate(()=>prefs.selected)
  await gamepad(6)
  assert.equal(await p.evaluate(()=>prefs.selected),cursor)
  await press("PageDown")
  assert.equal(await p.evaluate(()=>prefs.selected),gbCursor)
  await p.locator('[data-act="filter:n64"]').click()
  assert(await p.evaluate(()=>!!document.querySelector(".emptyShelf")&&!$("grid")))
  await press("PageDown")
  assert.deepEqual(await p.evaluate(()=>[prefs.filter,$("grid").childElementCount]),["favorites",6])
  await press("PageDown")
  await p.locator('[data-act="search"]').click()
  await p.locator("#name").fill("Shelf 21")
  await press("Enter")
  assert.equal(await p.evaluate(()=>$("grid").childElementCount),1)
  await press("l")
  assert.equal(await p.evaluate(()=>selected().title),"Shelf 21")
  await press("Escape")
  assert.equal(await p.evaluate(()=>query),"")
  await press("l")
  await p.evaluate(()=>focusAt(23))
  await press("ArrowDown")
  assert(await p.evaluate(()=>focusIndex===28&&$("grid").scrollTop>0))
  await press("ArrowDown")
  assert(await p.evaluate(()=>$("actions").contains(focusNode)))
  await press("ArrowUp")
  assert.equal(await p.evaluate(()=>focusIndex),28)
  await press("ArrowRight")
  await press("ArrowUp")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"filter:all")
  await press("ArrowDown")
  await press("m")
  await p.waitForFunction(()=>!!modal)
  await press("Escape")
  await p.evaluate(()=>{show("saves");act("tab:list")})
  await press("Enter")
  assert(await p.evaluate(()=>page==="saves"&&!playing))
  await p.evaluate(()=>{library=[libraryFixture];selectGame(libraryFixture.id);show()})
  await p.waitForSelector("#grid .gameTile")
  await p.evaluate(()=>remember())
  await p.reload()
  await p.waitForSelector("#grid .gameTile",{timeout:5000})
  assert.equal(await p.evaluate(()=>prefs.layout),"grid")
  await press("Enter")
  await p.waitForFunction(()=>playing&&current.frame>4,null,{timeout:5000})
  // The background stays aligned to the game, including during rapid reversals.
  const source=await p.locator("#pixels").boundingBox()
  // A paused game remains physically docked, including while browsing other tabs.
  await p.keyboard.press("p")
  await p.waitForFunction(()=>!playing&&!flight)
  const frame=await p.evaluate(()=>current.frame)
  const preview=await p.locator("#projection").boundingBox()
  for(const size of ["width","height"])assert(Math.abs(preview[size]/source[size]-.94)<.001)
  assert(Math.abs(preview.x+preview.width/2-source.x-source.width/2)<1)
  assert(Math.abs(preview.y+preview.height/2-source.y-source.height/2)<1)
  assert.deepEqual(await p.evaluate(()=>[$("dock").hidden,!!$("heroCart"),$("projection").width,$("projection").height]),[false,false,240,160])
  await p.locator('[data-act="tab:settings"]').click()
  assert(await p.locator("#dock").isVisible())
  assert(await p.locator("#depth").isHidden())
  await p.keyboard.press("Escape")
  await p.waitForSelector("#hologram")
  assert.equal(await p.evaluate(()=>current.frame),frame)
  await p.locator("#hologram").click()
  await p.waitForFunction(n=>playing&&!busy&&current.frame>n,frame)
  assert(await p.evaluate(async()=>{
   home()
   const timeline=flight
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const resume=launch(selected())
   const same=timeline===flight&&flight.enter
   await resume
   return same
  }))
  assert(await p.evaluate(()=>playing&&!flight&&$("shell").hidden&&!$("passingFrame")))
  await p.emulateMedia({reducedMotion:"reduce"})
  assert(await p.evaluate(()=>{home();return !flight&&!playing&&!$("dock").hidden}))
  await p.locator("#dock").click()
  await p.waitForFunction(()=>playing&&!busy)
  await p.evaluate(()=>{sounds.length=0;return checkpoint(1)})
  assert.deepEqual(await p.evaluate(()=>sounds),[])
  await p.evaluate(()=>desktop.dispatchEvent(new MessageEvent("message",{data:"closing"})))
  await p.waitForFunction(()=>modal?.eject)
  assert.deepEqual(await p.evaluate(()=>[playing,focusNode.dataset.act,messages.includes("closed")]),[false,"close",false])
  await p.keyboard.press("Escape")
  await p.waitForFunction(()=>!modal)
  assert(await p.evaluate(()=>current&&!$("dock").hidden))
  await p.keyboard.press("ArrowDown")
  await p.waitForFunction(()=>focusNode?.dataset.act==="eject")
  await p.keyboard.press("Enter")
  await p.waitForFunction(()=>modal?.eject)
  await p.evaluate(()=>{window.failSave=true;act("eject-confirm")})
  await p.waitForFunction(()=>!busy&&modal?.eject&&$("sheet").textContent.includes("Couldn’t save"))
  assert(await p.evaluate(()=>current&&!$("dock").hidden&&!messages.includes("closed")))
  await p.emulateMedia({reducedMotion:"no-preference"})
  await p.evaluate(()=>{window.failSave=false;act("eject-confirm");act("eject-confirm")})
  await p.waitForSelector("#shutdown")
  await p.waitForFunction(()=>messages.includes("closed"),null,{timeout:5000})
  assert.deepEqual(await p.evaluate(()=>[!!current,$("dock").hidden,messages.filter(s=>s==="closed").length]),[false,true,1])
  const files=await p.evaluate(()=>messages.filter(x=>x.startsWith("save|")).map(x=>x.split("|")[1]))
  assert(files.some(f=>f.endsWith("-1.ses"))&&files.some(f=>f.endsWith("-0.ses")))
  assert(files.every(f=>/^[a-f0-9]{64}(-[0-3]\.ses|\.sav)$/.test(f)))
  await p.reload()
  await p.waitForSelector("#grid .gameTile")
  assert.equal(await p.evaluate(()=>prefs.uiVolume),1)
  assert.deepEqual(await p.evaluate(()=>Object.keys(selected().slots)),["0","1"])
  await p.evaluate(()=>launch(selected()))
  assert(await p.evaluate(()=>playing))
  await p.keyboard.press("F11")
  await p.waitForFunction(()=>messages.includes("fullscreen"))
  assert.deepEqual(errors,[])
  console.log("OK · Grid, cartridge rack, gamepad, console filters, cursors, direct play, eject, cancel, failed write and retry, startup, Windows fullscreen request, menu audio, mute, empty library, navigation, GBA, disk save messages, restart and resume")
 }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,600));process.exitCode=1})
