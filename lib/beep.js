let ctx;
// phones only allow sound after the person has tapped the page once
if (typeof window !== 'undefined') window.addEventListener('pointerdown', () => {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
});
export function beep(times = 3) {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if (!ctx) return;
  for (let n = 0; n < times; n++) {
    const o = ctx.createOscillator(), at = ctx.currentTime + n * 0.5;
    o.frequency.value = 880; o.connect(ctx.destination); o.start(at); o.stop(at + 0.3);
  }
}
