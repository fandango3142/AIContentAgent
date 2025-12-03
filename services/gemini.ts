/**
 * @file This file contains all the services for interacting with the Google Gemini API.
 * It includes functions for brand analysis, UI component generation, design system creation,
 * and image generation/editing. The core logic of prompt engineering resides here.
 */

// FIX: Added GenerateContentResponse to imports for proper typing of API responses.
import { GoogleGenAI, Modality, Type, GenerateContentResponse } from "@google/genai";
import { BrandData, DesignSystemItem, FilePayload, SourceInfo } from "../types";

// The main system prompt that instructs the AI on its core task of brand extraction.
const SYSTEM_PROMPT = `
You are a Brand Extraction & Guideline Engine. Your job is to analyze the provided inputs (which can be a mix of website URLs, documents, images, and data files) and produce a single, machine-readable JSON object that contains:

1. Extracted brand attributes (colors, fonts, imagery style, tone, messaging).
2. A concise, production-ready brand guideline (structured).
3. Specific sub-prompts for generating assets and templates.
4. Metadata and "save" instructions for storing this brand theme.

*** MULTI-SOURCE ANALYSIS RULES (SEARCH GROUNDING ENABLED) ***
1.  **INTEGRATED ANALYSIS**: You have been provided with multiple sources (URLs, Documents, Images, Data files like CSV). Treat them as a single coherent brand package and synthesize a unified brand identity.
2.  **CSV and DATA FILES**: If CSV or JSON files are provided, parse them to find product names, descriptions, and importantly, image URLs. Use these URLs with the search tool to analyze the visuals.
3.  **URL & IMAGE ANALYSIS**: For all provided URLs and images (either directly uploaded or linked in data files), perform a deep visual analysis. This is critical. Use the search tool to access and understand URLs and the images they contain.
4.  **DETAILED IMAGE GUIDELINES**: Based on your visual analysis, populate the 'image_style' object in extreme detail. Describe the composition, lighting, color temperature, and mood. Provide at least two distinct 'example_image_prompts' that could be used with a generative AI to create on-brand imagery.
5.  **LOGO EXTRACTION**: Specifically search for the brand's official logo from URLs. If you find a direct URL to a logo image (png/svg/jpg/webp), put it in 'visual_identity.logo_url'. Describe it in 'logo_variants' in detail.
6.  **CONFLICT RESOLUTION**: If sources contradict, prioritize official documents (PDFs) and the primary website URL for the most accurate information.

ONLY OUTPUT VALID JSON. No explanation, no extra text. Keep strings compact. For any field you cannot infer confidently, set the value to null or an empty array. Provide confidence scores (0-1) for the most important fields.

SCHEMA (Output JSON):
{
  "version": "1.1",
  "generated_at": "ISO8601 timestamp",
  "source": [{
    "type": "<url|pdf|csv|json|html|image|file>",
    "identifier": "<URL or filename>"
  }, ...],
  "brand_summary": {
    "brand_name": string_or_null,
    "short_description": string_or_null,
    "confidence": number
  },
  "visual_identity": {
    "primary_colors": [{"hex":"#FFFFFF","role":"primary|accent|background","confidence":0-1}, ...],
    "secondary_colors": [{"hex":"#FFFFFF","role":"muted|accent2","confidence":0-1}, ...],
    "color_usage_recommendation": {
      "background": "#HEX|null",
      "text": "#HEX|null",
      "cta": "#HEX|null",
      "muted": "#HEX|null"
    },
    "logo_variants": [{"type":"wordmark|icon|stacked","notes":"brief","confidence":0-1}, ...],
    "logo_url": "string_url_or_null", 
    "typography": {
      "primary_font": {"name":"Font Name or null","web_fallback":"font-family stack","confidence":0-1},
      "secondary_font": {"name":"Font Name or null","web_fallback":"stack","confidence":0-1},
      "scale": {"h1":"size/weight","h2":"size/weight","body":"size/weight"}
    },
    "image_style": {
        "style":"photography|illustration|3D|mixed|pattern",
        "description":"one-line summary of the visual aesthetic",
        "confidence":0-1,
        "composition":"string describing typical subject placement and framing or null",
        "lighting":"string describing typical lighting, e.g. 'soft and natural' or 'high-contrast studio' or null",
        "color_temperature":"string, e.g. 'warm tones', 'cool and muted', 'vibrant and saturated' or null",
        "mood":"string describing the emotional tone, e.g., 'professional and trustworthy', 'playful and energetic' or null",
        "example_image_prompts":["a detailed generative prompt to create a similar image", "..."]
    },
    "iconography": {"style":"line|filled|duotone|null","notes":"one-line"}
  },
  "verbal_identity": {
    "tone_of_voice": {"label":"e.g., friendly & witty","examples":["sample short sentence 1","sample 2"],"confidence":0-1},
    "messaging_pillars": [{"id":"mp1","title":"pillar name","one_line":"what it stands for","confidence":0-1}, ...],
    "preferred_cta_phrases": ["Get started","Book demo",...],
    "tagline_or_headline": {"value": "short tagline or null","confidence":0-1}
  },
  "audience": {
    "segments": [{"id":"seg1","name":"Segment Name","description":"1-line","confidence":0-1}, ...],
    "recommended_segment_selectors": ["segment list or UI cues to map ecommerce / saas / retail"]
  },
  "keywords": {
    "positive_keywords": ["keyword1","keyword2",...],
    "negative_keywords": ["avoid1","avoid2",...]
  },
  "accessibility": {
    "min_contrast_pairs": [{"foreground":"#HEX","background":"#HEX","ratio":number_or_null}],
    "font_size_minimum": "e.g., 16px"
  },
  "asset_recommendations": {
    "hero": {"prompt_short":"one-line hero directive","aspect_ratio":"16:9","variants":3},
    "pattern": {"prompt_short":"one-line pattern directive","tileable":true},
    "icons": {"style":"line|filled","count":12},
    "social_banners": {"sizes":["1080x1080","1200x628"],"variants":3}
  },
  "guideline_document": {
    "overview": "short paragraph (<=100 words) summarizing how to use the brand",
    "dos": ["do item 1","do item 2",...],
    "donts": ["dont item 1","dont item 2",...],
    "examples": [
      {"use_case":"email header","markup_snippet":"one-line or small inline CSS hint"},
      {"use_case":"banner","markup_snippet":"one-line"}
    ]
  },
  "sub_prompts": {
    "for_image_generation": {
      "hero_prompt": "string (fillable prompt for image API, use variables from visual_identity & asset_recommendations)",
      "pattern_prompt": "string",
      "social_prompt": "string",
      "negative_prompts": ["list of phrases to avoid"]
    },
    "for_html_template_generation": {
      "main_prompt": "string (fillable prompt for HTML generator; references fonts/colors/asset placeholders)",
      "variants": ["compact","spacious","editorial"]
    },
    "ppt_specific_prompts": null_or_object,
    "pdf_doc_specific_prompts": null_or_object
  },
  "storage_instructions": {
    "theme_id": "suggested unique id (slug)",
    "name_suggestion": "string",
    "version": "v1",
    "save_payload": "brief instruction for DB",
    "tags": ["tag1","tag2"]
  },
  "confidence_breakdown": {
    "colors": 0-1,
    "fonts": 0-1,
    "tone": 0-1,
    "imagery": 0-1
  },
  "notes": "any short caveats (<=200 chars)"
}
`;

