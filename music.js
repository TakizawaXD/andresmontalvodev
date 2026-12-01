/* Música original generada en tiempo real con Web Audio API (sin archivos ni derechos de autor).
   Tres estilos: Lo-fi, Ambiente y Synthwave. Reproductor flotante abajo a la izquierda. */
(() => {
  const STYLES = {
    lofi: { name: "Lo-fi para programar", bpm: 78, swing: .16, crackle: true, drums: "lofi", pad: "triangle", cutoff: 950,
      prog: [[50,53,57,60,64],[43,47,50,53,57],[48,52,55,59,62],[45,48,52,55,59]],
      scale: [62,64,65,67,69,72,74,76] },
    ambient: { name: "Ambiente de concentración", bpm: 56, swing: 0, crackle: false, drums: null, pad: "sine", cutoff: 1400,
      prog: [[48,55,59,62,64],[45,52,55,59,64],[41,48,52,55,60],[43,50,55,57,62]],
      scale: [60,62,64,67,69,72,74,76,79] },
    synth: { name: "Synthwave nocturno", bpm: 100, swing: 0, crackle: false, drums: "synth", pad: "sawtooth", cutoff: 1700,
      prog: [[45,52,57,60,64],[41,48,53,57,60],[48,55,60,64,67],[43,50,55,59,62]],
      scale: [57,60,62,64,67,69,72,76] }
  };
  const ORDER = Object.keys(STYLES);
  const KEY = "tkz_music_v1";
  const me = document.currentScript;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  let style = STYLES[saved.style] ? saved.style : (me && me.dataset.style) || "lofi";
  let vol = typeof saved.vol === "number" ? saved.vol : .6;
  let playing = false;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: playing, style, vol })); } catch {} };

  /* ---------- Audio ---------- */
  let ctx, master, comp, analyser, padBus, leadBus, drumBus, reverb, revSend, delay, noiseBuf, crackleSrc, crackleGain;
  let timer = null, step = 0, nextTime = 0, lastNote = 0;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    analyser = ctx.createAnalyser(); analyser.fftSize = 128; analyser.smoothingTimeConstant = .8;
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);

    // Reverb con impulso generado
    reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.8, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    reverb.buffer = ir; revSend = ctx.createGain(); revSend.gain.value = .32; revSend.connect(reverb); reverb.connect(master);

    // Delay para la melodía
    delay = ctx.createDelay(1); const fb = ctx.createGain(); fb.gain.value = .32; const dWet = ctx.createGain(); dWet.gain.value = .28;
    delay.connect(fb); fb.connect(delay); delay.connect(dWet); dWet.connect(master);

    padBus = ctx.createGain(); padBus.gain.value = .9; padBus.connect(master); padBus.connect(revSend);
    leadBus = ctx.createGain(); leadBus.gain.value = .8; leadBus.connect(master); leadBus.connect(revSend); leadBus.connect(delay);
    drumBus = ctx.createGain(); drumBus.gain.value = .85; drumBus.connect(master);

    // Ruido base
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // Crujido de vinilo (lo-fi)
    const cl = ctx.sampleRate * 4, cb = ctx.createBuffer(1, cl, ctx.sampleRate), cd = cb.getChannelData(0);
    for (let i = 0; i < cl; i++) { cd[i] = (Math.random() * 2 - 1) * .012; if (Math.random() < .00018) cd[i] += (Math.random() * 2 - 1) * .7; }
    crackleSrc = ctx.createBufferSource(); crackleSrc.buffer = cb; crackleSrc.loop = true;
    const chp = ctx.createBiquadFilter(); chp.type = "highpass"; chp.frequency.value = 1200;
    crackleGain = ctx.createGain(); crackleGain.gain.value = 0;
    crackleSrc.connect(chp); chp.connect(crackleGain); crackleGain.connect(master); crackleSrc.start();
  }

  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }

  function pad(t, notes, dur) {
    const S = STYLES[style];
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = S.cutoff; f.Q.value = .6; f.connect(padBus);
    notes.forEach(n => [-6, 6].forEach(det => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = S.pad; o.frequency.value = mtof(n); o.detune.value = det;
      const peak = S.pad === "sawtooth" ? .018 : .045;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + dur * .3);
      g.gain.setValueAtTime(peak, t + dur * .75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.15);
      o.connect(g); g.connect(f); o.start(t); o.stop(t + dur * 1.2);
    }));
  }
  function bass(t, n, dur, type) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = mtof(n - 12 >= 28 ? n - 12 : n); f.type = "lowpass"; f.frequency.value = 420;
    env(g, t, .02, type === "sine" ? .32 : .16, dur);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .1);
  }
  function lead(t, n, dur, type, peak) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.value = mtof(n); f.type = "lowpass"; f.frequency.value = type === "sine" ? 4000 : 2600;
    env(g, t, .01, peak, dur);
    o.connect(f); f.connect(g); g.connect(leadBus); o.start(t); o.stop(t + dur + .1);
    if (style === "ambient") { // campana: parcial alto
      const o2 = ctx.createOscillator(), g2 = ctx.createGain(); o2.type = "sine"; o2.frequency.value = mtof(n) * 2.76;
      env(g2, t, .005, peak * .25, dur * .5); o2.connect(g2); g2.connect(leadBus); o2.start(t); o2.stop(t + dur);
    }
  }
  function kick(t, peak = .9) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + .38);
    o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + .4);
  }
  function noise(t, type, freq, peak, dur) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(drumBus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const snare = (t, p = .32) => { noise(t, "bandpass", 1900, p, .2); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = 185; env(g, t, .002, p * .5, .08); o.connect(g); g.connect(drumBus); o.start(t); o.stop(t + .12); };
  const hat = (t, open, p = .09) => noise(t, "highpass", 7500, p, open ? .16 : .035);

  function walk(scale) { // melodía que se mueve por pasos cercanos
    let i = scale.indexOf(lastNote); if (i < 0) i = Math.floor(scale.length / 2);
    i = Math.max(0, Math.min(scale.length - 1, i + [-2, -1, -1, 0, 1, 1, 2][Math.random() * 7 | 0]));
    return lastNote = scale[i];
  }

  function schedule(s, t) {
    const S = STYLES[style], sd = 60 / S.bpm / 4, bar = sd * 16;
    const chord = S.prog[Math.floor(s / 16) % S.prog.length], inBar = s % 16;
    if (inBar === 0) { pad(t, chord.slice(1), bar); }
    if (S.drums === "lofi") {
      if (inBar === 0 || inBar === 10) bass(t, chord[0], sd * 5, "sine");
      if (inBar === 0 || inBar === 7 || inBar === 10) kick(t, .75);
      if (inBar === 4 || inBar === 12) snare(t, .24);
      if (inBar % 2 === 0) hat(t, false, inBar % 4 === 2 ? .07 : .045);
      if (inBar % 2 === 0 && Math.random() < .38) lead(t, walk(S.scale), sd * 3, "triangle", .07);
    } else if (S.drums === "synth") {
      if (inBar % 2 === 0) bass(t, chord[0], sd * 1.6, "sawtooth");
      if (inBar % 4 === 0) kick(t, .85);
      if (inBar === 4 || inBar === 12) snare(t, .3);
      if (inBar % 4 === 2) hat(t, true, .07);
      const arp = chord.slice(1).map(n => n + 12), pat = [0, 1, 2, 3, 2, 1, 0, 2];
      lead(t, arp[pat[inBar % 8] % arp.length], sd * .9, "square", .035);
    } else {
      if (inBar === 0) bass(t, chord[0], bar, "sine");
      if (inBar % 4 === 0 && Math.random() < .42) lead(t, walk(S.scale), sd * 10, "sine", .06);
    }
  }

  function tick() {
    const S = STYLES[style], sd = 60 / S.bpm / 4;
    while (nextTime < ctx.currentTime + .12) {
      const sw = step % 2 ? S.swing * sd : 0;
      schedule(step, nextTime + sw);
      nextTime += sd; step++;
    }
  }

  async function play() {
    if (!ctx) init();
    if (ctx.state === "suspended") await ctx.resume();
    crackleGain.gain.setTargetAtTime(STYLES[style].crackle ? .5 : 0, ctx.currentTime, .3);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(vol * .9, ctx.currentTime, .6);
    step = 0; nextTime = ctx.currentTime + .08;
    clearInterval(timer); timer = setInterval(tick, 25);
    playing = true; ui(); save(); meter();
  }
  function pause() {
    playing = false; ui(); save();
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, .25);
    setTimeout(() => { if (!playing) { clearInterval(timer); ctx.suspend(); } }, 1200);
  }
  function nextStyle() {
    style = ORDER[(ORDER.indexOf(style) + 1) % ORDER.length]; save(); ui();
    if (playing && ctx) { crackleGain.gain.setTargetAtTime(STYLES[style].crackle ? .5 : 0, ctx.currentTime, .3); step = Math.ceil(step / 16) * 16; }
  }

  /* ---------- Reproductor ---------- */
  const el = document.createElement("div");
  el.className = "music"; el.id = "music";
  el.innerHTML = `
    <button class="m-play" aria-label="Reproducir música"><svg viewBox="0 0 24 24"><path class="pl" d="M8 5.5v13l11-6.5-11-6.5Z"/><g class="pa"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></g></svg></button>
    <div class="m-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="m-info"><b>Música</b><span class="m-name"></span></div>
    <button class="m-next" aria-label="Cambiar estilo de música" title="Cambiar estilo"><svg viewBox="0 0 24 24"><path d="M5 6v12l9-6-9-6Zm10 0h3v12h-3z"/></svg></button>
    <input class="m-vol" type="range" min="0" max="1" step="0.01" aria-label="Volumen">
    <div class="m-hint">Ponle música mientras exploras</div>`;
  document.body.appendChild(el);
  const bPlay = el.querySelector(".m-play"), bars = [...el.querySelectorAll(".m-eq i")], name = el.querySelector(".m-name"), vIn = el.querySelector(".m-vol"), hint = el.querySelector(".m-hint");
  vIn.value = vol;
  function ui() {
    el.classList.toggle("on", playing); name.textContent = STYLES[style].name;
    bPlay.setAttribute("aria-label", playing ? "Pausar música" : "Reproducir música");
  }
  bPlay.addEventListener("click", () => { hint.remove(); playing ? pause() : play(); });
  el.querySelector(".m-next").addEventListener("click", () => { hint.remove(); nextStyle(); if (!playing) play(); });
  vIn.addEventListener("input", () => { vol = +vIn.value; save(); if (ctx && playing) master.gain.setTargetAtTime(vol * .9, ctx.currentTime, .05); });
  ui();

  // Ecualizador y pulso visual con la música
  const data = new Uint8Array(64);
  function meter() {
    if (!playing) { bars.forEach(b => b.style.transform = ""); document.documentElement.style.setProperty("--lvl", 0); return; }
    analyser.getByteFrequencyData(data);
    bars.forEach((b, i) => { const v = data[2 + i * 5] / 255; b.style.transform = `scaleY(${.15 + v * .95})`; });
    const lvl = (data[1] + data[2] + data[3]) / 765;
    document.documentElement.style.setProperty("--lvl", lvl.toFixed(3));
    requestAnimationFrame(meter);
  }

  // Si la dejaste sonando, vuelve con el primer clic o tecla (los navegadores no permiten iniciar audio solo)
  if (saved.on) {
    hint.remove();
    const resume = e => { removeEventListener("pointerdown", resume, true); removeEventListener("keydown", resume, true);
      if (e.target && e.target.closest && e.target.closest("#music")) return; // el propio reproductor se encarga
      if (!playing) play(); };
    addEventListener("pointerdown", resume, true); addEventListener("keydown", resume, true);
  } else {
    setTimeout(() => hint.classList.add("show"), 3500);
    setTimeout(() => hint.classList.remove("show"), 12000);
  }
})();
