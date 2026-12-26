// A quiet cafe room and ceramic clinks, synthesised in the browser. No audio files.
let ctx, master, timer;

function room() {
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.2; }
  const source = Object.assign(ctx.createBufferSource(), { buffer, loop: true });
  const filter = Object.assign(ctx.createBiquadFilter(), { type: 'lowpass' });
  filter.frequency.value = 480;
  const gain = ctx.createGain();
  gain.gain.value = 0.11;
  source.connect(filter).connect(gain).connect(master);
  source.start();
}

export function clink(level = 0.12) {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const pitch = 1900 + Math.random() * 500;
  [[1, 1, 0.5], [2.32, 0.5, 0.28], [3.87, 0.25, 0.16]].forEach(([ratio, amp, decay]) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = pitch * ratio;
    gain.gain.setValueAtTime(level * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + decay);
  });
}

export async function setSound(on) {
  clearInterval(timer);
  if (!on) return ctx?.suspend();
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    room();
  }
  await ctx.resume();
  clink();
  timer = setInterval(() => { if (Math.random() < 0.35) clink(0.035); }, 3000);
}
