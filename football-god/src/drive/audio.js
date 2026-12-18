// Create only from the sound button. Live snaps drive the cues here, never
// replays, alternate outcomes, or the simulation's deterministic random seed.
export function stadiumAudio(initial){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Context)return null
  let ctx
  try{
    ctx=new Context({latencyHint:'interactive'})
    const output=ctx.createGain(),crowd=ctx.createGain()
    output.gain.value=0
    output.connect(ctx.destination)
    crowd.gain.value=.18
    crowd.connect(output)

    // Independent stereo noise, shaped around several broad vocal registers.
    const noise=ctx.createBuffer(2,Math.round(ctx.sampleRate*3.7),ctx.sampleRate)
    for(let i=0;i<2;i++){
      const channel=noise.getChannelData(i)
      for(let j=0;j<channel.length;j++)channel[j]=2*Math.random()-1
    }
    const stands=ctx.createBufferSource()
    stands.buffer=noise
    stands.loop=true
    function band(center,q){
      const filter=ctx.createBiquadFilter()
      filter.type='bandpass'
      filter.frequency.value=center
      filter.Q.value=q
      return filter
    }
    for(const [hz,q,level,rate] of [[290,1.1,.64,.34],[720,1.9,.45,.53],[1420,2.1,.23,.22],[2440,1.4,.09,.81]]){
      const volume=ctx.createGain(),swell=ctx.createOscillator(),depth=ctx.createGain()
      volume.gain.value=level
      swell.frequency.value=rate
      depth.gain.value=level*.22
      swell.connect(depth).connect(volume.gain)
      swell.start()
      stands.connect(band(hz,q)).connect(volume).connect(crowd)
    }
    stands.start()

    // A soft reflection from the far stands behind each one-shot.
    const field=ctx.createGain(),echo=ctx.createDelay(),reflection=ctx.createGain()
    const active=new Set()
    echo.delayTime.value=.108
    reflection.gain.value=.13
    field.connect(output)
    field.connect(echo).connect(reflection).connect(output)
    function cue(hz,end,volume,length,delay=0){
      const start=ctx.currentTime+delay,env=ctx.createGain()
      const source=end?ctx.createOscillator():ctx.createBufferSource()
      if(end){
        source.frequency.setValueAtTime(hz,start)
        source.frequency.exponentialRampToValueAtTime(end,start+length)
        source.connect(env)
        source.start(start)
      }else{
        source.buffer=noise
        source.connect(band(hz,.86)).connect(env)
        source.start(start,Math.random()*3)
      }
      env.gain.setValueAtTime(0,start)
      env.gain.linearRampToValueAtTime(volume,start+.007)
      env.gain.exponentialRampToValueAtTime(.0001,start+length)
      env.connect(field)
      active.add(source)
      source.onended=()=>active.delete(source)
      source.stop(start+length)
    }
    function impact(force){
      cue(150,53,.28*force,.22)
      cue(660,0,.76*force,.18)
      cue(2700,0,.46*force,.085)
    }
    function cheer(level){
      const t=ctx.currentTime
      crowd.gain.cancelScheduledValues(t)
      crowd.gain.setTargetAtTime(level,t,.16)
      crowd.gain.setTargetAtTime(.18,t+.49,.85)
    }

    let paused=false,muted=true,disposed=false
    let phase=initial.phase,caught=initial.catchTime,play=initial
    function update(s){
      if(play===s&&phase===s.phase&&caught===s.catchTime)return
      const catchNow=s.catchTime!=null&&(s.catchTime!==caught||play!==s)
      play=s;phase=s.phase;caught=s.catchTime
      if(muted||disposed)return
      if(catchNow&&s.carrier)impact(s.throw ? .65 : .36)
      switch(phase){
        case 'snap': impact(.52);cheer(.33);break
        case 'flight': cue(1450,0,.29,.2);cheer(.43);break
        case 'kick': impact(1.16);cheer(.44);break
        case 'carry': cheer(.52);break
        case 'contact': impact(.72+Math.min(s.contact.closing,14)*.036);break
        case 'dead': {
          const v=s.verdict
          if(v.turnover||v.play==='Broken up')impact(.72)
          cue(1880,2040,.048,.29,.045)
          cue(1920,2060,.034,.26,.061)
          const bigPlay=v.touch||v.turnover||v.safety||s.kick?.good
          cheer(bigPlay ? .92 : v.first||v.downs ? .65 : .32)
          break
        }
      }
    }
    function sync(){
      if(disposed)return
      const silent=paused||document.hidden||!document.hasFocus()
      if(silent===muted&&ctx.state===(silent?'suspended':'running'))return
      muted=silent
      const t=ctx.currentTime
      if(muted){
        // A paused context freezes its own clock. Drop pending cues so a
        // whistle does not resume when leaving replay minutes later.
        for(const source of active)source.stop()
        crowd.gain.cancelScheduledValues(t)
        crowd.gain.setValueAtTime(.18,t)
        output.gain.setValueAtTime(0,t)
        ctx.suspend().catch(()=>{})
      }else{
        output.gain.setTargetAtTime(.58,t,.035)
        ctx.resume().catch(()=>{})
      }
    }
    function dispose(){
      if(disposed)return
      disposed=true
      document.removeEventListener('visibilitychange',sync)
      window.removeEventListener('blur',sync)
      window.removeEventListener('focus',sync)
      ctx.close().catch(()=>{})
    }
    sync()
    document.addEventListener('visibilitychange',sync)
    window.addEventListener('blur',sync)
    window.addEventListener('focus',sync)
    return {update,pause(value){paused=value;sync()},dispose}
  }catch{
    ctx?.close().catch(()=>{})
    return null
  }
}
