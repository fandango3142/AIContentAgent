/**
 * @file This component displays the main header for an active brand.
 * It shows the brand name, description, confidence score, and provides top-level
 * actions like sharing, exporting, and saving the theme to the database.
 */

import React from 'react';
import { BrandData } from '../types';
import { Download, Save, Share2, Check, Loader2, AlertTriangle } from 'lucide-react';

// Type definition for the state of the save button.
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

interface BrandHeaderProps {
  data: BrandData; // The data for the active brand.
  onSave: () => void; // Callback function to trigger a save action.
  saveState: SaveState; // The current state of the save operation.
}

export const BrandHeader: React.FC<BrandHeaderProps> = ({ data, onSave, saveState }) => {
  // Calculate and style the overall confidence score.
  const overallConfidence = Math.round(data.brand_summary.confidence * 100);
  const confColor = overallConfidence > 80 ? 'text-green-600' : overallConfidence > 50 ? 'text-yellow-600' : 'text-red-600';

  /**
   * Generates a concise display string for the sources used in the analysis.
   * e.g., "URL +2 more"
   * @returns A string representing the sources.
   */
  const getSourceDisplay = () => {
      if (!data.source || data.source.length === 0) return 'N/A';
      const firstSource = data.source[0];
      const remaining = data.source.length - 1;
      let text = firstSource.type.toUpperCase();
      if (remaining > 0) {
          text += ` +${remaining} more`;
      }
      return text;
  }

  /**
   * A sub-component that renders the content of the save button based on the saveState prop.
   */
  const SaveButtonContent: React.FC = () => {
      switch (saveState) {
          case 'saving': return <><Loader2 size={16} className="animate-spin" /> Saving...</>;
          case 'saved': return <><Check size={16} /> Saved!</>;
          case 'error': return <><AlertTriangle size={16} /> Error</>;
          default: return <><Save size={16} /> Save Theme</>;
      }
  };

  /**
   * Returns the appropriate Tailwind CSS classes for the save button based on its state.
   * @returns A string of CSS classes.
   */
  const getSaveButtonClass = () => {
      switch (saveState) {
          case 'saving': return 'bg-yellow-500 cursor-not-allowed';
          case 'saved': return 'bg-green-600';
          case 'error': return 'bg-red-600';
          default: return 'bg-brand-600 hover:bg-brand-500';
      }
  };

  return (
    <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-6 border-b border-slate-200 pb-8">
      {/* Left side: Brand name and description */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <h1 className="text-4xl font-bold text-slate-900 tracking-tight">
            {data.brand_summary.brand_name || "Unnamed Brand"}
          </h1>
          <span className="px-2 py-1 bg-slate-100 border border-slate-200 rounded text-xs text-slate-500 font-mono" title={data.source.map(s => s.identifier).join(', ')}>
            {getSourceDisplay()}
          </span>
        </div>
        <p className="text-slate-600 max-w-2xl text-lg leading-relaxed">
          {data.brand_summary.short_description || "No description extracted."}
        </p>
        <div className="mt-4 flex items-center gap-4 text-sm text-slate-500">
          <span>Confidence Score: <strong className={confColor}>{overallConfidence}%</strong></span>
          <span>•</span>
          <span>Generated: {new Date(data.generated_at).toLocaleDateString()}</span>
        </div>
      </div>

      {/* Right side: Action buttons */}
      <div className="flex gap-3">
        <button className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg border border-slate-200 transition-colors text-sm font-medium shadow-sm">
          <Share2 size={16} />
          Share
        </button>
        {/* Export JSON button */}
        <button 
            onClick={() => {
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${data.storage_instructions.theme_id || 'brand-data'}.json`;
                a.click();
                URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg border border-slate-200 transition-colors text-sm font-medium shadow-sm"
        >
          <Download size={16} />
          Export JSON
        </button>
        {/* Save Theme button with dynamic state */}
        <button 
            onClick={onSave}
            disabled={saveState === 'saving' || saveState === 'saved'}
            className={`flex items-center gap-2 px-4 py-2 text-white rounded-lg transition-colors text-sm font-medium shadow-lg shadow-brand-500/20 w-32 justify-center ${getSaveButtonClass()}`}
        >
          <SaveButtonContent />
        </button>
      </div>
    </div>
  );
};