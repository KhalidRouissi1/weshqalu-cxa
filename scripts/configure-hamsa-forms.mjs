// Run with: node --env-file=.env.local scripts/configure-hamsa-forms.mjs
// Saves private backups, adds page-only navigation and form tools, and updates only the configured agent's draft.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const agentId = process.env.CXA_HAMSA_AGENT_ID;
const key = process.env.CXA_HAMSA_API_KEY;
if (!agentId || !key) throw new Error('Missing server Hamsa configuration');
async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.tryhamsa.com${path}`, {
    method, headers: { Authorization: `Token ${key}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok || result.success === false) throw new Error(`Hamsa ${response.status}: ${result.messageKey || 'request failed'}`);
  return result.data;
}
await mkdir('.data/backups', { recursive: true, mode: 0o700 });
const current = await api(`/v2/voice-agents/${agentId}`);
await writeFile(`.data/backups/hamsa-agent-${agentId}-${Date.now()}.json`, JSON.stringify(current,null,2), {mode:0o600});
let working = current;
const draftResponse = await fetch(`https://api.tryhamsa.com/v2/voice-agents/${agentId}/draft`, {
  headers: { Authorization: `Token ${key}` }, signal: AbortSignal.timeout(20000),
});
if (draftResponse.ok) {
  const draft = (await draftResponse.json()).data;
  await writeFile(`.data/backups/hamsa-draft-${agentId}-${Date.now()}.json`,JSON.stringify(draft,null,2),{mode:0o600});
  working = draft.config || current;
} else if (draftResponse.status !== 404) throw new Error(`Draft backup failed: ${draftResponse.status}`);
const manifestPath = `.data/backups/hamsa-form-tools-${agentId}.json`;
let manifest;
try { manifest = JSON.parse(await readFile(manifestPath,'utf8')); } catch (error) { if(error.code !== 'ENOENT') throw error; manifest = {}; }
const definitions = [
  { name: 'open_member_page', description: 'Open a member page when the caller requests its task. Keeps the voice call active. After opening a form use get_current_form and fill_form_field. Cannot submit, open external URLs, or open admin pages.', params: {type:'object',properties:{destination:{type:'string',description:'membership_apply for a new application; membership_renewal for renewal; membership_choose for comparing options; support_form for a complaint/suggestion; my_requests for tracking requests; assistant for general help',enum:['membership_apply','membership_renewal','membership_choose','support_form','my_requests','assistant']}},required:['destination']} },
  { name: 'get_current_form', description: 'Read the visitor’s currently visible editable form, its ID, field keys, allowed options and current values. Use before filling. Never navigate or submit.' },
  { name: 'fill_form_field', description: 'Update one field in the form currently shown on the visitor’s page using a value the caller supplied. Get its ID and field keys from get_current_form. Cannot submit, navigate, upload, or update read-only fields.', params: {type:'object',properties:{
    form_id:{type:'string',description:'The exact current form ID returned by get_current_form'},
    field:{type:'string',description:'The exact editable field key returned by get_current_form'},
    value:{type:'string',description:'The value explicitly supplied by the caller, or an allowed option value'}
  },required:['form_id','field','value']} },
];
for(const definition of definitions) {
  if(!manifest[definition.name]) {
    const tool = await api('/v2/voice-agents/web-tool','POST',{type:'WEB_TOOL',...definition});
    manifest[definition.name] = {persistentId:tool.persistentId,toolId:tool.id,version:tool.version || 1,toolType:'WEB_TOOL'};
    await writeFile(manifestPath,JSON.stringify(manifest,null,2),{mode:0o600});
  }
}
const additions = Object.values(manifest);
const tools = [...(working.tools || []).filter(t => !additions.some(a => a.toolId === t.toolId || (a.persistentId && a.persistentId === t.persistentId))), ...additions];
const prompt = await readFile('docs/voice/agent-form-prompt.txt','utf8');
const updated = await api(`/v2/voice-agents/${agentId}`,'PATCH',{
  conversation:{preamble:prompt,greetingMessage:'أهلًا، أنا وشقالوا. نقدر نعبّي النموذج الظاهر أمامك معًا، أو أساعدك في سؤالك. كيف أقدر أساعدك؟'},tools,
});
if(updated.conversation?.preamble !== prompt) throw new Error('Agent prompt verification failed');
await writeFile(`.data/backups/hamsa-form-draft-${agentId}.json`,JSON.stringify({agentId,draft:updated.draft,tools},null,2),{mode:0o600});
console.log(JSON.stringify({saved:true,agentId,toolCount:tools.length,draftId:updated.draft?.id,revision:updated.draft?.revision}));
