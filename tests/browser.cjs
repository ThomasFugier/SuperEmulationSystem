// Run against the packaged page with Playwright in an isolated profile.
const assert=require("node:assert/strict")
const path=require("node:path")
const fs=require("node:fs")
const {chromium}=require(path.resolve(process.argv[2],"node_modules/playwright-core"))
const dir=process.argv[3]
const html=fs.readFileSync(".build/SES.html","utf8")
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
  await p.locator("#receiver").click()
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
  await p.waitForSelector("#receiver")
  assert.equal(await p.evaluate(()=>prefs.uiVolume),1)
  assert.deepEqual(await p.evaluate(()=>Object.keys(selected().slots)),["0","1"])
  await p.evaluate(()=>launch(selected()))
  assert(await p.evaluate(()=>playing))
  // Standalone builds request fullscreen on a trusted gesture only.
  const web=await b.newPage()
  web.setDefaultTimeout(5000)
  web.on("pageerror",err=>errors.push(err.message))
  await web.goto(require("node:url").pathToFileURL(path.resolve(".build/SES.html")).href)
  await web.waitForSelector("#splash.ready")
  await web.keyboard.press("Enter")
  await web.waitForFunction(()=>document.fullscreenElement&&prefs.fullscreen&&!$("splash"))
  assert(await web.evaluate(()=>!modal&&!playing))
  await web.keyboard.press("f")
  await web.waitForFunction(()=>!document.fullscreenElement&&prefs.fullscreen===false)
  await web.evaluate(()=>read("prefs"))
  await web.emulateMedia({reducedMotion:"reduce"})
  await web.reload()
  await web.waitForSelector(".welcome")
  await web.keyboard.press("ArrowDown")
  assert(await web.evaluate(()=>!document.fullscreenElement&&prefs.fullscreen===false))
  assert.deepEqual(errors,[])
  console.log("OK · Eject, cancel, failed write and retry, startup, fullscreen preference, menu audio, mute, empty library, navigation, GBA, disk save messages, restart and resume")
 }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,600));process.exitCode=1})
