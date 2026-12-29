// Explicit allowlist for a fresh release. The test executable runs elsewhere.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
const folder=path.resolve(process.argv[2])
const expected=[
 "Super Emulation System.exe","Saves/README.txt","README.md",
 ...["Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"].map(s=>"System/"+s),
 ...["WebView2-LICENSE","WebView2-NOTICE","binjgb","mGBA","N64Wasm","ParaLLEl-N64","PressStart2P","Three","Sources"].map(s=>"System/Licenses/"+s+".txt")
]
function list(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.name!==".git").flatMap(e=>{
  const file=path.join(dir,e.name)
  assert(!e.isSymbolicLink())
  if(e.isDirectory())return list(file)
  assert(e.isFile()&&fs.statSync(file).size>0)
  return [path.relative(folder,file).split(path.sep).join("/")]
 })
}
assert.deepEqual(list(folder).sort(),expected.sort())
const guide=fs.readFileSync(path.join(__dirname,"../windows/Product.md"))
assert(fs.readFileSync(path.join(folder,"README.md")).equals(guide),"Unexpected product guide")
const exe=fs.readFileSync(path.join(folder,expected.find(n=>n.endsWith(".exe"))))
const html=Buffer.from(require("../pico/build.cjs"))
assert.equal(exe.toString("ascii",0,2),"MZ")
assert(exe.includes(html)&&exe.length-html.length<150000)
assert(!exe.includes(Buffer.from("RunTests")))
require("../tools/check-assets.cjs")(html)
assert.equal(html.toString().match(/const classic64=/g)?.length,1)
console.log("Verified Windows build and "+expected.length+" files in distribution")
