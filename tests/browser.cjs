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
   window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
   navigator.getGamepads=()=>[pad]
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
  // Shortcut badges invoke the selected action synchronously, including a real picker.
  const shortcut=(area,command)=>p.locator(area+' [data-command="'+command+'"] kbd').click({timeout:4000})
  await shortcut("#hints","confirm")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"files")
  const [picker]=await Promise.all([p.waitForEvent("filechooser",{timeout:4000}),shortcut("#modalHints","confirm")])
  assert.equal(await picker.element().getAttribute("id"),"files")
  await picker.setFiles([])
  await p.locator('#modalHints [data-command="back"]').click()
  assert(await p.evaluate(()=>!modal))
  await p.locator("#prevTab").click()
  assert.equal(await p.evaluate(()=>page),"settings")
  const settingsFit=()=>p.evaluate(()=>{
   const groups=document.querySelectorAll(".settingsGroups .stack")
   const title=document.querySelector(".settings h1"),style=getComputedStyle(title)
   return groups.length===2&&[...groups].every(group=>group.scrollHeight<=group.clientHeight+1)&&
    parseFloat(style.lineHeight)>=1.25*parseFloat(style.fontSize)&&title.scrollWidth<=title.clientWidth+1&&
    candidates().length===document.querySelectorAll(".settings button").length
  })
  assert(await settingsFit())
  assert.match(await p.locator(".settingsActions small").textContent(),/^v\d+\.\d+\.\d+$/)
  const folderEvent=data=>p.evaluate(data=>desktop.dispatchEvent(new MessageEvent("message",{data})),data)
  for(const mode of ["copy","link"]){
   await p.locator('[data-act="data"]').click()
   assert(await p.evaluate(()=>messages.includes("data-info")))
   await folderEvent("data-path|D:/Games & Saves")
   assert.equal(await p.locator(".dataPath").textContent(),"D:/Games & Saves")
   await p.locator('[data-act="data-pick"]').click()
   await folderEvent("data-"+mode+"|E:/Backup")
   assert.equal(await p.evaluate(()=>modal.folderChange.copy),mode==="copy")
   assert.equal(await p.evaluate(()=>focusNode.dataset.act),"close")
   await shortcut("#modalHints","back")
   assert(await p.evaluate(()=>focusNode.dataset.act==="data"&&!messages.some(m=>m.startsWith("data-apply|"))))
  }
  await p.locator('[data-act="opt:volume"] [data-dir="-1"]').click()
  assert.equal(await p.evaluate(()=>prefs.volume),50)
  await p.locator('[data-act="opt:volume"] [data-dir="1"]').click()
  assert.equal(await p.evaluate(()=>prefs.volume),60)
  await p.locator("#nextTab").click()
  assert.equal(await p.evaluate(()=>page),"home")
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
  })
  // A new input can reverse a slide or reopen a sheet before the exit finishes.
  await p.emulateMedia({reducedMotion:"no-preference"})
  assert(await p.evaluate(()=>{
   const first=prefs.selected
   cycle(1)
   const sliding=$("heroCart").firstElementChild.getAnimations().some(a=>
    a.effect.getKeyframes().some(k=>k.transform?.includes("translate")))
   cycle(-1)
   switchLayout("grid")
   const moving=[...$("grid").children].filter(tile=>tile.getAnimations().length).length
   switchLayout("rack")
   openWorkshop();closeDialog();openWorkshop()
   return sliding&&moving>1&&moving<library.length&&prefs.selected===first&&!!modal?.studio&&!$("dialog").inert
  }))
  await p.waitForTimeout(180)
  assert(await p.evaluate(()=>!!modal?.studio&&!$("dialog").hidden&&!!$("workshop")))
  await p.evaluate(()=>{closeDialog();show("home")})
  for(const system of [true,false]){
   await p.emulateMedia({reducedMotion:system?"reduce":"no-preference"})
   assert(await p.evaluate(system=>{
    prefs.animation=system
    cycle(1);cycle(-1)
    openWorkshop();closeDialog()
    return $("dialog").hidden&&!$("heroCart").firstElementChild.getAnimations().length
   },system))
  }
  await p.evaluate(()=>{prefs.animation=true;show("home")})
  const press=async key=>{
   await p.keyboard.press(key)
   await p.waitForFunction(()=>prev===0&&!tapped)
  }
  const gamepad=async(i,expected)=>{
   await p.evaluate(i=>pad.buttons[i].pressed=true,i)
   await p.waitForFunction(([i,bit])=>padActive&&(prev&(bit||buttons[i])),[i,expected],{timeout:5000})
   await p.evaluate(i=>pad.buttons[i].pressed=false,i)
   await p.waitForFunction(()=>prev===0)
  }
  // The library cartridge is only outlined when a click or the confirm button would play it.
  const outlined=()=>p.evaluate(()=>getComputedStyle($("heroCart").querySelector(".cart")).filter!=="none")
  const middle=async id=>{const r=await p.locator(id).boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:3})}
  await p.mouse.move(40,400,{steps:3})
  assert(!await outlined())
  await middle("#heroCart")
  assert(await outlined())
  await middle("#receiver")
  assert(!await outlined())
  await p.mouse.move(40,400,{steps:3})
  await press("ArrowUp")
  assert(!await outlined())
  await press("ArrowDown")
  assert(await outlined())
  await p.mouse.move(60,420,{steps:3})
  assert(!await outlined())
  await gamepad(12);await gamepad(13)
  assert(await outlined())
  await p.mouse.move(40,400,{steps:3})
  await press("ArrowUp");await press("ArrowDown")
  const checkSwitch=async(label,shortcut)=>{
   const swap=p.locator("#shelfBar .swap")
   assert.equal(await p.locator(".swap").count(),1)
   assert.equal(await swap.locator("kbd").textContent(),shortcut)
   assert((await swap.textContent()).endsWith(label))
   const a=await swap.boundingBox(),b=await p.locator('#shelfBar [data-act="search"]').boundingBox()
   assert(a.x>p.viewportSize().width/2&&a.x+a.width<b.x&&Math.abs(a.y-b.y)<1&&Math.abs(a.height-b.height)<1)
  }
  await checkSwitch("Grid","L")
  await press("l")
  await checkSwitch("Cartridges","L")
  assert.deepEqual(await p.evaluate(()=>[page,$("grid").childElementCount,gridColumns($("grid"))]),["list",29,6])
  await p.waitForFunction(()=>$("grid").querySelector("img[src]")?.naturalWidth)
  await press("ArrowRight")
  await press("ArrowDown")
  const cursor=await p.evaluate(()=>prefs.selected)
  assert.equal(await p.evaluate(()=>focusIndex),7)
  await gamepad(2)
  assert(await p.evaluate(()=>page==="home"&&prefs.selected===prefs.cursors.all))
  await checkSwitch("Grid","X")
  await p.locator("#device").click()
  assert(await p.evaluate(()=>modal.guide&&padActive))
  await shortcut("#modalHints","back")
  assert(await p.evaluate(()=>!modal))
  await gamepad(2)
  await gamepad(7)
  assert.deepEqual(await p.evaluate(()=>[prefs.filter,$("grid").childElementCount,$("shelfBar").firstElementChild.textContent]),["gb",10,"Game Boy"])
  await gamepad(15)
  const gbCursor=await p.evaluate(()=>prefs.selected)
  await gamepad(6)
  assert.equal(await p.evaluate(()=>prefs.selected),cursor)
  await press("PageDown")
  assert.equal(await p.evaluate(()=>prefs.selected),gbCursor)
  assert.equal(await p.locator("#shelfBar button").count(),3)
  await p.locator('[data-act="collections"]').click()
  await p.evaluate(()=>act("filter:n64"))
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
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"collections")
  await gamepad(0)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"filter:all")
  // The menu skips consoles without games and keeps sorting one row away.
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll(".shelfChoice")].map(b=>b.dataset.act)),
   ["filter:all","filter:gb","filter:gbc","filter:gba","filter:favorites"])
  await gamepad(12)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"sort:recent")
  await gamepad(15)
  await gamepad(0)
  assert.equal(await p.evaluate(()=>prefs.sort),"name")
  await p.locator('[data-act="collections"]').click()
  // Large cards share one row, fit the display and never touch each other.
  assert(await p.evaluate(()=>{
   for(const a of document.getAnimations())if(a.effect.getComputedTiming().iterations!==Infinity)a.finish()
   const cards=[...document.querySelectorAll(".shelfChoice")].map(b=>b.getBoundingClientRect())
   const menu=document.querySelector(".shelfMenu").getBoundingClientRect()
   return menu.top>0&&menu.bottom<innerHeight&&cards.every((r,i)=>r.height>innerHeight*.35&&r.right<innerWidth&&(!i||r.left>cards[i-1].right+4))
  }))
  await press("ArrowRight")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"filter:gb")
  await press("ArrowDown");await press("ArrowUp")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"filter:all")
  await p.locator('[data-act="sort:recent"]').click()
  await press("ArrowUp")
  await press("ArrowDown")
  await press("m")
  await p.waitForFunction(()=>!!modal)
  await press("Escape")
  await p.evaluate(()=>{act("saves");navigate(2)})
  await press("Enter")
  assert(await p.evaluate(()=>page!=="saves"&&!playing))
  // Storage lists every game by weight and removes the ticked ones together.
  await p.evaluate(async()=>{
   library.forEach((g,i)=>{if(g!==libraryFixture)g.size=(i+1)*1048576})
   delete libraryFixture.size
   openSpace()
  })
  await p.waitForFunction(()=>libraryFixture.size===32768&&!measuring)
  assert.deepEqual(await p.evaluate(()=>[messages.includes("space-info"),spaceCandidates().length,
   document.querySelector(".spaceWeight b").textContent,document.querySelector("#spaceTotal strong").textContent]),[true,29,"29 MB","434 MB"])
  await p.evaluate(()=>desktop.dispatchEvent(new MessageEvent("message",{data:"space|"+5*2**30})))
  assert.equal(await p.locator(".spaceDisk b").textContent(),"5 GB")
  await p.evaluate(()=>focusAt(0))
  await gamepad(0);await gamepad(13);await gamepad(0)
  assert.equal(await p.locator(".spaceFreeUp span").textContent(),"Remove 2 games · 57 MB")
  await gamepad(15)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"free")
  await gamepad(0)
  await gamepad(1)
  assert(await p.evaluate(()=>!modal&&page==="space"&&library.length===29&&marked.size===2&&focusNode.dataset.act==="free"))
  await gamepad(0);await gamepad(13);await gamepad(0)
  await p.waitForFunction(()=>library.length===27&&page==="space"&&!marked.size)
  assert.equal(await p.locator("#spaceTotal strong").textContent(),"377 MB")
  await p.evaluate(()=>focusAt(0))
  await press("ArrowUp")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"weigh:size")
  await press("Escape")
  assert(await p.evaluate(()=>page==="list"))
  await p.evaluate(()=>{library=[libraryFixture];selectGame(libraryFixture.id);show()})
  await p.waitForSelector("#grid .gameTile")
  await p.evaluate(()=>remember())
  // A held X edits the selected game. Tapping X still switches layouts.
  await p.evaluate(()=>{window.pad.buttons[2].pressed=true})
  await p.waitForFunction(()=>modal?.studio,null,{timeout:3000})
  await p.evaluate(()=>{window.pad.buttons[2].pressed=false})
  await p.waitForFunction(()=>prev===0)
  await gamepad(13)
  await gamepad(15)
  assert.equal(await p.evaluate(()=>modal.studio.paint),1)
  await gamepad(13)
  await gamepad(15)
  assert(await p.evaluate(()=>modal.studio.finish==="gold"&&!!$("sample").querySelector(".cart.gold")))
  await gamepad(15)
  assert(await p.evaluate(()=>modal.studio.finish==="translucent"&&!!$("cartThumb").querySelector(".cart.translucent")))
  await gamepad(1)
  await p.waitForFunction(()=>!!modal?.returnStudio)
  await gamepad(13)
  await gamepad(0)
  assert(await p.evaluate(()=>!modal&&!selected().paint&&shellFinish(selected())==="standard"&&page==="list"))
  const originalId=await p.evaluate(()=>selected().id)
  await press("c")
  assert.equal(await p.locator("#artZoom").isDisabled(),true)
  await press("Enter")
  await p.locator("#name").fill("Test cartridge")
  await shortcut("#modalHints","confirm")
  assert.equal(await p.evaluate(()=>modal.studio.title),"Test cartridge")
  assert(await p.evaluate(()=>modal.studio.grid&&modal.studio.shared))
  await gamepad(4)
  assert(await p.evaluate(()=>!modal.studio.grid&&!!$("sample").querySelector(".cart")))
  const custom=action=>p.locator('[data-act="custom:'+action+'"]').click({timeout:4000})
  await custom("translucent")
  assert.equal(await p.locator("#paintName").textContent(),"Sapphire blue")
  await p.locator('[data-act="paint:5"]').click()
  assert(await p.evaluate(()=>modal.studio.finish==="translucent"&&shellColor(modal.studio)===shellPaints[5]))
  await custom("gold")
  const image=await p.evaluate(()=>{
   const c=document.createElement("canvas")
   c.width=420;c.height=340
   const ctx=c.getContext("2d")
   ctx.fillStyle="#115566";ctx.fillRect(0,0,c.width,c.height)
   ctx.fillStyle="#FF8811";ctx.fillRect(20,40,120,110)
   return c.toDataURL().split(",")[1]
  })
  await p.setInputFiles("#art",{name:"Sample.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")})
  await p.waitForFunction(()=>$("sample")?.querySelector("img")?.naturalWidth)
  await p.evaluate(()=>{pad.axes[2]=.87})
  await p.waitForFunction(()=>modal.studio.frame?.x<.5,null,{timeout:2500})
  await p.evaluate(()=>{pad.axes[2]=0})
  await p.locator('[data-act="custom:center"]').click()
  await p.locator('[data-act="custom:more"]').click()
  await p.locator('[data-act="custom:move"]').click()
  await p.locator('#dragHint [data-command="right"]').click()
  await shortcut("#modalHints","confirm")
  assert(await p.evaluate(()=>modal.studio.frame.x<.5&&modal.studio.frame.z===1.1))
  const label=await p.locator("#sample .label").boundingBox()
  await p.mouse.move(label.x+30,label.y+30)
  await p.mouse.down()
  await p.mouse.move(label.x+label.width+130,label.y+label.height+70,{steps:5})
  await p.mouse.up()
  assert.deepEqual(await p.evaluate(()=>[modal.studio.frame.x,modal.studio.frame.y]),[0,0])
  // A shared image keeps two independent crops, including the default uncropped view.
  await press("Tab")
  await p.waitForSelector("#sample .face>img")
  assert.equal(await p.locator("#artZoom").inputValue(),"100")
  await press("Equal")
  await press("Equal")
  assert(await p.evaluate(()=>{
   const d=modal.studio
   return d.shared&&d.gridFrame.z===1.2&&d.frame.z===1.1&&
    $("gridThumb").querySelector("img").src===$("cartThumb").querySelector("img").src
  }))
  await shortcut("#modalHints","save")
  await p.waitForFunction(()=>!modal&&!busy)
  await p.reload()
  await p.waitForSelector("#grid .gameTile")
  await p.waitForFunction(()=>$("grid").querySelector("img.framed")?.naturalWidth)
  assert.deepEqual(await p.evaluate(()=>[selected().id,selected().title,selected().paint,selected().frame.z]),[originalId,"Test cartridge",5,1.1])
  await p.locator('[data-act="customize"]').click()
  assert(await p.evaluate(()=>selected().finish==="gold"&&!!$("cartThumb").querySelector(".cart.gold")))
  assert(await p.evaluate(()=>modal.studio.shared&&modal.studio.crop.z===1.2&&
   $("grid").querySelector("img").style.getPropertyValue("--scale")==="1.2"))
  await custom("share")
  assert.equal(await p.locator(".shareArt").getAttribute("aria-pressed"),"false")
  const secondCover=await p.evaluate(()=>document.createElement("canvas").toDataURL().split(",")[1])
  await p.setInputFiles("#art",{name:"Grid.png",mimeType:"image/png",buffer:Buffer.from(secondCover,"base64")})
  await p.waitForFunction(()=>modal.studio.gridArt!==modal.studio.art&&$("sample").querySelector("img")?.naturalWidth)
  await p.locator("#sample .face").hover()
  await p.mouse.wheel(0,-100)
  await p.waitForFunction(()=>modal.studio.gridFrame.z===1.1)
  await custom("more")
  await custom("move")
  await press("ArrowLeft")
  await press("Enter")
  assert(await p.evaluate(()=>modal.studio.gridFrame.x>.5&&modal.studio.frame.x===0))
  await custom("save")
  await p.waitForFunction(()=>!modal&&!busy)
  await p.reload()
  await p.waitForSelector("#grid .gameTile")
  await p.waitForFunction(()=>$("grid").querySelector("img.framed")?.naturalWidth)
  assert(await p.evaluate(()=>{
   const g=selected(),tile=$("grid").querySelector("img")
   return tile.src===g.gridArt&&g.art!==g.gridArt&&g.gridFrame.z===1.2&&g.frame.z===1.1&&g.gridFrame.x>.5&&
    cart(g).includes(g.art)&&gridCrop({frame:g.frame})===g.frame&&gridCrop({frame:g.frame,gridFrame:null})===null
  }))
  await press("c")
  await custom("share")
  await press("Escape")
  assert(await p.evaluate(()=>!modal.studio.shared&&modal.studio.gridArt===selected().gridArt))
  await custom("share")
  await p.locator('[data-act="shareArt:grid"]').click()
  assert(await p.evaluate(()=>modal.studio.shared&&modal.studio.art===selected().gridArt&&
   modal.studio.frame.z===1.1&&modal.studio.gridFrame.z===1.2))
  await custom("center")
  await custom("translucent")
  assert(await p.evaluate(()=>!modal.studio.grid&&!!$("sample").querySelector(".cart.translucent .label img")))
  await custom("save")
  await p.waitForFunction(()=>!modal&&!busy)
  assert(await p.evaluate(()=>!selected().gridArt&&!gridCrop(selected())&&selected().frame.z===1.1))
  await press("c")
  await shortcut("#modalHints","next")
  assert.equal(await p.locator(".targets [aria-pressed=true]").getAttribute("data-act"),"custom:cart")
  await p.locator('[data-act="custom:original"]').click()
  await p.locator('[data-act="custom:save"]').click()
  await p.waitForFunction(()=>!modal&&!busy)
  assert(await p.evaluate(()=>!selected().art&&!selected().frame&&selected().paint===5))
  await p.reload()
  await p.waitForSelector("#grid .gameTile",{timeout:5000})
  assert.equal(await p.evaluate(()=>prefs.layout),"grid")
  await p.emulateMedia({reducedMotion:"no-preference"})
  await press("Enter")
  assert.equal(await p.locator("#sheet h2").textContent(),"Test cartridge")
  assert(await p.evaluate(()=>selected().finish==="translucent"&&!!$("sheet").querySelector(".detailsCart .translucent")))
  assert(await p.evaluate(()=>page==="list"&&!playing&&focusNode.dataset.act==="play-detail"))
  assert(await p.evaluate(()=>{
   const card=getComputedStyle(document.querySelector(".gameDetails"))
   const cartStyle=getComputedStyle(document.querySelector(".detailsCart .cart"))
   return cartStyle.transform==="none"&&cartStyle.rotate==="none"&&
    card.backgroundImage===getComputedStyle($("shell")).backgroundImage&&
    card.color===getComputedStyle($("shell")).color&&card.getPropertyValue("--glow")===systemGlow(selected())
  }))
  await press("Escape")
  assert(await p.evaluate(()=>page==="list"&&!modal&&focusNode.dataset.act.startsWith("pick:")))
  await gamepad(0)
  assert(await p.evaluate(()=>modal?.gameDetails===selected()&&!playing))
  await p.evaluate(()=>{window.originalGrid=$("grid")})
  // The cartridge waits above the slot. Backing out leaves the library untouched.
  const ready=()=>p.waitForSelector("#insertion.ready",{timeout:5000})
  const cartBox=()=>p.evaluate(()=>{const r=document.querySelector("#insertion .insertCart").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,h:r.height}})
  await gamepad(0)
  await ready()
  assert(await p.evaluate(()=>busy&&!playing&&page==="list"&&document.querySelector(".insertPrompt kbd").textContent==="A"))
  await gamepad(1)
  await p.waitForFunction(()=>!insertion&&!busy&&!$("insertion"))
  assert(await p.evaluate(()=>!current&&page==="list"&&$("grid")===originalGrid))
  // Dragging only moves on the vertical axis and springs back when released early.
  await p.evaluate(()=>{void launch(selected())})
  await ready()
  const start=await cartBox()
  assert(Math.abs(start.x-683)<2)
  await p.mouse.move(start.x,start.y);await p.mouse.down()
  await p.mouse.move(start.x+260,start.y+45,{steps:6})
  const pulled=await cartBox()
  assert(Math.abs(pulled.x-start.x)<2&&pulled.y-start.y>25&&pulled.y-start.y<65)
  await p.mouse.up()
  await p.waitForTimeout(450)
  assert(await p.evaluate(()=>!!insertion&&!playing))
  assert(Math.abs((await cartBox()).y-start.y)<14)
  // Going back during the preview pauses on the hologram without opening the game.
  await p.evaluate(()=>{insertion.clip()})
  await p.waitForFunction(()=>preview&&playing&&current.frame>2,null,{timeout:5000,polling:"raf"})
  await press("Escape")
  await p.waitForFunction(()=>!busy&&!preview)
  assert(await p.evaluate(()=>!playing&&!!current&&page==="home"&&$("game").hidden&&!$("insertion")&&!!$("hologram")&&!$("shell").classList.contains("launching")))
  await p.evaluate(async()=>{
   const g=current.g
   release();await batch([[stateKey(g,0),null]]);delete g.slots[0]
   show("list");void launch(g)
  })
  await ready()
  // The scene hands over to the pause screen without moving its title or cartridge.
  // Watch from inside the page: this lasts half a second, so a slow test machine could miss it.
  const handOver=p.evaluate(async()=>{
   const near=(a,b)=>["left","top","width","height"].every(k=>Math.abs(a[k]-b[k])<1.5),box=n=>n.getBoundingClientRect()
   const moving=()=>preview&&playing&&$("insertion")?.querySelector(".insertBackdrop").getAnimations()[0]
   while(!moving())await new Promise(requestAnimationFrame)
   for(const a of $("insertion").getAnimations({subtree:true})){a.pause();a.currentTime=519.9}
   const same=[[".insertTitle h1","#title h1"],[".insertTitle .line","#title .line"],[".insertCart .cart","#dock .cart"]]
    .map(([a,b])=>[a,box($("insertion").querySelector(a)),box(document.querySelector(b))])
   for(const [name,a,b] of same)if(!near(a,b))console.error(name,JSON.stringify([a,b]))
   for(const a of $("insertion").getAnimations({subtree:true}))a.play()
   return same.every(([,a,b])=>near(a,b))
  })
  handOver.catch(()=>{})
  await p.mouse.move(start.x,start.y);await p.mouse.down()
  await p.mouse.move(start.x,760,{steps:14});await p.mouse.up()
  // The game runs live in the menu's hologram, then opens up to the display.
  await p.waitForFunction(()=>preview&&playing&&current.frame>4&&$("game").hidden&&!$("depth").hidden&&!!$("hologram"),null,{timeout:5000,polling:"raf"})
  assert(await handOver)
  await p.waitForFunction(()=>flight?.projected&&flight.enter,null,{timeout:5000,polling:"raf"})
  await p.waitForFunction(()=>playing&&!busy&&!preview,null,{timeout:5000})
  await p.waitForFunction(()=>playing&&current.frame>4,null,{timeout:5000})
  assert(await p.evaluate(()=>page==="home"&&!$("insertion")&&!$("shell").classList.contains("launching")))
  // A cartridge dragged from the shelf into the slot clips in there, without the insertion scene.
  await p.evaluate(()=>{home()})
  await p.waitForFunction(()=>!flight&&!busy)
  const hero=await p.evaluate(async()=>{
   release();show("home")
   window.scenes=0;const scene=openInsertion;openInsertion=(...args)=>{scenes++;return scene(...args)}
   await new Promise(ok=>setTimeout(ok,500))
   const r=$("heroCart").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}
  })
  const drop=async far=>{
   await p.mouse.move(hero.x,hero.y);await p.mouse.down()
   await p.mouse.move(hero.x,hero.y+far,{steps:10});await p.mouse.up()
  }
  await drop(25)
  assert(await p.evaluate(()=>!busy&&!current&&!$("heroCart").style.translate))
  await drop(240)
  await p.waitForFunction(()=>preview&&playing&&!$("depth").hidden,null,{timeout:5000,polling:"raf"})
  await p.waitForFunction(()=>playing&&!busy&&!preview&&current.frame>4,null,{timeout:5000})
  assert.equal(await p.evaluate(()=>scenes),0)
  // Protect the displayed image, including while resizing a live session.
  const checkHud=async(width,height,layout)=>{
   await p.setViewportSize({width,height})
   await p.waitForFunction(mode=>{
    const hud=$("playHud")
    if(mode==="hidden")return hud.hidden
    return !hud.hidden&&hud.classList.contains("bottom")===(mode==="bottom")
   },layout)
   assert(await p.evaluate(()=>{
    const image=$("pixels").getBoundingClientRect()
    return [...document.querySelectorAll(".playSide,#gameFeedback,.playAction,.caption,#playHud kbd")].every(el=>{
     const r=el.getBoundingClientRect(),css=getComputedStyle(el)
     if(!r.width||!r.height)return true
     return (r.right<=image.left||r.left>=image.right||r.top>=image.bottom)&&
      css.color==="rgb(255, 255, 255)"&&css.backgroundColor==="rgba(0, 0, 0, 0)"&&
      css.boxShadow==="none"&&css.textShadow==="none"
    })
   }))
  }
  await checkHud(1152,768,"hidden")
  await checkHud(1024,768,"bottom")
  await checkHud(1366,768,"sides")
  // With the full console in view the projected LCD leaves more room than at maximum zoom.
  await p.evaluate(()=>{
   const project=playHud.project
   window.frontFacing=true
   playHud.project=(model,camera)=>{
    const r=model.root.rotation
    window.frontFacing&&=r.x===0&&r.y===0&&r.z===0&&camera.rotation.y===0
    const corner=model.root.position.clone().set(model.sw/2,model.sh/2-model.sy,1).project(camera)
    window.lcdExtent=Math.max(corner.x,corner.y)
    project(model,camera)
   }
  })
  // The buttons fade when the mouse rests. Point at one first, as a player does.
  const clickLens=async()=>{
   const r=await p.locator("#lens").boundingBox()
   for(let i=0;i<20;i++){
    await p.mouse.move(r.x+r.width/2+i%2,r.y+r.height/2)
    if(await p.evaluate(()=>$("lens").matches(":hover")))break
   }
   await p.locator("#lens").click()
  }
  await p.mouse.move(80,650)
  await shortcut("#playHud","view")
  await p.waitForFunction(()=>prefs.consoleMode&&!$("lens").hidden)
  const space=await p.evaluate(()=>parseFloat($("playHud").style.getPropertyValue("--space")))
  await p.mouse.move(600,340);await p.mouse.down()
  await p.mouse.move(850,450,{steps:5});await p.mouse.up()
  assert(await p.evaluate(()=>frontFacing&&prefs.cameraZoom===0&&!$("scale3d")))
  await clickLens()
  await p.waitForFunction(()=>prefs.cameraZoom===.75&&Math.abs(lcdExtent-.75)<.00001)
  assert.equal(await p.locator("#lens").getAttribute("aria-label"),"Console screen")
  await clickLens()
  await p.waitForFunction(()=>prefs.cameraZoom===1&&parseFloat($("playHud").style.getPropertyValue("--space"))<=(innerWidth-innerHeight*1.5)/2)
  assert(await p.evaluate(before=>{
   const lcdWidth=innerHeight*1.5
   const gap=(innerWidth-lcdWidth)/2
   return before>gap&&$("optics").getBoundingClientRect().left>=innerWidth-gap&&
    $("return").getBoundingClientRect().right<=gap&&$("lens").getAttribute("aria-label")===msg("Console entière")
  },space))
  await clickLens()
  assert.equal(await p.evaluate(()=>prefs.cameraZoom),0)
  await p.mouse.move(680,380)
  await p.mouse.wheel(0,-1)
  await p.waitForFunction(()=>prefs.cameraZoom===.75)
  await p.keyboard.press("NumpadAdd")
  assert.equal(await p.evaluate(()=>prefs.cameraZoom),1)
  await p.keyboard.press("Minus")
  assert.equal(await p.evaluate(()=>prefs.cameraZoom),.75)
  await p.keyboard.press("Digit0")
  assert(await p.evaluate(()=>frontFacing&&prefs.cameraZoom===0))
  await p.mouse.click(680,380,{button:"middle"})
  await p.waitForFunction(()=>!prefs.consoleMode)
  // The controller's view button walks through every view. The right stick zooms too.
  const views=[]
  for(let i=0;i<4;i++){
   await gamepad(2)
   views.push(await p.evaluate(()=>prefs.consoleMode?prefs.cameraZoom:"game"))
  }
  assert.deepEqual(views,[0,.75,1,"game"])
  await gamepad(2)
  for(const [y,zoom] of [[-.9,.75],[.9,0]]){
   await p.evaluate(y=>pad.axes[3]=y,y)
   await p.waitForFunction(zoom=>prefs.cameraZoom===zoom,zoom,{timeout:3000})
   await p.evaluate(()=>pad.axes[3]=0)
   await p.waitForTimeout(60)
  }
  // The pause hologram shows the console as well: its purple body beside the screen.
  const purple=()=>p.evaluate(()=>{
   const c=document.createElement("canvas");c.width=96;c.height=54
   const x=c.getContext("2d");x.drawImage($("projection"),0,0,96,54)
   const [r,g,b]=x.getImageData(24,20,1,1).data
   return b>g+25&&b>r+12
  })
  await gamepad(3)
  await p.waitForFunction(()=>!playing&&!flight)
  assert(await purple())
  await p.evaluate(()=>{prefs.consoleMode=false;show("home")})
  assert(!await purple())
  await p.evaluate(()=>launch(current.g))
  await p.waitForFunction(()=>playing&&!busy)
  // The background stays aligned to the game, including during rapid reversals.
  const source=await p.locator("#pixels").boundingBox()
  // A paused game remains physically docked, including while browsing other tabs.
  await shortcut("#playHud","home")
  await p.waitForFunction(()=>!playing&&!flight)
  const frame=await p.evaluate(()=>current.frame)
  const preview=await p.locator("#projection").boundingBox()
  assert.deepEqual([preview.x,preview.y,preview.width,preview.height],[0,0,1366,768])
  assert(source.width<preview.width)
  // The curved sides keep moving while the frozen game itself stays intact.
  const lensFrame=()=>p.evaluate(()=>$("projection").toDataURL())
  const wave=await lensFrame();await p.waitForTimeout(260)
  assert.notEqual(await lensFrame(),wave)
  assert.deepEqual(await p.evaluate(()=>[$("dock").hidden,!!$("heroCart"),$("projection").width,$("projection").height]),[false,false,960,540])
  // A paused game owns Home, even when other cartridges are available.
  await p.evaluate(()=>{
   window.activeSession=current
   library.push(...Array.from({length:5},(_,i)=>({
    id:String(i+1).padStart(64,"0"),title:"Neighbor "+i,system:"gb",slots:{},added:i
   })))
   show("home")
  })
  const pinned=async()=>assert(await p.evaluate(()=>page==="home"&&current===activeSession&&
   !playing&&!!$("hologram")&&!$("depth").hidden&&!$("dock").hidden&&selected()===current.g&&
   !document.querySelector('.neighbor,.step,[data-rack],#grid,#shelfBar [data-act="search"],#shelfBar [data-act="collections"]')&&
   $("shelfBar").firstElementChild.dataset.act==="layout:grid"&&
   $("title").querySelector("h1").textContent===current.g.title))
  await pinned()
  const resumeButton=p.locator('#hints [data-command="resume"]')
  const checkResume=async()=>{
   assert(await resumeButton.isVisible())
   assert.equal(await resumeButton.locator("b").textContent(),await p.evaluate(()=>activeSession.g.title))
   const box=await resumeButton.boundingBox()
   const dock=await p.locator("#dock").boundingBox()
   assert(Math.abs(box.x+box.width/2-dock.x-dock.width/2)<1&&box.y+box.height<dock.y)
   assert(await resumeButton.evaluate(b=>b.getBoundingClientRect().top>=$("stage").getBoundingClientRect().bottom))
  }
  assert(await resumeButton.isHidden())
  assert.equal(await p.locator('[data-act="eject"]').count(),1)
  const resumeBox=await p.locator("#receiver").boundingBox()
  const ejectBox=await p.locator('#sessionActions [data-act="eject"]').boundingBox()
  assert(ejectBox.x>resumeBox.x+resumeBox.width&&Math.abs(ejectBox.y-resumeBox.y)<1&&
   Math.abs(ejectBox.height-resumeBox.height)<1)
  await press("ArrowRight")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"saves")
  await press("ArrowRight")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"eject")
  await press("ArrowLeft");await press("ArrowLeft")
  assert(await p.evaluate(()=>focusNode===$("receiver")))
  await press("PageDown")
  await gamepad(15);await gamepad(15);await gamepad(0)
  assert(await p.evaluate(()=>modal?.eject&&!modal.quit))
  await gamepad(1)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"eject")
  await gamepad(14);await gamepad(14);await gamepad(6)
  await p.locator("#hologram").hover()
  await p.mouse.wheel(0,200)
  await p.evaluate(()=>{act("go:1");act("filter:gb")})
  await pinned()
  await p.locator('[data-act="layout:grid"]').click()
  assert.equal(await p.locator("#grid .gameTile").count(),6)
  await press("ArrowRight")
  assert(await p.evaluate(()=>selected()!==current.g))
  await checkResume()
  await gamepad(2)
  await pinned()
  await press("l")
  await press("PageDown")
  assert.equal(await p.locator("#grid .gameTile").count(),5)
  await p.locator('[data-act="layout:home"]').click()
  await pinned()
  assert.equal(await p.evaluate(()=>prefs.layout),"grid")
  await p.evaluate(()=>{library=[current.g];prefs.filter="all";show("home")})
  for(const tab of ["systems","settings"]){
   await p.locator('[data-act="tab:'+tab+'"]').click()
   await checkResume()
  }
  assert(await settingsFit())
  await p.locator('.settings [data-act="controls"]').click()
  assert(await p.evaluate(()=>modal.guide&&$("sheet").scrollHeight<=$("sheet").clientHeight+1))
  await gamepad(1)
  assert(await p.evaluate(()=>focusNode===document.querySelector('.settings [data-act="controls"]')))
  await gamepad(15)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"about")
  await press("ArrowLeft")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"controls")
  await press("ArrowDown")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"opt:animation")
  assert(await p.locator("#dock").isVisible())
  assert(await p.locator("#depth").isHidden())
  await shortcut("#hints","back")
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
  await p.locator('[data-act="tab:systems"]').click()
  await resumeButton.locator("b").click()
  await p.waitForFunction(()=>playing&&!busy&&current===activeSession)
  await p.evaluate(()=>home())
  await p.locator("#dock").click()
  await p.waitForFunction(()=>playing&&!busy)
  await p.evaluate(()=>{sounds.length=0;return checkpoint(1)})
  assert.deepEqual(await p.evaluate(()=>sounds),[])
  await p.evaluate(()=>desktop.dispatchEvent(new MessageEvent("message",{data:"closing"})))
  await p.waitForFunction(()=>modal?.eject)
  assert.deepEqual(await p.evaluate(()=>[playing,focusNode.dataset.act,messages.includes("closed")]),[false,"eject-confirm",false])
  await p.keyboard.press("Escape")
  await p.waitForFunction(()=>!modal)
  assert(await p.evaluate(()=>current&&!$("dock").hidden))
  await press("ArrowRight");await press("ArrowRight")
  await p.waitForFunction(()=>focusNode?.dataset.act==="eject")
  await shortcut("#hints","confirm")
  await p.waitForFunction(()=>modal?.eject)
  await p.evaluate(()=>{window.failSave=true;act("eject-confirm")})
  await p.waitForFunction(()=>!busy&&modal?.eject&&$("sheet").textContent.includes("Couldn’t save"))
  assert(await p.evaluate(()=>current&&!$("dock").hidden&&!messages.includes("closed")))
  await p.emulateMedia({reducedMotion:"no-preference"})
  await p.evaluate(()=>{window.failSave=false;act("eject-confirm");act("eject-confirm")})
  // Ejecting unloads only the running game. The grid and saved state survive.
  await p.waitForFunction(()=>!busy&&!current)
  assert(await p.evaluate(()=>!playing&&!modal&&!flight&&!$("shutdown")&&!$("shell").inert&&
   !$("shell").hidden&&$("dock").hidden&&!$("dock").childElementCount&&$("game").hidden&&
   !document.querySelector('#hints [data-command="resume"]')&&
   $("depth").hidden&&!$("hologram")&&!messages.includes("closed")&&page==="list"&&
   focusNode?.classList.contains("gameTile")&&!!selected().slots[0]))
  await p.locator('[data-act="layout:rack"]').click()
  await press("Enter")
  await ready()
  await press("Enter")
  await p.waitForFunction(()=>playing&&!busy&&current.frame>2)
  await p.emulateMedia({reducedMotion:"reduce"})
  await press("p")
  await press("l");await press("l")
  assert(await p.evaluate(()=>prefs.layout==="rack"&&!!$("hologram")))
  await p.locator('[data-act="tab:settings"]').click()
  await p.locator('[data-act="eject"]').click()
  await p.locator('[data-act="eject-confirm"]').click()
  await p.waitForFunction(()=>!busy&&!current&&page==="home")
  assert(await p.evaluate(()=>!!$("heroCart")&&!$("shell").inert&&!messages.includes("closed")))
  await p.locator('[data-act="layout:grid"]').click()
  await press("Enter")
  await press("Enter")
  await p.waitForFunction(()=>playing&&!busy)
  await p.emulateMedia({reducedMotion:"no-preference"})
  await p.evaluate(()=>desktop.dispatchEvent(new MessageEvent("message",{data:"closing"})))
  await p.waitForFunction(()=>modal?.quit)
  // The screen closes in half a second. Watch it from inside the page, so that a slow
  // machine cannot look too late.
  const closing=p.evaluate(()=>new Promise(done=>new MutationObserver((_,watch)=>{
   if(!$("shutdown"))return
   watch.disconnect()
   done($("shutdown").getAnimations({subtree:true}).length===3&&
    !$("dock").hidden&&!$("dock").querySelector(".cart").getAnimations().length&&!messages.includes("closed"))
  }).observe(document.body,{childList:true})))
  await p.locator('[data-act="eject-confirm"]').click()
  assert(await closing)
  await p.waitForFunction(()=>messages.includes("closed"),null,{timeout:5000})
  assert.deepEqual(await p.evaluate(()=>[!!current,$("dock").hidden,messages.filter(s=>s==="closed").length]),[false,true,1])
  const files=await p.evaluate(()=>messages.filter(x=>x.startsWith("save|")).map(x=>x.split("|")[1]))
  assert(files.some(f=>f.endsWith("-1.ses"))&&files.some(f=>f.endsWith("-0.ses")))
  assert(files.every(f=>/^[a-f0-9]{64}(-[0-3]\.ses|\.sav)$/.test(f)))
  await p.reload()
  await p.waitForSelector("#grid .gameTile")
  assert.equal(await p.evaluate(()=>prefs.uiVolume),1)
  assert.deepEqual(await p.evaluate(()=>Object.keys(selected().slots)),["0","1"])
  await p.evaluate(()=>{const started=launch(selected());insertion.clip();return started})
  assert(await p.evaluate(()=>playing&&!$("insertion")))
  await p.keyboard.press("F11")
  await p.waitForFunction(()=>messages.includes("fullscreen"))
  // A deliberate grid selection can launch a different game, then ejection restores the rack.
  await p.emulateMedia({reducedMotion:"reduce"})
  await p.waitForFunction(()=>playing&&!busy)
  await p.evaluate(()=>{home();prefs.layout="rack";prefs.online=false})
  const second=Buffer.from(file)
  second[400]=1
  await p.setInputFiles("#files",{name:"Second.gba",buffer:second,mimeType:"application/octet-stream"})
  await p.waitForFunction(()=>!busy&&library.length===2&&!!$("hologram"))
  await press("l")
  await p.locator('.gameTile[title="Second"]').click()
  assert.equal(await p.locator("#sheet h2").textContent(),"Second")
  assert(await p.evaluate(()=>!playing&&current.g.title!=="Second"&&modal.gameDetails.title==="Second"))
  // Saves open from the game itself and lead back to its details.
  await p.locator('[data-act="saves"]').last().click()
  assert(await p.evaluate(()=>page==="saves"&&selected().title==="Second"&&!modal&&focusNode.matches(".saveHero")&&
   document.querySelectorAll(".saveSlot.empty").length===3&&$("tabs").querySelector(".on").dataset.act==="tab:home"&&tabs.length===3))
  await p.locator('[data-act="slot:1"]').click()
  assert(await p.evaluate(()=>!modal&&!selected().slots[1]))
  await press("Escape")
  assert(await p.evaluate(()=>page==="list"&&modal?.gameDetails?.title==="Second"))
  await p.locator('[data-act="play-detail"]').click()
  await p.waitForFunction(()=>playing&&!busy&&current.g.title==="Second")
  assert(await p.evaluate(()=>page==="list"&&!$("insertion")))
  await press("p")
  assert.equal(await p.locator(".neighbor,.step").count(),0)
  // Fill, inspect and delete a slot with the controller, then return to the paused game.
  await gamepad(15);await gamepad(0)
  assert(await p.evaluate(()=>page==="saves"&&!document.querySelector('#hints [data-command="resume"]')))
  await gamepad(15);await gamepad(13)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"slot:3")
  await gamepad(0)
  await p.waitForFunction(()=>!!selected().slots[3]&&focusNode?.dataset.act==="slot:3"&&!focusNode.matches(".empty"))
  await gamepad(0)
  assert(await p.evaluate(()=>modal&&!!$("sheet").querySelector(".pointPreview")&&focusNode.dataset.act==="load:3"))
  await p.locator('[data-act="delete:3"]').click()
  await p.locator('[data-act="yes"]').click()
  await p.waitForFunction(()=>!selected().slots[3]&&focusNode?.matches(".saveSlot.empty")&&focusNode.dataset.act==="slot:3")
  await gamepad(13)
  assert(await p.evaluate(()=>!!focusNode.closest(".saveTools")))
  await gamepad(12)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"slot:3")
  await gamepad(14);await gamepad(12)
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"slot:0")
  await gamepad(1)
  assert(await p.evaluate(()=>page==="home"&&!!$("hologram")))
  await p.locator('[data-act="eject"]').click()
  await press("ArrowDown")
  assert.equal(await p.evaluate(()=>focusNode.dataset.act),"keep")
  await press("Enter")
  await p.waitForFunction(()=>playing&&!busy&&!modal&&current.g.title==="Second")
  await press("p")
  await p.locator('[data-act="eject"]').click()
  await p.locator('[data-act="eject-confirm"]').click()
  await p.waitForFunction(()=>!busy&&!current&&!!$("heroCart"))
  assert.equal(await p.locator(".neighbor").count(),1)
  await press("ArrowRight")
  assert.equal(await p.evaluate(()=>selected().id),originalId)
  await require('./controls.cjs')(p,press,gamepad)
  assert.deepEqual(errors,[])
  console.log("OK · Cartridge editing, color, artwork, cropping, persistence, grid, cartridge rack, gamepad, console filters, cursors, direct play, eject, cancel, failed write and retry, startup, Windows fullscreen request, menu audio, mute, empty library, navigation, GBA, disk save messages, restart and resume")
 }finally{await b.close()}
})().catch(err=>{console.error(err.stack?.slice(0,600));process.exitCode=1})
