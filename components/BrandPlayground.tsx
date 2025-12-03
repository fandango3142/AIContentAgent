/**
 * @file This component is the interactive core of the application where users can generate
 * UI components and images based on the extracted brand guidelines. It features a dual-mode
 * interface for "UI Builder" and "Image Studio", advanced context controls, and session history.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { BrandData, DesignSystemItem, FilePayload, HistoryItem, PlaygroundState } from '../types';
import { generateBrandComponent, generateBrandImages } from '../services/gemini';
import { Play, Code, Maximize2, RotateCcw, Save, Check, Smartphone, Tablet, Monitor, Image as ImageIcon, Download, Layers, Copy, ArrowRight, Sparkles, Loader2, History, Clock, Edit3, Upload, Trash2, File as FileIcon, Link2, ChevronDown, Book, BrainCircuit, Images, Settings } from 'lucide-react';
import { ImageEditor } from './ImageEditor';

// Props definition for the BrandPlayground component.
interface BrandPlaygroundProps {
    brandData: BrandData; // The full data of the currently active brand.
    playgroundState: PlaygroundState; // The persistent state for the playground (prompts, history, etc.).
    onUpdatePlaygroundState: (newState: Partial<PlaygroundState>) => void; // Callback to update the persistent state in the parent App component.
    onSaveToLibrary?: (item: DesignSystemItem) => void; // Callback to save a generated UI component to the Design System.
}

// An array of strings for the animated loading text.
const LOADING_STEPS = [
    "Scanning your visual identity for colors, fonts, and imagery.",
    "Plugging in your design system and layout rules.",
    "Aligning copy to your verbal identity and messaging pillars.",
    "Applying brand guidelines and accessibility rules.",
    "Generating templates and assets that follow your brand."
];

/**
 * A loader component displayed over the canvas during generation, showing animated steps and a retry button.
 */
