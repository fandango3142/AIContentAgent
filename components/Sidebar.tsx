/**
 * @file This component renders the collapsible sidebar for navigation between
 * different saved brand projects. It allows users to create a new brand
 * or select an existing one to load into the main application view.
 */

import React, { useState } from 'react';
import { BrandData } from '../types';
import { ChevronsLeft, ChevronsRight, PlusCircle, LayoutGrid } from 'lucide-react';

interface SidebarProps {
  brands: BrandData[]; // The list of all saved brands.
  activeBrandId?: number; // The ID of the currently active brand.
  onSelect: (id: number) => void; // Callback when a brand is selected.
  onCreateNew: () => void; // Callback when the "Create New" button is clicked.
}

export const Sidebar: React.FC<SidebarProps> = ({ brands, activeBrandId, onSelect, onCreateNew }) => {
  // State to manage whether the sidebar is collapsed or expanded.
  const [isCollapsed, setIsCollapsed] = useState(true);

  return (
    <div className={`relative transition-all duration-300 ease-in-out bg-white border-r border-slate-200 h-screen sticky top-0 ${isCollapsed ? 'w-16' : 'w-64'}`}>
      {/* Toggle button to collapse/expand the sidebar */}
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-8 z-10 w-6 h-6 bg-white border border-slate-300 rounded-full flex items-center justify-center text-slate-500 hover:text-brand-600 hover:border-brand-600"
      >
        {isCollapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
      </button>

      <div className="h-full flex flex-col p-3">
        {/* Header section with logo */}
        <div className={`flex items-center gap-3 mb-6 transition-all ${isCollapsed ? 'justify-center' : 'justify-start'}`}>
          <img 
            src="https://assets.webengage.com/wp-content/uploads/2023/06/WebEngage-Logo-R.png" 
            alt="Logo" 
            className={`transition-all ${isCollapsed ? 'h-6 w-6' : 'h-8 w-8'}`}
          />
          {!isCollapsed && <span className="text-xs font-bold text-slate-500 uppercase">Projects</span>}
        </div>

        {/* "Create New" button */}
        <button 
          onClick={onCreateNew}
          className={`flex items-center gap-3 w-full p-2.5 rounded-lg text-sm font-medium transition-colors mb-4 ${isCollapsed ? 'justify-center' : 'justify-start'} bg-brand-50 text-brand-600 hover:bg-brand-100`}
        >
          <PlusCircle size={20} />
          {!isCollapsed && <span>Create New</span>}
        </button>
        
        <div className={`flex items-center gap-3 mb-2 transition-all p-2.5 text-slate-400 ${isCollapsed ? 'justify-center' : 'justify-start'}`}>
            <LayoutGrid size={16} />
            {!isCollapsed && <span className="text-xs font-bold uppercase">Brands</span>}
        </div>

        {/* Navigation list of saved brands */}
        <nav className="flex-grow overflow-y-auto space-y-1 -mx-1 px-1">
          {brands.map(brand => (
            <button
              key={brand.id}
              onClick={() => onSelect(brand.id!)}
              title={brand.brand_summary.brand_name || 'Unnamed'}
              className={`w-full flex items-center gap-3 p-2.5 rounded-lg text-sm text-left transition-colors ${
                activeBrandId === brand.id 
                  ? 'bg-slate-800 text-white font-semibold shadow' 
                  : 'text-slate-600 hover:bg-slate-100'
              } ${isCollapsed ? 'justify-center' : 'justify-start'}`}
            >
              {/* Color swatch representing the brand's primary color */}
              <div 
                className={`w-4 h-4 rounded-full flex-shrink-0 border-2 border-white shadow`}
                style={{ backgroundColor: brand.visual_identity.primary_colors[0]?.hex || '#cccccc' }}
              />
              {/* Show brand name only when expanded */}
              {!isCollapsed && <span className="truncate">{brand.brand_summary.brand_name || 'Unnamed Brand'}</span>}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
};