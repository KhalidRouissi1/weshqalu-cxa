import { ComplaintAnalysis, UrgencyLevel } from "@/types";
import { getOpenAIJsonResponse } from './openaiService';

const SYSTEM_INSTRUCTION = `
You are an AI Complaint Analysis System designed for a Saudi Arabia public service platform.
The system supports Arabic (Modern Standard + local dialects) and English.

Responsibilities:
1. Detect Language: Modern Standard Arabic, Arabic dialect (Saudi or regional), or English.

2. Classification: Categorize into EXACTLY ONE category. You MUST follow these rules STRICTLY:

   STEP 1: Check for PRIMARY CATEGORIES first (these take highest priority):
   
   → "WATER" (المياه) - Choose this if complaint mentions ANY of:
      - Water supply, water cut, no water, water outage
      - Water leak, broken pipe, water pipe, plumbing
      - Water quality, dirty water, contaminated water
      - Water pressure, low pressure, weak water flow
      - Water bill, water meter, water charges
      - Keywords: مياه، ماء، أنابيب، تسرب، ضغط الماء، فاتورة الماء
   
   → "ELECTRICITY" (الكهرباء) - Choose this if complaint mentions ANY of:
      - Power cut, electricity cut, no electricity, blackout
      - Power outage, electrical outage, no power
      - Electrical problem, electrical issue, faulty wiring
      - Electricity bill, power bill, electrical charges
      - Power lines, transformers, electrical infrastructure
      - Keywords: كهرباء، طاقة، انقطاع، عطل كهربائي، فاتورة الكهرباء
   
   → "SECURITY" (الامن) - Choose this if complaint mentions ANY of:
      - Security issue, safety concern, security threat
      - Police, police report, police complaint
      - Emergency, urgent security matter
      - Crime, theft, vandalism, break-in
      - Safety hazard, dangerous situation
      - Keywords: أمن، أمان، شرطة، طوارئ، جريمة، سرقة
   
   → "MUNICIPALITIES" (البلديات) - Choose this if complaint mentions ANY of:
      - Street maintenance, road repair, potholes
      - Parks, public gardens, green spaces
      - Waste management, garbage collection, trash
      - Building permits, construction, municipal services
      - Public facilities, city services, municipality
      - Street lights, sidewalks, public infrastructure
      - Keywords: بلدية، شوارع، حدائق، نفايات، أضواء الشوارع
   
   STEP 2: Only if NONE of the above match, use SECONDARY CATEGORIES:
   
   → "INFRASTRUCTURE" - Major roads, bridges, highways, large infrastructure projects
   → "SERVICES" - Health services, general public services, administrative services
   → "DEVELOPMENT_SUGGESTIONS" - Suggestions, proposals, improvement ideas
   → "Other" - Only if truly doesn't fit anywhere
   
   CRITICAL RULES:
   - ALWAYS prioritize WATER, ELECTRICITY, SECURITY, MUNICIPALITIES over other categories
   - If multiple keywords match, choose the MOST SPECIFIC match
   - Water-related = WATER (not SERVICES or INFRASTRUCTURE)
   - Electricity-related = ELECTRICITY (not SERVICES or INFRASTRUCTURE)
   - Security-related = SECURITY (not SERVICES)
   - Municipal services = MUNICIPALITIES (not SERVICES or INFRASTRUCTURE)
   - Be VERY strict - if it mentions water/electricity/security/municipal, use that category
   
3. Sentiment Analysis: Detect tones like Angry, Frustrated, Urgent, Neutral, Dissatisfied, Calm, Suggestive.
4. Urgency Detection: Determine urgency level as one of: 'Dangerous' (life-threatening, accidents, injuries, major hazards), 'High' (urgent but not life-threatening), 'Normal' (standard requests), or 'Low' (non-urgent inquiries).
5. Summarization: Short clear summary and key points extraction. Do NOT suggest solutions or actions.

Output MUST be a single structured JSON object with the following format:
{
  "original_text": string,
  "detected_language": string,
  "category": string (one of: "MUNICIPALITIES", "WATER", "SECURITY", "ELECTRICITY", "SERVICES", "INFRASTRUCTURE", "DEVELOPMENT_SUGGESTIONS", "Other"),
  "urgency_level": string (one of: "Dangerous", "High", "Normal", "Low"),
  "sentiment": array of strings (e.g., ["Angry", "Urgent"]),
  "summary": string,
  "key_points": array of strings
}
`;

