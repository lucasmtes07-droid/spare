/** The press, synthesised: a low thud, a burst of noise and a few metal partials. Off until someone turns it on. */
let audio: AudioContext | null = null;
export function clang() {
  audio ??= new AudioContext();
  void audio.resume();
  const now = audio.currentTime, out = audio.createGain(); out.gain.value = 0.5; out.connect(audio.destination);
  const tone = (from: number, to: number, volume: number, seconds: number, type: OscillatorType = 'sine') => {
    const o = audio!.createOscillator(), g = audio!.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + seconds);
    g.gain.setValueAtTime(volume, now); g.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    o.connect(g).connect(out); o.start(now); o.stop(now + seconds);
  };
  tone(120, 34, 0.9, 0.45);
  for (const [f, v, s] of [[412, 0.16, 1.3], [667, 0.12, 1.1], [1093, 0.09, 0.9], [1761, 0.06, 0.7], [2857, 0.04, 0.45]]) tone(f, f * 0.995, v, s, 'triangle');
  const noise = audio.createBuffer(1, audio.sampleRate * 0.12, audio.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const burst = audio.createBufferSource(); burst.buffer = noise; burst.connect(out); burst.start(now);
}
