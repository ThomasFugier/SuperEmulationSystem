const fs=require("fs"),path=require("path")
const read=f=>fs.readFileSync(path.resolve(__dirname,f))
const str=f=>read(f).toString()
const b64=f=>read(f).toString("base64")
const translations=Object.fromEntries(["en","es","it","de","ja"].map(code=>[code,JSON.parse(str("locales/"+code+".json"))]))
for(const [code,dict] of Object.entries(translations)){
 for(const key of Object.keys(translations.en)){
  const markers=s=>(s.match(/\{[nm]\}/g)||[]).sort().join()
  if(!dict[key]||markers(dict[key])!==markers(key))throw Error(code+" · "+key)
 }
}
const version=str("../windows/app.manifest").match(/<assemblyIdentity [^>]*version="(\d+\.\d+\.\d+)\.0"/)[1]
const consoleImages=Object.fromEntries(["gb","gbc","gba","n64"].map(system=>[
 system,"data:image/webp;base64,"+b64("assets/consoles/"+system+".webp")
]))
const parts=[
"const consoleImages="+JSON.stringify(consoleImages),
"const appVersion="+JSON.stringify(version),
"const translations="+JSON.stringify(translations),
"/* Three.js r180 https://github.com/mrdoob/three.js\n"+str("../lib/THREE-LICENSE.txt")+"*/",str("../lib/pico-three.js"),
"/* binjgb https://github.com/binji/binjgb\n"+str("../lib/LICENSE.txt")+
"\nmGBA https://github.com/mgba-emu/mgba · WASM https://github.com/wasm-gaming/mGBA-wasm v0.3.1\n"+str("../lib/mgba/LICENSE.txt")+
"\nNo-Intro https://github.com/libretro/libretro-database · extracted CRC & title data under CC BY-SA 4.0\nhttps://creativecommons.org/licenses/by-sa/4.0/ · https://github.com/libretro-thumbnails */",
str("../lib/binjgb.js"),str("../lib/mgba/mgba.js"),
"const classic64='"+b64("../lib/binjgb.wasm")+"',advance64='"+b64("../lib/mgba/mgba.wasm")+"',catalog="+str("../lib/boxarts.json"),
"/* N64Wasm https://github.com/nbarkhina/N64Wasm/tree/bfac222f8a27287022844b47000328531834e9c1 (dist JS/WASM, assets without fonts)\n"+str("../lib/n64/LICENSE.txt")+"\nParaLLEl N64 / Mupen64Plus · source in the same repository under code/\n"+str("../lib/n64/COPYING")+"\n"+str("../lib/n64/OFL.txt")+"*/",
"const n64Loader="+JSON.stringify(str("../lib/n64/n64wasm.js"))+",n64Binary='"+b64("../lib/n64/n64wasm.wasm")+"',n64Font='"+b64("../lib/n64/PressStart2P.ttf")+"',n64Assets='"+b64("../lib/n64/shaders.zip")+"'",
...["stream","../web/engine","gba","n64","icons","storage","desktop","locale","handheld","hud","view","profiles","play","ui-audio","rumble","startup","projection","menu","library","insert","saves","space","workshop","motion","eject","app"].map(n=>str(n+".js"))]
const mark=str("ses.svg").trim()
const icon='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 128 128"><rect width="128" height="128" rx="31" fill="#ec3843"/><g color="white">'+mark.replace('viewBox=', 'x="8" y="41" width="112" height="46" viewBox=')+'</g></svg>'
const favicon="data:image/svg+xml;base64,"+Buffer.from(icon).toString("base64")
const html=str("index.html").replace("<!--MARK-->",()=>mark).replace("<!--STARTUP-->",()=>mark.replace(' id="ses-letter"','')).replace("/*ICON*/",()=>favicon).replace("/*CSS*/",()=>str("style.css")+"\n"+str("profiles.css")+"\n"+str("hud.css")+"\n"+str("projection.css")+"\n"+str("startup.css")+"\n"+str("eject.css")+"\n"+str("saves.css")+"\n"+str("space.css")+"\n"+str("insert.css")+"\n"+str("library.css")+"\n"+str("workshop.css")+"\n"+str("motion.css")).replace("/*JS*/",()=>parts.join("\n;\n").replace(/<\/script/gi,"<\\/script"))
module.exports=html
if(require.main===module){
 const [mode,target]=process.argv.slice(2)
 if(mode==="--icon")require("./icon.cjs")(target,favicon,path.resolve(__dirname,"../SES.ico")).catch(e=>{console.error(e);process.exitCode=1})
 else if(mode==="--embed"&&target&&path.extname(target)===".tmp")fs.writeFileSync(target,html)
 else throw Error("Build the Windows application with tools/build.ps1")
}
