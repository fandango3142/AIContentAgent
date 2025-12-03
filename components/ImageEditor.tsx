/**
 * @file This component provides a modal for advanced image editing (inpainting).
 * It allows users to draw a mask on an image and provide a text prompt to refine
 * the masked area. It also supports uploading a "guide" image for style reference.
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { editBrandImage } from '../services/gemini';
import { Brush, Loader2, X, Check, ArrowRight, CornerDownLeft, Sparkles, Wand2, Upload, Trash2 } from 'lucide-react';

interface ImageEditorProps {
  imageSrc: string; // The source of the image to be edited.
  onClose: () => void; // Callback to close the modal.
  onAccept: (newImageSrc: string) => void; // Callback to accept the refined image.
}

export const ImageEditor: React.FC<ImageEditorProps> = ({ imageSrc, onClose, onAccept }) => {
  // Refs for DOM elements.
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const guideImageInputRef = useRef<HTMLInputElement>(null);

  // State for the editor's functionality.
  const [isDrawing, setIsDrawing] = useState(false); // Is the user currently drawing a mask?
  const [brushSize, setBrushSize] = useState(40); // The size of the mask brush.
  const [refinePrompt, setRefinePrompt] = useState(''); // The user's text prompt for the edit.
  const [isRefining, setIsRefining] = useState(false); // Is the API call in progress?
  const [refinedImage, setRefinedImage] = useState<string | null>(null); // The result from the API.
  const [guideImage, setGuideImage] = useState<{ data: string; mimeType: string; name: string } | null>(null); // The uploaded guide image.
  const [guideImageUrl, setGuideImageUrl] = useState(''); // The URL for fetching a guide image.
  const [guideUrlLoading, setGuideUrlLoading] = useState(false); // Loading state for guide image URL fetch.
  const [guideUrlError, setGuideUrlError] = useState<string | null>(null); // Error state for guide image URL fetch.

  // Helper to get the 2D rendering context of the canvas.
  const getCanvasContext = () => canvasRef.current?.getContext('2d');

  /**
   * Sets up the canvas dimensions to match the loaded image.
   * This is called once the image has loaded.
   */
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (canvas && image) {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = getCanvasContext();
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, []);

  // Effect to load the image and set up the canvas when the component mounts or imageSrc changes.
  useEffect(() => {
    const image = new Image();
    image.crossOrigin = "anonymous"; // Necessary for drawing the image onto the canvas if it's from a different origin.
    image.src = imageSrc;
    image.onload = () => {
      imageRef.current = image;
      setupCanvas();
    };
  }, [imageSrc, setupCanvas]);

  /**
   * Calculates the mouse coordinates relative to the canvas element.
   */
  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  // Event handlers for drawing on the canvas.
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const ctx = getCanvasContext();
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const ctx = getCanvasContext();
    if (!ctx) return;
    const { x, y } = getCoordinates(e);
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF'; // The mask is drawn in white.
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    const ctx = getCanvasContext();
    if (!ctx) return;
    ctx.closePath();
    setIsDrawing(false);
  };

  /**
   * Handles the file upload for the guide image.
   * Reads the file and converts it to a base64 string.
   */
  const handleGuideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64Data = result.split(',')[1];
        setGuideImage({ data: base64Data, mimeType: file.type, name: file.name });
      };
      reader.readAsDataURL(file);
      if (e.target) e.target.value = ''; // Reset file input to allow re-uploading the same file.
    }
  };
  
  /**
   * Fetches a guide image from a URL, converts it to base64, and stores it in state.
   */
  const handleFetchGuideUrl = async () => {
    const url = guideImageUrl.trim();
    if (!url || guideUrlLoading) return;

    setGuideUrlLoading(true);
    setGuideUrlError(null);

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Fetch failed: ${response.statusText}`);
        
        const blob = await response.blob();
        if (!blob.type.startsWith('image/')) throw new Error('URL does not point to a valid image file.');

        const reader = new FileReader();
        reader.onloadend = () => {
            const result = reader.result as string;
            const base64Data = result.split(',')[1];
            const filename = url.substring(url.lastIndexOf('/') + 1).split('?')[0] || 'image-from-link.jpg';
            setGuideImage({ data: base64Data, mimeType: blob.type, name: filename });
            setGuideImageUrl('');
        };
        reader.onerror = () => {
            throw new Error('Failed to read fetched image as data URL.');
        };
        reader.readAsDataURL(blob);

    } catch (err: any) {
        console.error("Failed to fetch guide image:", err);
        const errorMessage = err.message.includes('Failed to fetch') 
        ? 'Could not load image. This may be due to a CORS policy. Try downloading and uploading it instead.'
        : err.message;
        setGuideUrlError(errorMessage);
    } finally {
        setGuideUrlLoading(false);
    }
  };


  /**
   * Handles the main "Refine" action. It sends the original image, the drawn mask,
   * the prompt, and any guide image to the Gemini API.
   */
  const handleRefine = async () => {
    if (!refinePrompt.trim() || !canvasRef.current || !imageRef.current) return;
    setIsRefining(true);
    setRefinedImage(null);

    // Extract base64 data from the source and the canvas.
    const originalB64 = imageSrc.split(',')[1];
    const maskB64 = canvasRef.current.toDataURL('image/png').split(',')[1];

    try {
      const newImage = await editBrandImage(
        refinePrompt,
        originalB64,
        maskB64,
        guideImage?.data,
        guideImage?.mimeType
      );
      setRefinedImage(newImage);
    } catch (error) {
      console.error(error);
    } finally {
      setIsRefining(false);
    }
  };

  /**
   * Calls the onAccept prop with the refined image data, effectively saving the change.
   */
  const handleAccept = () => {
    if (refinedImage) {
      onAccept(refinedImage);
    }
  };
  
  /**
   * Clears the drawing from the canvas.
   */
  const handleClearMask = () => {
    const canvas = canvasRef.current;
    if(canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0,0,canvas.width, canvas.height);
      }
    }
  }

  // RENDER LOGIC
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white rounded-xl w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between p-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Wand2 className="text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">Refine Image</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:bg-slate-100 rounded-full">
            <X size={20} />
          </button>
        </header>
        
        <div className="flex-grow flex min-h-0">
          {/* Left Column: Controls */}
          <aside className="w-1/4 p-6 border-r border-slate-200 flex flex-col gap-6 bg-slate-50 overflow-y-auto">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">1. Mask Area to Change</label>
              <div className="mt-2 p-3 bg-white rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 mb-2">
                  <Brush size={16} className="text-slate-600" />
                  <span className="text-sm font-medium">Brush Size</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                  className="w-full"
                />
              </div>
               <button onClick={handleClearMask} className="text-xs text-slate-500 hover:text-red-500 mt-2 w-full text-center">Clear Mask</button>
            </div>
            
            <div>
              <label htmlFor="refine-prompt" className="text-xs font-bold text-slate-500 uppercase tracking-wider">2. Describe Your Change</label>
              <textarea
                id="refine-prompt"
                value={refinePrompt}
                onChange={(e) => setRefinePrompt(e.target.value)}
                placeholder="e.g., add a red car, make the sky blue, turn the cat into a dog..."
                className="w-full h-32 bg-white border border-slate-200 rounded-lg p-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none resize-none mt-2"
              />
            </div>
            
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">3. (Optional) Guide Image</label>
              <input 
                type="file" 
                accept="image/*"
                ref={guideImageInputRef}
                className="hidden"
                onChange={handleGuideImageUpload}
              />
              {!guideImage ? (
                // UI for adding a guide image (URL or Upload)
                <div className="mt-2 space-y-3">
                    <div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={guideImageUrl}
                                onChange={(e) => setGuideImageUrl(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleFetchGuideUrl())}
                                placeholder="Paste image URL"
                                className="flex-grow bg-white border border-slate-200 rounded-md p-2 text-xs text-slate-900 placeholder-slate-400 focus:ring-1 focus:ring-brand-500 focus:border-transparent outline-none"
                                disabled={guideUrlLoading}
                            />
                            <button
                                type="button"
                                onClick={handleFetchGuideUrl}
                                disabled={guideUrlLoading || !guideImageUrl.trim()}
                                className="px-3 bg-slate-100 text-slate-700 text-xs font-medium rounded-md border border-slate-200 hover:bg-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
                            >
                                {guideUrlLoading ? <Loader2 size={14} className="animate-spin" /> : 'Fetch'}
                            </button>
                        </div>
                        {guideUrlError && <p className="text-xs text-red-500 mt-1">{guideUrlError}</p>}
                    </div>
                    <div className="relative flex items-center justify-center">
                        <span className="w-full h-px bg-slate-200"></span>
                        <span className="absolute bg-slate-50 px-2 text-xs text-slate-400">OR</span>
                    </div>
                    <button
                      onClick={() => guideImageInputRef.current?.click()}
                      className="w-full flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-300 rounded-lg hover:border-brand-500 hover:bg-slate-100/50 transition-colors"
                    >
                      <Upload size={24} className="text-slate-400" />
                      <span className="text-sm text-slate-500">Upload from Computer</span>
                    </button>
                  </div>
              ) : (
                // UI for showing the uploaded guide image preview
                <div className="mt-2 relative group">
                  <img src={`data:${guideImage.mimeType};base64,${guideImage.data}`} alt="Guide preview" className="rounded-lg w-full h-auto object-cover border border-slate-200" />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                    <button 
                      onClick={() => setGuideImage(null)}
                      className="bg-white/90 text-red-600 rounded-full p-2"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1">{guideImage.name}</p>
                </div>
              )}
            </div>

            {/* Main action button */}
            <button
              onClick={handleRefine}
              disabled={isRefining || !refinePrompt}
              className="w-full py-3 mt-auto rounded-lg font-bold flex items-center justify-center gap-2 transition-all bg-brand-600 text-white hover:bg-brand-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              {isRefining ? <Loader2 className="animate-spin" /> : <Sparkles />}
              Refine Image
            </button>
          </aside>

          {/* Right Column: Canvas & Result Display */}
          <main className="flex-grow flex items-center justify-center p-6 bg-slate-100 relative">
             <div className="absolute inset-0 opacity-40 pointer-events-none" style={{backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '16px 16px'}}></div>
            {!refinedImage ? (
                // Display the original image with the drawing canvas overlaid.
                <div className="relative max-w-full max-h-full flex items-center justify-center">
                    <img src={imageSrc} alt="Original to edit" className="max-w-full max-h-full object-contain pointer-events-none rounded-lg shadow-md" />
                    <canvas
                        ref={canvasRef}
                        className="absolute inset-0 cursor-crosshair"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                    />
                </div>
            ) : (
                // Display a side-by-side comparison of the original and refined images.
                <div className="w-full h-full flex items-center justify-center gap-6 animate-fade-in p-4">
                    <div className="text-center flex-1 flex flex-col items-center">
                        <span className="text-sm font-bold text-slate-500 mb-2">Original</span>
                        <img src={imageSrc} alt="Original" className="rounded-lg shadow-md border border-slate-200 max-h-[70vh] object-contain" />
                    </div>
                    <div className="text-brand-600 flex-shrink-0">
                        <ArrowRight size={32} />
                    </div>
                    <div className="text-center flex-1 flex flex-col items-center">
                        <span className="text-sm font-bold text-slate-500 mb-2">Refined</span>
                        <img src={refinedImage} alt="Refined" className="rounded-lg shadow-lg border-2 border-brand-500 max-h-[70vh] object-contain" />
                    </div>
                    
                    {/* Action buttons for the refined view */}
                    <div className="absolute bottom-6 right-6 flex gap-4">
                         <button onClick={() => setRefinedImage(null)} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm">
                            <CornerDownLeft size={16} />
                            Go Back
                        </button>
                        <button onClick={handleAccept} className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 shadow-lg shadow-green-500/20">
                            <Check size={16} />
                            Accept & Close
                        </button>
                    </div>
                </div>
            )}
            {/* Loading overlay for when the API call is in progress */}
            {isRefining && !refinedImage && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center">
                    <Loader2 size={40} className="animate-spin text-brand-600 mb-4" />
                    <p className="text-slate-700 font-medium">Applying AI magic...</p>
                </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};