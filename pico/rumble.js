// Controller rumble for the moments when a cartridge is handled, in step with their sounds.
const rumble=(()=>{
 // Start (ms), duration (ms), heavy motor, light motor.
 const patterns={
  near:[[0,40,0,.35]],
  // A solid stop, then the latch.
  clip:[[0,95,1,.45],[135,60,0,.95]],
  // The latch lets go, then the cartridge slides out.
  eject:[[0,55,0,.95],[80,130,.8,.3]]
 }
 let latest=0
 return name=>{
  const turn=++latest
  if(!prefs.rumble||!padActive)return
  for(const [at,duration,strongMagnitude,weakMagnitude] of patterns[name])setTimeout(()=>{
   if(turn!==latest||!padActive||document.hidden)return
   // A controller without motors must never disturb the game.
   try{
    navigator.getGamepads()[activeSlot]?.vibrationActuator?.playEffect("dual-rumble",{duration,strongMagnitude,weakMagnitude})?.catch(()=>{})
   }catch{}
  },at)
 }
})()
