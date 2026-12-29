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
   window.chrome.webview.postMessage=s=>messages.push(s)
  })
  await p.goto("https://ses.localhost/")
  await p.waitForSelector(".welcome",{timeout:5000})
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
  // A paused game remains physically docked, including while browsing other tabs.
  await p.keyboard.press("p")
  await p.waitForFunction(()=>!playing&&!flight)
  const frame=await p.evaluate(()=>current.frame)
  assert.deepEqual(await p.evaluate(()=>[$("dock").hidden,!!$("heroCart"),$("projection").width,$("projection").height]),[false,false,240,160])
  await p.locator('[data-act="tab:settings"]').click()
  assert(await p.locator("#dock").isVisible())
  await p.keyboard.press("Escape")
  await p.waitForSelector("#hologram")
  assert.equal(await p.evaluate(()=>current.frame),frame)
  await p.locator("#hologram").click()
  await p.waitForFunction(n=>playing&&!busy&&current.frame>n,frame)
  await p.evaluate(()=>{home();return launch(selected())})
  assert(await p.evaluate(()=>playing&&!flight&&$("shell").hidden&&!$("passingFrame")))
  await p.emulateMedia({reducedMotion:"reduce"})
  assert(await p.evaluate(()=>{home();return !flight&&!playing&&!$("dock").hidden}))
  await p.locator("#dock").click()
  await p.waitForFunction(()=>playing&&!busy)
  await p.evaluate(()=>{sounds.length=0;return checkpoint(1)})
  assert.deepEqual(await p.evaluate(()=>sounds),[])
  await p.evaluate(()=>desktop.dispatchEvent(new MessageEvent("message",{data:"closing"})))
  await p.waitForFunction(()=>messages.includes("closed"),null,{timeout:5000})
  const files=await p.evaluate(()=>messages.filter(x=>x.startsWith("save|")).map(x=>x.split("|")[1]))
  assert(files.some(f=>f.endsWith("-1.ses"))&&files.some(f=>f.endsWith("-0.ses")))
  assert(files.every(f=>/^[a-f0-9]{64}(-[0-3]\.ses|\.sav)$/.test(f)))
  await p.reload()
  await p.waitForSelector("#receiver")
  assert.equal(await p.evaluate(()=>prefs.uiVolume),1)
  assert.deepEqual(await p.evaluate(()=>Object.keys(selected().slots)),["0","1"])
  await p.evaluate(()=>launch(selected()))
  assert(await p.evaluate(()=>playing))
  assert.deepEqual(errors,[])
  console.log("OK · Menu audio, mute, empty library, navigation, GBA, disk save messages, restart and resume")
 }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,600));process.exitCode=1})
