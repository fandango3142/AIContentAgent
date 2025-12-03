/**
 * @file This file contains components for displaying and editing the non-visual aspects
 * of the brand guidelines, including Verbal Identity (tone of voice, messaging) and
 * general Usage Guidelines (Dos, Don'ts, audience, keywords).
 */

import React, { useState } from 'react';
import { VerbalIdentity, GuidelineDocument, Keywords, Audience } from '../types';
import { MessageSquare, BookOpen, UserCircle2, AlertOctagon, CheckCircle2, XCircle, Edit3, Save, Plus, Trash2 } from 'lucide-react';

/**
 * A reusable component that renders either a static text element or an input/textarea
 * based on the `isEditing` prop.
 */
const EditableField = ({ value, onChange, isEditing, type = 'text', placeholder, className = '' }: { value: string, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void, isEditing: boolean, type?: string, placeholder?: string, className?: string }) => {
    const commonClasses = "bg-white border border-slate-200 rounded-lg p-2 text-slate-900 placeholder-slate-400 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all w-full";
    if (!isEditing) {
        return <p className={className}>{value}</p>;
    }
    if (type === 'textarea') {
        return <textarea value={value} onChange={onChange} placeholder={placeholder} className={`${commonClasses} ${className} min-h-[80px] resize-y`} />;
    }
    return <input type="text" value={value} onChange={onChange} placeholder={placeholder} className={`${commonClasses} ${className}`} />;
};

/**
 * A reusable component that renders either a static list of strings or a dynamic
 * list of input fields for editing, adding, and removing items.
 */
const EditableList = ({ items, onChange, isEditing, className = '' }: { items: string[], onChange: (newItems: string[]) => void, isEditing: boolean, className?: string }) => {
    if (!isEditing) {
        return (
            <ul className={`space-y-2 ${className}`}>
                {items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                        <span className="text-current mt-1">•</span>
                        {item}
                    </li>
                ))}
            </ul>
        );
    }
    return (
        <div className={`space-y-2 ${className}`}>
            {items.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                    <input 
                        type="text"
                        value={item}
                        onChange={(e) => {
                            const newItems = [...items];
                            newItems[index] = e.target.value;
                            onChange(newItems);
                        }}
                        className="flex-grow bg-white border border-slate-200 rounded-lg p-2 text-sm text-slate-900 focus:ring-1 focus:ring-brand-500 outline-none"
                    />
                    <button onClick={() => onChange(items.filter((_, i) => i !== index))} className="text-red-500 hover:text-red-700"><Trash2 size={16} /></button>
                </div>
            ))}
            <button onClick={() => onChange([...items, ''])} className="text-xs text-brand-600 hover:text-brand-800 flex items-center gap-1">
                <Plus size={14} /> Add Item
            </button>
        </div>
    );
};

/**
 * A component to display and edit the Verbal Identity section of the brand guidelines.
 */
