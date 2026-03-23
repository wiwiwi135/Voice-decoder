import { useState, useEffect, useRef, useCallback } from 'react';
import { AudioMode, CONFIG, getDigitForFrequency, THRESHOLD_DB, TOLERANCE } from './audio';

type DecoderState = 'IDLE' | 'RECEIVING';

export function useDecoder(mode: AudioMode) {
  const [isListening, setIsListening] = useState(false);
  const [decodedCode, setDecodedCode] = useState<string | null>(null);
  const [currentSequence, setCurrentSequence] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [spectrumData, setSpectrumData] = useState<Uint8Array | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef<number | null>(null);

  const stateRef = useRef<DecoderState>('IDLE');
  const bufferRef = useRef<string>('');
  const lastFreqRef = useRef<number | null>(null);
  const lastDetectionTimeRef = useRef<number>(0);

  const startListening = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();

      // High FFT size for better frequency resolution
      analyser.fftSize = 8192;
      analyser.smoothingTimeConstant = 0.2; // Low smoothing for fast response

      source.connect(analyser);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      streamRef.current = stream;
      setIsListening(true);
      stateRef.current = 'IDLE';
      bufferRef.current = '';
      setCurrentSequence('');
      setDecodedCode(null);

      const dataArray = new Float32Array(analyser.frequencyBinCount);
      const uintArray = new Uint8Array(analyser.frequencyBinCount);
      const sampleRate = ctx.sampleRate;
      const binWidth = sampleRate / analyser.fftSize;

      const conf = CONFIG[mode];
      const minBin = Math.floor(conf.MIN_FREQ / binWidth);
      const maxBin = Math.ceil(conf.MAX_FREQ / binWidth);

      const analyze = () => {
        if (!analyserRef.current) return;

        analyser.getFloatFrequencyData(dataArray);
        analyser.getByteFrequencyData(uintArray);

        // Extract spectrum for visualization
        const relevantSpectrum = uintArray.slice(minBin, maxBin + 1);
        setSpectrumData(relevantSpectrum);

        // Find peak frequency in our target range
        let peakValue = -Infinity;
        let peakBin = -1;
        for (let i = minBin; i <= maxBin; i++) {
          if (dataArray[i] > peakValue) {
            peakValue = dataArray[i];
            peakBin = i;
          }
        }

        const now = performance.now();

        if (peakValue > THRESHOLD_DB) {
          const peakFreq = peakBin * binWidth;

          // Check if it's the start marker
          if (Math.abs(peakFreq - conf.START_FREQ) <= TOLERANCE) {
            if (stateRef.current !== 'RECEIVING' || (now - lastDetectionTimeRef.current > 1000)) {
              stateRef.current = 'RECEIVING';
              bufferRef.current = '';
              setCurrentSequence('');
              lastFreqRef.current = conf.START_FREQ;
              lastDetectionTimeRef.current = now;
            }
          }
          // Check if it's the end marker
          else if (Math.abs(peakFreq - conf.END_FREQ) <= TOLERANCE) {
            if (stateRef.current === 'RECEIVING' && lastFreqRef.current !== conf.END_FREQ) {
              stateRef.current = 'IDLE';
              setDecodedCode(bufferRef.current);
              lastFreqRef.current = conf.END_FREQ;
              lastDetectionTimeRef.current = now;
            }
          }
          // Check if it's a digit
          else if (stateRef.current === 'RECEIVING') {
            const digit = getDigitForFrequency(peakFreq, mode);
            if (digit !== null) {
              const expectedFreq = conf.BASE_FREQ + digit * conf.STEP_FREQ;
              // Only register if it's a new tone (frequency changed or enough time passed since last gap)
              if (lastFreqRef.current !== expectedFreq || (now - lastDetectionTimeRef.current > 180)) {
                bufferRef.current += digit.toString();
                setCurrentSequence(bufferRef.current);
                lastFreqRef.current = expectedFreq;
                lastDetectionTimeRef.current = now;
              }
            }
          }
        } else {
          // Silence / Gap detected
          if (now - lastDetectionTimeRef.current > 50) {
             // Reset last frequency to allow repeating digits
             lastFreqRef.current = null;
          }
        }

        requestRef.current = requestAnimationFrame(analyze);
      };

      analyze();
    } catch (err) {
      console.error('Error accessing microphone:', err);
      setError('Microphone access denied or not available.');
      setIsListening(false);
    }
  }, [mode]);

  const stopListening = useCallback(() => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    if (audioCtxRef.current) audioCtxRef.current.close();

    setIsListening(false);
    setSpectrumData(null);
  }, []);

  useEffect(() => {
    return () => stopListening();
  }, [stopListening]);

  return {
    isListening,
    startListening,
    stopListening,
    decodedCode,
    currentSequence,
    error,
    spectrumData,
  };
}
