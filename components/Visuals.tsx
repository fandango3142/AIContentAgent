/**
 * @file This file contains components for displaying and editing the visual aspects
 * of the brand identity, including color palettes and typography.
 */

import React, { useState } from 'react';
import { VisualIdentity, ColorDef, Typography } from '../types';
import { Palette, Type, Image as ImageIcon, CheckCircle2, Edit3, Save, MessageSquare } from 'lucide-react';

/**
 * A component that displays a single color swatch.
 * It shows the color, its role, and the AI's confidence level.
 * In editing mode, it becomes a color picker and text input for the hex code.
 */
export const ColorSwatch: React.FC<{ color: ColorDef; isEditing: boolean; onChange?: (val: string) => void }> = ({ color, isEditing, onChange }) => (
  <div className="group relative flex flex-col gap-2">
    <div
      className="w-full aspect-video rounded-lg shadow-md border border-slate-200 relative overflow-hidden transition-transform group-hover:scale-[1.02]"
      style={{ backgroundColor: color.hex }}
    >
      {isEditing ? (
         // In edit mode, render a color input that covers the swatch area.
         <input 
            type="color" 
            value={color.hex} 
            onChange={(e) => onChange && onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
         />
      ) : (
        // In view mode, show the hex code on hover.
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
            <span className="text-white font-mono font-bold">{color.hex}</span>
        </div>
      )}
    </div>
    <div>
      <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">{color.role}</p>
      {!isEditing ? (
        // In view mode, show a confidence bar.
        <div className="flex items-center gap-2">
            <div className="h-1 w-12 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500" style={{ width: `${color.confidence * 100}%` }} />
            </div>
            <span className="text-[10px] text-slate-500">{Math.round(color.confidence * 100)}% conf</span>
        </div>
      ) : (
        // In edit mode, show a text input for the hex code.
          <input 
            type="text" 
            value={color.hex} 
            onChange={(e) => onChange && onChange(e.target.value)}
            className="mt-1 w-full text-[10px] border border-slate-200 rounded px-1 py-0.5" 
          />
      )}
    </div>
  </div>
);

/**
 * A card component that displays and allows editing of the brand's typography settings
 * (primary and secondary fonts).
 */
export const TypographyCard: React.FC<{ typography: Typography; isEditing: boolean; onUpdate: (t: Typography) => void }> = ({ typography, isEditing, onUpdate }) => (
  <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
    <div className="flex items-center gap-2 mb-4 text-brand-600">
      <Type size={20} />
      <h3 className="font-semibold uppercase tracking-widest text-xs">Typography</h3>
    </div>
    
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Primary Font Section */}
      <div>
        <span className="text-xs text-slate-500 block mb-1">Primary / Headings</span>
        {isEditing ? (
            // Render input fields when in edit mode.
            <div className="space-y-2">
                <input 
                    type="text" 
                    value={typography.primary_font.name || ''} 
                    onChange={(e) => onUpdate({ ...typography, primary_font: { ...typography.primary_font, name: e.target.value } })}
                    className="w-full text-sm border border-slate-200 rounded px-2 py-1 font-bold"
                    placeholder="Font Name"
                />
                 <input 
                    type="text" 
                    value={typography.primary_font.web_fallback || ''} 
                    onChange={(e) => onUpdate({ ...typography, primary_font: { ...typography.primary_font, web_fallback: e.target.value } })}
                    className="w-full text-xs font-mono border border-slate-200 rounded px-2 py-1"
                    placeholder="CSS Font Family Stack"
                />
            </div>
        ) : (
            // Render static text when in view mode.
            <>
                <p className="text-xl font-bold text-slate-900 mb-1 font-serif">
                {typography.primary_font.name || 'Unknown Serif'}
                </p>
                <p className="text-xs font-mono text-slate-500 truncate" title={typography.primary_font.web_fallback}>
                {typography.primary_font.web_fallback}
                </p>
            </>
        )}
        {/* Font preview box */}
        <div className="mt-3 p-3 bg-slate-50 rounded border border-slate-100">
          <p className="text-2xl text-slate-900 mb-1" style={{ fontFamily: typography.primary_font.web_fallback }}>Ag</p>
          <p className="text-sm text-slate-600">The quick brown fox...</p>
        </div>
      </div>

      {/* Secondary Font Section */}
      <div>
        <span className="text-xs text-slate-500 block mb-1">Secondary / Body</span>
        {isEditing ? (
            <div className="space-y-2">
                <input 
                    type="text" 
                    value={typography.secondary_font.name || ''} 
                    onChange={(e) => onUpdate({ ...typography, secondary_font: { ...typography.secondary_font, name: e.target.value } })}
                    className="w-full text-sm border border-slate-200 rounded px-2 py-1 font-bold"
                    placeholder="Font Name"
                />
                 <input 
                    type="text" 
                    value={typography.secondary_font.web_fallback || ''} 
                    onChange={(e) => onUpdate({ ...typography, secondary_font: { ...typography.secondary_font, web_fallback: e.target.value } })}
                    className="w-full text-xs font-mono border border-slate-200 rounded px-2 py-1"
                    placeholder="CSS Font Family Stack"
                />
            </div>
        ) : (
            <>
                <p className="text-xl font-bold text-slate-900 mb-1 font-sans">
                {typography.secondary_font.name || 'Unknown Sans'}
                </p>
                <p className="text-xs font-mono text-slate-500 truncate" title={typography.secondary_font.web_fallback}>
                {typography.secondary_font.web_fallback}
                </p>
            </>
        )}
         <div className="mt-3 p-3 bg-slate-50 rounded border border-slate-100">
          <p className="text-2xl text-slate-900 mb-1" style={{ fontFamily: typography.secondary_font.web_fallback }}>Ag</p>
          <p className="text-sm text-slate-600">The quick brown fox...</p>
        </div>
      </div>
    </div>
  </div>
);