export const VerbalIdentityCard: React.FC<{ data: VerbalIdentity, onUpdate: (d: VerbalIdentity) => void }> = ({ data, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);

    return (
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm h-full">
            <div className="flex items-center justify-between gap-2 mb-6">
                <div className="flex items-center gap-2 text-brand-600">
                    <MessageSquare size={20} />
                    <h3 className="font-semibold uppercase tracking-widest text-xs">Verbal Identity</h3>
                </div>
                <button onClick={() => setIsEditing(!isEditing)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${isEditing ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'}`}>
                    {isEditing ? <Save size={14} /> : <Edit3 size={14} />} {isEditing ? 'Save' : 'Edit'}
                </button>
            </div>
    
            <div className="space-y-6">
                {/* Tone of Voice */}
                <div>
                    <span className="text-xs text-slate-500 block mb-1">Tone of Voice</span>
                    <EditableField value={data.tone_of_voice.label} onChange={(e) => onUpdate({ ...data, tone_of_voice: { ...data.tone_of_voice, label: e.target.value } })} isEditing={isEditing} className="text-lg font-bold text-slate-900" />
                    <div className="mt-2 space-y-2">
                         <EditableList 
                            items={data.tone_of_voice.examples}
                            onChange={(newItems) => onUpdate({ ...data, tone_of_voice: { ...data.tone_of_voice, examples: newItems } })}
                            isEditing={isEditing}
                            className="text-sm text-slate-600 italic pl-3 border-l-2 border-brand-500/50"
                         />
                    </div>
                </div>
    
                {/* Messaging Pillars */}
                <div>
                    <span className="text-xs text-slate-500 block mb-2">Messaging Pillars</span>
                    <div className="grid grid-cols-1 gap-3">
                        {data.messaging_pillars.map((p, index) => (
                            <div key={p.id} className="bg-slate-50 p-3 rounded border border-slate-100">
                                <EditableField value={p.title} onChange={(e) => {
                                    const newPillars = [...data.messaging_pillars];
                                    newPillars[index].title = e.target.value;
                                    onUpdate({ ...data, messaging_pillars: newPillars });
                                }} isEditing={isEditing} className="text-sm font-bold text-slate-900 mb-1" />
                                <EditableField value={p.one_line} onChange={(e) => {
                                    const newPillars = [...data.messaging_pillars];
                                    newPillars[index].one_line = e.target.value;
                                    onUpdate({ ...data, messaging_pillars: newPillars });
                                }} isEditing={isEditing} type="textarea" className="text-xs text-slate-600" />
                            </div>
                        ))}
                    </div>
                </div>
    
                {/* Tagline / Headline */}
                {isEditing || (data.tagline_or_headline.value && data.tagline_or_headline.value.length > 0) ? (
                    <div className="pt-4 border-t border-slate-100">
                         <span className="text-xs text-slate-500 block mb-1">Headline / Tagline</span>
                         <EditableField value={data.tagline_or_headline.value || ''} onChange={(e) => onUpdate({ ...data, tagline_or_headline: { ...data.tagline_or_headline, value: e.target.value } })} isEditing={isEditing} className="text-slate-900 font-medium" />
                    </div>
                ) : null}
            </div>
        </div>
    );
}

/**
 * A component to display and edit the Usage Guidelines, Keywords, and Audience sections.
 */
export const GuidelineSection: React.FC<{ doc: GuidelineDocument; keywords: Keywords; audience: Audience; onUpdate: (d: { doc?: GuidelineDocument; keywords?: Keywords; audience?: Audience }) => void }> = ({ doc, keywords, audience, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);
    
    return (
        <div className="space-y-6">
            <div className="flex justify-end">
                <button onClick={() => setIsEditing(!isEditing)} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${isEditing ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'}`}>
                    {isEditing ? <Save size={14} /> : <Edit3 size={14} />} {isEditing ? 'Save' : 'Edit'}
                </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Overview and Audience */}
                <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
                     <div className="flex items-center gap-2 mb-4 text-brand-600">
                        <BookOpen size={20} />
                        <h3 className="font-semibold uppercase tracking-widest text-xs">Usage Overview</h3>
                    </div>
                    <EditableField value={doc.overview} onChange={(e) => onUpdate({ doc: { ...doc, overview: e.target.value } })} isEditing={isEditing} type="textarea" className="text-sm text-slate-600 leading-relaxed mb-6" />
                    
                     <div className="flex items-center gap-2 mb-4 text-brand-600">
                        <UserCircle2 size={20} />
                        <h3 className="font-semibold uppercase tracking-widest text-xs">Target Audience</h3>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {audience.segments.map((s, index) => (
                             isEditing ? (
                                <input key={s.id} type="text" value={s.name} onChange={(e) => {
                                    const newSegments = [...audience.segments];
                                    newSegments[index].name = e.target.value;
                                    onUpdate({ audience: { ...audience, segments: newSegments }});
                                }} className="bg-white border text-xs border-slate-200 rounded-md px-2 py-1" />
                            ) : (
                                <span key={s.id} title={s.description} className="px-2 py-1 bg-slate-100 text-slate-700 text-xs rounded cursor-help border border-slate-200">
                                    {s.name}
                                </span>
                            )
                        ))}
                    </div>
                </div>
    
                {/* Keywords Strategy */}
                <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
                     <div className="flex items-center gap-2 mb-4 text-brand-600">
                        <AlertOctagon size={20} />
                        <h3 className="font-semibold uppercase tracking-widest text-xs">Keywords Strategy</h3>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <span className="text-xs text-green-600 block mb-2 font-bold">POSITIVE (Use these)</span>
                            <EditableList items={keywords.positive_keywords} onChange={(newItems) => onUpdate({ keywords: { ...keywords, positive_keywords: newItems } })} isEditing={isEditing} />
                        </div>
                         <div>
                            <span className="text-xs text-red-600 block mb-2 font-bold">NEGATIVE (Avoid these)</span>
                            <EditableList items={keywords.negative_keywords} onChange={(newItems) => onUpdate({ keywords: { ...keywords, negative_keywords: newItems } })} isEditing={isEditing} />
                        </div>
                    </div>
                </div>
            </div>
    
            {/* Dos and Don'ts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-green-50 rounded-xl p-6 border border-green-200">
                    <div className="flex items-center gap-2 mb-4 text-green-600">
                        <CheckCircle2 size={20} />
                        <h3 className="font-bold text-sm">DOs</h3>
                    </div>
                    <EditableList items={doc.dos} onChange={(newItems) => onUpdate({ doc: { ...doc, dos: newItems } })} isEditing={isEditing} className="text-green-800" />
                </div>
    
                <div className="bg-red-50 rounded-xl p-6 border border-red-200">
                    <div className="flex items-center gap-2 mb-4 text-red-600">
                        <XCircle size={20} />
                        <h3 className="font-bold text-sm">DON'Ts</h3>
                    </div>
                    <EditableList items={doc.donts} onChange={(newItems) => onUpdate({ doc: { ...doc, donts: newItems } })} isEditing={isEditing} className="text-red-800" />
                </div>
            </div>
        </div>
    );
}