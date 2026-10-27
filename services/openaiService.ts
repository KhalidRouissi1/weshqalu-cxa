const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

export const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

export const getOpenAIJsonResponse = async <T>(params: {
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  schema: Record<string, unknown>;
}): Promise<T> => {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error('OpenAI configuration missing. Please add OPENAI_API_KEY to your environment variables.');
  }

  const response = await fetch(OPENAI_RESPONSES_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        {
          role: 'system',
          content: params.systemPrompt,
        },
        {
          role: 'user',
          content: params.userPrompt,
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: params.schemaName,
          strict: true,
          schema: params.schema,
        },
      },
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
    throw new Error(error.error?.message || `Failed to fetch OpenAI response: ${response.status}`);
  }

  const result = await response.json();
  const content = extractResponseText(result);

  if (!content) {
    const status = typeof result.status === 'string' ? ` Status: ${result.status}.` : '';
    const reason = result.incomplete_details?.reason ? ` Reason: ${result.incomplete_details.reason}.` : '';
    throw new Error(`Empty response from OpenAI.${status}${reason}`);
  }

  return JSON.parse(content) as T;
};

const extractResponseText = (result: any): string => {
  if (typeof result.output_text === 'string' && result.output_text.trim()) {
    return result.output_text;
  }

  const textParts = result.output
    ?.flatMap((item: any) => item.content || [])
    ?.map((content: any) => {
      if (typeof content.text === 'string') return content.text;
      if (typeof content.refusal === 'string') return content.refusal;
      return '';
    })
    ?.filter((text: string) => text.trim());

  return textParts?.join('\n') || '';
};
