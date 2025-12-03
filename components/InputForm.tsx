/**
 * @file This component provides the main input form for starting a brand analysis.
 * It allows users to add multiple sources, including website URLs and various file types
 * (PDF, CSV, images, JSON, HTML), in a unified interface.
 */

import React, { useState, useRef, useCallback } from 'react';
import { FilePayload } from '../types';
import { FileText, Globe, X, FolderOpen, Images, Code, Link2, FileSpreadsheet, PlusCircle } from 'lucide-react';

interface InputFormProps {
  onSubmit: (urls: string[], files: FilePayload[]) => void; // Callback when the form is submitted.
  isLoading: boolean; // Flag to indicate if the analysis is in progress.
}

// Type definition for an item in the input list (either a URL string or a File object).
type InputItem = 
  | { id: string; type: 'url'; value: string }
  | { id: string; type: 'file'; file: File };

// Simple regex for basic URL validation.
const URL_REGEX = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;

const InputForm: React.FC<InputFormProps> = ({ onSubmit, isLoading }) => {
  // State to hold the list of all user-provided inputs (URLs and files).
  const [inputs, setInputs] = useState<InputItem[]>([]);
  // State for the controlled URL input field.
  const [urlInput, setUrlInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Processes an array of `File` objects into `FilePayload` objects suitable for the Gemini API.
   * It reads binary files (images, PDFs) as base64 and text files as plain text.
   * @param files - An array of `File` objects.
   * @returns A promise that resolves to an array of `FilePayload` objects.
   */
  const processFiles = useCallback(async (files: File[]): Promise<FilePayload[]> => {
    const payloads: FilePayload[] = [];
    for (const file of files) {
        // Determine if the file should be read as binary based on its MIME type.
        const isBinary = !/text|json|csv|html/.test(file.type);
        try {
            if (isBinary) { // Handle images, PDFs, etc.
                const base64 = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve((reader.result as string).split(',')[1]); // Extract base64 data
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });
                payloads.push({ name: file.name, mimeType: file.type, data: base64, isBinary: true });
            } else { // Handle text-based files like HTML, CSV, JSON.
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
   * Handles the form submission. It separates URLs and files, processes the files,
   * and then calls the `onSubmit` prop with the prepared data.
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const urls = inputs.filter(i => i.type === 'url').map(i => (i as {value: string}).value);
    const files = inputs.filter(i => i.type === 'file').map(i => (i as {file: File}).file);
    const filePayloads = await processFiles(files);
    onSubmit(urls, filePayloads);
  };
  
  /**
   * Handles file selection from the file input, adding the new files to the input list.
   */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newFiles = Array.from(e.target.files || []);
    // FIX: Explicitly type `file` as `File` to resolve TypeScript inference issue.
    const fileInputs: InputItem[] = newFiles.map((file: File) => ({ id: `${file.name}-${Date.now()}`, type: 'file', file }));
    setInputs(prev => [...prev, ...fileInputs]);
    // Reset the file input value to allow selecting the same file again.
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /**
   * Adds a valid URL from the URL input field to the input list.
   */
  const handleUrlAdd = () => {
      if (urlInput.trim() && URL_REGEX.test(urlInput.trim())) {
          setInputs(prev => [...prev, { id: urlInput + Date.now(), type: 'url', value: urlInput.trim() }]);
          setUrlInput('');
      }
  };

  /**
   * Removes an item (URL or file) from the input list.
   * @param id The unique ID of the item to remove.
   */
  const removeItem = (id: string) => {
      setInputs(prev => prev.filter(item => item.id !== id));
  };
  
  /**
   * Returns an appropriate icon component for a given file based on its MIME type.
   * @param file The `File` object.
   * @returns A React node representing the icon.
   */
  const getFileIcon = (file: File) => {
      if (file.type.startsWith('image/')) return <Images size={16} className="text-purple-600" />;
      if (file.type.includes('pdf')) return <FileText size={16} className="text-red-600" />;
      if (file.type.includes('csv')) return <FileSpreadsheet size={16} className="text-green-600" />;
      if (file.type.includes('html') || file.type.includes('json')) return <Code size={16} className="text-blue-600" />;
      return <FileText size={16} className="text-slate-500" />;
  };

  // RENDER LOGIC
  return (
    <div className="w-full max-w-4xl mx-auto p-6 glass-panel rounded-xl shadow-xl border border-slate-200">
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Let’s Decode My Brand</h2>
        <p className="text-slate-500 text-sm max-w-2xl mx-auto">
          Add website URLs, brand documents (PDF), data sheets (CSV), and raw assets (images, JSON, HTML) to create a unified brand profile.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* URL Input Section */}
        <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Add Website URL
            </label>
            <div className="flex gap-2">
                <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleUrlAdd())}
                    placeholder="https://example.com"
                    className="flex-grow bg-white border border-slate-200 rounded-lg p-3 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all shadow-sm"
                />
                <button 
                    type="button"
                    onClick={handleUrlAdd}
                    disabled={!URL_REGEX.test(urlInput.trim())}
                    className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg border border-slate-200 font-medium hover:bg-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                >
                    <PlusCircle size={20} />
                </button>
            </div>
        </div>

        {/* File Dropzone Section */}
        <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:border-brand-500/50 transition-colors bg-slate-50">
            <input 
                ref={fileInputRef}
                type="file" 
                multiple
                accept="image/*,.pdf,.csv,.json,.html,.htm"
                onChange={handleFileChange}
                className="hidden"
                id="multi-file-upload"
            />
            <label htmlFor="multi-file-upload" className="cursor-pointer flex flex-col items-center gap-3">
                <div className="w-12 h-12 bg-white shadow-sm border border-slate-200 rounded-full flex items-center justify-center text-brand-600">
                    <FolderOpen size={24} />
                </div>
                <div>
                    <span className="text-slate-900 font-medium">Click or Drag to Upload Files</span>
                </div>
                <p className="text-xs text-slate-500">PDF, CSV, Images, HTML, JSON</p>
            </label>
        </div>
        
        {/* List of Added Inputs (Sources) */}
        {inputs.length > 0 && (
            <div className="space-y-2 max-h-[240px] overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-lg">
                <h4 className="text-xs font-bold text-slate-500 uppercase px-2">Sources for Analysis ({inputs.length})</h4>
                {inputs.map((input) => (
                    <div key={input.id} className="flex items-center gap-3 p-2 bg-white border border-slate-200 rounded shadow-sm text-sm animate-fade-in">
                        <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                            {input.type === 'url' ? <Link2 size={16} className="text-indigo-600" /> : getFileIcon(input.file)}
                        </div>
                        <span className="truncate flex-1 font-medium text-slate-700">
                            {input.type === 'url' ? input.value : input.file.name}
                        </span>
                        <button type="button" onClick={() => removeItem(input.id)} className="text-slate-400 hover:text-red-500"><X size={16} /></button>
                    </div>
                ))}
            </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || inputs.length === 0}
          className={`w-full py-4 rounded-lg font-bold text-lg shadow-lg transition-all transform hover:scale-[1.01] ${
            isLoading || inputs.length === 0
              ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
              : 'bg-gradient-to-r from-brand-600 to-purple-600 text-white hover:shadow-brand-500/25'
          }`}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Analyzing {inputs.length} Sources...
            </span>
          ) : (
            `Generate Brand Guidelines (${inputs.length} ${inputs.length === 1 ? 'Source' : 'Sources'})`
          )}
        </button>
      </form>
    </div>
  );
};

export default InputForm;