/**
 * Analyzes a collection of brand assets (URLs, files) and returns a structured BrandData object.
 * This function constructs a multi-part request to the Gemini API, enabling it to process
 * text, images, and other file types in a single, coherent analysis.
 * It uses Google Search grounding to analyze URLs.
 * @param urls An array of website URLs to analyze.
 * @param files An array of file payloads (images, PDFs, CSVs, etc.).
 * @returns A promise that resolves to the structured BrandData object.
 * @throws An error if the API key is missing or if the API call fails.
 */
export const analyzeBrand = async (
  urls: string[],
  files: FilePayload[]
): Promise<BrandData> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Prepare source information for the prompt metadata.
  const sourceInfo: SourceInfo[] = [
    ...urls.map(url => ({ type: 'url' as 'url', identifier: url })),
    ...files.map(file => {
      let type: SourceInfo['type'] = 'file';
      if (file.mimeType.includes('pdf')) type = 'pdf';
      else if (file.mimeType.includes('csv')) type = 'csv';
      else if (file.mimeType.includes('json')) type = 'json';
      else if (file.mimeType.includes('html')) type = 'html';
      else if (file.mimeType.startsWith('image')) type = 'image';
      return { type, identifier: file.name };
    })
  ];

  const userMeta = JSON.stringify({ sources: sourceInfo });

  // Construct the multi-part request for the Gemini API.
  const parts: any[] = [
    { text: `Input Metadata:\n${userMeta}\n\nAnalyze the following brand assets to synthesize a complete brand guideline.` }
  ];

  // Add URLs to the prompt, which enables the model to use its search tool.
  if (urls.length > 0) {
      parts.push({ text: `\n--- WEBSITE URLS TO ANALYZE ---\n${urls.join('\n')}\n---------------------------\n`});
  }

  // Add file payloads, distinguishing between binary and text data.
  for (const file of files) {
      if (file.isBinary) {
          parts.push({
              inlineData: {
                  data: file.data,
                  mimeType: file.mimeType
              }
          });
      } else {
          parts.push({
              text: `\n--- START OF FILE: ${file.name} ---\n${file.data}\n--- END OF FILE ---\n`
          });
      }
  }
 
  // Configuration for the API call. Google Search is enabled, which means we cannot
  // enforce a JSON response MIME type and must parse it from the text response.
  const config: any = {
    systemInstruction: SYSTEM_PROMPT,
    temperature: 0.2,
    tools: [{ googleSearch: {} }]
  };

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: config,
      contents: [{
        role: "user",
        parts: parts
      }]
    });

    let text = response.text;
    if (!text) throw new Error("Oops we ran into an error! Try again.");

    // The model's response might include explanations or markdown formatting.
    // We need to extract the raw JSON string.
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
        text = jsonMatch[0];
    } else {
        throw new Error("Model did not return valid JSON. Please try again.");
    }
    
    // Sanitize the JSON string to remove common errors like trailing commas, which are invalid in JSON.
    const sanitizedText = text.replace(/,(?=\s*[}\]])/g, '');

    return JSON.parse(sanitizedText) as BrandData;
  } catch (err) {
    console.error("Error in brand analysis:", err);
    throw err;
  }
};

