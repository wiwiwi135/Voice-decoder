import { useState } from 'react';
import { Activity, Mic, Play, Square, Volume2, VolumeX, ShieldCheck, Info } from 'lucide-react';
import { AudioMode, playWatermark } from './lib/audio';
import { useDecoder } from './lib/useDecoder';
import { Visualizer } from './components/Visualizer';

export default function App() {
  const [mode, setMode] = useState<AudioMode>('ultrasonic');
  const [studentId, setStudentId] = useState('123456');
  const [isPlaying, setIsPlaying] = useState(false);

  const {
    isListening,
    startListening,
    stopListening,
    decodedCode,
    currentSequence,
    error,
    spectrumData,
  } = useDecoder(mode);

  const handlePlay = async () => {
    if (!studentId || isPlaying) return;
    setIsPlaying(true);
    try {
      await playWatermark(studentId, mode);
    } catch (err) {
      console.error('Playback failed', err);
    } finally {
      setIsPlaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/50 p-6">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="text-emerald-500" />
              Acoustic Steganography
            </h1>
            <p className="text-zinc-400 text-sm mt-1">
              Invisible audio watermarking proof-of-concept (FSK)
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-1">
            <button
              onClick={() => setMode('ultrasonic')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === 'ultrasonic'
                  ? 'bg-zinc-800 text-emerald-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <VolumeX size={16} />
              Ultrasonic (18k-22kHz)
            </button>
            <button
              onClick={() => setMode('audible')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                mode === 'audible'
                  ? 'bg-zinc-800 text-emerald-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Volume2 size={16} />
              Audible (3k-6kHz)
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        
        {/* Encoder Section */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-xl flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <Play className="text-emerald-500" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Encoder</h2>
              <p className="text-xs text-zinc-500 uppercase tracking-wider mt-1">Generate Watermark</p>
            </div>
          </div>

          <div className="space-y-4 flex-grow">
            <div>
              <label className="block text-sm font-medium text-zinc-400 mb-2">
                Student ID (Numeric Code)
              </label>
              <input
                type="text"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 123456"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-lg font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
              />
            </div>

            <div className="bg-zinc-950/50 border border-zinc-800/50 rounded-lg p-4 text-sm text-zinc-400 flex gap-3">
              <Info className="shrink-0 text-zinc-500" size={18} />
              <p>
                This will generate a sequence of tones. In <strong>Ultrasonic</strong> mode, you likely won't hear anything, but the decoder will pick it up.
              </p>
            </div>
          </div>

          <button
            onClick={handlePlay}
            disabled={isPlaying || !studentId}
            className="mt-6 w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
          >
            {isPlaying ? (
              <>
                <Activity className="animate-pulse" size={20} />
                Broadcasting Signal...
              </>
            ) : (
              <>
                <Volume2 size={20} />
                Play Watermark
              </>
            )}
          </button>
        </section>

        {/* Decoder Section */}
        <section className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 shadow-xl flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-500/10 rounded-lg">
              <Mic className="text-blue-500" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Decoder</h2>
              <p className="text-xs text-zinc-500 uppercase tracking-wider mt-1">Extract Watermark</p>
            </div>
          </div>

          <div className="space-y-6 flex-grow flex flex-col">
            {/* Visualizer */}
            <div className="h-32 w-full relative rounded-lg overflow-hidden border border-zinc-800 bg-black">
              <Visualizer data={spectrumData} color={isListening ? '#3b82f6' : '#333'} />
              {!isListening && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                  <span className="text-zinc-500 text-sm font-medium">Microphone Inactive</span>
                </div>
              )}
            </div>

            {/* Status & Output */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 flex-grow flex flex-col justify-center items-center text-center relative overflow-hidden">
              {isListening && (
                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                  </span>
                  <span className="text-xs text-blue-500 font-medium uppercase tracking-wider">Listening</span>
                </div>
              )}

              {error ? (
                <p className="text-red-400 text-sm">{error}</p>
              ) : (
                <>
                  <p className="text-zinc-500 text-sm mb-2 uppercase tracking-widest">Extracted Code</p>
                  <div className="h-16 flex items-center justify-center">
                    {decodedCode ? (
                      <span className="text-4xl font-mono text-emerald-400 font-bold tracking-widest">
                        {decodedCode}
                      </span>
                    ) : currentSequence ? (
                      <span className="text-4xl font-mono text-blue-400 font-bold tracking-widest animate-pulse">
                        {currentSequence}
                      </span>
                    ) : (
                      <span className="text-2xl font-mono text-zinc-700">
                        {isListening ? 'WAITING FOR SIGNAL...' : '---'}
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            onClick={isListening ? stopListening : startListening}
            className={`mt-6 w-full flex items-center justify-center gap-2 font-semibold py-3 px-4 rounded-lg transition-colors ${
              isListening
                ? 'bg-zinc-800 hover:bg-zinc-700 text-red-400'
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {isListening ? (
              <>
                <Square size={20} />
                Stop Listening
              </>
            ) : (
              <>
                <Mic size={20} />
                Start Listening
              </>
            )}
          </button>
        </section>

      </main>
    </div>
  );
}
