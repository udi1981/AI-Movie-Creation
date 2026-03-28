/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { 
  Sparkles, 
  Upload, 
  Video, 
  Languages, 
  Loader2, 
  Download, 
  CheckCircle2, 
  AlertCircle,
  Camera,
  Wand2,
  Film,
  Search,
  ChevronRight,
  ChevronLeft,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from './lib/utils';

// --- Types ---

type Style = {
  id: string;
  name: string;
  nameHe: string;
  description: string;
  descriptionHe: string;
  promptSuffix: string;
  icon: React.ReactNode;
};

type AppState = 'IDLE' | 'EXTRACTING_CHARACTERS' | 'GENERATING_AVATARS' | 'APPROVING_AVATARS' | 'ANALYZING' | 'GENERATING' | 'COMPLETED' | 'ERROR';

type Character = {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  approved: boolean;
};

// --- Constants ---

const STYLES: Style[] = [
  {
    id: 'realistic',
    name: 'Realistic',
    nameHe: 'ריאליסטי',
    description: 'Cinematic, high-detail, lifelike video.',
    descriptionHe: 'קולנועי, פירוט גבוה, וידאו שנראה אמיתי.',
    promptSuffix: 'hyper-realistic, 8k resolution, cinematic lighting, professional color grading, highly detailed textures, natural movement.',
    icon: <Camera className="w-6 h-6" />
  },
  {
    id: 'pixar',
    name: 'Pixar Style',
    nameHe: 'סגנון פקסאר',
    description: 'Cute, 3D animated Hollywood style.',
    descriptionHe: 'חמוד, אנימציית תלת-מימד בסגנון הוליוודי.',
    promptSuffix: 'Pixar style 3D animation, Disney character design, vibrant colors, soft lighting, expressive facial features, whimsical atmosphere.',
    icon: <Sparkles className="w-6 h-6" />
  },
  {
    id: 'fantasy',
    name: 'Fantasy',
    nameHe: 'פנטזיה',
    description: 'Magical, dreamlike, otherworldly.',
    descriptionHe: 'קסום, חלומי, מעולם אחר.',
    promptSuffix: 'fantasy world, magical aura, ethereal lighting, glowing particles, epic scale, dreamlike atmosphere, surreal beauty.',
    icon: <Wand2 className="w-6 h-6" />
  }
];

const LANGUAGES = {
  en: {
    title: 'MagicMovie AI',
    subtitle: 'Create magical birthday videos with AI',
    selectStyle: 'Select Style',
    uploadImage: 'Upload Photo',
    enterPrompt: 'What should happen?',
    placeholder: 'e.g., Happy birthday to Noam with Gal Gadot in a magical forest',
    generate: 'Create Movie',
    analyzing: 'Analyzing your request...',
    generating: 'Generating your AI movie (this may take a few minutes)...',
    completed: 'Your movie is ready!',
    error: 'Something went wrong. Please try again.',
    download: 'Download Video',
    reset: 'Start Over',
    selectKey: 'Select API Key to Start',
    billingInfo: 'Video generation requires a paid Google Cloud project API key.',
    step: 'Step',
    celebritySearch: 'Searching for celebrity details...',
    promptEngineering: 'Crafting the perfect AI prompt...',
    extracting: 'Identifying characters in your script...',
    generatingAvatars: 'Creating realistic avatars for your characters...',
    approveAvatars: 'Approve Character Avatars',
    approve: 'Approve',
    regenerate: 'Regenerate',
    estimatedLength: 'Estimated video length:',
    seconds: 'seconds',
    proceed: 'Generate Video',
    characterName: 'Character:',
    characterDesc: 'Description:',
    realistic: 'Realistic',
    pixar: 'Pixar',
    fantasy: 'Fantasy'
  },
  he: {
    title: 'MagicMovie AI',
    subtitle: 'צרו סרטוני יום הולדת קסומים עם AI',
    selectStyle: 'בחרו סגנון',
    uploadImage: 'העלו תמונה',
    enterPrompt: 'מה יקרה בסרטון?',
    placeholder: 'למשל: יום הולדת שמח לנועם עם גל גדות ביער קסום',
    generate: 'צור סרטון',
    analyzing: 'מנתח את הבקשה שלך...',
    generating: 'מייצר את סרטון ה-AI (זה עשוי לקחת כמה דקות)...',
    completed: 'הסרטון שלך מוכן!',
    error: 'משהו השתבש. נסה שוב.',
    download: 'הורד סרטון',
    reset: 'התחל מחדש',
    selectKey: 'בחר מפתח API כדי להתחיל',
    billingInfo: 'יצירת וידאו דורשת מפתח API מפרויקט Google Cloud בתשלום.',
    step: 'שלב',
    celebritySearch: 'מחפש פרטים על המפורסם...',
    promptEngineering: 'בונה את הפרומפט המושלם...',
    extracting: 'מזהה דמויות בתסריט...',
    generatingAvatars: 'מייצר אווטארים ריאליסטיים לדמויות...',
    approveAvatars: 'אשרו את הדמויות לסרטון',
    approve: 'אשר דמות',
    regenerate: 'ייצר שוב',
    estimatedLength: 'אורך סרטון מוערך:',
    seconds: 'שניות',
    proceed: 'צור סרטון סופי',
    characterName: 'דמות:',
    characterDesc: 'תיאור:',
    realistic: 'ריאליסטי',
    pixar: 'פקסאר',
    fantasy: 'פנטזיה'
  }
};

// --- Components ---

export default function App() {
  const [lang, setLang] = useState<'en' | 'he'>('he');
  const [style, setStyle] = useState<Style>(STYLES[0]);
  const [images, setImages] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [state, setState] = useState<AppState>('IDLE');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasKey, setHasKey] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [estimatedLength, setEstimatedLength] = useState<number>(0);

  const t = LANGUAGES[lang];
  const isRtl = lang === 'he';

  useEffect(() => {
    checkKey();
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const handlePaste = (e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            const reader = new FileReader();
            reader.onloadend = () => {
              setImages(prev => [...prev, reader.result as string]);
            };
            reader.readAsDataURL(blob);
          }
        }
      }
    }
  };

  const checkKey = async () => {
    const win = window as any;
    if (win.aistudio?.hasSelectedApiKey) {
      const selected = await win.aistudio.hasSelectedApiKey();
      setHasKey(selected);
    }
  };

  const handleSelectKey = async () => {
    const win = window as any;
    if (win.aistudio?.openSelectKey) {
      await win.aistudio.openSelectKey();
      setHasKey(true);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      Array.from(files).forEach(file => {
        const reader = new FileReader();
        reader.onloadend = () => {
          setImages(prev => [...prev, reader.result as string]);
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const startWorkflow = async () => {
    if (!prompt) return;
    setState('EXTRACTING_CHARACTERS');
    setProgressMsg(t.extracting);
    setError(null);

    try {
      const apiKey = (process.env as any).API_KEY || process.env.GEMINI_API_KEY;
      const ai = new GoogleGenAI({ apiKey });

      // 1. Extract characters and estimate length
      const extractionContents: any[] = [
        { text: `Analyze this script: "${prompt}".
        1. Identify the main characters (up to 3). Only identify characters that are essential to the script.
        2. Provide a detailed physical description for each character to be used for hyper-realistic image generation.
        3. If reference images are provided, map each character to the most relevant person in the images.
        4. Estimate the total video length in seconds based on the script complexity (usually 5-15 seconds).
        Return the result as a JSON object with "characters" (array of {name, description}) and "estimatedLength" (number).` }
      ];

      images.forEach(img => {
        extractionContents.push({
          inlineData: {
            data: img.split(',')[1],
            mimeType: img.split(';')[0].split(':')[1]
          }
        });
      });

      const extractionResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: { parts: extractionContents },
        config: {
          responseMimeType: "application/json"
        }
      });

      const rawText = extractionResponse.text || '{}';
      const cleanJson = rawText.replace(/```json\n?|```/g, '').trim();
      const data = JSON.parse(cleanJson);
      const extractedChars = (data.characters || []).map((c: any, i: number) => ({
        id: `char-${i}`,
        name: c.name,
        description: c.description,
        approved: false
      }));

      setCharacters(extractedChars);
      setEstimatedLength(data.estimatedLength || 10);
      
      // 2. Generate Avatars
      setState('GENERATING_AVATARS');
      setProgressMsg(t.generatingAvatars);

      const updatedChars = [...extractedChars];
      for (let i = 0; i < updatedChars.length; i++) {
        const char = updatedChars[i];
        
        const contents: any[] = [
          { text: `Hyper-realistic portrait of ${char.name}. ${char.description}. Maintain 100% facial similarity and identity to the relevant person in the provided reference images. Cinematic lighting, 8k, professional photography.` }
        ];

        images.forEach(img => {
          contents.push({
            inlineData: {
              data: img.split(',')[1],
              mimeType: img.split(';')[0].split(':')[1]
            }
          });
        });

        const imgResponse = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: contents },
        });

        for (const part of imgResponse.candidates?.[0]?.content?.parts || []) {
          if (part.inlineData) {
            updatedChars[i].imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
        setCharacters([...updatedChars]); // Update UI incrementally
      }

      setState('APPROVING_AVATARS');
    } catch (err: any) {
      console.error("Workflow Error:", err);
      if (err.message?.includes("Requested entity was not found")) {
        setHasKey(false);
        setError("API Key issue. Please select your key again.");
      } else {
        setError(err.message || "Failed to analyze script");
      }
      setState('ERROR');
    }
  };

  const regenerateAvatar = async (index: number) => {
    try {
      const apiKey = (process.env as any).API_KEY || process.env.GEMINI_API_KEY;
      const ai = new GoogleGenAI({ apiKey });
      const char = characters[index];
      
      const contents: any[] = [
        { text: `Hyper-realistic portrait of ${char.name}. ${char.description}. Maintain 100% facial similarity and identity to the relevant person in the provided reference images. Cinematic lighting, 8k, professional photography. Variation.` }
      ];

      images.forEach(img => {
        contents.push({
          inlineData: {
            data: img.split(',')[1],
            mimeType: img.split(';')[0].split(':')[1]
          }
        });
      });

      const imgResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: contents },
      });

      const updatedChars = [...characters];
      for (const part of imgResponse.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          updatedChars[index].imageUrl = `data:image/png;base64,${part.inlineData.data}`;
          updatedChars[index].approved = false;
          break;
        }
      }
      setCharacters(updatedChars);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleApprove = (index: number) => {
    const updated = [...characters];
    updated[index].approved = !updated[index].approved;
    setCharacters(updated);
  };

  const generateFinalVideo = async () => {
    setState('GENERATING');
    setProgressMsg(t.generating);

    try {
      const apiKey = (process.env as any).API_KEY || process.env.GEMINI_API_KEY;
      const ai = new GoogleGenAI({ apiKey });

      // Build reference images from approved avatars
      const approvedAvatars = characters.filter(c => c.approved && c.imageUrl);
      
      // 1. Final Prompt Engineering
      const analysisResponse = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Create a highly detailed English prompt for a video generation model (Veo) based on this script: "${prompt}".
        Include interactions between these characters: ${approvedAvatars.map(c => c.name).join(', ')}.
        Maintain 100% visual consistency and identity to the provided reference images for each character.
        Apply the style: ${style.promptSuffix}.
        The video should be realistic and cinematic.`,
      });

      const finalPrompt = analysisResponse.text || prompt;

      // 2. Veo Generation
      const referenceImages = approvedAvatars.map(c => ({
        image: {
          imageBytes: c.imageUrl!.split(',')[1],
          mimeType: 'image/png'
        },
        referenceType: "ASSET" as any
      }));

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-generate-preview', // Use full model for reference images
        prompt: finalPrompt,
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '16:9',
          referenceImages: referenceImages.length > 0 ? referenceImages : undefined
        }
      });

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
      }

      if (operation.error) throw new Error((operation.error as any).message);

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const videoResponse = await fetch(downloadLink, {
          method: 'GET',
          headers: { 'x-goog-api-key': apiKey || '' },
        });
        const blob = await videoResponse.blob();
        setVideoUrl(URL.createObjectURL(blob));
        setState('COMPLETED');
      } else {
        throw new Error("No video link returned");
      }
    } catch (err: any) {
      console.error("Video Generation Error:", err);
      if (err.message?.includes("Requested entity was not found")) {
        setHasKey(false);
        setError("API Key issue. Please select your key again.");
      } else {
        setError(err.message || "Failed to generate video");
      }
      setState('ERROR');
    }
  };

  const reset = () => {
    setState('IDLE');
    setVideoUrl(null);
    setError(null);
    setImages([]);
    setPrompt('');
  };

  if (!hasKey) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass p-8 rounded-3xl max-w-md w-full text-center space-y-6"
        >
          <div className="w-20 h-20 bg-magic-purple/20 rounded-full flex items-center justify-center mx-auto">
            <Video className="w-10 h-10 text-magic-purple" />
          </div>
          <h1 className="text-3xl font-bold magic-text">{t.title}</h1>
          <p className="text-slate-400">{t.billingInfo}</p>
          <button 
            onClick={handleSelectKey}
            className="w-full py-4 bg-gradient-to-r from-magic-blue to-magic-purple rounded-xl font-bold hover:scale-105 transition-transform flex items-center justify-center gap-2"
          >
            <Languages className="w-5 h-5" />
            {t.selectKey}
          </button>
          <a 
            href="https://ai.google.dev/gemini-api/docs/billing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-xs text-slate-500 hover:underline block"
          >
            Learn about Gemini API billing
          </a>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen p-4 md:p-8 max-w-5xl mx-auto", isRtl && "rtl")}>
      {/* Header */}
      <header className="flex justify-between items-center mb-12">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-magic-purple rounded-lg">
            <Film className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight magic-text">{t.title}</h1>
        </div>
        <button 
          onClick={() => setLang(lang === 'en' ? 'he' : 'en')}
          className="p-2 glass rounded-full hover:bg-white/20 transition-colors"
        >
          <Languages className="w-6 h-6" />
        </button>
      </header>

      <main>
        <AnimatePresence mode="wait">
          {state === 'IDLE' && (
            <motion.div 
              key="idle"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              {/* Style Selector */}
              <section>
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-magic-blue/20 flex items-center justify-center text-sm">1</span>
                  {t.selectStyle}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {STYLES.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setStyle(s)}
                      className={cn(
                        "p-6 rounded-2xl text-left transition-all border-2",
                        style.id === s.id 
                          ? "bg-magic-purple/20 border-magic-purple shadow-lg shadow-magic-purple/20" 
                          : "glass border-transparent hover:border-white/20",
                        isRtl && "text-right"
                      )}
                    >
                      <div className={cn("mb-4 p-3 rounded-xl inline-block", style.id === s.id ? "bg-magic-purple text-white" : "bg-white/10")}>
                        {s.icon}
                      </div>
                      <h3 className="font-bold text-lg mb-1">{isRtl ? s.nameHe : s.name}</h3>
                      <p className="text-sm text-slate-400">{isRtl ? s.descriptionHe : s.description}</p>
                    </button>
                  ))}
                </div>
              </section>

              {/* Script Input */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-magic-pink/20 flex items-center justify-center text-sm">2</span>
                    {t.enterPrompt}
                  </h2>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={t.placeholder}
                    className="w-full h-64 p-6 glass rounded-3xl resize-none focus:outline-none focus:ring-2 focus:ring-magic-blue transition-all"
                  />
                </div>

                <div>
                  <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full bg-magic-blue/20 flex items-center justify-center text-sm">3</span>
                    {t.uploadImage}
                  </h2>
                  <div className="space-y-4">
                    <label className={cn(
                      "relative flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-3xl cursor-pointer transition-all overflow-hidden",
                      "border-white/20 hover:border-white/40 glass"
                    )}>
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <Upload className="w-8 h-8 text-slate-400 mb-2" />
                        <p className="text-sm text-slate-400 font-semibold">{t.uploadImage}</p>
                        <p className="text-xs text-slate-500 mt-1">PNG, JPG or Screenshot (Paste Ctrl+V)</p>
                      </div>
                      <input type="file" className="hidden" accept="image/*" multiple onChange={handleImageUpload} />
                    </label>

                    {images.length > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {images.map((img, idx) => (
                          <div key={idx} className="relative aspect-square rounded-xl overflow-hidden group">
                            <img src={img} alt={`Upload ${idx}`} className="w-full h-full object-cover" />
                            <button 
                              onClick={() => removeImage(idx)}
                              className="absolute top-1 right-1 p-1 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="w-4 h-4 text-white" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <button
                disabled={!prompt}
                onClick={startWorkflow}
                className={cn(
                  "w-full py-6 rounded-2xl font-bold text-xl flex items-center justify-center gap-3 transition-all",
                  prompt 
                    ? "bg-gradient-to-r from-magic-blue via-magic-purple to-magic-pink hover:scale-[1.02] active:scale-[0.98]" 
                    : "bg-slate-800 text-slate-500 cursor-not-allowed"
                )}
              >
                <Search className="w-6 h-6" />
                {t.generate}
              </button>
            </motion.div>
          )}

          {state === 'APPROVING_AVATARS' && (
            <motion.div 
              key="approving"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex justify-between items-end">
                <div>
                  <h2 className="text-3xl font-bold magic-text">{t.approveAvatars}</h2>
                  <p className="text-slate-400 mt-2">
                    {t.estimatedLength} <span className="text-white font-bold">{estimatedLength} {t.seconds}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {characters.map((char, idx) => (
                  <div key={char.id} className="glass rounded-3xl overflow-hidden flex flex-col">
                    <div className="aspect-square relative group">
                      {char.imageUrl ? (
                        <img src={char.imageUrl} alt={char.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-900">
                          <Loader2 className="w-8 h-8 animate-spin text-magic-purple" />
                        </div>
                      )}
                      {char.imageUrl && (
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <button 
                            onClick={() => regenerateAvatar(idx)}
                            className="p-3 bg-white/20 rounded-full hover:bg-white/40 transition-colors"
                          >
                            <Wand2 className="w-5 h-5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="p-6 space-y-3 flex-1">
                      <h3 className="font-bold text-lg">{char.name}</h3>
                      <p className="text-sm text-slate-400 line-clamp-3">{char.description}</p>
                      <button 
                        onClick={() => toggleApprove(idx)}
                        className={cn(
                          "w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all",
                          char.approved 
                            ? "bg-green-500/20 text-green-400 border border-green-500/50" 
                            : "bg-white/10 hover:bg-white/20"
                        )}
                      >
                        {char.approved ? <CheckCircle2 className="w-5 h-5" /> : null}
                        {char.approved ? t.approve : t.approve}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={reset}
                  className="flex-1 py-4 glass rounded-xl font-bold"
                >
                  {t.reset}
                </button>
                <button 
                  onClick={generateFinalVideo}
                  className="flex-[2] py-4 bg-gradient-to-r from-magic-blue to-magic-purple rounded-xl font-bold flex items-center justify-center gap-2"
                >
                  <Video className="w-5 h-5" />
                  {t.proceed}
                </button>
              </div>
            </motion.div>
          )}

          {(state === 'EXTRACTING_CHARACTERS' || state === 'GENERATING_AVATARS' || state === 'ANALYZING' || state === 'GENERATING') && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="flex flex-col items-center justify-center py-20 space-y-8 text-center"
            >
              <div className="relative">
                <div className="w-32 h-32 border-4 border-magic-purple/20 rounded-full animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-12 h-12 text-magic-purple animate-spin" />
                </div>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold magic-text">{progressMsg}</h2>
                <p className="text-slate-400 max-w-md mx-auto">
                  {state === 'ANALYZING' ? t.analyzing : t.generating}
                </p>
              </div>
            </motion.div>
          )}

          {state === 'COMPLETED' && videoUrl && (
            <motion.div 
              key="completed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="glass p-4 rounded-[2rem] overflow-hidden shadow-2xl shadow-magic-purple/20">
                <video 
                  src={videoUrl} 
                  controls 
                  autoPlay 
                  loop 
                  className="w-full rounded-2xl"
                />
              </div>
              
              <div className="flex flex-col md:flex-row gap-4">
                <a 
                  href={videoUrl} 
                  download="magic-movie.mp4"
                  className="flex-1 py-4 bg-magic-purple rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-magic-purple/80 transition-colors"
                >
                  <Download className="w-5 h-5" />
                  {t.download}
                </a>
                <button 
                  onClick={reset}
                  className="flex-1 py-4 glass rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-white/20 transition-colors"
                >
                  {t.reset}
                </button>
              </div>
            </motion.div>
          )}

          {state === 'ERROR' && (
            <motion.div 
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-20 text-center space-y-6"
            >
              <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center">
                <AlertCircle className="w-10 h-10 text-red-500" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-red-500">{t.error}</h2>
                <p className="text-slate-400">{error}</p>
              </div>
              <button 
                onClick={reset}
                className="px-8 py-3 bg-white/10 rounded-xl font-bold hover:bg-white/20 transition-colors"
              >
                {t.reset}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="mt-20 py-8 border-t border-white/10 text-center text-slate-500 text-sm">
        <p>© 2026 MagicMovie AI - Powered by Gemini & Veo</p>
      </footer>
    </div>
  );
}
