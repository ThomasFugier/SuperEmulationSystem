const languages={en:"English",fr:"Français",ja:"日本語",es:"Español",it:"Italiano",de:"Deutsch"}
function msg(key,n,m){
 const value=prefs.language==="fr"?key:translations[prefs.language]?.[key]??translations.en[key]??key
 return value.replace("{n}",n).replace("{m}",m)
}
function applyLanguage(){
 if(!Object.hasOwn(languages,prefs.language))prefs.language="en"
 document.documentElement.lang=prefs.language
 document.title="Super Emulation System · "+msg("Mes jeux")
 $("drop").textContent=msg("Dépose tes jeux ici")
 for(const [id,key] of Object.entries({logo:"Accueil",return:"Accueil",studio:"Console 3D"})){
  $(id).setAttribute("aria-label",msg(key))
 }
 $("logo").title="Super Emulation System · "+msg("Accueil")
 $("logo").setAttribute("aria-label",$("logo").title)
 $("expand").title=msg("Plein écran")+" (F)"
 tickTime()
}
