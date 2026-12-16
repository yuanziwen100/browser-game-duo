// RIFTLINE • local synthesizer and score. All timing uses the Web Audio clock.
// One context per game, no timers, samples, external files, or network requests.
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, +x || 0));
const hz = note => 440 * Math.pow(2, (note - 69) / 12);
const modes = ['menu', 'countdown', 'race', 'paused', 'finish'];

export function createAudio() {
  let ctx, synth, muted = false, requested = false, mode = 'menu';
  let trying = false;
  function unlock() {
    requested = true;
    if (muted) return;
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new Audio({latencyHint:'interactive'});
        synth = makeSynth(ctx);
        synth.change(mode, muted);
      }
      if (!trying && ctx.state !== 'running') {
        trying = true;
        Promise.resolve(ctx.resume()).catch(()=>{}).finally(()=>{trying = false;});
      }
    } catch {
      // Denied by the host, unavailable sound device, or unsupported browser.
      trying = false;
      synth = null;
      if (ctx) { try { ctx.close().catch(()=>{}); } catch {} }
      ctx = null;
    }
  }
  function setMode(name) {
    if (name === mode || !modes.includes(name)) return;
    mode = name;
    synth?.change(mode, muted);
  }
  function setMuted(value) {
    if (muted === !!value) return;
    muted = !!value;
    if (requested && !muted) unlock();
    synth?.change(mode, muted);
  }
  function tick(dt, speed, boost, steer) {
    if (muted || mode === 'paused' || !synth || ctx.state !== 'running') return;
    synth.update(clamp(speed), clamp(boost), clamp(steer,-1,1));
  }
  function event(name) {
    if (!muted && mode !== 'paused' && synth && ctx.state !== 'closed') synth.effect(name);
  }
  return {unlock, setMuted, setMode, tick, event};
}

// Root and four upper voices in MIDI pitch. The second half changes the bass
// underneath the same motif, then holds a suspension for the return to F#.
const changes = [
  [30,54,57,61,68], [38,54,57,61,64], [33,52,57,61,71], [40,52,56,59,66],
  [35,54,57,62,73], [38,54,57,61,69], [30,54,57,61,68], [40,52,56,59,66],
  [38,54,57,61,64], [40,52,56,59,66], [30,54,57,61,68], [33,52,57,61,71],
  [35,54,57,62,73], [37,52,56,59,64], [38,54,57,61,69], [40,52,57,59,66]
];
// Sixteenth-note position, pitch, duration. A four-bar call and a softer answer.
const motif = [
  [[2,73,3],[7,76,2],[10,80,4]], [[0,78,6],[9,73,2],[12,69,3]],
  [[3,71,2],[6,73,4],[13,76,3]], [[0,71,6],[9,68,3]],
  [[2,69,3],[6,73,2],[10,78,4]], [[0,76,4],[6,73,3],[11,69,4]],
  [[1,68,2],[5,69,3],[8,73,6]], [[2,71,4],[9,68,2],[12,66,3]]
];
const pluck = [1,3,2,4,1,2,3,2,1,3,4,2,3,2,1,4];

