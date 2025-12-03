/**
 * @file This is the root component of the application.
 * It manages the main application state, including the active brand, list of saved brands,
 * loading states, and error handling. It orchestrates the entire workflow from
 * initial analysis to displaying and editing brand data, and saving it to Supabase.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { BrandData, DesignSystemItem, VisualIdentity, FilePayload, PlaygroundState, VerbalIdentity, GuidelineDocument, Keywords, Audience, SubPrompts } from './types';
import { analyzeBrand, generateDesignSystem } from './services/gemini';
import InputForm from './components/InputForm';
import { VisualIdentitySection } from './components/Visuals';
import { VerbalIdentityCard, GuidelineSection } from './components/VerbalAndGuides';
import { AssetPromptsSection } from './components/Prompts';
import { BrandPlayground } from './components/BrandPlayground';
import { BrandHeader } from './components/BrandHeader';
import { DesignSystem } from './components/DesignSystem';
import { Sidebar } from './components/Sidebar';
import { supabase } from './supabaseClient';
import { Layers, Type, FileText, Code, Zap, AlertTriangle, Palette, Loader2, Database } from 'lucide-react';

// Defines the possible states for the save button in the header.
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const App: React.FC = () => {
  // STATE MANAGEMENT
  // The currently active/viewed brand data. Null when creating a new brand.
  const [activeBrand, setActiveBrand] = useState<BrandData | null>(null);
  // A list of all brands fetched from the database, used to populate the sidebar.
  const [savedBrands, setSavedBrands] = useState<BrandData[]>([]);
  // Global loading state for the initial app load (fetching brands).
  const [appLoading, setAppLoading] = useState(true);
  // Loading state specifically for the brand analysis process.
  const [analysisLoading, setAnalysisLoading] = useState(false);
  // Loading state for the design system generation, which runs in the background.
  const [dsLoading, setDsLoading] = useState(false);
  // Stores any critical error messages to be displayed to the user.
  const [error, setError] = useState<string | null>(null);
  // The currently active tab in the main content area (e.g., 'visual', 'playground').
  const [activeTab, setActiveTab] = useState<'visual' | 'design_system' | 'verbal' | 'guides' | 'prompts' | 'playground' | 'json'>('visual');
  // The state of the 'Save Theme' button.
  const [saveState, setSaveState] = useState<SaveState>('idle');

  /**
   * Fetches all saved brand profiles from the Supabase database.
   * This is called on initial application load.
   */
  const fetchBrands = useCallback(async () => {
    setAppLoading(true);
    const { data, error } = await supabase
      .from('brands')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error fetching brands:", error);
      setError("Could not connect to the database.");
    } else if (data) {
      // The actual brand data is stored in a 'data' jsonb column.
      setSavedBrands(data.map(d => d.data));
      // Set the most recently created brand as the active one by default.
      if (data.length > 0) {
        setActiveBrand(data[0].data);
      } else {
        setActiveBrand(null); // If no brands exist, show the input form.
      }
    }
    setAppLoading(false);
  }, []);

  // Effect hook to run fetchBrands once when the component mounts.
  useEffect(() => {
    fetchBrands();
  }, [fetchBrands]);

  /**
   * Handles the entire brand analysis workflow.
   * 1. Calls the Gemini API to analyze assets.
   * 2. Kicks off design system generation in the background.
   * 3. Saves the new brand profile to the Supabase database.
   * 4. Updates the app state to display the new brand.
   * @param urls - An array of website URLs from the input form.
   * @param files - An array of file payloads from the input form.
   */
  const handleAnalyze = async (urls: string[], files: FilePayload[]) => {
    setAnalysisLoading(true);
    setError(null);
    setActiveBrand(null);
    try {
      // 1. Extract Brand guidelines from the Gemini service.
      let result = await analyzeBrand(urls, files);
      
      // Initialize the brand data with default playground state and source files.
      const resultWithState: BrandData = { 
        ...result, 
        source_files: files,
        playgroundState: {
            mode: 'ui', history: [],
            prompt: `An email newsletter announcing a new feature: "${result.verbal_identity.messaging_pillars[0]?.title || 'Our Latest Innovation'}"`,
            result: null, viewMode: 'preview', viewport: 'desktop', guideImagesUI: [], guideImageUrlUI: '', imageLinksUI: '', htmlFilesUI: [],
            imgPrompt: result.asset_recommendations.hero.prompt_short || '', generatedImages: [], aspectRatio: result.asset_recommendations.hero.aspect_ratio || '16:9',
            historicImages: [], referenceImages: [], creativeLiberty: '', historicUrl: '', referenceUrl: '',
            context: { useJson: true, useReferenceFiles: true, useHistoricImages: true }
        }
      };
      
      // 2. Start the Design System generation process in parallel.
      setDsLoading(true);
      const dsPromise = generateDesignSystem(resultWithState);

      // 3. Save the initial analysis result to the database.
      const { data: dbData, error: dbError } = await supabase
        .from('brands')
        .insert([{ data: resultWithState }])
        .select()
        .single();
      
      if (dbError) throw new Error(`Database error: ${dbError.message}`);
      
      const newBrandWithId = dbData.data;
      
      // 4. Wait for the Design System generation to finish and then update the record in the database.
      try {
          const items = await dsPromise;
          newBrandWithId.design_system = items;
          
          // Update the DB record with the newly generated design system.
          await supabase.from('brands').update({ data: newBrandWithId }).eq('id', dbData.id);

      } catch (e) { console.error("DS Gen failed", e) }
      
      // Update the UI with the complete new brand data.
      setActiveBrand(newBrandWithId);
      await fetchBrands(); // Refresh the sidebar list.
      setActiveTab('visual');

    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setAnalysisLoading(false);
      setDsLoading(false);
    }
  };

  /**
   * Saves the current state of the active brand to the database.
   * This is triggered by the "Save Theme" button in the header.
   */
  const handleSaveBrand = async () => {
      if (!activeBrand || !activeBrand.id) return;
      setSaveState('saving');
      
      const { error } = await supabase
        .from('brands')
        .update({ data: activeBrand })
        .eq('id', activeBrand.id);
        
      if (error) {
        setSaveState('error');
        console.error("Save error:", error);
      } else {
        setSaveState('saved');
        // Also update the local list in case the brand name changed.
        setSavedBrands(prev => prev.map(b => b.id === activeBrand.id ? activeBrand : b));
      }
      
      // Reset the button state after a short delay.
      setTimeout(() => setSaveState('idle'), 2000);
  };
  
  /**
   * Sets the active brand when a user clicks on one in the sidebar.
   * @param brandId The ID of the brand to select.
   */
  const handleSelectBrand = (brandId: number) => {
      const brand = savedBrands.find(b => b.id === brandId);
      if (brand) {
          setActiveBrand(brand);
          setActiveTab('visual');
      }
  };
  
  /**
   * Resets the application state to show the initial input form.
   * Triggered by the "Create New" button.
   */
  const handleCreateNew = () => {
      setActiveBrand(null);
      setError(null);
  };
  
  /**
   * A generic updater function to modify the activeBrand state.
   * This allows child components to update parts of the brand data.
   * @param updater A function that receives the previous state and returns the new state.
   */
  const updateActiveBrand = (updater: (prev: BrandData) => BrandData) => {
      setActiveBrand(prev => prev ? updater(prev) : null);
  };

  // HANDLER FUNCTIONS FOR CHILD COMPONENTS
  // These are passed as props to allow deep updates to the activeBrand state.
  const handleUpdateVisuals = (newVisuals: VisualIdentity) => updateActiveBrand(prev => ({ ...prev, visual_identity: newVisuals }));
  const handleUpdateVerbal = (newVerbal: VerbalIdentity) => updateActiveBrand(prev => ({ ...prev, verbal_identity: newVerbal }));
  const handleUpdateGuidelines = (newGuides: { doc?: GuidelineDocument; keywords?: Keywords; audience?: Audience }) => updateActiveBrand(prev => ({ 
      ...prev, 
      guideline_document: newGuides.doc || prev.guideline_document,
      keywords: newGuides.keywords || prev.keywords,
      audience: newGuides.audience || prev.audience
  }));
  const handleUpdatePrompt = (category: string, key: string, value: string) => updateActiveBrand(prev => {
      const updatedPrompts = { ...prev.sub_prompts };
      // This logic safely updates nested prompt objects.
      if (category in updatedPrompts) { (updatedPrompts as any)[category] = { ...(updatedPrompts as any)[category], [key]: value }; }
      return { ...prev, sub_prompts: updatedPrompts };
  });
  const handleUpdateDSItem = (id: string, newHtml: string) => updateActiveBrand(prev => ({ ...prev, design_system: prev.design_system?.map(item => item.id === id ? { ...item, html: newHtml } : item) }));
  const handleAddDSItem = (item: DesignSystemItem) => updateActiveBrand(prev => ({ ...prev, design_system: [...(prev.design_system || []), item] }));
  const handleUpdatePlaygroundState = (newState: Partial<PlaygroundState>) => updateActiveBrand(prev => ({ ...prev, playgroundState: { ...prev.playgroundState!, ...newState } }));

  // Tab configuration for the main navigation.
  const tabs = [
    { id: 'visual', label: 'Visual Identity', icon: <Layers size={18} /> },
    { id: 'design_system', label: 'Design System', icon: <Palette size={18} /> },
    { id: 'verbal', label: 'Verbal Identity', icon: <Type size={18} /> },
    { id: 'guides', label: 'Guidelines', icon: <FileText size={18} /> },
    { id: 'prompts', label: 'Prompt Kit', icon: <Code size={18} /> },
    { id: 'playground', label: 'Playground', icon: <Zap size={18} /> },
    { id: 'json', label: 'Raw Data', icon: <span className="font-mono text-xs">{'{}'}</span> },
  ];

  // RENDER LOGIC

  // Display a loading screen while connecting to the database.
  if (appLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 text-slate-500">
           <Database size={32} />
           <p>Connecting to database...</p>
        </div>
      </div>
    );
  }

  // Main application layout.
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <div className="flex">
        <Sidebar 
          brands={savedBrands}
          activeBrandId={activeBrand?.id}
          onSelect={handleSelectBrand}
          onCreateNew={handleCreateNew}
        />
        <div className="flex-1 p-4 md:p-8 min-w-0">
          <header className="max-w-7xl mx-auto mb-12 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <img src="https://assets.webengage.com/wp-content/uploads/2023/06/WebEngage-Logo-R.png" alt="WebEngage" className="h-8 w-auto object-contain" />
              </div>
            </div>
          </header>

          <main className="max-w-7xl mx-auto">
            {/* Conditional rendering based on app state */}
            {!activeBrand && !analysisLoading ? (
              // Show the input form if no brand is active and not loading.
              <div className="flex flex-col items-center justify-center min-h-[60vh]">
                 <div className="text-center mb-12">
                    <h1 className="text-5xl md:text-6xl font-extrabold text-slate-900 mb-6 tracking-tight">Content Agent</h1>
                    <p className="text-xl text-slate-500 max-w-2xl mx-auto">Provide any brand asset. We'll extract its DNA and generate ready-to-use assets and code.</p>
                 </div>
                 <InputForm onSubmit={handleAnalyze} isLoading={analysisLoading} />
                 {error && (
                   <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 text-red-600 max-w-2xl w-full">
                     <AlertTriangle size={20} /> <p>{error}</p>
                   </div>
                 )}
              </div>
            ) : analysisLoading ? (
                 // Show the analysis loading screen.
                 <div className="flex flex-col items-center justify-center min-h-[60vh]">
                    <Loader2 size={48} className="text-brand-600 animate-spin mb-8" />
                    <h2 className="text-2xl font-bold text-slate-800 mb-4">Synthesizing Brand Identity...</h2>
                    <p className="text-slate-500">This may take a moment. Saving to database.</p>
                 </div>
            ) : activeBrand && (
              // Show the main brand dashboard if a brand is active.
              <div className="space-y-8 animate-fade-in">
                {dsLoading && (
                    <div className="flex justify-end items-center gap-2 text-xs text-brand-600 animate-pulse">
                        <Loader2 size={14} className="animate-spin" /> Generating Design System in background...
                    </div>
                )}

                <BrandHeader data={activeBrand} onSave={handleSaveBrand} saveState={saveState} />

                {/* Tab Navigation */}
                <div className="border-b border-slate-200">
                  <nav className="flex gap-6 overflow-x-auto pb-1 no-scrollbar">
                    {tabs.map((tab) => (
                      <button key={tab.id} onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-2 pb-4 text-sm font-medium transition-colors whitespace-nowrap border-b-2 ${
                          activeTab === tab.id ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}>
                        {tab.icon} {tab.label} {tab.id === 'design_system' && dsLoading && <Loader2 size={12} className="animate-spin ml-1" />}
                      </button>
                    ))}
                  </nav>
                </div>

                {/* Tab Content */}
                <div className="min-h-[500px]">
                  {activeTab === 'visual' && <VisualIdentitySection data={activeBrand.visual_identity} onUpdate={handleUpdateVisuals} />}
                  {activeTab === 'design_system' && <DesignSystem items={activeBrand.design_system || []} onUpdateItem={handleUpdateDSItem} />}
                  {activeTab === 'verbal' && <VerbalIdentityCard data={activeBrand.verbal_identity} onUpdate={handleUpdateVerbal} />}
                  {activeTab === 'guides' && <GuidelineSection doc={activeBrand.guideline_document} keywords={activeBrand.keywords} audience={activeBrand.audience} onUpdate={handleUpdateGuidelines} />}
                  {activeTab === 'prompts' && <AssetPromptsSection prompts={activeBrand.sub_prompts} recs={activeBrand.asset_recommendations} sourceType={activeBrand.source.length > 0 ? activeBrand.source[0].type : 'file'} onUpdatePrompt={handleUpdatePrompt} />}
                  {activeTab === 'playground' && activeBrand.playgroundState && <BrandPlayground brandData={activeBrand} playgroundState={activeBrand.playgroundState} onUpdatePlaygroundState={handleUpdatePlaygroundState} onSaveToLibrary={handleAddDSItem} />}
                  {activeTab === 'json' && (
                    <div className="bg-slate-50 rounded-xl p-6 border border-slate-200 overflow-hidden">
                       <div className="flex justify-between items-center mb-4"><h3 className="text-slate-500 text-sm font-mono">full_extraction_payload.json</h3><button onClick={() => navigator.clipboard.writeText(JSON.stringify(activeBrand, null, 2))} className="text-xs text-brand-600 hover:text-brand-700">Copy Raw JSON</button></div>
                       <pre className="text-xs font-mono text-slate-600 overflow-auto max-h-[600px]">{JSON.stringify(activeBrand, null, 2)}</pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default App;