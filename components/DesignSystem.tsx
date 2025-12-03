/**
 * @file This file contains components for rendering the AI-generated Design System.
 * It includes the main `DesignSystem` component and a `DSItemCard` for displaying,
 * editing, and exporting individual components like buttons, cards, and logos.
 */

import React, { useRef, useState } from 'react';
import { DesignSystemItem } from '../types';
import { Download, Code, Copy, Check, Palette, Edit3, Save, Upload } from 'lucide-react';
import html2canvas from 'html2canvas';

interface DesignSystemProps {
  items: DesignSystemItem[]; // The array of design system items to render.
  onUpdateItem?: (id: string, newHtml: string) => void; // Callback to save changes to an item's HTML.
}

/**
 * A card component that displays a single item from the design system.
 * It provides functionality for:
 * - Previewing the component.
 * - Editing the HTML code directly.
 * - Copying the HTML code to the clipboard.
 * - Downloading the component preview as a PNG image.
 * - Swapping the logo image if the component is a logo.
 */
const DSItemCard: React.FC<{ item: DesignSystemItem; onUpdate?: (id: string, html: string) => void }> = ({ item, onUpdate }) => {
  const renderRef = useRef<HTMLDivElement>(null); // Ref for the div used to render the component for PNG export.
  const [copied, setCopied] = useState(false); // State for the "Copied!" feedback.
  const [isEditing, setIsEditing] = useState(false); // State to toggle between preview and code editor view.
  const [localHtml, setLocalHtml] = useState(item.html); // Local state for the HTML content while editing.
  const [downloading, setDownloading] = useState(false); // State to show a loader during PNG export.
  const fileInputRef = useRef<HTMLInputElement>(null); // Ref for the hidden file input used for logo upload.

  /**
   * Handles downloading the component preview as a PNG image using html2canvas.
   */
  const handleDownload = async () => {
    if (!renderRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(renderRef.current, {
        backgroundColor: null, // Use transparent background.
        scale: 2, // Render at 2x resolution for better quality.
        logging: false,
      });
      const link = document.createElement('a');
      link.download = `${item.name.replace(/\s+/g, '-').toLowerCase()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("Failed to download image", err);
    } finally {
      setDownloading(false);
    }
  };

  /**
   * Copies the component's HTML to the clipboard.
   */
  const handleCopy = () => {
    navigator.clipboard.writeText(localHtml);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  /**
   * Saves the edited HTML content by calling the onUpdate prop.
   */
  const handleSaveEdit = () => {
    if (onUpdate) {
      onUpdate(item.id, localHtml);
    }
    setIsEditing(false);
  };

  const isLogo = item.name.toLowerCase().includes('logo');

  /**
   * Handles the logo image upload. It reads the selected image file,
   * converts it to a base64 data URL, and replaces the `src` of the `img` tag
   * within the component's HTML.
   */
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Use a DOM parser to safely find and update the image src.
        const parser = new DOMParser();
        const doc = parser.parseFromString(localHtml, 'text/html');
        const img = doc.querySelector('img');
        if (img) {
            img.src = result;
            // Serialize the document body back to an HTML string.
            const newHtml = doc.body.innerHTML;
            setLocalHtml(newHtml);
            if (onUpdate) onUpdate(item.id, newHtml);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col shadow-sm">
      {/* Card Header with component name and action buttons */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${
            item.category === 'component' ? 'bg-blue-400' : 
            item.category === 'layout' ? 'bg-purple-400' : 'bg-pink-400'
          }`} />
          <h4 className="text-sm font-medium text-slate-900">{item.name}</h4>
        </div>
        <div className="flex items-center gap-1">
          {/* Show upload button only for logo components */}
          {isLogo && (
            <>
                <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleLogoUpload}
                />
                <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-slate-200 rounded transition-colors"
                    title="Upload Logo Image"
                >
                    <Upload size={14} />
                </button>
            </>
          )}
          <button 
            onClick={() => setIsEditing(!isEditing)}
            className={`p-1.5 rounded transition-colors ${isEditing ? 'bg-brand-50 text-brand-600' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-200'}`}
            title="Edit Code"
          >
            <Code size={14} />
          </button>
          <button 
            onClick={handleCopy}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-200 rounded transition-colors"
            title="Copy Code"
          >
            {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
          </button>
          <button 
            onClick={handleDownload}
            disabled={downloading}
            className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-slate-200 rounded transition-colors"
            title="Download as PNG"
          >
            {downloading ? <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" /> : <Download size={14} />}
          </button>
        </div>
      </div>

      {/* Content Area: Renders either the component preview or the code editor */}
      <div className="relative flex-grow min-h-[160px] bg-slate-100 flex items-center justify-center p-6">
        {/* Background pattern for visual clarity */}
        <div className="absolute inset-0 opacity-40 pointer-events-none" 
             style={{backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '10px 10px'}}>
        </div>

        {isEditing ? (
          <div className="absolute inset-0 z-10 flex flex-col bg-white">
             <textarea 
                value={localHtml}
                onChange={(e) => setLocalHtml(e.target.value)}
                className="flex-grow w-full p-4 bg-white text-slate-800 font-mono text-xs resize-none outline-none border-none"
             />
             <div className="p-2 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
                 <button onClick={() => setIsEditing(false)} className="text-xs text-slate-500 hover:text-slate-900 px-3 py-1">Cancel</button>
                 <button onClick={handleSaveEdit} className="text-xs bg-brand-600 text-white px-3 py-1 rounded flex items-center gap-1">
                    <Save size={12} /> Save
                 </button>
             </div>
          </div>
        ) : (
          <div ref={renderRef} className="relative z-0 p-4 bg-transparent">
             <div dangerouslySetInnerHTML={{ __html: localHtml }} />
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * The main component that lays out all the design system items into categories.
 */
export const DesignSystem: React.FC<DesignSystemProps> = ({ items, onUpdateItem }) => {
  // Separate items into components and layouts/typography for different grid layouts.
  const components = items.filter(i => i.category === 'component');
  const layouts = items.filter(i => i.category === 'layout' || i.category === 'typography');

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
            <Palette className="text-brand-600" size={24} />
            <h2 className="text-2xl font-bold text-slate-900">Design System & Assets</h2>
        </div>
        <p className="text-sm text-slate-500">
            Generated from your brand guidelines. Snip these assets or copy the code.
        </p>
      </div>

      {components.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Components</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {components.map(item => (
              <DSItemCard key={item.id} item={item} onUpdate={onUpdateItem} />
            ))}
          </div>
        </div>
      )}

      {layouts.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Typography & Layouts</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {layouts.map(item => (
              <DSItemCard key={item.id} item={item} onUpdate={onUpdateItem} />
            ))}
          </div>
        </div>
      )}

      {items.length === 0 && (
          <div className="text-center py-12 border border-dashed border-slate-300 rounded-xl">
              <p className="text-slate-500">No design assets generated yet.</p>
          </div>
      )}
    </div>
  );
};