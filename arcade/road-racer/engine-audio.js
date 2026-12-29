// Procedural four-stroke inline-four engine. No recordings or music.
// Harmonic exhaust pulses at two firings per crank revolution, with load-sensitive
// intake noise. Audio starts only on the user's Start/Resume or sound gesture.
class EngineAudio {
  constructor(){
    const settings=this.readSettings()
    this.muted=settings.muted
    this.volume=settings.volume
    this.available=typeof (window.AudioContext||window.webkitAudioContext)==='function'
    this.context=null;this.active=false;this.lastRpm=900;this.lastGear=1
  }
  readSettings(){
    try{
      const data=JSON.parse(localStorage.getItem('rr-audio-v1')||'{}')
      return {muted:data.muted===true,volume:Number.isFinite(data.volume)?Math.max(0,Math.min(1,data.volume)):.55}
    }catch{return {muted:false,volume:.55}}
  }
  save(){try{localStorage.setItem('rr-audio-v1',JSON.stringify({muted:this.muted,volume:this.volume}))}catch{}}
  setMuted(muted){this.muted=muted;this.save();this.syncGain()}
  setVolume(volume){this.volume=Math.max(0,Math.min(1,volume));this.save();this.syncGain()}
  async unlock(){
    if(!this.available||this.muted)return
    try{
      if(!this.context){
        const ctx=this.context=new (window.AudioContext||window.webkitAudioContext)()
        this.master=ctx.createGain();this.master.gain.value=0
        const safe=ctx.createDynamicsCompressor()
        this.master.connect(safe);safe.connect(ctx.destination)
        // Fundamental with progressively softer harmonics, not a pure buzzer.
        const osc=this.osc=ctx.createOscillator()
        osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(9),Float32Array.from([0,1,.48,.29,.2,.11,.08,.05,.03])))
        this.exhaust=ctx.createBiquadFilter();this.exhaust.type='lowpass';this.exhaust.Q.value=.7
        this.exhaust.frequency.value=250
        this.exhaustGain=ctx.createGain();this.exhaustGain.gain.value=.18
        osc.connect(this.exhaust);this.exhaust.connect(this.exhaustGain);this.exhaustGain.connect(this.master)
        osc.frequency.value=30;osc.start()
        const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=buf.getChannelData(0)
        let seed=501;for(let i=0;i<samples.length;i++){seed=seed*16807%2147483647;samples[i]=seed/1073741824-1}
        const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true
        this.intake=ctx.createBiquadFilter();this.intake.type='bandpass';this.intake.Q.value=.6
        this.intake.frequency.value=280
        this.intakeGain=ctx.createGain();this.intakeGain.gain.value=.02
        noise.connect(this.intake);this.intake.connect(this.intakeGain);this.intakeGain.connect(this.master);noise.start()
      }
      if(this.context.state==='suspended')await this.context.resume()
      this.syncGain()
    }catch{
      this.available=false;this.active=false
      if(this.context){this.context.close().catch(()=>{});this.context=null}
    }
  }
  setActive(active){this.active=active;this.syncGain()}
  syncGain(){
    if(!this.context||!this.master)return
    this.master.gain.setTargetAtTime(this.active&&!this.muted?this.volume*.65:0,this.context.currentTime,.025)
  }
  update(rpm,gear,throttle,brake){
    if(!this.context||!this.active||!this.available)return
    const now=this.context.currentTime,load=throttle&&!brake?1:0
    const normal=Math.max(0,Math.min(1,(rpm-900)/6500))
    const firing=rpm*2/60
    const upshift=gear>this.lastGear
    this.lastRpm=rpm;this.lastGear=gear
    // RPM already drops at a real automatic shift. A short torque interruption
    // accents that drop without modifying driving physics.
    this.osc.frequency.setTargetAtTime(firing,now,.032)
    this.exhaust.frequency.setTargetAtTime(190+normal*1000+load*220,now,.075)
    this.exhaustGain.gain.setTargetAtTime(.11+load*.19+normal*.05,now,.075)
    this.intake.frequency.setTargetAtTime(220+normal*1250,now,.09)
    if(upshift){this.intakeGain.gain.cancelScheduledValues(now);this.intakeGain.gain.setTargetAtTime(.008,now,.012);this.shiftUntil=now+.16}
    else if(now>=(this.shiftUntil||0))this.intakeGain.gain.setTargetAtTime(.014+load*.085*normal,now,.07)
  }
}