const CanvasLoader: React.FC<{ onRetry?: () => void, timer: number }> = ({ onRetry, timer }) => {
    const [step, setStep] = useState(0);
    
    // Cycle through the loading steps every 2 seconds.
    useEffect(() => {
        const interval = setInterval(() => {
            setStep((prev) => (prev + 1) % LOADING_STEPS.length);
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center p-8">
            <div className="relative w-20 h-20 mb-8">
                 <svg className="animate-spin w-full h-full text-brand-600" xmlns="http://www.w.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                 <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles size={24} className="text-purple-500 animate-pulse" />
                 </div>
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-6">AI is working</h3>
            <div className="min-h-[80px] flex items-center justify-center max-w-xl text-center px-6">
                 <p key={step} className="text-slate-500 text-lg font-medium animate-slide-up leading-relaxed">
                    {LOADING_STEPS[step]}
                </p>
            </div>
            
            {/* Show a retry button if generation takes more than 30 seconds. */}
            {timer > 30 && (
                <div className="mt-8 animate-fade-in">
                    <p className="text-xs text-slate-400 mb-2 text-center">Taking longer than usual?</p>
                    <button 
                        onClick={onRetry}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm font-medium hover:bg-slate-50 hover:border-slate-400 transition-colors shadow-sm"
                    >
                        <RotateCcw size={16} />
                        Retry Generation
                    </button>
                </div>
            )}
        </div>
    );
};

/**
 * A reusable component to display a list of files with icons and a remove button.
 */
const FileList = ({ files, onRemove, getIcon }: { files: (File | FilePayload)[], onRemove?: (index: number) => void, getIcon?: (file: (File | FilePayload)) => React.ReactNode }) => {
    if (files.length === 0) return null;
    
    const defaultIcon = (file: (File | FilePayload)) => <FileIcon size={14} className="text-slate-500 flex-shrink-0" />;
    
    return (
        <div className="mt-2 space-y-2">
            {files.map((file, index) => (
                <div key={`${file.name}-${index}`} className="flex items-center gap-2 p-2 bg-slate-100 rounded text-xs">
                    {getIcon ? getIcon(file) : defaultIcon(file)}
                    <span className="truncate flex-grow text-slate-700">{file.name}</span>
                    {onRemove && <button onClick={() => onRemove(index)} className="text-slate-400 hover:text-red-500 flex-shrink-0">
                        <Trash2 size={14} />
                    </button>}
                </div>
            ))}
        </div>
    );
};

/**
 * A collapsible accordion component for organizing UI sections.
 */
const AccordionItem: React.FC<{ title: string; children: React.ReactNode; icon: React.ReactNode, defaultOpen?: boolean }> = ({ title, children, icon, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="border-b border-slate-200 last:border-b-0">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center py-4 text-left">
                <div className="flex items-center gap-3">
                    <span className="text-brand-600">{icon}</span>
                    <span className="font-semibold text-slate-800">{title}</span>
                </div>
                <ChevronDown size={18} className={`text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="pb-4 animate-fade-in">{children}</div>}
        </div>
    );
};

// The main BrandPlayground component.
export const BrandPlayground: React.FC<BrandPlaygroundProps> = ({ brandData, playgroundState, onUpdatePlaygroundState, onSaveToLibrary }) => {
  // Destructure state from props for easier access. This state is persistent.
  const { 
    mode, history, prompt, result, viewMode, viewport, guideImagesUI, guideImageUrlUI, imageLinksUI, htmlFilesUI,
    imgPrompt, generatedImages, aspectRatio, historicImages, referenceImages, creativeLiberty, historicUrl, referenceUrl, context
  } = playgroundState;
  
  // Local, non-persistent state for this component.
  const [isLoading, setIsLoading] = useState(false); // For UI generation
  const [isImgLoading, setIsImgLoading] = useState(false); // For image generation
  const [saved, setSaved] = useState(false); // For the "Save Asset" button state
  const [copiedPlaceholder, setCopiedPlaceholder] = useState<number | null>(null); // For "Use in Builder" button state
  const [editingImage, setEditingImage] = useState<number | null>(null); // Index of the image being edited
  const [urlLoading, setUrlLoading] = useState({ historic: false, reference: false }); // Loading state for image URL fetching
  const [urlError, setUrlError] = useState({ historic: null as string | null, reference: null as string | null }); // Error state for image URL fetching
  const [urlLoadingUI, setUrlLoadingUI] = useState({ guide: false }); // Loading state for UI guide image URL
  const [urlErrorUI, setUrlErrorUI] = useState({ guide: null as string | null }); // Error state for UI guide image URL

  // Refs for file input elements.
  const guideImageInputUIRef = useRef<HTMLInputElement>(null);
  const htmlFileInputUIRef = useRef<HTMLInputElement>(null);
  const historicInputRef = useRef<HTMLInputElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);

  // A timer to track the duration of loading states.
  const [timer, setTimer] = useState(0);

  // Effect to manage the loading timer.
  useEffect(() => {
      let interval: any;
      if (isLoading || isImgLoading) {
          setTimer(0);
          interval = setInterval(() => setTimer(t => t + 1), 1000);
      }
      return () => clearInterval(interval);
  }, [isLoading, isImgLoading]);
  
  /**
   * A wrapper around the native `fetch` API to add a timeout.
   * @param resource The URL to fetch.
   * @param options Fetch options.
   * @param timeout The timeout duration in milliseconds.
   * @returns The fetch Response object.
   */
  const fetchWithTimeout = async (resource: RequestInfo | URL, options: RequestInit = {}, timeout = 8000) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    const response = await fetch(resource, {
      ...options,
      signal: controller.signal  
    });
    clearTimeout(id);
    return response;
  }

  /**
   * Fetches an image from a URL, converts it to a File object, and adds it to the state.
   * Handles loading states, errors, and potential CORS issues.
   * @param url The image URL to fetch.
   * @param type The category of image being fetched (historic, reference, or UI guide).
   */
  const handleUrlFetch = async (url: string, type: 'historic' | 'reference' | 'guideUI') => {
    if (!url.trim()) return;

    // Set appropriate loading and error states based on type.
    if (type === 'guideUI') setUrlLoadingUI({ guide: true });
    else setUrlLoading(prev => ({ ...prev, [type]: true }));

    if (type === 'guideUI') setUrlErrorUI({ guide: null });
    else setUrlError(prev => ({ ...prev, [type]: null }));

    try {
      const response = await fetchWithTimeout(url);
      if (!response.ok) throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);
      
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('URL is not a valid image file');

      const filename = url.substring(url.lastIndexOf('/') + 1).split('?')[0] || 'image-from-link.jpg';
      const file = new File([blob], filename, { type: blob.type });

      // Update the correct state array based on the type.
      if (type === 'historic') { onUpdatePlaygroundState({ historicImages: [...historicImages, file], historicUrl: '' }); } 
      else if (type === 'reference') { onUpdatePlaygroundState({ referenceImages: [...referenceImages, file], referenceUrl: '' }); }
      else if (type === 'guideUI') { onUpdatePlaygroundState({ guideImagesUI: [...guideImagesUI, file], guideImageUrlUI: '' }); }
    } catch (err: any) {
      console.error("URL fetch error:", err);
      // Provide user-friendly error messages.
      const errorMessage = err.name === 'AbortError' 
        ? 'The request took too long. Please try again or use a different URL.'
        : err.message.includes('Failed to fetch') 
        ? 'Could not load image. This may be due to a CORS policy. Try downloading and uploading the image directly.'
        : err.message;
        if (type === 'historic') setUrlError(prev => ({ ...prev, historic: errorMessage }));
        else if (type === 'reference') setUrlError(prev => ({ ...prev, reference: errorMessage }));
        else if (type === 'guideUI') setUrlErrorUI({ guide: errorMessage });
    } finally {
        // Reset loading states.
        if (type === 'historic') setUrlLoading(prev => ({ ...prev, historic: false }));
        else if (type === 'reference') setUrlLoading(prev => ({ ...prev, reference: false }));
        else if (type === 'guideUI') setUrlLoadingUI({ guide: false });
    }
  };

  /**
   * Processes an array of File objects into FilePayload objects, which are needed for the Gemini API.
   * It handles both binary (images, PDFs) and text-based (HTML, JSON) files.
   * @param files An array of File objects.
   * @returns A promise that resolves to an array of FilePayload objects.
   */
  const processFiles = useCallback(async (files: File[]): Promise<FilePayload[]> => {
    const payloads: FilePayload[] = [];
    for (const file of files) {
        const isBinary = !/text|json|csv|html/.test(file.type);
        try {
            if (isBinary) { // Convert binary files to base64.
                const base64 = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                payloads.push({ name: file.name, mimeType: file.type, data: base64, isBinary: true });
            } else { // Read text-based files as plain text.
                const text = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result as string);
                    reader.onerror = reject;
                    reader.readAsText(file);
                });
                payloads.push({ name: file.name, mimeType: file.type, data: text, isBinary: false });
            }
        } catch (err) {
            console.error("Failed to read file", file.name, err);
        }
    }
    return payloads;
}, []);

  /**
   * Adds a new item to the session history.
   * @param type The type of generation ('ui' or 'image').
   * @param promptVal The prompt used for the generation.
   * @param data The result of the generation (HTML string or array of image URLs).
   * @param extra An optional explanation string (for UI components).
   */
  const addToHistory = (type: 'ui' | 'image', promptVal: string, data: any, extra?: string) => {
      const item: HistoryItem = {
          id: Date.now().toString(),
          type,
          prompt: promptVal,
          timestamp: Date.now(),
          data: data,
          explanation: extra
      };
      onUpdatePlaygroundState({ history: [item, ...history] });
  };

  /**
   * Restores the playground state from a selected history item.
   * @param item The history item to restore.
   */
  const restoreFromHistory = (item: HistoryItem) => {
      if (item.type === 'ui') {
          onUpdatePlaygroundState({
              mode: 'ui',
              prompt: item.prompt,
              result: { html: item.data, explanation: item.explanation || '' }
          });
      } else {
          onUpdatePlaygroundState({
              mode: 'image',
              imgPrompt: item.prompt,
              generatedImages: item.data
          });
      }
  };

  /**
   * Handles the UI component generation process.
   */
  const handleGenerateUI = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;

    setIsLoading(true);
    setSaved(false);
    onUpdatePlaygroundState({ result: null });
    
    // Create a map of placeholders for any previously generated images, to be used in the component.
    const imageMap: Record<string, string> = {};
    const substitutionMap: Record<string, string> = {};

    generatedImages.forEach((imgSrc, idx) => {
        const key = `{{GENERATED_IMAGE_${idx}}}`;
        imageMap[key] = `Generated Brand Asset Variant ${idx + 1}`;
        substitutionMap[key] = imgSrc;
    });

    try {
      // Process any guide/HTML files into payloads.
      const guideImagePayloads = await processFiles(guideImagesUI);
      const htmlFilePayloads = await processFiles(htmlFilesUI);
      
      // Call the Gemini service to generate the component.
      const generated = await generateBrandComponent(
        brandData, prompt, imageMap, guideImagePayloads, imageLinksUI, htmlFilePayloads,
        brandData.source_files || [], context.useJson, context.useReferenceFiles
      );
      
      // Substitute the image placeholders in the returned HTML with the actual image data.
      let finalHtml = generated.html;
      Object.keys(substitutionMap).forEach(key => {
          finalHtml = finalHtml.replace(new RegExp(key, 'g'), substitutionMap[key]);
      });
      
      const newResult = { ...generated, html: finalHtml };
      onUpdatePlaygroundState({ result: newResult });
      addToHistory('ui', prompt, finalHtml, generated.explanation);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Handles the image generation process.
   */
  const handleGenerateImages = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!imgPrompt.trim()) return;

    setIsImgLoading(true);
    onUpdatePlaygroundState({ generatedImages: [] });
    try {
      // Process historic and reference images into payloads.
      const historicPayloads = await processFiles(historicImages);
      const referencePayloads = await processFiles(referenceImages);

      // Call the Gemini service to generate images.
      const images = await generateBrandImages(
          brandData, imgPrompt, aspectRatio, historicPayloads, referencePayloads, creativeLiberty,
          brandData.source_files || [], context.useJson, context.useReferenceFiles, context.useHistoricImages
      );
      onUpdatePlaygroundState({ generatedImages: images });
      addToHistory('image', imgPrompt, images);
    } catch (error) {
      console.error(error);
    } finally {
      setIsImgLoading(false);
    }
  };
  
  /**
   * Callback for when an image editing operation is accepted.
   * Updates the generated images list with the new, refined image.
   * @param newImageSrc The base64 data URL of the new image.
   */
  const handleAcceptEdit = (newImageSrc: string) => {
    if (editingImage === null) return;
    const newImages = [...generatedImages];
    newImages[editingImage] = newImageSrc;
    onUpdatePlaygroundState({ generatedImages: newImages });
    addToHistory('image', `Edited: ${imgPrompt}`, newImages);
    setEditingImage(null);
  };

  /**
   * Saves the currently generated UI component to the design system library.
   */
  const handleSaveUI = () => {
      if (!result || !onSaveToLibrary) return;
      onSaveToLibrary({
          id: Date.now().toString(),
          name: prompt.length > 30 ? prompt.substring(0, 30) + "..." : prompt,
          category: 'component',
          html: result.html
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
  };

  /**
   * Triggers a browser download for a generated image.
   * @param base64 The base64 data URL of the image.
   * @param index The index of the image, for naming the file.
   */
  const downloadImage = (base64: string, index: number) => {
    const link = document.createElement('a');
    link.href = base64;
    link.download = `${brandData.brand_summary.brand_name || 'brand'}-asset-${index + 1}.jpg`;
    link.click();
  };

  /**
   * Copies the placeholder tag for a generated image to the clipboard.
   * @param index The index of the image.
   */
  const copyPlaceholder = (index: number) => {
      const tag = `{{GENERATED_IMAGE_${index}}}`;
      navigator.clipboard.writeText(tag);
      setCopiedPlaceholder(index);
      setTimeout(() => setCopiedPlaceholder(null), 2000);
  };

  /**
   * Handles the retry action from the loader component.
   */
  const onRetry = () => {
      setIsLoading(false);
      setIsImgLoading(false);
      setTimeout(() => {
          if (mode === 'ui') handleGenerateUI();
          else handleGenerateImages();
      }, 100);
  };
  
  /**
   * Handles changes to the context control checkboxes.
   */
  const handleContextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdatePlaygroundState({ context: { ...context, [e.target.name]: e.target.checked } });
  };

  /**
   * Returns an appropriate icon based on a file's MIME type.
   */
  const getFileIcon = (file: File | FilePayload) => {
    const mime = 'type' in file ? file.type : file.mimeType;
    if (mime.startsWith('image/')) return <ImageIcon size={14} className="text-purple-600" />;
    if (mime.includes('html')) return <Code size={14} className="text-blue-600" />;
    if (mime.includes('pdf')) return <FileIcon size={14} className="text-red-600" />;
    return <FileIcon size={14} className="text-slate-500" />;
  };

  // RENDER LOGIC
  return (
    <>
    {/* The Image Editor modal, shown when an image is being edited. */}
    {editingImage !== null && (
        <ImageEditor
            imageSrc={generatedImages[editingImage]}
            onClose={() => setEditingImage(null)}
            onAccept={handleAcceptEdit}
        />
    )}
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full min-h-[600px]">
      {/* Left Column: Controls */}
      <div className="lg:col-span-1">
        <div className="bg-white rounded-xl p-6 border border-slate-200 h-full flex flex-col shadow-sm">
          <h3 className="text-xl font-bold text-slate-900 mb-4">Brand Playground</h3>
          
          {/* Mode switcher: UI Builder / Image Studio */}
          <div className="flex gap-2 p-1 bg-slate-100 rounded-lg mb-6">
            <button onClick={() => onUpdatePlaygroundState({ mode: 'ui'})} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-colors ${ mode === 'ui' ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-700' }`}>
              <Layers size={16} /> UI Builder
            </button>
            <button onClick={() => onUpdatePlaygroundState({ mode: 'image'})} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-sm font-medium transition-colors ${ mode === 'image' ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-700' }`}>
              <ImageIcon size={16} /> Image Studio
            </button>
          </div>

          <form onSubmit={mode === 'ui' ? handleGenerateUI : handleGenerateImages} className="flex-grow flex flex-col min-h-0">
            {/* Accordion sections for inputs */}
            <div className="flex-grow overflow-y-auto -mr-4 pr-4">
              <AccordionItem title="Prompt" icon={<Sparkles size={18} />} defaultOpen>
                <textarea value={mode === 'ui' ? prompt : imgPrompt} 
                          onChange={(e) => onUpdatePlaygroundState(mode === 'ui' ? { prompt: e.target.value } : { imgPrompt: e.target.value })} 
                          placeholder={mode === 'ui' ? "e.g., An email about a flash sale." : "e.g., A photo of a dog wearing glasses."}
                          className="w-full h-28 bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none resize-none" />
              </AccordionItem>

              <AccordionItem title="Context Control" icon={<Settings size={18} />}>
                <div className="space-y-3 p-2">
                    <label className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" name="useJson" checked={context.useJson} onChange={handleContextChange} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                        <span className="text-sm text-slate-700">Use AI-Extracted Brand Guidelines (JSON)</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" name="useReferenceFiles" checked={context.useReferenceFiles} onChange={handleContextChange} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                        <span className="text-sm text-slate-700">Use Original Reference Files (PDFs, etc.)</span>
                    </label>
                    {mode === 'image' && (
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input type="checkbox" name="useHistoricImages" checked={context.useHistoricImages} onChange={handleContextChange} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                            <span className="text-sm text-slate-700">Use Sample Historic Images</span>
                        </label>
                    )}
                </div>
              </AccordionItem>
              
              <AccordionItem title="Reference Files" icon={<Book size={18} />}>
                 <p className="text-xs text-slate-500 mb-2">These are the original documents you uploaded. They are used as the primary source of truth.</p>
                 <FileList files={brandData.source_files || []} getIcon={getFileIcon} />
              </AccordionItem>
              
              {/* Conditional inputs for UI Builder mode */}
              {mode === 'ui' && (
                <>
                  <AccordionItem title="Guide Images & Content" icon={<Layers size={18} />}>
                    <div className="space-y-4">
                        {/* UI Guide Images (URL and Upload) */}
                        <div>
                            <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Guide Images (Visual Inspiration)</label>
                            <div className="flex gap-2 mb-2">
                                <input type="text" value={guideImageUrlUI} onChange={(e) => onUpdatePlaygroundState({ guideImageUrlUI: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleUrlFetch(guideImageUrlUI, 'guideUI'))}
                                placeholder="https://example.com/inspiration.jpg" className="flex-grow bg-white border border-slate-200 rounded-md p-2 text-xs" disabled={urlLoadingUI.guide} />
                                <button type="button" onClick={() => handleUrlFetch(guideImageUrlUI, 'guideUI')} disabled={urlLoadingUI.guide || !guideImageUrlUI.trim()} className="px-3 bg-slate-100 text-slate-700 text-xs font-medium rounded-md border border-slate-200 hover:bg-slate-200 disabled:opacity-50">
                                    {urlLoadingUI.guide ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
                                </button>
                            </div>
                            {urlErrorUI.guide && <p className="text-xs text-red-500 mb-2">{urlErrorUI.guide}</p>}
                            <input ref={guideImageInputUIRef} type="file" multiple accept="image/*" onChange={(e) => onUpdatePlaygroundState({ guideImagesUI: [...guideImagesUI, ...Array.from(e.target.files || [])]})} className="hidden" id="guide-ui-file-upload" />
                            <label htmlFor="guide-ui-file-upload" className="cursor-pointer flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-brand-500 text-xs text-slate-500">
                                <Upload size={16} /> Upload Files
                            </label>
                            <FileList files={guideImagesUI} onRemove={(index) => onUpdatePlaygroundState({ guideImagesUI: guideImagesUI.filter((_, i) => i !== index)})} getIcon={getFileIcon} />
                        </div>
                        {/* Image links to include */}
                        <div>
                            <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Image Links (To Include)</label>
                            <textarea value={imageLinksUI} onChange={(e) => onUpdatePlaygroundState({ imageLinksUI: e.target.value })} placeholder="Paste image URLs, one per line..."
                            className="w-full h-20 bg-slate-50 border border-slate-200 rounded-lg p-4 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 text-xs" />
                        </div>
                        {/* HTML files for reference */}
                        <div>
                            <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">HTML Content (For Reference)</label>
                            <input ref={htmlFileInputUIRef} type="file" multiple accept=".html,.htm" onChange={(e) => onUpdatePlaygroundState({ htmlFilesUI: [...htmlFilesUI, ...Array.from(e.target.files || [])]})} className="hidden" id="html-file-upload" />
                            <label htmlFor="html-file-upload" className="cursor-pointer flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-brand-500 text-xs text-slate-500">
                               <Upload size={16} /> Upload HTML
                            </label>
                            <FileList files={htmlFilesUI} onRemove={(index) => onUpdatePlaygroundState({ htmlFilesUI: htmlFilesUI.filter((_, i) => i !== index) })} getIcon={getFileIcon} />
                        </div>
                    </div>
                  </AccordionItem>
                </>
              )}

              {/* Conditional inputs for Image Studio mode */}
              {mode === 'image' && (
                  <>
                    <AccordionItem title="Image Generation Settings" icon={<ImageIcon size={18} />}>
                        <div className="space-y-4">
                            {/* Aspect Ratio */}
                            <div>
                                <label className="text-xs font-semibold text-slate-500 uppercase mb-2 block">Aspect Ratio</label>
                                <select value={aspectRatio} onChange={(e) => onUpdatePlaygroundState({ aspectRatio: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-brand-500">
                                    <optgroup label="Standard"><option value="1:1">Square (1:1)</option><option value="16:9">Landscape (16:9)</option><option value="9:16">Portrait (9:16)</option><option value="4:3">Standard (4:3)</option><option value="3:4">Portrait Standard (3:4)</option></optgroup>
                                    <optgroup label="Brand Presets">{brandData.asset_recommendations.hero.aspect_ratio && (<option value={brandData.asset_recommendations.hero.aspect_ratio}>Hero Section ({brandData.asset_recommendations.hero.aspect_ratio})</option>)}</optgroup>
                                </select>
                            </div>
                        </div>
                    </AccordionItem>
                    <AccordionItem title="Sample Historic Images" icon={<Images size={18} />}>
                        {/* Historic Images (URL and Upload) */}
                        <p className="text-xs text-slate-500 mb-2">Upload images/links that define your brand's true look. These override JSON guidelines.</p>
                        <div className="flex gap-2 mb-2">
                            <input type="text" value={historicUrl} onChange={(e) => onUpdatePlaygroundState({ historicUrl: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleUrlFetch(historicUrl, 'historic'))}
                            placeholder="https://example.com/image.jpg" className="flex-grow bg-white border border-slate-200 rounded-md p-2 text-xs" disabled={urlLoading.historic} />
                            <button type="button" onClick={() => handleUrlFetch(historicUrl, 'historic')} disabled={urlLoading.historic || !historicUrl.trim()} className="px-3 bg-slate-100 text-slate-700 text-xs font-medium rounded-md border border-slate-200 hover:bg-slate-200 disabled:opacity-50">
                                {urlLoading.historic ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
                            </button>
                        </div>
                        {urlError.historic && <p className="text-xs text-red-500 mb-2">{urlError.historic}</p>}
                        <input ref={historicInputRef} type="file" multiple accept="image/*" onChange={(e) => onUpdatePlaygroundState({ historicImages: [...historicImages, ...Array.from(e.target.files || [])] })} className="hidden" id="historic-file-upload" />
                        <label htmlFor="historic-file-upload" className="cursor-pointer flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-brand-500 text-xs text-slate-500">
                            <Upload size={16} /> Upload Files
                        </label>
                        <FileList files={historicImages} onRemove={(index) => onUpdatePlaygroundState({ historicImages: historicImages.filter((_, i) => i !== index) })} getIcon={getFileIcon}/>
                    </AccordionItem>
                    <AccordionItem title="Reference Images" icon={<BrainCircuit size={18} />}>
                        {/* Reference Images (URL and Upload) */}
                        <p className="text-xs text-slate-500 mb-2">Upload images/links of specific elements that MUST appear in the generated image.</p>
                        <div className="flex gap-2 mb-2">
                            <input type="text" value={referenceUrl} onChange={(e) => onUpdatePlaygroundState({ referenceUrl: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleUrlFetch(referenceUrl, 'reference'))}
                            placeholder="https://example.com/object.png" className="flex-grow bg-white border border-slate-200 rounded-md p-2 text-xs" disabled={urlLoading.reference} />
                            <button type="button" onClick={() => handleUrlFetch(referenceUrl, 'reference')} disabled={urlLoading.reference || !referenceUrl.trim()} className="px-3 bg-slate-100 text-slate-700 text-xs font-medium rounded-md border border-slate-200 hover:bg-slate-200 disabled:opacity-50">
                                {urlLoading.reference ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
                            </button>
                        </div>
                        {urlError.reference && <p className="text-xs text-red-500 mb-2">{urlError.reference}</p>}
                        <input ref={referenceInputRef} type="file" multiple accept="image/*" onChange={(e) => onUpdatePlaygroundState({ referenceImages: [...referenceImages, ...Array.from(e.target.files || [])] })} className="hidden" id="reference-file-upload" />
                        <label htmlFor="reference-file-upload" className="cursor-pointer flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-300 rounded-lg hover:border-brand-500 text-xs text-slate-500">
                            <Upload size={16} /> Upload Files
                        </label>
                        <FileList files={referenceImages} onRemove={(index) => onUpdatePlaygroundState({ referenceImages: referenceImages.filter((_, i) => i !== index) })} getIcon={getFileIcon}/>
                        {/* Creative Liberty Instructions */}
                        <label className="text-xs font-semibold text-slate-500 uppercase mt-4 mb-2 block">Creative Liberty Instructions</label>
                        <textarea value={creativeLiberty} onChange={(e) => onUpdatePlaygroundState({ creativeLiberty: e.target.value })} placeholder="e.g., Keep the person's face exactly the same, but put them in a futuristic suit."
                        className="w-full h-20 bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none resize-none" />
                    </AccordionItem>
                  </>
              )}
            </div>
            
            {/* Submit Button */}
            <div className="pt-4 mt-auto flex-shrink-0">
                <button type="submit" disabled={(mode === 'ui' && (isLoading || !prompt)) || (mode === 'image' && (isImgLoading || !imgPrompt))} 
                        className={`w-full py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${ 
                            (isLoading || isImgLoading) ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 
                            mode === 'ui' ? 'bg-brand-600 text-white hover:bg-brand-500' : 
                            'bg-purple-600 text-white hover:bg-purple-500' 
                        }`}>
                    {isLoading ? (<><Loader2 className="animate-spin" size={18} /> Processing...</>) : 
                     isImgLoading ? (<><Loader2 className="animate-spin" size={18} /> Creating...</>) :
                     mode === 'ui' ? (<><Play size={18} fill="currentColor" /> Generate Component</>) :
                     (<><ImageIcon size={18} /> Generate Assets</>)}
                </button>
            </div>
          </form>

          {/* Session History */}
          {history.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200">
                  <div className="flex items-center gap-2 mb-4 text-slate-500">
                      <History size={16} />
                      <span className="text-xs font-bold uppercase tracking-wider">Recent Generations</span>
                  </div>
                  <div className="space-y-3 max-h-[200px] overflow-y-auto pr-1">
                      {history.map((item) => (
                          <div key={item.id} onClick={() => restoreFromHistory(item)} className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-100 rounded-lg cursor-pointer transition-colors">
                              <div className="flex justify-between items-start mb-1">
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${item.type === 'ui' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                                      {item.type === 'ui' ? 'UI' : 'IMG'}
                                  </span>
                                  <span className="text-[10px] text-slate-400 flex items-center gap-1"><Clock size={10} /> {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                              </div>
                              <p className="text-xs text-slate-700 line-clamp-2 font-medium">{item.prompt}</p>
                          </div>
                      ))}
                  </div>
              </div>
          )}
        </div>
      </div>

      {/* Right Column: Canvas/Output Area */}
      <div className="lg:col-span-2">
        <div className="bg-white rounded-xl border border-slate-200 h-full flex flex-col overflow-hidden shadow-sm relative">
          
          {/* UI Builder Output */}
          {mode === 'ui' && (
            <>
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                    <div className="flex items-center gap-4">
                        {/* View Mode: Preview / Code */}
                        <div className="flex gap-2 bg-slate-200 p-1 rounded-lg">
                            <button onClick={() => onUpdatePlaygroundState({ viewMode: 'preview' })} className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${viewMode === 'preview' ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-900'}`}>Preview</button>
                            <button onClick={() => onUpdatePlaygroundState({ viewMode: 'code' })} className={`flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium transition-colors ${viewMode === 'code' ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-900'}`}><Code size={14} /> Code</button>
                        </div>
                        {/* Viewport Controls */}
                        {viewMode === 'preview' && (
                            <div className="flex gap-1 bg-slate-200 p-1 rounded-lg border-l border-slate-300 ml-2">
                                <button onClick={() => onUpdatePlaygroundState({ viewport: 'mobile' })} className={`p-1.5 rounded transition-colors ${viewport === 'mobile' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-900'}`} title="Mobile"><Smartphone size={16} /></button>
                                <button onClick={() => onUpdatePlaygroundState({ viewport: 'tablet' })} className={`p-1.5 rounded transition-colors ${viewport === 'tablet' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-900'}`} title="Tablet"><Tablet size={16} /></button>
                                <button onClick={() => onUpdatePlaygroundState({ viewport: 'desktop' })} className={`p-1.5 rounded transition-colors ${viewport === 'desktop' ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-900'}`} title="Desktop"><Monitor size={16} /></button>
                            </div>
                        )}
                    </div>
                    {/* Action Buttons */}
                    {result && !isLoading && (
                        <div className="flex items-center gap-2">
                            <button onClick={handleSaveUI} className={`text-xs flex items-center gap-1 px-3 py-1.5 rounded font-medium transition-colors ${saved ? 'bg-green-100 text-green-700' : 'bg-brand-50 text-brand-600 hover:bg-brand-100'}`}>{saved ? <Check size={14} /> : <Save size={14} />}{saved ? 'Saved' : 'Save Asset'}</button>
                            <button onClick={() => navigator.clipboard.writeText(result.html)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 px-2">Copy</button>
                        </div>
                    )}
                </div>
                {/* Canvas Area */}
                <div className="flex-grow relative overflow-auto bg-slate-100 flex items-start justify-center p-8">
                    <div className="absolute inset-0 opacity-40 pointer-events-none" style={{backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '16px 16px'}}></div>
                    
                    {isLoading && <CanvasLoader onRetry={onRetry} timer={timer} />}

                    {!isLoading && result ? (
                        viewMode === 'preview' ? (
                             <div className={`transition-all duration-300 ease-in-out origin-top bg-transparent shadow-2xl ${viewport === 'mobile' ? 'w-[375px] min-h-[667px] border-x-8 border-y-[40px] border-slate-800 rounded-[32px] scale-90' : viewport === 'tablet' ? 'w-[768px] min-h-[1024px] border-8 border-slate-800 rounded-[24px] scale-[0.6]' : 'w-full min-h-full'}`}>
                                <div className={`w-full h-full bg-white ${viewport !== 'desktop' ? 'overflow-hidden rounded-[20px]' : ''}`}>
                                    <div className="w-full" dangerouslySetInnerHTML={{ __html: result.html }} />
                                </div>
                            </div>
                        ) : (
                            <pre className="w-full p-6 text-xs font-mono text-slate-800 whitespace-pre-wrap">{result.html}</pre>
                        )
                    ) : !isLoading && (
                         <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400">
                            <Maximize2 size={48} className="opacity-20 mb-4" />
                            <p>Generated component will appear here.</p>
                        </div>
                    )}
                </div>
            </>
          )}

          {/* Image Studio Output */}
          {mode === 'image' && (
             <div className="flex-grow p-8 bg-slate-100 overflow-y-auto relative">
                {isImgLoading && <CanvasLoader onRetry={onRetry} timer={timer} />}
                
                {!isImgLoading && generatedImages.length > 0 ? (
                    <div className="grid grid-cols-1 gap-8">
                        {generatedImages.map((img, idx) => (
                            <div key={idx} className="group relative rounded-xl overflow-hidden shadow-lg border border-slate-200 bg-white">
                                <img src={img} alt={`Generated asset ${idx}`} className="w-full h-auto object-cover" />
                                
                                {/* Hover overlay with actions */}
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                                    <button onClick={() => setEditingImage(idx)} className="bg-white/90 hover:bg-white backdrop-blur text-slate-900 border border-white/20 px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all">
                                        <Edit3 size={16} /> Edit
                                    </button>
                                    <button onClick={() => downloadImage(img, idx)} className="bg-white/90 hover:bg-white backdrop-blur text-slate-900 border border-white/20 px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all">
                                        <Download size={16} /> Download
                                    </button>
                                    <button onClick={() => copyPlaceholder(idx)} className={`px-4 py-2 rounded-lg font-bold flex items-center gap-2 transition-all ${ copiedPlaceholder === idx ? 'bg-green-500 text-white' : 'bg-brand-600 hover:bg-brand-500 text-white' }`}>
                                        {copiedPlaceholder === idx ? (<><Check size={16} /> Copied Tag</>) : (<><ArrowRight size={16} /> Use in Builder</>)}
                                    </button>
                                </div>
                                
                                {/* Info overlay at the bottom */}
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4 flex justify-between items-end">
                                    <div>
                                        <span className="text-xs text-white font-mono block">Variant {idx + 1}</span>
                                        <span className="text-[10px] text-slate-300 font-mono">{aspectRatio}</span>
                                    </div>
                                    <code className="text-[10px] bg-black/50 px-2 py-1 rounded text-slate-200">
                                        {'{{GENERATED_IMAGE_' + idx + '}}'}
                                    </code>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : !isImgLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400">
                        <ImageIcon size={48} className="opacity-20 mb-4" />
                        <p>Generated images will appear here.</p>
                    </div>
                )}
             </div>
          )}
        </div>
      </div>
    </div>
    </>
  );
};