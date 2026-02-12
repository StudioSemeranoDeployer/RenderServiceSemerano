
import React, { useState, useRef } from 'react';
import { ServiceMode, Asset, HistoryItem, Language } from './types';
import { GeminiService } from './services/geminiService';
import LoadingOverlay from './components/LoadingOverlay';

const TRANSLATIONS = {
  [Language.ITA]: {
    title: 'StudioSemerano Architetti',
    subtitle: 'Laboratorio di Prototipazione Virtuale',
    editMode: 'Modifica Render',
    animateMode: 'Anima Scena',
    inputTitle: 'Input Progetto',
    inputDesc: 'Carica un render di base e applica trasformazioni spaziali.',
    dropText: 'Rilascia il render master qui',
    replaceText: 'Sostituisci Render Base',
    presets: 'Preset Atmosfera',
    designLogic: 'Logica di Progetto',
    clear: 'Cancella',
    placeholderEdit: 'Descrivi modifiche architettoniche, luci o materiali...',
    placeholderAnimate: 'Descrivi il percorso camera e il movimento ambientale...',
    synthesize: 'Sintetizza Vista',
    generateMotion: 'Genera Movimento',
    awaiting: 'Vista Master in attesa di sintesi',
    awaitingDesc: 'Il nostro motore neurale è pronto a processare la tua visione spaziale.',
    synthesizedAsset: 'Asset Sintetizzato',
    finalVis: 'Visualizzazione Finale',
    compare: 'Tieni per confrontare l\'originale',
    export: 'Esporta File',
    history: 'Cronologia Iterativa',
    original: 'Base Originale'
  },
  [Language.ENG]: {
    title: 'StudioSemerano Architetti',
    subtitle: 'Virtual Prototyping Laboratory',
    editMode: 'Edit Render',
    animateMode: 'Anima Scene',
    inputTitle: 'Project Input',
    inputDesc: 'Upload your architectural base still and apply spatial transformations.',
    dropText: 'Drop master render here',
    replaceText: 'Replace Base Render',
    presets: 'Atmosphere Presets',
    designLogic: 'Design Logic',
    clear: 'Clear',
    placeholderEdit: 'Describe architectural changes, lighting, or materials...',
    placeholderAnimate: 'Describe camera path and environmental motion...',
    synthesize: 'Synthesize View',
    generateMotion: 'Generate Motion',
    awaiting: 'Master View Awaiting Synthesis',
    awaitingDesc: 'Our neural engine is ready to process your spatial vision.',
    synthesizedAsset: 'Synthesized Asset',
    finalVis: 'Final Visualization',
    compare: 'Hold to Compare Original',
    export: 'Export File',
    history: 'Iterative History',
    original: 'Original Base'
  }
};

