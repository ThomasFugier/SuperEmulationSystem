// The interface files share one scope. Catch what a browser would silently accept:
// a function defined twice, an action without a handler, a text without translation.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
const dir=path.join(__dirname,"../pico")
const files=fs.readdirSync(dir).filter(name=>name.endsWith(".js"))
const sources=files.map(name=>[name,fs.readFileSync(path.join(dir,name),"utf8")])
const all=sources.map(([,text])=>text).join("\n")

const owners=new Map()
for(const [name,text] of sources){
 for(const [,id] of text.matchAll(/^(?:async )?(?:function|class|const|let) ?([\w$]+)/gm)){
  assert(!owners.has(id),id+" is defined in both "+owners.get(id)+" and "+name)
  owners.set(id,name)
 }
}

const build=fs.readFileSync(path.join(dir,"build.cjs"),"utf8")
for(const name of fs.readdirSync(dir).filter(name=>/\.(js|css)$/.test(name))){
 const listed=name.endsWith(".js")?'"'+name.slice(0,-3)+'"':'str("'+name+'")'
 assert(build.includes(listed),name+" is missing from the build")
}

const handled=new Set([...sources.find(([name])=>name==="app.js")[1].matchAll(/case "([\w-]+)":/g)].map(m=>m[1]))
for(const [,op] of all.matchAll(/(?:data-act="|\b(?:row|pill)\(")([\w-]+)[:"]/g))assert(handled.has(op),"No handler for the action "+op)

const texts=JSON.parse(fs.readFileSync(path.join(dir,"locales/en.json"),"utf8"))
for(const [,key] of all.matchAll(/\bmsg\("([^"]+)"/g))assert(Object.hasOwn(texts,key),"Missing translation: "+key)
for(const key of Object.keys(texts))assert(all.includes(JSON.stringify(key).slice(1,-1)),"Unused translation: "+key)

const icons=sources.find(([name])=>name==="icons.js")[1]
for(const [,id] of icons.matchAll(/(?:^ |",)(\w+):"/gm)){
 assert(all.split('"'+id+'"').length>1,"Unused icon: "+id)
}
console.log("Verified "+files.length+" interface files, "+owners.size+" shared names and "+Object.keys(texts).length+" texts")
