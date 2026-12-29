let ctx, noise, engineGain, engineFilter, nextBeep = 0;

function start() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.frequency.value = 300;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  src.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  src.start();
}
addEventListener("pointerdown", start);
addEventListener("keydown", start);

function fade(node, volume, length) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
  node.connect(gain).connect(ctx.destination);
  node.start();
  node.stop(ctx.currentTime + length);
}

function tone(type, from, to, length, volume) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + length);
  fade(osc, volume, length);
}

function burst(cutoff, length, volume) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.frequency.value = cutoff;
  src.connect(filter);
  fade(filter, volume, length);
}

export const sfx = {
  shot: () => tone("square", 900, 180, 0.12, 0.08),
  special: () => { tone("sawtooth", 120, 700, 0.55, 0.15); burst(2000, 0.55, 0.15); },
  missile: () => burst(1200, 0.6, 0.25),
  boom: () => { burst(600, 0.7, 0.5); tone("sine", 140, 35, 0.5, 0.3); },
  hit: () => tone("triangle", 220, 60, 0.2, 0.3),
  tick(playing, boosting, health) {
    if (!ctx) return;
    const t = ctx.currentTime;
    engineGain.gain.setTargetAtTime(playing ? (boosting ? 0.25 : 0.1) : 0, t, 0.1);
    engineFilter.frequency.setTargetAtTime(boosting ? 900 : 300, t, 0.2);
    if (playing && health < 0.3 && t > nextBeep) {
      tone("square", 1000, 1000, 0.15, 0.08);
      nextBeep = t + 0.8;
    }
  },
};