/**
 * The main component for the "Visual Identity" tab. It orchestrates the display and
 * editing of the color palette, typography, and imagery style.
 */
export const VisualIdentitySection: React.FC<{ data: VisualIdentity; onUpdate: (newData: VisualIdentity) => void }> = ({ data, onUpdate }) => {
  // State to control whether the entire section is in "edit mode".
  const [isEditing, setIsEditing] = useState(false);

  /**
   * Updates a specific primary color's hex value.
   */
  const updatePrimaryColor = (index: number, hex: string) => {
      const newColors = [...data.primary_colors];
      newColors[index] = { ...newColors[index], hex };
      onUpdate({ ...data, primary_colors: newColors });
  };

  /**
   * Updates a specific secondary color's hex value.
   */
  const updateSecondaryColor = (index: number, hex: string) => {
      const newColors = [...data.secondary_colors];
      newColors[index] = { ...newColors[index], hex };
      onUpdate({ ...data, secondary_colors: newColors });
  };

  return (
    <div className="space-y-6">
      {/* Edit/Save button to toggle the editing state for the whole section. */}
      <div className="flex justify-end">
          <button 
            onClick={() => setIsEditing(!isEditing)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                isEditing ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {isEditing ? <Save size={16} /> : <Edit3 size={16} />}
            {isEditing ? 'Done Editing' : 'Customize Brand Kit'}
          </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Color Palette Section */}
        <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-6 text-brand-600">
            <Palette size={20} />
            <h3 className="font-semibold uppercase tracking-widest text-xs">Color Palette</h3>
          </div>
          
          <div className="mb-6">
            <h4 className="text-sm font-medium text-slate-900 mb-3">Primary</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {data.primary_colors.map((c, i) => (
                  <ColorSwatch key={i} color={c} isEditing={isEditing} onChange={(hex) => updatePrimaryColor(i, hex)} />
              ))}
            </div>
          </div>

          {(data.secondary_colors.length > 0 || isEditing) && (
            <div>
              <h4 className="text-sm font-medium text-slate-900 mb-3">Secondary & Accents</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {data.secondary_colors.map((c, i) => (
                    <ColorSwatch key={i} color={c} isEditing={isEditing} onChange={(hex) => updateSecondaryColor(i, hex)} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right column for Typography and Imagery */}
        <div className="space-y-6">
          <TypographyCard 
            typography={data.typography} 
            isEditing={isEditing} 
            onUpdate={(t) => onUpdate({ ...data, typography: t })}
          />
          
          {/* Imagery Style Section (currently read-only) */}
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2 mb-4 text-brand-600">
              <ImageIcon size={20} />
              <h3 className="font-semibold uppercase tracking-widest text-xs">Imagery Style</h3>
            </div>

            <div className="mb-4">
               <span className="inline-block px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs font-bold mb-2 border border-slate-200">
                 {data.image_style.style}
               </span>
               <p className="text-sm text-slate-600 leading-relaxed">
                 {data.image_style.description}
               </p>
            </div>
            
            <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
                <div>
                    <strong className="block text-slate-500">Composition</strong>
                    <span className="text-slate-700">{data.image_style.composition || 'N/A'}</span>
                </div>
                <div>
                    <strong className="block text-slate-500">Lighting</strong>
                    <span className="text-slate-700">{data.image_style.lighting || 'N/A'}</span>
                </div>
                <div>
                    <strong className="block text-slate-500">Color Temp</strong>
                    <span className="text-slate-700">{data.image_style.color_temperature || 'N/A'}</span>
                </div>
                <div>
                    <strong className="block text-slate-500">Mood</strong>
                    <span className="text-slate-700">{data.image_style.mood || 'N/A'}</span>
                </div>
            </div>
            
            {data.image_style.example_image_prompts && data.image_style.example_image_prompts.length > 0 && (
                <div className="pt-4 mt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2 mb-2 text-brand-600">
                        <MessageSquare size={14} />
                        <strong className="text-xs font-semibold uppercase tracking-wider">Example Image Prompts</strong>
                    </div>
                    <ul className="space-y-2">
                        {data.image_style.example_image_prompts.map((prompt, i) => (
                            <li key={i} className="text-xs text-slate-600 font-mono p-2 bg-slate-50 rounded border border-slate-200">
                                {prompt}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};