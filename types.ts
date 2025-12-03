

export interface SourceInfo {
  type: 'url' | 'pdf' | 'csv' | 'json' | 'html' | 'image' | 'file';
  identifier: string; // URL or filename
}

export interface FilePayload {
  name: string;
  mimeType: string;
  data: string;
  isBinary: boolean;
}

export interface BrandSummary {
  brand_name: string | null;
  short_description: string | null;
  confidence: number;
}

export interface ColorDef {
  hex: string;
  role: string;
  confidence: number;
}

export interface ColorUsage {
  background: string | null;
  text: string | null;
  cta: string | null;
  muted: string | null;
}

export interface LogoVariant {
  type: string;
  notes: string;
  confidence: number;
}

export interface FontDef {
  name: string | null;
  web_fallback: string;
  confidence: number;
}

export interface Typography {
  primary_font: FontDef;
  secondary_font: FontDef;
  scale: {
    h1: string;
    h2: string;
    body: string;
  };
}

export interface VisualIdentity {
  primary_colors: ColorDef[];
  secondary_colors: ColorDef[];
  color_usage_recommendation: ColorUsage;
  logo_variants: LogoVariant[];
  logo_url?: string | null;
  typography: Typography;
  image_style: {
    style: string;
    description: string;
    confidence: number;
    composition: string | null;
    lighting: string | null;
    color_temperature: string | null;
    mood: string | null;
    example_image_prompts: string[];
  };
  iconography: {
    style: string | null;
    notes: string;
  };
}

export interface ToneOfVoice {
  label: string;
  examples: string[];
  confidence: number;
}

export interface MessagingPillar {
  id: string;
  title: string;
  one_line: string;
  confidence: number;
}

export interface VerbalIdentity {
  tone_of_voice: ToneOfVoice;
  messaging_pillars: MessagingPillar[];
  preferred_cta_phrases: string[];
  tagline_or_headline: {
    value: string | null;
    confidence: number;
  };
}

export interface AudienceSegment {
  id: string;
  name: string;
  description: string;
  confidence: number;
}

export interface Audience {
  segments: AudienceSegment[];
  recommended_segment_selectors: string[];
}

export interface Keywords {
  positive_keywords: string[];
  negative_keywords: string[];
}

export interface AssetRecommendations {
  hero: { prompt_short: string; aspect_ratio: string; variants: number };
  pattern: { prompt_short: string; tileable: boolean };
  icons: { style: string; count: number };
  social_banners: { sizes: string[]; variants: number };
}

export interface GuidelineItem {
  use_case: string;
  markup_snippet: string;
}

export interface GuidelineDocument {
  overview: string;
  dos: string[];
  donts: string[];
  examples: GuidelineItem[];
}

export interface SubPrompts {
  for_image_generation: {
    hero_prompt: string;
    pattern_prompt: string;
    social_prompt: string;
    negative_prompts: string[];
  };
  for_html_template_generation: {
    main_prompt: string;
    variants: string[];
  };
  ppt_specific_prompts: any | null;
  pdf_doc_specific_prompts: any | null;
}

export interface ConfidenceBreakdown {
  colors: number;
  fonts: number;
  tone: number;
  imagery: number;
}

export interface DesignSystemItem {
  id: string;
  name: string;
  category: 'component' | 'layout' | 'typography';
  html: string;
}

export interface PlaygroundUIResult {
  html: string;
  explanation: string;
}

export interface HistoryItem {
  id: string;
  type: 'ui' | 'image';
  prompt: string;
  timestamp: number;
  data: any; // html string for ui, array of strings for images
  explanation?: string;
}

export interface PlaygroundState {
  mode: 'ui' | 'image';
  history: HistoryItem[];
  prompt: string;
  result: PlaygroundUIResult | null;
  viewMode: 'preview' | 'code';
  viewport: 'mobile' | 'tablet' | 'desktop';
  guideImagesUI: File[];
  guideImageUrlUI: string;
  imageLinksUI: string;
  htmlFilesUI: File[];
  imgPrompt: string;
  generatedImages: string[];
  aspectRatio: string;
  historicImages: File[];
  referenceImages: File[];
  creativeLiberty: string;
  historicUrl: string;
  referenceUrl: string;
  context: {
    useJson: boolean;
    useReferenceFiles: boolean;
    useHistoricImages: boolean;
  };
}


export interface BrandData {
  id?: number;
  version: string;
  generated_at: string;
  source: SourceInfo[];
  brand_summary: BrandSummary;
  visual_identity: VisualIdentity;
  verbal_identity: VerbalIdentity;
  audience: Audience;
  keywords: Keywords;
  accessibility: {
    min_contrast_pairs: { foreground: string; background: string; ratio: number | null }[];
    font_size_minimum: string;
  };
  asset_recommendations: AssetRecommendations;
  guideline_document: GuidelineDocument;
  sub_prompts: SubPrompts;
  storage_instructions: {
    theme_id: string;
    name_suggestion: string;
    version: string;
    save_payload: string;
    tags: string[];
  };
  confidence_breakdown: ConfidenceBreakdown;
  notes: string;
  design_system?: DesignSystemItem[];
  source_files?: FilePayload[];
  playgroundState?: PlaygroundState;
}