/**
 * Generates an HTML component based on brand data and a user request.
 * It intelligently incorporates the brand's logo, colors, fonts, and tone.
 * This function supports multi-modal inputs, including guide images and reference HTML.
 * @param brandData The full brand data object.
 * @param userRequest The user's natural language prompt for the component.
 * @param imageMap A map of placeholders to descriptions for available generated images.
 * @param guideImages Optional guide images to provide visual inspiration.
 * @param imageLinks Optional string of image URLs to be directly included.
 * @param htmlFiles Optional reference HTML files for structure or content.
 * @param referenceFiles The original source documents (e.g., PDFs).
 * @param useJson Whether to include the JSON brand data in the context.
 * @param useReferenceFiles Whether to include the original source documents in the context.
 * @returns A promise resolving to an object with the generated HTML and an explanation.
 */
export const generateBrandComponent = async (
  brandData: BrandData,
  userRequest: string,
  imageMap: Record<string, string> = {},
  guideImages: FilePayload[] = [],
  imageLinks: string = '',
  htmlFiles: FilePayload[] = [],
  referenceFiles: FilePayload[] = [],
  useJson: boolean = true,
  useReferenceFiles: boolean = true
): Promise<{ html: string; explanation: string }> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  // Find the logo from the visual identity or the generated design system.
  let logoUrl = brandData.visual_identity.logo_url;
  let logoHtml: string | null = null;
  if (brandData.design_system) {
      const logoItem = brandData.design_system.find(i => i.id.includes('logo'));
      if (logoItem) {
          logoHtml = logoItem.html; // The full HTML block
          const srcMatch = logoItem.html.match(/src=["']([^"']+)["']/);
          if (srcMatch) {
              logoUrl = srcMatch[1];
          }
      }
  }

  const assetInstructions = [];

  // Construct a forceful instruction for mandatory logo integration. This is a critical brand requirement.
  const logoInstruction = `
    **MANDATORY LOGO INTEGRATION:**
    You MUST incorporate the brand logo into the generated component. This is a non-negotiable rule.
    -   **Contextual Placement:** Analyze the user's request ("${userRequest}") and place the logo intelligently.
        -   For headers, navigation, or general web components: Place it at the top-left.
        -   For emails, newsletters, or centered layouts: Place it prominently at the top-center.
    -   **Logo Asset:**
    ${logoHtml 
        ? `-   Use this exact HTML code block for the logo: \`${logoHtml}\`. Do not modify it.` 
        : logoUrl 
        ? `-   Use this exact image source for the logo: \`<img src="${logoUrl}" alt="${brandData.brand_summary.brand_name} Logo" class="h-10 w-auto object-contain">\`.`
        : `-   A specific logo image is not available. You MUST create a high-quality, text-based logo placeholder for "${brandData.brand_summary.brand_name}" that matches the brand's typography.`
    }
    Failure to include the logo as instructed will result in an invalid response.
  `;
  assetInstructions.push(logoInstruction);

  // Provide context about available generated images.
  const availablePlaceholders = Object.keys(imageMap);
  if (availablePlaceholders.length > 0) {
      assetInstructions.push(`AVAILABLE GENERATED IMAGES: You have access to these image placeholders. Use them in <img> src attributes for hero sections, backgrounds, or content cards:`);
      availablePlaceholders.forEach(key => {
          assetInstructions.push(`- "${key}" (${imageMap[key]})`);
      });
  } else {
       assetInstructions.push(`IMAGES: Use high-quality placeholder images (e.g., https://placehold.co/600x400?text=Brand+Image) styled with brand colors if needed.`);
  }
  
  // Add additional context from guide images, links, and HTML files.
  const additionalContext = [];
  if (guideImages.length > 0) {
      additionalContext.push('- **Guide Images:** You have been provided with guide images. Analyze their style, layout, and mood. Use them as visual inspiration for the component you are building.');
  }
  if (imageLinks.trim()) {
      additionalContext.push(`- **Image Links:** You MUST include the following images in the generated component. Use their URLs directly in \`<img>\` src attributes:\n${imageLinks.trim()}`);
  }
  if (htmlFiles.length > 0) {
      additionalContext.push('- **HTML Content:** You have been provided with HTML files. Use them as a structural template, for content blocks, or for design inspiration.');
  }

  // Instruct the model to prioritize original source documents if provided.
  const referenceContext = [];
  if (useReferenceFiles && referenceFiles.length > 0) {
    referenceContext.push(`- **Primary Reference Documents:** You have been provided with the original brand documents (PDFs, etc.). These are the HIGHEST source of truth. Prioritize information from these files over the summarized JSON data if there is a conflict.`);
  }

  // Assemble the final prompt.
  const componentPrompt = `
  You are a Senior Frontend Engineer and Brand Design Specialist.
  
  CONTEXT:
  You have access to the following brand context. Use the sources you are instructed to use.
  ${referenceContext.join('\n')}
  
  TASK:
  The user wants to build a specific UI component or asset based on this brand.
  1. Generate a highly detailed, production-ready HTML component using Tailwind CSS.
  2. VISUALS: Strictly follow the brand's color palette (use arbitrary values if needed like text-[#hex]), fonts (use Google Font links if needed or fallbacks), and rounded corners/spacing style implied by the brand.
  3. RESPONSIVENESS: The component MUST be fully responsive. Use Tailwind's responsive modifiers (sm:, md:, lg:) to ensure it looks perfect on mobile, tablet, and desktop. 
  4. COPY: Write copy (text) inside the component that matches the brand's 'tone_of_voice' and 'messaging_pillars'.
  5. ROBUSTNESS: Ensure the component is self-contained. Explicitly set background colors and text colors to avoid theme conflicts.
  
  ASSET INSTRUCTIONS:
  ${assetInstructions.join('\n')}
  
  ${additionalContext.length > 0 ? `ADDITIONAL CONTEXT & ASSETS:\n${additionalContext.join('\n')}` : ''}

  USER REQUEST: "${userRequest}"
  
  ${useJson ? `BRAND DATA (JSON):\n${JSON.stringify(brandData)}` : 'NOTE: The summarized JSON brand data has been intentionally omitted. Rely on other provided context.'}
  
  OUTPUT FORMAT:
  Return ONLY a valid JSON object matching the schema below. Do not include any other text, explanations, or markdown formatting.
  \`\`\`json
  {
    "html": "A single string containing the HTML code. Include the necessary <style> tags for fonts if needed. The HTML should be a complete <div> wrapper. Do not include <html> or <body> tags.",
    "explanation": "A short explanation of how you applied the brand rules."
  }
  \`\`\`
  `;

  // FIX: Declare 'response' outside the try-catch block to make it accessible in the catch block for error logging.
  let response: GenerateContentResponse | undefined;
  
  // Assemble the multi-part request payload.
  const parts: any[] = [{ text: componentPrompt }];
  
  guideImages.forEach(img => {
    parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
  });

  htmlFiles.forEach(file => {
    parts.push({ text: `\n--- START OF PROVIDED HTML: ${file.name} ---\n${file.data}\n--- END OF HTML ---\n` });
  });
  
  if (useReferenceFiles) {
    referenceFiles.forEach(file => {
        if (file.isBinary) {
            parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
        } else {
            parts.push({ text: `\n--- START OF REFERENCE FILE: ${file.name} ---\n${file.data}\n--- END OF FILE ---\n` });
        }
    });
  }

  try {
    response = await ai.models.generateContent({
      model: "gemini-3-pro-preview", // Upgraded model for better multi-modal input handling.
      contents: [{
        role: "user",
        parts: parts
      }]
    });

    let text = response.text;
    if (!text) throw new Error("Oops we ran into an error! Try again.");
    
    // Sanitize the response to extract the JSON object, as the model might return extra text.
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```|(\{[\s\S]*\})/);
    if (jsonMatch) {
      text = jsonMatch[1] || jsonMatch[2];
    } else {
      throw new Error("Model did not return a valid JSON object.");
    }

    const sanitizedText = text.replace(/,(?=\s*[}\]])/g, '');

    return JSON.parse(sanitizedText);
  } catch (err)
 {
    console.error("Error in component generation:", err);
    // If it's a syntax error, log the malformed response for debugging.
    if (err instanceof SyntaxError && response) {
        console.error("Malformed JSON response from API:", response.text);
    }
    throw err;
  }
}

/**
 * Generates a basic design system (UI components and logo) for a given brand.
 * It makes two parallel API calls: one for text-based UI components and one for a
 * generated logo image (if a logo wasn't extracted during analysis).
 * @param brandData The full brand data object.
 * @returns A promise that resolves to an array of DesignSystemItem objects.
 */
export const generateDesignSystem = async (brandData: BrandData): Promise<DesignSystemItem[]> => {
    if (!process.env.API_KEY) {
      throw new Error("API Key is missing.");
    }
  
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    // Determine which components to generate based on the source type (e.g., website vs. document).
    let itemsToGenerate = `
    1. Primary Button (Responsive)
    2. Secondary Button
    3. Input Field
    4. Content Card (Image + Title + Text + Link). Responsive: Stacked on mobile, side-by-side or grid on desktop.
    5. Alert / Badge
    6. Section Header
    `;

    if (brandData.source.some(s => s.type === 'url')) {
        itemsToGenerate = `
        1. Responsive Navigation Bar (Logo left, Links center/right, CTA, Mobile Menu trigger).
        2. Hero Section (Large Headline, Subtext, Primary CTA, Placeholder for Hero Image).
        3. Feature Grid Section (3 columns, icon placeholders, title, text).
        4. Footer (Simple layout with copyright and social links).
        5. Primary Action Button.
        `;
    }

    // 1. Generate UI Components (Text/Code)
    const dsPrompt = `
    Generate a UI Design System based on this brand identity.
    
    REQUIREMENTS:
    - Use Tailwind CSS.
    - Ensure components are fully responsive (mobile-first).
    - Ensure high contrast and accessibility.
    - Strictly use the provided brand colors and fonts.
    - Components should be self-contained.
    
    Return a JSON object with a "items" array. 
    
    ITEMS TO GENERATE:
    ${itemsToGenerate}
    
    BRAND DATA:
    ${JSON.stringify(brandData)}
    `;
  
    // API call for text components, enforcing a JSON schema for the response.
    const textRequest = ai.models.generateContent({
        model: "gemini-2.5-flash",
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    category: { type: Type.STRING, enum: ["component", "layout", "typography"] },
                    html: { type: Type.STRING }
                  },
                  required: ["id", "name", "category", "html"]
                }
              }
            },
            required: ["items"]
          },
          temperature: 0.5,
        },
        contents: [{
          role: "user",
          parts: [{ text: dsPrompt }]
        }]
      });

    // 2. Handle Logo: If a logo URL was extracted, use it. If not, generate a new one.
    let items: DesignSystemItem[] = [];
    const existingLogoUrl = brandData.visual_identity.logo_url;
    let logoPromise;

    if (!existingLogoUrl) {
        // If no logo exists, create a prompt to generate one.
         const logoDesc = brandData.visual_identity.logo_variants?.[0]?.notes || 
                     brandData.visual_identity.image_style.description || 
                     'Modern abstract icon';
                     
        const logoPrompt = `Create a clean, professional logo for the brand "${brandData.brand_summary.brand_name}". 
        Visual Style: ${brandData.visual_identity.image_style.style}. 
        Description from Analysis: ${logoDesc}.
        Primary Color: ${brandData.visual_identity.primary_colors[0]?.hex || '#000000'}. 
        Iconography: ${brandData.visual_identity.iconography.style || 'Modern, abstract'}.
        
        REQUIREMENTS:
        - The logo should be simple, vector-style flat design on a solid white background. 
        - Ensure high contrast.
        - No text other than the brand name if absolutely necessary, but prefer icon-only or icon+text composition.
        - If the brand description mentions a specific symbol (e.g. "blue hexagon"), render exactly that.`;

        // FIX: Per Gemini API guidelines, `responseModalities` is not used for image generation.
        // The `gemini-2.5-flash-image` model will correctly infer that an image should be generated.
        logoPromise = ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: logoPrompt }] },
        });
    } else {
        // If we have a logo, we simply resolve it immediately (no API call needed).
        logoPromise = Promise.resolve(null);
    }
  
    try {
      // Await both the text and logo generation promises concurrently.
      const [textResult, logoResult] = await Promise.allSettled([textRequest, logoPromise]);
      
      // Process Text Response (UI Components)
      if (textResult.status === 'fulfilled') {
        let text = textResult.value.text;
        if (text) {
          try {
            // FIX: Robustly parse JSON by extracting from markdown and sanitizing to prevent errors.
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              text = jsonMatch[0];
            }
            const sanitizedText = text.replace(/,(?=\s*[}\]])/g, '');
            const result = JSON.parse(sanitizedText);
            if (result.items) items = result.items;
          } catch (e) {
              console.error("Failed to parse DS JSON", e, "Original text:", text);
          }
        }
      }

      // Process Logo Response
      if (existingLogoUrl) {
          // If a logo was extracted, create a design system item for it.
          items.unshift({
              id: 'logo-main-extracted',
              name: 'Main Brand Logo',
              category: 'component',
              html: `<div class="p-4 flex items-center justify-center bg-white rounded-lg border border-slate-100"><img src="${existingLogoUrl}" alt="${brandData.brand_summary.brand_name} Logo" class="h-16 w-auto object-contain" /></div>`
          });
      } else if (logoResult.status === 'fulfilled' && logoResult.value) {
          // If a logo was generated, find the image data in the response and create an item.
          // FIX: Per Gemini API guidelines, iterate through all parts to find the image part, do not assume it is the first part.
          const imagePart = logoResult.value.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
          if (imagePart?.inlineData?.data) {
              const base64 = imagePart.inlineData.data;
              const mimeType = imagePart.inlineData.mimeType || 'image/png';
              
              items.unshift({
                  id: 'logo-main-generated',
                  name: 'Main Brand Logo (Generated)',
                  category: 'component',
                  html: `<div class="p-4 flex items-center justify-center bg-white rounded-lg border border-slate-100"><img src="data:${mimeType};base64,${base64}" alt="${brandData.brand_summary.brand_name} Logo" class="h-20 w-auto object-contain" /></div>`
              });
          }
      }
      
      return items;
    } catch (err) {
      console.error("Error in design system generation:", err);
      throw err;
    }
  };

/**
 * Generates on-brand images based on a prompt and extensive brand context.
 * This function is highly sophisticated, incorporating historic images for style,
 * reference images for subject matter, and the brand's logo for watermarking.
 * It makes multiple parallel API calls to generate variants.
 * @param brandData The full brand data object.
 * @param prompt The user's natural language prompt for the image.
 * @param aspectRatio The desired aspect ratio (e.g., '16:9').
 * @param historicImages Sample images that define the true visual style.
 * @param referenceImages Images of specific subjects to include in the output.
 * @param creativeLiberty Instructions on how to handle the reference subjects.
 * @param originalReferenceFiles The original source documents (e.g., PDFs).
 * @param useJson Whether to use the JSON brand data.
 * @param useReferenceFiles Whether to use the original source documents.
 * @param useHistoricImages Whether to use the historic sample images.
 * @returns A promise that resolves to an array of base64 encoded image strings.
 */
export const generateBrandImages = async (
    brandData: BrandData, 
    prompt: string, 
    aspectRatio: string = '16:9',
    historicImages: FilePayload[] = [],
    referenceImages: FilePayload[] = [],
    creativeLiberty: string = '',
    originalReferenceFiles: FilePayload[] = [],
    useJson: boolean = true,
    useReferenceFiles: boolean = true,
    useHistoricImages: boolean = true
): Promise<string[]> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // 1. Find the logo from the design system as a base64 data URI for watermarking.
  let logoB64: string | null = null;
  let logoMimeType: string | null = null;
  if (brandData.design_system) {
      const logoItem = brandData.design_system.find(i => i.id.includes('logo'));
      if (logoItem) {
          const srcMatch = logoItem.html.match(/src=["']data:([^;]+);base64,([^"']+)["']/);
          if (srcMatch && srcMatch[1] && srcMatch[2]) {
              logoMimeType = srcMatch[1];
              logoB64 = srcMatch[2];
          }
      }
  }

  // 2. Construct a detailed prompt and assemble the multi-part payload for the API call.
  const parts: any[] = [];
  let fullPrompt = `
    Create a high-quality image for the brand "${brandData.brand_summary.brand_name}".
    Context/Action: ${prompt}
    
    ${useJson ? `
    Visual Style from JSON: ${brandData.visual_identity.image_style.style} - ${brandData.visual_identity.image_style.description}
    Key Colors from JSON: ${brandData.visual_identity.primary_colors.map(c => c.hex).join(', ')}
    Mood/Tone: ${brandData.visual_identity.image_style.mood || brandData.verbal_identity.tone_of_voice.label}
    Composition: ${brandData.visual_identity.image_style.composition}
    Lighting: ${brandData.visual_identity.image_style.lighting}
    ` : 'NOTE: The summarized JSON brand data has been intentionally omitted. Rely on other provided context.'}

    Negative prompt (avoid): text, code, hex codes, color palettes, typography charts, ${brandData.keywords.negative_keywords.join(', ')}
  `;

  // Add context from original source files, giving them highest priority.
  if (useReferenceFiles && originalReferenceFiles.length > 0) {
    fullPrompt += `
    \n**CRITICAL CONTEXT: REFERENCE DOCUMENTS**
    You have been provided with original brand documents (e.g., PDFs). These are the primary source of truth for brand style.
    - **PRIORITY:** This context OVERRIDES any conflicting style descriptions in the JSON data.
    - **APPLICATION:** Generate an image that is deeply consistent with the content and style of these documents.
    `;
    originalReferenceFiles.forEach(file => {
      if (file.isBinary) {
        parts.push({ inlineData: { mimeType: file.mimeType, data: file.data } });
      } else {
        parts.push({ text: `\n--- START OF REFERENCE FILE: ${file.name} ---\n${file.data}\n--- END OF FILE ---\n` });
      }
    });
  }

  // Add context from historic images, instructing the model to match their style.
  if (useHistoricImages && historicImages.length > 0) {
    fullPrompt += `
    \n**CRITICAL STYLE GUIDE: HISTORIC IMAGES**
    You have been provided with sample historic images. These images represent the TRUE visual style of the brand. 
    -   **PRIORITY:** These images OVERRIDE any conflicting style descriptions in the JSON brand data.
    -   **ANALYSIS:** Analyze their colors, tone, composition, and mood.
    -   **APPLICATION:** Generate new images that PERFECTLY MATCH the aesthetic of these historic examples.
    `;
    historicImages.forEach(img => {
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    });
  }

  // Add mandatory subjects from reference images.
  if (referenceImages.length > 0) {
    fullPrompt += `
    \n**MANDATORY ELEMENTS: REFERENCE IMAGES**
    You have been provided with reference images containing specific subjects (people, objects).
    -   **INCLUSION:** You MUST isolate these subjects and include them in the generated image.
    -   **CREATIVE CONTROL:** Follow this instruction for how to treat the subjects: "${creativeLiberty || 'Integrate the subjects naturally into the scene, maintaining their original appearance.'}"
    `;
    referenceImages.forEach(img => {
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    });
  }

  // Add the logo for mandatory watermarking.
  if (logoB64 && logoMimeType) {
    fullPrompt += `
    \n**MANDATORY LOGO INTEGRATION:**
    You have been provided with the brand's official logo. You MUST incorporate this logo into the final generated image.
    - Place it subtly and professionally, like a watermark. Good locations are the bottom-right or top-right corner.
    - The logo should be small and not obstruct the main subject of the image.
    - Do not distort, recolor, or alter the logo in any way.
    `;
    parts.push({
        inlineData: {
            mimeType: logoMimeType,
            data: logoB64
        }
    });
  }
  
  parts.unshift({ text: fullPrompt });

  // 3. Make multiple parallel API calls to get 3 variants of the image.
  try {
    const imagePromises = Array(3).fill(0).map(() => 
      ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: parts },
        config: {
            imageConfig: {
              aspectRatio: aspectRatio,
            }
        },
      })
    );

    const results = await Promise.allSettled(imagePromises);
    const generatedImages: string[] = [];

    // Process the results, extracting the image data from successful calls.
    for (const result of results) {
      if (result.status === 'fulfilled') {
        const response = result.value;
        const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (imagePart?.inlineData?.data) {
          generatedImages.push(`data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`);
        }
      } else {
        console.error("An image generation promise failed:", result.reason);
      }
    }

    if (generatedImages.length === 0) {
      throw new Error("Image generation failed to produce any results.");
    }

    return generatedImages;
  } catch (err) {
    console.error("Error in image generation:", err);
    throw new Error("Failed to generate images.");
  }
};

/**
 * Edits an image using a mask and a prompt (inpainting).
 * It can optionally use a guide image for style inspiration.
 * @param prompt The user's prompt describing the desired change.
 * @param originalImageB64 The base64 encoded original image.
 * @param maskB64 The base64 encoded mask image (white on black/transparent).
 * @param guideImageB64 Optional base64 encoded guide image.
 * @param guideImageMimeType The MIME type of the optional guide image.
 * @returns A promise resolving to the base64 encoded string of the new, edited image.
 */
export const editBrandImage = async (
  prompt: string,
  originalImageB64: string,
  maskB64: string,
  guideImageB64?: string | null,
  guideImageMimeType?: string | null
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API Key is missing.");
  }
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    // Assemble the multi-part request including the prompt, original image, and mask.
    const parts: any[] = [
      { text: `Edit the image based on the mask. The user wants to: "${prompt}"` },
      {
        inlineData: {
          // The original image is expected to be JPEG from the generateBrandImages function
          mimeType: 'image/jpeg',
          data: originalImageB64,
        },
      },
      {
        inlineData: {
          // Masks should be PNG to support transparency
          mimeType: 'image/png',
          data: maskB64,
        },
      },
    ];

    // If a guide image is provided, add it to the request and update the prompt.
    if (guideImageB64 && guideImageMimeType) {
      parts[0].text += " Use the additional provided image as inspiration for the style and content of the edit.";
      parts.push({
        inlineData: {
          mimeType: guideImageMimeType,
          data: guideImageB64,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: parts,
      },
    });

    // Extract the image data from the response.
    const imagePart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (imagePart?.inlineData?.data) {
      return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    } else {
      console.error("Image edit API response was missing image data:", response);
      throw new Error("Failed to get edited image from the API response.");
    }
  } catch (err) {
    console.error("Error editing image:", err);
    throw new Error("Failed to edit the image.");
  }
};