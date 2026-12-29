// Optional desktop transport. Only the two save record types ever leave IndexedDB.
const desktop=location.origin==="https://ses.localhost"?window.chrome?.webview:null
let writes=Promise.resolve(),writeId=0
function writeBackup(name,base64){
 const id=String(++writeId)
 return new Promise((ok,no)=>{
  function finish(error){
   clearTimeout(timeout)
   desktop.removeEventListener("message",receive)
   if(error)no(error)
   else ok()
  }
  function receive({data}){
   if(data==="saved|"+id)finish()
   if(data==="disk-error|"+id)finish(Error("Save file write failed"))
  }
  const timeout=setTimeout(()=>finish(Error("Save file write timed out")),12000)
  desktop.addEventListener("message",receive)
  try{desktop.postMessage("save|"+name+"|"+id+"|"+base64)}
  catch(error){finish(error)}
 })
}
async function mirrorSaves(entries){
 if(!desktop)return
 const pending=[]
 for(const [key,value] of entries){
  const ram=/^sav:([a-f0-9]{64})$/.exec(key)
  const slot=/^([a-f0-9]{64}):s([0-3])$/.exec(key)
  if(!ram&&!slot)continue
  const name=ram?ram[1]+".sav":slot[1]+"-"+slot[2]+".ses"
  // Keep the most recent copy on disk if the user resets the automatic slot.
  if(!value)continue
  const bytes=ram?value:slotBytes(slot[1],value)
  const job=writes.then(async()=>{
   const base64=await new Promise((ok,no)=>{
    const reader=new FileReader()
    reader.onload=()=>ok(reader.result.split(",")[1])
    reader.onerror=()=>no(reader.error)
    reader.readAsDataURL(new Blob([bytes]))
   })
   await writeBackup(name,base64)
  })
  // Keep the queue usable after a failed write, but reject its own checkpoint.
  writes=job.catch(()=>{})
  pending.push(job)
 }
 await Promise.all(pending)
}
if(desktop){
 desktop.addEventListener("message",event=>{
  if(event.data==="closing")requestExit()
 })
}
