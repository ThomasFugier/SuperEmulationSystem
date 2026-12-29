// Make a local lookup table. Only published box-art names ever go online.
const fs=require("fs"),path=require("path"),dir=process.argv[2]
const out={}
for(const tag of ["Game_Boy","Game_Boy_Color","Game_Boy_Advance","Nintendo_64"]){
 const read=ext=>fs.readFileSync(path.join(dir,tag+"."+ext),"utf8")
 const soft=s=>s.replace(/\s*\((?:GBC|CGB|SGB|GB Compatible|GB Enhanced|Rev |En,|Fr,|De,)[^)]*\)/gi,"").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g,"")
 let arts=new Map()
 for(const {path:p} of JSON.parse(read("json")).tree){
  if(p.startsWith("Named_Boxarts/")&&p.endsWith(".png")){
   const n=p.slice(14,-4)
   arts.set(n,n);arts.set(soft(n),n)
  }
 }
 let count=0,total=0
 for(const m of read("dat").matchAll(/rom \( name "(.+?)\.(?:gb[ac]?|z64)" size \d+ crc (\w+)/gi)){
  let name=m[1],art=arts.get(name)||arts.get(soft(name))
  out[m[2]]=[name,art===name?1:art||0]
  total++;if(art)count++
 }
 console.log(tag,count,total)
}
fs.writeFileSync("lib/boxarts.json",JSON.stringify(out))