const PRESETS = {
  [ServiceMode.EDIT]: [
    { label: 'Golden Hour', prompt: 'Bask the scene in warm, low-angle golden hour sunlight with long soft shadows.' },
    { label: 'Minimalist White', prompt: 'Clean white plaster walls, minimalist aesthetic, bright diffused daylight.' },
    { label: 'Rainy Night', prompt: 'Slick wet pavements, dramatic reflections, moody rainy night atmosphere with streetlights.' },
    { label: 'Scandinavian', prompt: 'Light wood textures, warm interior lighting, soft overcast exterior lighting.' },
  ],
  [ServiceMode.ANIMATE]: [
    { label: 'Cinematic Pan', prompt: 'A slow, majestic cinematic pan across the facade showing light reflecting off glass.' },
    { label: 'Dusk Walkthrough', prompt: 'A smooth walkthrough approach as lights inside the building begin to glow at dusk.' },
    { label: 'Aerial Orbit', prompt: 'An elegant aerial orbit around the structure, highlighting the roofline and landscape.' },
  ]
};

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(Language.ITA);
  const [mode, setMode] = useState<ServiceMode>(ServiceMode.EDIT);
  const [inputImage, setInputImage] = useState<string | null>(null);
  const [inputMimeType, setInputMimeType] = useState<string>('image/png');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [result, setResult] = useState<Asset | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const t = TRANSLATIONS[lang];

  const processFile = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      setInputMimeType(file.type);
      const reader = new FileReader();
      reader.onload = (event) => {
        setInputImage(event.target?.result as string);
        setResult(null);
        setShowOriginal(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleProcess = async () => {
    if (!inputImage) {
      setError(lang === Language.ITA ? "Carica prima un render architettonico." : "Please upload an architectural still first.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      let finalAsset: Asset;
      if (mode === ServiceMode.EDIT) {
        setStatus(lang === Language.ITA ? "Analisi composizione spaziale..." : "Analyzing spatial composition...");
        const editedUrl = await GeminiService.editImage(inputImage, prompt, inputMimeType);
        finalAsset = { url: editedUrl, type: 'image', prompt, timestamp: Date.now() };
      } else {
        // Obbligatorio verificare la selezione della chiave API per i modelli Veo.
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
          await window.aistudio.openSelectKey();
          // Procediamo assumendo che la selezione sia andata a buon fine per evitare race conditions.
        }
        
        const videoUrl = await GeminiService.animateImage(
          inputImage, 
          prompt, 
          inputMimeType, 
          aspectRatio,
          (s) => setStatus(s)
        );
        finalAsset = { url: videoUrl, type: 'video', prompt, timestamp: Date.now() };
      }

      setResult(finalAsset);
      setHistory(prev => [{ ...finalAsset, id: Math.random().toString(36).substr(2, 9) }, ...prev].slice(0, 10));
    } catch (err: any) {
      // Gestione errore chiave mancante/non trovata specifica per modelli a pagamento/Veo.
      if (err.message?.includes("Requested entity was not found.")) {
        await window.aistudio.openSelectKey();
      }
      setError(err.message || "An error occurred.");
    } finally {
      setLoading(false);
      setStatus('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col selection:bg-amber-200 selection:text-black">
      {loading && <LoadingOverlay message={status} />}

      {/* Header */}
      <header className="px-6 py-8 md:px-12 border-b border-white/5 flex flex-col md:flex-row justify-between items-center gap-6 bg-black/50 backdrop-blur-xl sticky top-0 z-40">
        <div className="text-center md:text-left">
          <h1 className="serif text-3xl md:text-4xl tracking-tight bg-gradient-to-r from-white via-white to-amber-200/50 bg-clip-text text-transparent">
            {t.title}
          </h1>
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 mt-1 font-bold">{t.subtitle}</p>
        </div>
        
        <div className="flex items-center gap-6">
          {/* Language Toggle */}
          <div className="flex bg-white/5 rounded-full p-1 border border-white/10">
            <button onClick={() => setLang(Language.ITA)} className={`px-3 py-1 rounded-full text-[9px] font-bold tracking-widest transition-all ${lang === Language.ITA ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}>ITA</button>
            <button onClick={() => setLang(Language.ENG)} className={`px-3 py-1 rounded-full text-[9px] font-bold tracking-widest transition-all ${lang === Language.ENG ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}>ENG</button>
          </div>

          <nav className="flex gap-1 p-1 bg-white/5 rounded-full border border-white/10">
            <button
              onClick={() => { setMode(ServiceMode.EDIT); setResult(null); setShowOriginal(false); }}
              className={`px-6 md:px-8 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${
                mode === ServiceMode.EDIT ? 'bg-white text-black shadow-lg shadow-white/10' : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.editMode}
            </button>
            <button
              onClick={() => { setMode(ServiceMode.ANIMATE); setResult(null); setShowOriginal(false); }}
              className={`px-6 md:px-8 py-2.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all ${
                mode === ServiceMode.ANIMATE ? 'bg-white text-black shadow-lg shadow-white/10' : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.animateMode}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        
        {/* Left Column: Input */}
        <section className="lg:col-span-4 space-y-10">
          <div className="space-y-4">
            <h2 className="serif text-3xl font-light">{t.inputTitle}</h2>
            <p className="text-white/50 leading-relaxed font-light text-sm">
              {t.inputDesc}
            </p>
          </div>

          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files?.[0]; if (f) processFile(f); }}
            className={`relative aspect-[4/3] w-full glass rounded-3xl overflow-hidden cursor-pointer group transition-all duration-500 flex flex-col items-center justify-center p-4 ${
              !inputImage ? 'border-dashed border-white/10' : 'border-transparent shadow-2xl'
            } ${isDragging ? 'bg-white/10 border-amber-200/50 scale-[1.02]' : ''}`}
          >
            <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
            {inputImage ? (
              <img src={inputImage} alt="Input" className="absolute inset-0 w-full h-full object-cover grayscale-[0.5] group-hover:grayscale-0 transition-all duration-700" />
            ) : (
              <div className="flex flex-col items-center gap-6 text-white/20 group-hover:text-amber-200/40 transition-all">
                <div className="w-20 h-20 rounded-full border border-white/10 flex items-center justify-center group-hover:border-amber-200/20 transition-all">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <span className="uppercase text-[9px] tracking-[0.4em] font-black">{t.dropText}</span>
              </div>
            )}
            {inputImage && (
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <span className="text-[10px] uppercase tracking-[0.3em] bg-white text-black px-6 py-3 rounded-full font-bold">{t.replaceText}</span>
              </div>
            )}
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              <label className="text-[10px] uppercase tracking-[0.4em] text-white/20 font-black">{t.presets}</label>
              <div className="flex flex-wrap gap-2">
                {PRESETS[mode].map((preset) => (
                  <button key={preset.label} onClick={() => setPrompt(preset.prompt)} className="px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-bold border border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/20 transition-all text-white/60 hover:text-white">
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <label className="text-[10px] uppercase tracking-[0.4em] text-white/20 font-black">{t.designLogic}</label>
                <button onClick={() => setPrompt('')} className="text-[9px] uppercase tracking-widest text-white/20 hover:text-amber-200 transition-colors">{t.clear}</button>
              </div>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={mode === ServiceMode.EDIT ? t.placeholderEdit : t.placeholderAnimate}
                className="w-full h-32 bg-white/5 border border-white/10 rounded-3xl p-6 text-sm font-light focus:outline-none focus:border-amber-200/30 transition-all resize-none placeholder:text-white/10"
              />
            </div>

            {error && (
              <div className="p-5 bg-red-500/5 border border-red-500/20 text-red-400 text-[10px] uppercase tracking-widest rounded-2xl flex items-center gap-4">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/></svg>
                {error}
              </div>
            )}

            <button
              onClick={handleProcess}
              disabled={loading || !inputImage}
              className="w-full py-6 bg-white text-black text-[11px] font-black uppercase tracking-[0.5em] rounded-3xl hover:bg-amber-100 hover:scale-[1.01] transition-all disabled:opacity-20 disabled:cursor-not-allowed shadow-2xl shadow-white/5"
            >
              {mode === ServiceMode.EDIT ? t.synthesize : t.generateMotion}
            </button>
          </div>
        </section>

        {/* Right Column: Result */}
        <section className="lg:col-span-8 flex flex-col h-full space-y-12">
          <div className="flex-1 flex flex-col justify-center">
            {!result && !loading && (
              <div className="h-full min-h-[500px] glass rounded-[40px] flex flex-col items-center justify-center text-center p-16 border-dashed">
                <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center mb-8 border border-white/5">
                  <svg className="w-10 h-10 text-white/10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <h3 className="serif text-3xl font-light mb-4">{t.awaiting}</h3>
                <p className="text-white/30 text-sm font-light max-w-sm mx-auto leading-relaxed">{t.awaitingDesc}</p>
              </div>
            )}

            {result && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-1000">
                <div className="flex items-end justify-between px-2">
                  <div className="space-y-1">
                    <p className="text-[10px] uppercase tracking-[0.4em] text-white/30 font-black">{t.synthesizedAsset}</p>
                    <h3 className="serif text-2xl font-light">{t.finalVis}</h3>
                  </div>
                  <div className="flex gap-4">
                    {mode === ServiceMode.EDIT && (
                      <button onMouseDown={() => setShowOriginal(true)} onMouseUp={() => setShowOriginal(false)} onMouseLeave={() => setShowOriginal(false)} className="px-6 py-3 rounded-full text-[10px] uppercase tracking-widest font-bold border border-white/10 hover:border-white/30 transition-all bg-white/5">
                        {t.compare}
                      </button>
                    )}
                    <a href={result.url} download={`StudioSemerano_${Date.now()}.${result.type === 'image' ? 'png' : 'mp4'}`} className="px-6 py-3 rounded-full text-[10px] uppercase tracking-widest font-bold bg-white text-black hover:bg-amber-100 transition-all shadow-xl shadow-white/5">
                      {t.export}
                    </a>
                  </div>
                </div>

                <div className="glass rounded-[40px] overflow-hidden aspect-[16/9] bg-black shadow-2xl relative border-white/10">
                  {showOriginal && mode === ServiceMode.EDIT ? (
                    <img src={inputImage!} alt="Original" className="w-full h-full object-contain animate-in fade-in duration-300" />
                  ) : result.type === 'image' ? (
                    <img src={result.url} alt="Result" className="w-full h-full object-contain animate-in zoom-in-95 duration-700" />
                  ) : (
                    <video src={result.url} controls autoPlay loop className="w-full h-full object-contain" />
                  )}
                  {showOriginal && <div className="absolute top-8 left-8 px-4 py-2 bg-black/80 text-[9px] uppercase tracking-widest font-black rounded-full border border-white/20">{t.original}</div>}
                </div>
              </div>
            )}
          </div>

          {history.length > 0 && (
            <div className="space-y-6 pt-8 border-t border-white/5">
              <p className="text-[10px] uppercase tracking-[0.4em] text-white/20 font-black">{t.history}</p>
              <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                {history.map((item) => (
                  <button key={item.id} onClick={() => { setResult(item); setShowOriginal(false); }} className={`flex-shrink-0 w-40 aspect-[16/9] rounded-2xl overflow-hidden glass border-2 transition-all hover:scale-105 ${result?.url === item.url ? 'border-amber-200/50' : 'border-white/5 hover:border-white/20'}`}>
                    {item.type === 'image' ? <img src={item.url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center bg-white/5"><svg className="w-6 h-6 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round"/></svg></div>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="px-12 py-12 border-t border-white/5 bg-black/40">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="space-y-2 text-center md:text-left">
            <p className="text-[11px] text-white uppercase tracking-[0.5em] font-black">{t.title}</p>
            <p className="text-[10px] text-white/20 uppercase tracking-[0.2em]">Milano | Roma | Digital Hub</p>
          </div>
          <div className="flex gap-12 text-center md:text-left">
             <div className="flex flex-col gap-2">
              <span className="text-[8px] text-white/20 uppercase tracking-widest font-black">Open Source</span>
              <a href="https://ai.google.dev" target="_blank" className="text-[10px] text-white/40 hover:text-white transition-colors uppercase tracking-widest">Gemini API</a>
            </div>
          </div>
          <p className="text-[9px] text-white/10 uppercase tracking-widest">
            © {new Date().getFullYear()} StudioSemerano Architetti. Design & Neural Computation.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
