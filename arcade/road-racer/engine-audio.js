// Procedural four-stroke inline-four engine. No recordings or music.
// Harmonic exhaust pulses at two firings per crank revolution, with load-sensitive
// intake noise. Audio starts only on the user's Start/Resume or sound gesture.
class EngineAudio {
  constructor(){
    const settings=this.readSettings()
    this.muted=settings.muted
    this.volume=settings.volume
    this.available=typeof (window.AudioContext||window.webkitAudioContext)==='function'
    this.context=null;this.active=false;this.lastLoad=0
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
        const safe=this.output=ctx.createDynamicsCompressor()
        this.master.connect(safe);safe.connect(ctx.destination)
        // Fundamental with progressively softer harmonics, not a pure buzzer.
        const osc=this.osc=ctx.createOscillator()
        osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(9),Float32Array.from([0,1,.48,.29,.2,.11,.08,.05,.03])))
        this.exhaust=ctx.createBiquadFilter();this.exhaust.type='lowpass';this.exhaust.Q.value=.7
        this.exhaust.frequency.value=250
        this.exhaustGain=ctx.createGain();this.exhaustGain.gain.value=.18
        osc.connect(this.exhaust);this.exhaust.connect(this.exhaustGain);this.exhaustGain.connect(this.master)
        osc.frequency.value=30;osc.start()
        // Uneven cylinder pulses over two revolutions. Omit the fourth
        // harmonic, already supplied by the main firing oscillator.
        const cycle=this.cycle=ctx.createOscillator()
        const partials=Float32Array.from([0,.17,.55,.09,0,.13,.29,.12,0,.12,.19,.05,0,.06,.1])
        cycle.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(partials.length),partials))
        cycle.frequency.value=7.5
        this.block=ctx.createGain();this.block.gain.value=.04
        cycle.connect(this.block).connect(this.master);cycle.start()
        const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),samples=buf.getChannelData(0)
        let seed=501;for(let i=0;i<samples.length;i++){seed=seed*16807%2147483647;samples[i]=seed/1073741824-1}
        const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true
        this.intake=ctx.createBiquadFilter();this.intake.type='bandpass';this.intake.Q.value=.6
        this.intake.frequency.value=280
        this.intakeGain=ctx.createGain();this.intakeGain.gain.value=.02
        noise.connect(this.intake);this.intake.connect(this.intakeGain);this.intakeGain.connect(this.master);noise.start()
        // A broad low resonance adds exhaust texture on lift and downshift.
        const pipe=ctx.createBiquadFilter();pipe.type='bandpass'
        pipe.frequency.value=148;pipe.Q.value=1.6
        this.rumble=ctx.createGain();this.rumble.gain.value=.05
        noise.connect(pipe).connect(this.rumble).connect(this.master)
      }
      if(this.context.state==='suspended')await this.context.resume()
      this.syncGain()
    }catch{
      this.available=false;this.active=false
      if(this.context){this.context.close().catch(()=>{});this.context=null}
    }
  }
  setActive(active){this.active=active;if(!active)this.lastLoad=0;this.syncGain()}
  syncGain(){
    if(!this.context||!this.master)return
    this.master.gain.setTargetAtTime(this.active&&!this.muted?this.volume*.65:0,this.context.currentTime,.025)
  }
  update(rpm,gear,load,brake,blip=0,speed=0){
    if(!this.context||!this.active||!this.available)return
    const now=this.context.currentTime
    const normal=Math.max(0,Math.min(1,(rpm-900)/6500))
    const idle=Math.max(0,1-speed/4)
    const flutter=idle*(22*Math.sin(now*9.3)+14*Math.sin(now*15.1))
    // Road and air noise stay audible across shifts and on lift-off.
    const rush=Math.min(1,speed/53)**2
    const firing=(rpm+flutter)/30
    const lift=Math.max(0,this.lastLoad-load)
    this.lastLoad=load
    const overrun=normal*(1-load)
    const target=(param,value,time)=>param.setTargetAtTime(value,now,time)
    target(this.osc.frequency,firing,.021)
    target(this.cycle.frequency,firing/4,.021)
    target(this.exhaust.frequency,175+normal*620+load*640+blip*370,.041)
    target(this.exhaustGain.gain,.068+load*.155+normal*.028+blip*.085,.027)
    target(this.block.gain,.045+load*.056+overrun*.037+idle*.025,.045)
    target(this.intake.frequency,310+normal*1370+gear*32+420*rush,.045)
    target(this.intakeGain.gain,.012+.058*rush+load*(.049+normal*.095)+blip*.085,.032)
    target(this.rumble.gain,.058+idle*.06+overrun*(.17+.045*brake)+lift*.22+blip*.14,.055)
  }
}