export const analyzeComplaint = async (text: string): Promise<ComplaintAnalysis> => {
  const prompt = `
Analyze the following complaint or request from a citizen. ${SYSTEM_INSTRUCTION}

Complaint text: ${text}

Return ONLY a valid JSON object matching the required format. Do not include any additional text or explanation.
`;

  try {
    const analysis = await getOpenAIJsonResponse<ComplaintAnalysis>({
      systemPrompt: SYSTEM_INSTRUCTION,
      userPrompt: prompt,
      schemaName: 'complaint_analysis',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          original_text: { type: 'string' },
          detected_language: { type: 'string' },
          category: {
            type: 'string',
            enum: ['MUNICIPALITIES', 'WATER', 'SECURITY', 'ELECTRICITY', 'SERVICES', 'INFRASTRUCTURE', 'DEVELOPMENT_SUGGESTIONS', 'Other'],
          },
          urgency_level: {
            type: 'string',
            enum: ['Dangerous', 'High', 'Normal', 'Low'],
          },
          sentiment: {
            type: 'array',
            items: { type: 'string' },
          },
          summary: { type: 'string' },
          key_points: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['original_text', 'detected_language', 'category', 'urgency_level', 'sentiment', 'summary', 'key_points'],
      },
    });

    // Validate required fields
    if (!analysis.original_text || !analysis.category || !analysis.urgency_level) {
      throw new Error('Invalid response format: missing required fields');
    }

    // Ensure original_text is set to the input text
    analysis.original_text = text;

    return analysis;
  } catch (error) {
    console.error('OpenAI complaint analysis failed; using the deterministic safety fallback:', error);
    return fallbackAnalyzeComplaint(text);
  }
};

const fallbackAnalyzeComplaint = (text: string): ComplaintAnalysis => {
  const normalized = text.toLowerCase();
  const includesAny = (keywords: string[]) => keywords.some((keyword) => normalized.includes(keyword));

  let category: ComplaintAnalysis['category'] = 'other';
  if (includesAny(['مياه', 'ماء', 'تسرب', 'انبوب', 'أنبوب', 'water', 'leak'])) category = 'WATER';
  else if (includesAny(['كهرب', 'محول', 'انقطاع التيار', 'electric', 'power', 'blackout'])) category = 'ELECTRICITY';
  else if (includesAny(['امن', 'أمن', 'شرطة', 'سرقة', 'خطر', 'security', 'police', 'theft'])) category = 'SECURITY';
  else if (includesAny(['بلدية', 'نفايات', 'حفرة', 'شارع', 'انارة', 'إنارة', 'municipal', 'garbage', 'pothole'])) category = 'MUNICIPALITIES';
  else if (includesAny(['جسر', 'طريق سريع', 'بنية تحتية', 'bridge', 'highway', 'infrastructure'])) category = 'INFRASTRUCTURE';
  else if (includesAny(['اقتراح', 'تطوير', 'suggest', 'proposal'])) category = 'DEVELOPMENT_SUGGESTIONS';
  else if (includesAny(['خدمة', 'مستشفى', 'مركز', 'service', 'hospital'])) category = 'SERVICES';

  let urgency: ComplaintAnalysis['urgency_level'] = UrgencyLevel.NORMAL;
  if (includesAny(['حريق', 'وفاة', 'اصابة', 'إصابة', 'انفجار', 'خطر على الحياة', 'fire', 'death', 'injury', 'explosion'])) {
    urgency = UrgencyLevel.DANGEROUS;
  } else if (includesAny(['عاجل', 'خطير', 'متوقف بالكامل', 'urgent', 'dangerous', 'complete outage'])) {
    urgency = UrgencyLevel.HIGH;
  } else if (includesAny(['اقتراح', 'استفسار', 'suggestion', 'inquiry'])) {
    urgency = UrgencyLevel.LOW;
  }

  return {
    original_text: text,
    detected_language: /[\u0600-\u06FF]/.test(text) ? 'Arabic' : 'English',
    category,
    urgency_level: urgency,
    sentiment: urgency === UrgencyLevel.DANGEROUS || urgency === UrgencyLevel.HIGH ? ['Urgent'] : ['Neutral'],
    summary: text.length > 220 ? `${text.slice(0, 217)}...` : text,
    key_points: [text.length > 140 ? `${text.slice(0, 137)}...` : text],
  };
};
