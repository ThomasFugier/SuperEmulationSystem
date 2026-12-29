// Optional desktop transport. Only the two save record types ever leave IndexedDB.
const desktop=location.origin==="https://ses.localhost"?window.chrome?.webview:null
let writes=Promise.resolve()
function mirrorSaves(entries){
 if(!desktop)return
 for(const [key,value] of entries){
  const ram=/^sav:([a-f0-9]{64})$/.exec(key)
  const slot=/^([a-f0-9]{64}):s([0-3])$/.exec(key)
  if(!ram&&!slot)continue
  const name=ram?ram[1]+".sav":slot[1]+"-"+slot[2]+".ses"
  // Keep the most recent copy on disk if the user resets the automatic slot.
  if(!value)continue
  const bytes=ram?value:slotBytes(slot[1],value)
  writes=writes.then(async()=>{
   const base64=await new Promise((ok,no)=>{
    const reader=new FileReader()
    reader.onload=()=>ok(reader.result.split(",")[1])
    reader.onerror=()=>no(reader.error)
    reader.readAsDataURL(new Blob([bytes]))
   })
   desktop.postMessage("save|"+name+"|"+base64)
  }).catch(storageError)
 }
}
if(desktop){
 desktop.addEventListener("message",async event=>{
  if(event.data==="disk-error")storageError(Error("Save file write failed"))
  if(event.data==="closing"){
   try{
    if(playing)home()
    // A read ordered after any pending write waits for its transaction to commit.
    if(db)await read("index")
    await writes
   }finally{desktop.postMessage("closed")}
  }
 })
}
