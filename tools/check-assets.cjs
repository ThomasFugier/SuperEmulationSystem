// Refuse any additional binary payload embedded in the compiled application.
const fs=require("node:fs"),assert=require("node:assert/strict")
module.exports=html=>{
 const engines=["binjgb.wasm","mgba/mgba.wasm","n64/n64wasm.wasm","n64/PressStart2P.ttf","n64/shaders.zip"]
 const consoles=["gb","gbc","gba","n64"].map(system=>"pico/assets/consoles/"+system+".webp")
 const paths=[...engines.map(file=>"lib/"+file),...consoles]
 const allowed=new Set(paths.map(file=>fs.readFileSync(file).toString("base64")))
 for(const m of html.toString().matchAll(/[a-zA-Z0-9+/]{1024,}={0,2}/g)){
  assert(allowed.delete(m[0]),"Unexpected embedded binary")
 }
 assert.equal(allowed.size,0,"Missing embedded assets")
}
