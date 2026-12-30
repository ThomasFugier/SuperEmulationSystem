// The embedded UI communicates only with the Windows host.
const desktop=window.chrome?.webview
if(location.origin!=="https://ses.localhost"||!desktop)throw Error("Windows host required")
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
desktop.addEventListener("message",event=>{
 if(event.data!=="closing")return
 // Tell Windows that the page is alive. The window offers to force the exit otherwise.
 desktop.postMessage("closing-ack")
 requestExit()
})

// Paths are returned by the native picker. Only the host retains the target to use.
function dataFolder(){
 dialog(msg("Dossier de données"),msg("Tes jeux importés, jaquettes, réglages et sauvegardes sont réunis ici."),
  '<div class="dataPath"></div><p>'+msg("Choisis un dossier vide pour copier tes données ou un dossier SES existant pour retrouver tes jeux.")+'</p>'+
  row("data-pick","folder",msg("Changer de dossier"))+row("data-open","up",msg("Ouvrir le dossier"))+cancel())
 modal.folder=true
 desktop.postMessage("data-info")
}
desktop.addEventListener("message",({data})=>{
 if(!modal?.folder||typeof data!=="string"||busy)return
 const path=$("sheet").querySelector(".dataPath")
 if(data.startsWith("data-path|"))path.textContent=data.slice(10)
 if(data==="data-error")return dialog(msg("Dossier indisponible"),msg("Choisis un dossier vide pour copier tes données ou un dossier SES existant pour retrouver tes jeux."),cancel())
 const copy=data.startsWith("data-copy|")
 if(!copy&&!data.startsWith("data-link|"))return
 const detail=msg(copy?"SES va copier tes données et redémarrer avec cette copie. L’original sera conservé.":"SES va redémarrer avec les jeux et réglages de ce dossier. Les deux bibliothèques resteront séparées.")
 dialog(msg(copy?"Copier les données ici ?":"Utiliser cette bibliothèque ?"),detail+(current?" "+msg("La partie en cours sera sauvegardée et fermée."):""),
  '<div class="dataPath">'+esc(data.slice(10))+'</div>'+row("close","back",msg("Annuler"))+
  row("data-confirm","folder",msg(copy?"Copier et redémarrer":"Utiliser et redémarrer"),arrow,"primary"))
 modal.folderChange={copy}
})
async function changeDataFolder(){
 if(!modal?.folderChange||busy)return
 busy=true
 $("sheet").inert=true
 $("modalHints").textContent=msg("Sauvegarde en cours…")
 try{
  if(current)await checkpoint()
  // Serialize behind any pending preference, library or backup writes.
  await batch([["prefs",prefs]])
  await writes
  const status=msg(modal.folderChange.copy?"Copie des données…":"Ouverture de la bibliothèque…")
  $("modalHints").textContent=status
  desktop.postMessage("data-apply|"+status)
 }catch(error){
  busy=false
  $("sheet").inert=false
  modalHints();focusAt(0)
  storageError(error)
 }
}