function makeSynth(c) {
  const now = () => c.currentTime;
  const gain = (dest, level) => {
    const node = c.createGain();
    node.gain.value = level;
    node.connect(dest);
    return node;
  };
  function filter(dest, type, f, q = .65) {
    const node = c.createBiquadFilter();
    node.type = type;
    node.frequency.value = f;
    node.Q.value = q;
    node.connect(dest);
    return node;
  }
  function pan(dest, value) {
    if (!c.createStereoPanner) return dest;
    const p = c.createStereoPanner();
    p.pan.value = value;
    p.connect(dest);
    return p;
  }
  function changeParam(param, value, time, lag = .045) {
    param.cancelScheduledValues(time);
    param.setTargetAtTime(value, time, lag);
  }
  // Compressor for overlapping events. The final trim leaves headroom.
  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -13;
  limiter.knee.value = 13;
  limiter.ratio.value = 5;
  limiter.attack.value = .004;
  limiter.release.value = .21;
  limiter.connect(gain(c.destination, .73));
  const master = gain(limiter,0);
  const score = gain(master,0), effects = gain(master,1), engines = gain(master,0);
  const bed = gain(score,1);
  const echo = gain(score,1);
  // Two finite, progressively darker reflections. No feedback loops.
  for (const [delay,level,side,f] of [[.338,.26,-.6,3400],[.676,.115,.62,2100]]) {
    const node = c.createDelay(1);
    node.delayTime.value = delay;
    echo.connect(node);
    node.connect(filter(gain(pan(score,side),level),'lowpass',f));
  }
  const padSides = [-.7,.45,-.3,.65].map(p=>pan(bed,p));
  const arpSides = [-.42,.42].map(p=>pan(echo,p));
  const drums = gain(score,1);
  const sheen = filter(drums,'highpass',6400);
  const clap = filter(drums,'bandpass',1950,.82);
  const air = c.createBuffer(1, Math.ceil(c.sampleRate*1.87), c.sampleRate);
  const samples = air.getChannelData(0);
  let seed = 7331;
  function rand(){
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i=0;i<samples.length;i++) samples[i] = rand()*2-1;
  function harmonic(coefficients) {
    return c.createPeriodicWave(new Float32Array(coefficients.length+1),
      Float32Array.from([0,...coefficients]));
  }
  const velvet = harmonic([1,.31,.13,.09,.046,.02]);
  const crystal = harmonic([1,.17,.03,.14,.01,.05,.003,.013]);
  const low = harmonic([1,.65,.34,.23,.12,.06,.03]);
  const turbine = harmonic([1,.42,.34,.13,.12,.1,.07,.02,.04]);
  function wave(dest, shape, freq) {
    const node = c.createOscillator();
    if (typeof shape === 'string') node.type = shape;
    else node.setPeriodicWave(shape);
    node.frequency.value = freq;
    node.connect(dest);
    return node;
  }
  // Transient voices own their envelope. When an event ends all its private
  // nodes become unreachable. Persistent oscillators are created only once.
  const voices = new Set();
  function play(src, env, time, attack, duration, amplitude, offset) {
    const g = env.gain;
    const end = time+duration;
    g.setValueAtTime(0, time);
    g.linearRampToValueAtTime(amplitude, time+attack);
    g.exponentialRampToValueAtTime(.00005, end);
    g.linearRampToValueAtTime(0, end+.008);
    voices.add(src);
    src.onended = () => { voices.delete(src); src.disconnect(); env.disconnect(); };
    if (offset === undefined) src.start(time);
    else src.start(time,offset);
    src.stop(end+.012);
  }
  function tone(out, shape, t, freq, vol, duration, attack=.006, endFreq, sweep) {
    const env = gain(out,0);
    const src = wave(env,shape,freq);
    if (endFreq) {
      src.frequency.setValueAtTime(freq,t);
      src.frequency.exponentialRampToValueAtTime(endFreq,t+(sweep || duration*.8));
    }
    play(src,env,t,attack,duration,vol);
  }
  function hiss(out, t, amplitude, duration, attack=.002) {
    const env = gain(out,0);
    const src = c.createBufferSource();
    src.buffer = air;
    src.connect(env);
    play(src,env,t,attack,duration,amplitude,rand()*.9);
  }
  function jet(out, t, from, to, duration, volume, q, attack, across = 0) {
    const target = across ? pan(out,across) : out;
    if (across && target.pan) {
      target.pan.setValueAtTime(across,t);
      target.pan.linearRampToValueAtTime(-across,t+duration*.8);
    }
    const f = filter(target,'bandpass',from,q);
    f.frequency.setValueAtTime(from,t);
    f.frequency.exponentialRampToValueAtTime(to,t+duration*.8);
    hiss(f,t,volume,duration,attack);
  }
  const drive = gain(engines,0);
  const resonance = filter(drive,'lowpass',600);
  const core = wave(resonance,turbine,50);
  const blades = wave(gain(resonance,.54),velvet,74);
  const pitch = gain(engines,0);
  const whine = wave(pitch,'sine',140);
  core.start(); blades.start(); whine.start();
  const gustPan = pan(engines,0), gust = gain(gustPan,0);
  const wind = filter(gust,'lowpass',1000);
  const curl = filter(wind,'highpass',125);
  for (const side of [-.84,.84]) {
    const n = c.createBufferSource();
    n.buffer = air;
    n.loop = true;
    n.connect(pan(curl, side));
    n.start(now(),rand());
  }
  let nextMotor = 0;
  function motor(s,b,x) {
    const t = now();
    if (t < nextMotor) return;
    nextMotor = t+.028;
    const f = 43+57*s+13*s*s+17*b;
    changeParam(core.frequency,f,t,.085);
    changeParam(blades.frequency,f*1.502+.44,t,.1);
    changeParam(whine.frequency,135+192*s+103*s*s+85*b,t,.09);
    changeParam(resonance.frequency,300+680*s+680*b,t);
    changeParam(drive.gain,.038+.056*s+.034*b,t);
    changeParam(pitch.gain,.003+.007*s+.005*b,t);
    changeParam(wind.frequency,680+2100*s*s+1350*b,t);
    changeParam(gust.gain,.008+s*(.115+.05*Math.abs(x))+.075*b,t);
    if (gustPan.pan) changeParam(gustPan.pan,x*.55,t,.09);
  }

  let mode = 'menu', quiet = true, cursor = 0, next = 0, step = .125;
  let resumeMode = '', resumeStep = 0, ready = 0;
  function beat(t,index) {
    const bar = Math.floor(index/16);
    const k = index%16;
    const a = changes[bar%16];
    const racing = mode === 'race';
    const sparse = !racing || bar%16 === 15 || bar%32 === 14;
    // Slow rolled chord, slightly detuned across the stereo field.
    if (k === 0) {
      for (let j=0;j<4;j++) {
        const freq = hz(a[j+1]) * (1 + (j%2 ? .002 : -.002));
        tone(padSides[j], velvet,t+j*.028,freq, racing ? .057 : .074,
          step*24,step*3.3,freq*(j%2 ? .995 : 1.005),step*18);
      }
      if (!racing) tone(bed,low,t,hz(a[0]+12),.092,step*22,step*2);
      if (racing && bar%8===0) jet(bed,t,4300,540,.83,.057,.62,.05);
    }
    if (racing) {
      if (k%4===0 && (!sparse || k===0 || k===8)) {
        tone(drums,'sine',t,156,.32,.39,.003,46,.089);
        tone(drums,'sine',t,920,.055,.035,.001,82,.02);
        hiss(clap,t,.057,.04);
        bed.gain.setValueAtTime(1,t);
        bed.gain.linearRampToValueAtTime(.48,t+.014);
        bed.gain.linearRampToValueAtTime(1,t+step*2.3);
      }
      if (!sparse && (k===4 || k===12)) {
        tone(drums,'triangle',t,230,.082,.17,.003,148,.065);
        hiss(clap,t,.088,.075);
        hiss(clap,t+.017,.123,.24);
      }
      if (!sparse && (k%4===2 || (bar%4===3 && (k===11||k===15)))) {
        hiss(sheen,t,.025+rand()*.022,k===14 ? .19 : .109);
      }
      const bounce = bar%4===3 ? [2,5,7,10,13,15] : [2,6,8,10,14];
      if (!sparse && bounce.includes(k)) {
        const root = a[0]+(k===7 || k===15 || k===8 ? 12 : 0);
        tone(bed,low,t,hz(root),k===8 ? .076 : .18,step*3.2,.012);
      } else if (sparse && k===0) tone(bed,low,t,hz(a[0]),.19,step*13,.02);
    }
    if (k%2===0 && (!sparse || k%4===2)) {
      const offset = (bar%2)*8 + (k>>1);
      const note = a[pluck[offset]] + (k===6 || k===12 ? 12 : 0);
      tone(arpSides[(k>>1)%2],crystal,t+.006,hz(note),.038+rand()*.02,step*4,.009);
    }
    if (!racing || (!sparse && bar%16>=4)) {
      for (const [pos,n,d] of motif[bar%8]) {
        if (pos!==k) continue;
        const f = hz(n + (racing ? 0 : -12));
        tone(echo,crystal,t,f,.068,step*(d+2),.028);
        tone(echo,'sine',t+.011,f*1.003,.032,step*(d+2.5),.041);
      }
    }
  }
  function schedule() {
    if (quiet || mode==='countdown') return;
    const t = now();
    if (next < t-.018) {
      // A stalled frame must never cause an audible avalanche of missed notes.
      const late = Math.ceil((t-next+.006)/step);
      cursor += late;
      next += late*step;
    }
    while (next<t+.245) {
      beat(Math.max(next,t+.002),cursor);
      next += step;
      cursor++;
    }
  }
  const last = new Map();
  const cooldown = {hit:.105, boost:.25, pad:.14, pass:.1, select:.039, count:.16,
    go:.4, lap:.6, finish:1};
  function effect(name) {
    if (quiet || !Object.prototype.hasOwnProperty.call(cooldown,name)) return;
    // Preserve attacks on the same frame as the fade between two scenes.
    const t = Math.max(now()+.004, ready);
    if (t-(last.get(name)??-10)<cooldown[name]) return;
    last.set(name,t);
    function signal(notes, spacing, vol, duration) {
      notes.forEach((n,i)=>{
        const time = t+i*spacing;
        tone(effects,crystal,time,hz(n),vol,duration,.008);
        tone(effects,'sine',time+.024,hz(n-12),vol*.4,duration*1.1,.012);
      });
    }
    switch (name) {
      case 'select':
        tone(effects,crystal,t,595,.08,.097,.003,885,.043); break;
      case 'count':
        signal([73],0,.136,.28); break;
      case 'go':
        signal([78,85],.057,.144,.58);
        jet(effects,t,270,1900,.57,.19,.83,.059); break;
      case 'pad':
        signal([73,80],.053,.086,.32);
        jet(effects,t,360,2900,.44,.21,1.18,.042); break;
      case 'hit':
        tone(effects,low,t,118,.27,.31,.002,34,.21);
        jet(effects,t,1950,140,.28,.38,.5,.004);
        jet(effects,t+.03,4100,1250,.19,.084,1.8,.002); break;
      case 'boost':
        tone(effects,turbine,t,83,.135,.79,.07,245,.45);
        jet(effects,t,165,2680,.85,.33,.76,.146);
        jet(effects,t+.09,2400,280,.79,.15,.78,.14); break;
      case 'lap':
        signal([73,76,78],.085,.125,.61); break;
      case 'finish':
        signal([66,69,73,76,81],.113,.14,1.19);
        tone(effects,velvet,t,110,.16,1.82,.14);
        jet(effects,t,4200,145,.83,.21,.65,.045); break;
      case 'pass':
        jet(effects,t,1840,235,.55,.26,.84,.106,rand()>.5 ? .86 : -.86); break;
    }
  }
  function change(name, muted) {
    const t = now();
    const silenced = muted || name==='paused';
    if (mode===name && quiet===silenced) return;
    if (silenced && !quiet) {
      resumeMode = mode;
      resumeStep = Math.max(0,cursor-Math.max(0,Math.ceil((next-t)/step)));
    }
    quiet = silenced;
    mode = name;
    last.clear();
    for (const src of voices) {
      try { src.stop(t+.03); } catch {}
    }
    changeParam(master.gain,0,t,.006);
    changeParam(bed.gain,1,t,.035);
    if (quiet) {
      master.gain.setValueAtTime(0,t+.055);
      return;
    }
    cursor = resumeMode===name ? resumeStep : 0;
    resumeMode = '';
    ready = t+.05;
    master.gain.setTargetAtTime(1,t+.032,.016);
    const active = name==='race' || name==='countdown';
    changeParam(engines.gain,active ? 1 : 0,t,.1);
    changeParam(score.gain,name==='race' ? .89 : name==='finish' ? .69 : .79,t,.16);
    step = 60/(name==='race' ? 133 : name==='finish' ? 109 : 88)/4;
    next = t+.063;
    nextMotor = 0;
    if (name==='countdown') motor(0,0,0);
    schedule();
  }
  function update(speed,boost,steer) {
    if (mode==='race') motor(speed,boost,steer);
    schedule();
  }
  return {effect, change, update};
}
