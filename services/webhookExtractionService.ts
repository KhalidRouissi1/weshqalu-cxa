import { getOpenAIJsonResponse } from './openaiService';

const EXTRACTION_PROMPT = `
You are an AI system that extracts structured information from phone call transcripts for a Saudi Arabia public service platform.

Given a conversation transcript between an agent and a caller, extract the following information. **CRITICAL: GO DEEP IN DETAILS.** If the user provides specific details about locations, times, names, descriptions of damage, or specific requests, you MUST include them in the summary and reason. Do not summarize briefly if details are present.

1. **full_name**: The caller's complete name (extract from the conversation)
2. **phone_number**: The caller's phone number if mentioned (use empty string "" if not provided)
3. **reason_of_call**: The main reason or purpose of the call (one clear sentence)
4. **summary**: A DETAILED summary of the conversation. Include ALL specific details provided by the user (street names, landmarks, specific nature of the problem, time of occurrence, people involved). Capture everything.
5. **district**: The district/region name (e.g., "Riyadh", "Jeddah", "Dammam", "Saudi", or other countries if mentioned like "Kuwait", "Dubai").
6. **neighborhood**: The specific neighborhood or area mentioned (e.g., "Al Olaya", "Rawdha", "Al-Nour").

The transcript may be in Arabic (Modern Standard or Saudi dialect) or English. Extract information accurately regardless of language.

Return ONLY a valid JSON object in this exact format:
{
  "full_name": "string",
  "phone_number": "string or empty string \"\"",
  "reason_of_call": "string",
  "summary": "string",
  "district": "string",
  "neighborhood": "string"
}
`;

export const extractCallInfoFromTranscript = async (transcript: string): Promise<{
  full_name: string;
  phone_number: string;
  reason_of_call: string;
  summary: string;
  district: string;
  neighborhood: string;
}> => {
  const prompt = `
Extract structured information from the following phone call transcript:

${transcript}

${EXTRACTION_PROMPT}

Return ONLY a valid JSON object matching the required format. Do not include any additional text or explanation.
`;

  try {
    const extracted = await getOpenAIJsonResponse<{
      full_name: string;
      phone_number: string;
      reason_of_call: string;
      summary: string;
      district: string;
      neighborhood: string;
    }>({
      systemPrompt: EXTRACTION_PROMPT,
      userPrompt: prompt,
      schemaName: 'call_info_extraction',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          full_name: { type: 'string' },
          phone_number: { type: 'string' },
          reason_of_call: { type: 'string' },
          summary: { type: 'string' },
          district: { type: 'string' },
          neighborhood: { type: 'string' },
        },
        required: ['full_name', 'phone_number', 'reason_of_call', 'summary', 'district', 'neighborhood'],
      },
    });

    // Validate required fields
    if (!extracted.full_name || !extracted.reason_of_call) {
      throw new Error('Invalid response format: missing required fields');
    }

    return {
      full_name: extracted.full_name || '',
      phone_number: extracted.phone_number || '',
      reason_of_call: extracted.reason_of_call || '',
      summary: extracted.summary || '',
      district: extracted.district || '',
      neighborhood: extracted.neighborhood || '',
    };
  } catch (error) {
    throw error instanceof Error ? error : new Error('Unknown error occurred');
  }
};
