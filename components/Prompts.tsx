/**
 * @file This file contains components for displaying and editing the AI-generated
 * sub-prompts, which are used for generating specific assets like images and HTML templates.
 */

import React, { useState } from 'react';
import { SubPrompts, AssetRecommendations } from '../types';
import { Sparkles, Copy, Check, Code2, Image, FileText, Edit3 } from 'lucide-react';

interface PromptBoxProps {
  title: string;
  prompt: string;
  onUpdate: (newVal: string) => void; // Callback to update the prompt in the parent state.
  icon?: React.ReactNode;
}

/**
 * A reusable component that displays a single prompt in a box with a header.
 * It supports inline editing and a copy-to-clipboard button.
 */
const PromptBox: React.FC<PromptBoxProps> = ({ title, prompt, onUpdate, icon }) => {
  const [copied, setCopied] = useState(false); // State for "Copied!" feedback.
  const [isEditing, setIsEditing] = useState(false); // Toggles between view and edit mode.
  const [localValue, setLocalValue] = useState(prompt); // Local state for the textarea while editing.

  /**
   * Copies the current prompt value to the clipboard.
   */
  const handleCopy = () => {
    navigator.clipboard.writeText(localValue);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  /**
   * When the textarea loses focus, exit edit mode and call the onUpdate prop
   * to save the changes to the main application state.
   */
  const handleBlur = () => {
    setIsEditing(false);
    onUpdate(localValue);
  };

  return (
    <div className={`bg-white rounded-lg border overflow-hidden transition-all ${isEditing ? 'border-brand-500 ring-1 ring-brand-500' : 'border-slate-200 shadow-sm'}`}>
      <div className="flex items-center justify-between px-4 py-2 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2 text-slate-700 text-sm font-medium">
          {icon || <Sparkles size={16} className="text-purple-500" />}
          {title}
        </div>
        <div className="flex items-center gap-2">
             <button
                onClick={() => setIsEditing(!isEditing)}
                className={`flex items-center gap-1 text-xs transition-colors ${isEditing ? 'text-brand-600' : 'text-slate-500 hover:text-slate-900'}`}
            >
                <Edit3 size={14} />
                {isEditing ? 'Done' : 'Edit'}
            </button>
            <div className="w-px h-4 bg-slate-300 mx-1"></div>
            <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors"
            >
            {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
            {copied ? 'Copied!' : 'Copy'}
            </button>
        </div>
      </div>
      {isEditing ? (
         // Render a textarea when in edit mode.
         <textarea 
            className="w-full p-4 bg-white text-slate-800 font-mono text-xs leading-relaxed outline-none resize-y min-h-[120px]"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onBlur={handleBlur}
            autoFocus
         />
      ) : (
        // Render a div that looks like preformatted text when in view mode.
        <div 
            onClick={() => setIsEditing(true)}
            className="p-4 font-mono text-xs text-slate-600 leading-relaxed whitespace-pre-wrap cursor-text hover:bg-slate-50 transition-colors min-h-[100px]"
        >
            {localValue}
        </div>
      )}
    </div>
  );
};

interface AssetPromptsSectionProps {
    prompts: SubPrompts;
    recs: AssetRecommendations;
    sourceType: string;
    onUpdatePrompt: (category: string, key: string, value: string) => void; // Callback to update a specific prompt.
}

/**
 * The main component for the "Prompt Kit" tab. It lays out all the different
 * categories of generated prompts (for images, HTML, etc.) using the PromptBox component.
 */
export const AssetPromptsSection: React.FC<AssetPromptsSectionProps> = ({ prompts, recs, sourceType, onUpdatePrompt }) => {
  return (
    <div className="space-y-8">
      {/* Image Generation Prompts */}
      <div>
        <div className="flex items-center gap-2 mb-4">
           <Image className="text-brand-600" size={20} />
           <h3 className="text-lg font-bold text-slate-900">Image Generation Prompts</h3>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <PromptBox 
              title="Hero Image Prompt" 
              prompt={prompts.for_image_generation.hero_prompt} 
              onUpdate={(val) => onUpdatePrompt('for_image_generation', 'hero_prompt', val)}
            />
            <PromptBox 
              title="Pattern / Background Prompt" 
              prompt={prompts.for_image_generation.pattern_prompt} 
              onUpdate={(val) => onUpdatePrompt('for_image_generation', 'pattern_prompt', val)}
            />
            <PromptBox 
              title="Social Media Visuals" 
              prompt={prompts.for_image_generation.social_prompt} 
              onUpdate={(val) => onUpdatePrompt('for_image_generation', 'social_prompt', val)}
            />
            <div className="bg-red-50 rounded-lg border border-red-200 p-4">
                <h5 className="text-red-600 text-xs font-bold uppercase mb-2">Negative Prompts</h5>
                <p className="text-slate-600 text-xs font-mono">{prompts.for_image_generation.negative_prompts.join(', ')}</p>
            </div>
        </div>
      </div>

      {/* Code Generation Prompts */}
      <div>
        <div className="flex items-center gap-2 mb-4">
           <Code2 className="text-brand-600" size={20} />
           <h3 className="text-lg font-bold text-slate-900">HTML Template Prompt</h3>
        </div>
         <PromptBox 
            title="Main HTML/CSS Generator Prompt" 
            prompt={prompts.for_html_template_generation.main_prompt} 
            onUpdate={(val) => onUpdatePrompt('for_html_template_generation', 'main_prompt', val)}
          />
          <div className="mt-2 flex gap-2">
            <span className="text-xs text-slate-500">Variants requested:</span>
            {prompts.for_html_template_generation.variants.map(v => (
                <span key={v} className="text-xs text-brand-700 bg-brand-100 border border-brand-200 px-2 rounded">{v}</span>
            ))}
          </div>
      </div>

      {/* Context-Specific Prompts (e.g., for PowerPoint or PDF sources) */}
      {sourceType === 'ppt' && prompts.ppt_specific_prompts && (
        <div>
           <div className="flex items-center gap-2 mb-4">
             <FileText className="text-brand-600" size={20} />
             <h3 className="text-lg font-bold text-slate-900">PowerPoint Specifics</h3>
           </div>
           <div className="grid grid-cols-1 gap-4">
                {prompts.ppt_specific_prompts.slide_hero_prompt_template && (
                    <PromptBox 
                        title="Slide Hero" 
                        prompt={prompts.ppt_specific_prompts.slide_hero_prompt_template} 
                        onUpdate={(val) => onUpdatePrompt('ppt_specific_prompts', 'slide_hero_prompt_template', val)}
                    />
                )}
                {prompts.ppt_specific_prompts.slide_template_prompt && (
                    <PromptBox 
                        title="Master Template Generation" 
                        prompt={prompts.ppt_specific_prompts.slide_template_prompt} 
                        onUpdate={(val) => onUpdatePrompt('ppt_specific_prompts', 'slide_template_prompt', val)}
                    />
                )}
           </div>
        </div>
      )}

      {(sourceType === 'pdf' || sourceType === 'docx') && prompts.pdf_doc_specific_prompts && (
        <div>
           <div className="flex items-center gap-2 mb-4">
             <FileText className="text-brand-600" size={20} />
             <h3 className="text-lg font-bold text-slate-900">Document Specifics</h3>
           </div>
           <div className="grid grid-cols-1 gap-4">
                {prompts.pdf_doc_specific_prompts.longform_cover_prompt && (
                    <PromptBox 
                        title="Document Cover" 
                        prompt={prompts.pdf_doc_specific_prompts.longform_cover_prompt} 
                        onUpdate={(val) => onUpdatePrompt('pdf_doc_specific_prompts', 'longform_cover_prompt', val)}
                    />
                )}
                 {prompts.pdf_doc_specific_prompts.inline_graphics_prompt && (
                    <PromptBox 
                        title="Inline Graphics" 
                        prompt={prompts.pdf_doc_specific_prompts.inline_graphics_prompt} 
                        onUpdate={(val) => onUpdatePrompt('pdf_doc_specific_prompts', 'inline_graphics_prompt', val)}
                    />
                )}
           </div>
        </div>
      )}
    </div>
  );
};