// Square-wave blips. beep(0) only wakes audio up, which browsers allow after a tap or key press.
export function createBeeper() {
  let ac = null;
  return (frequency) => {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!ac) ac = new Audio();
      if (!frequency) return void (ac.state === 'suspended' && ac.resume());
      const t = ac.currentTime,
        osc = ac.createOscillator(),
        gain = ac.createGain();
      osc.type = 'square';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.035, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (frequency < 200 ? 0.35 : 0.07));
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    } catch (e) {
      /* no sound is fine */
    }
  };
}
