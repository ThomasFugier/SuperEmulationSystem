// Runs in the disposable browser test profile. The synthetic N64 program polls
// controller 1 via SI and copies its PIF response to RAM. No game files involved.
const assert=require("node:assert/strict")
module.exports=async function testProfiles(p,press,gamepad){
 const click=name=>p.locator('[data-act="bind:'+name+'"]').click({timeout:4000})
 await p.locator("#device").click()
 await click("n64")
 await p.evaluate(()=>pad.buttons[9].pressed=true)
 await p.waitForSelector('[data-act="bind:input8"].padDown',{timeout:3000})
 await p.evaluate(()=>pad.buttons[9].pressed=false)
 await p.waitForFunction(()=>prev===0)
 assert(await p.evaluate(()=>profiles.padName("n64",8)==="Menu"&&profiles.key("n64","Enter")===8))
 await click("input8")
 await press("Escape")
 assert(await p.evaluate(()=>modal.mapping.s==="n64"&&!prefs.inputProfiles))
 await click("input8")
 await p.evaluate(()=>pad.buttons[8].pressed=true)
 await p.waitForFunction(()=>!!modal?.applyBinding,null,{timeout:3500})
 await p.evaluate(()=>pad.buttons[8].pressed=false)
 await gamepad(0)
 assert(await p.evaluate(()=>profiles.padName("n64",8)==="View"&&profiles.padName("n64",4)==="Menu"))
 await click("input8")
 await press("u")
 assert(await p.evaluate(()=>profiles.key("n64","KeyU")===8&&profiles.key("n64","Enter")===0))
 await click("slot2")
 await click("input8")
 await press("m")
 assert(await p.evaluate(()=>profiles.key("n64","KeyM")===8))
 await click("reset")
 await p.locator('[data-act="bindApply"]').click()
 assert(await p.evaluate(()=>profiles.key("n64","Space")===8&&profiles.padName("n64",8)==="Menu"))
 for(const system of ["gb","gbc","gba"]){
  await click(system)
  assert(await p.evaluate(s=>profiles.key(s,"Enter")===1&&profiles.padName(s,8)==="Menu"&&profiles.key(s,"Space")===8,system))
 }
 await click("n64")
 await click("slot1")
 await p.evaluate(()=>remember())
 await p.reload()
 await p.waitForSelector("#heroCart",{timeout:6000})
 assert(await p.evaluate(()=>profiles.key("n64","KeyU")===8&&profiles.padName("n64",8)==="View"))
 await p.evaluate(async()=>{
  prefs.animation=false;prefs.consoleMode=false;prefs.online=false
  const rom=new Uint8Array(1024*1024)
  rom.set([0x80,0x37,0x12,0x40,0,0,0,15,0x80,0,4,0]);rom[62]=69
  const code=[
   0x3c08a000,0x35081000, // t0=a0001000
   0x3c09a480,0x340a1000,0x3c0b1fc0,0x356b07c0, // SI, address, PIF
   0x3c0c53ef,0x358c7621,0xad0c0080, // marker
   0x3c0c0104,0x358c01ff,0xad0c0000,0x3c0cffff,0x358cfffe,0xad0c0004,0x340c0001,0xad0c003c,
   0xad2a0000,0xad2b0010, // write pif
   0x340d1fff,0x25adffff,0x15a0fffe,0,
   0xad2a0000,0xad2b0004, // read
   0x340d1fff,0x25adffff,0x15a0fffe,0,
   0x8d0c0000,0x8d0d0004,0xad0c0084,0xad0d0088,
   0x1000ffe7,0
  ]
  code.forEach((v,i)=>new DataView(rom.buffer).setUint32(64+i*4,v))

  const game=await readROM(new File([rom],"Input test.z64"))
  await launch(game)
  const core=current.core,frame=core.frame.bind(core)
  for(let i=0;i<4;i++)frame(0,true)
  const offset=core.m.HEAPU32.indexOf(0x53ef7621)
  if(offset<0)throw Error("N64 test program did not start")
  window.responses=[]
  core.frame=(k,q)=>{
   frame(k,q)
   const ram=core.m.HEAPU32
   responses.push([k,ram[offset+1]&255,ram[offset+2]>>>24])
  }
 })
 async function check(action,first,second=0){
  await p.waitForFunction(()=>responses.length>5&&responses.slice(-2).every(r=>!(r[0]|r[1]|r[2])),null,{timeout:5000})
  await p.evaluate(()=>responses.length=0)
  await action()
  await p.waitForFunction(([a,b])=>responses.some(r=>r[1]===a&&r[2]===b),[first,second],{timeout:3500})
  if(first===16){
   await p.waitForFunction(()=>responses.filter(r=>r[0]&8).length>=4,null,{timeout:3500})
   assert(await p.evaluate(()=>responses.every(r=>!(r[1]&128))))
  }
 }
 await check(()=>gamepad(8,8),16)
 await check(()=>press("u"),16)
 await press("Escape")
 await p.waitForFunction(()=>!playing&&!busy)
 await p.locator("#device").click()
 await click("slot0")
 await press("Escape")
 await p.evaluate(()=>launch(current.g))
 await check(()=>gamepad(9),16)
 await check(()=>press("Enter"),16)
 await check(()=>press("Space"),16)
 await check(()=>gamepad(0),128)
 await check(()=>gamepad(6),32)
 await check(()=>gamepad(12,1<<20),8)
 await check(()=>press("i"),0,8)
 await check(async()=>{
  await p.evaluate(()=>pad.axes[2]=.9)
  await p.waitForFunction(()=>responses.some(r=>r[2]===1))
  await p.evaluate(()=>pad.axes[2]=0)
 },0,1)
 await p.evaluate(()=>{playing=false;release()})
 console.log("OK · Xbox and keyboard profiles, swap, reset, persistence, real N64 PIF input")
}
