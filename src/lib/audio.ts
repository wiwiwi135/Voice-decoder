export type AudioMode = 'ultrasonic' | 'audible';

export const CONFIG = {
  ultrasonic: {
    START_FREQ: 18500,
    BASE_FREQ: 19000,
    STEP_FREQ: 200,
    END_FREQ: 21500,
    MIN_FREQ: 18000,
    MAX_FREQ: 22000,
  },
  audible: {
    START_FREQ: 3000,
    BASE_FREQ: 3500,
    STEP_FREQ: 200,
    END_FREQ: 6000,
    MIN_FREQ: 2500,
    MAX_FREQ: 6500,
  },
};

export const TONE_DURATION = 0.15; // 150ms
export const GAP_DURATION = 0.05; // 50ms
export const TOLERANCE = 50; // Hz tolerance for detection
export const THRESHOLD_DB = -70; // Minimum volume to register a tone

export function getFrequencyForDigit(digit: number, mode: AudioMode) {
  return CONFIG[mode].BASE_FREQ + digit * CONFIG[mode].STEP_FREQ;
}

export function getDigitForFrequency(freq: number, mode: AudioMode) {
  const conf = CONFIG[mode];
  const digit = Math.round((freq - conf.BASE_FREQ) / conf.STEP_FREQ);
  const expectedFreq = conf.BASE_FREQ + digit * conf.STEP_FREQ;
  if (digit >= 0 && digit <= 9 && Math.abs(freq - expectedFreq) <= TOLERANCE) {
    return digit;
  }
  return null;
}

export async function playWatermark(code: string, mode: AudioMode) {
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.type = 'sine';
  oscillator.start();

  let startTime = ctx.currentTime + 0.1;
  const conf = CONFIG[mode];

  // Start marker
  oscillator.frequency.setValueAtTime(conf.START_FREQ, startTime);
  gainNode.gain.setValueAtTime(1, startTime);
  startTime += TONE_DURATION;
  gainNode.gain.setValueAtTime(0, startTime);
  startTime += GAP_DURATION;

  // Digits
  for (let i = 0; i < code.length; i++) {
    const digit = parseInt(code[i], 10);
    if (isNaN(digit)) continue;

    const freq = getFrequencyForDigit(digit, mode);
    oscillator.frequency.setValueAtTime(freq, startTime);
    gainNode.gain.setValueAtTime(1, startTime);
    startTime += TONE_DURATION;
    gainNode.gain.setValueAtTime(0, startTime);
    startTime += GAP_DURATION;
  }

  // End marker
  oscillator.frequency.setValueAtTime(conf.END_FREQ, startTime);
  gainNode.gain.setValueAtTime(1, startTime);
  startTime += TONE_DURATION;
  gainNode.gain.setValueAtTime(0, startTime);

  oscillator.stop(startTime);

  return new Promise<void>((resolve) => {
    oscillator.onended = () => {
      ctx.close();
      resolve();
    };
  });
}
