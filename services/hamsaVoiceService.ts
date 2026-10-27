import { HamsaVoiceAgent } from '@hamsa-ai/voice-agents-sdk';

const HAMSA_API_KEY = process.env.NEXT_PUBLIC_HAMSA_API_KEY || '';
const HAMSA_AGENT_ID = process.env.NEXT_PUBLIC_HAMSA_AGENT_ID || 'c204ef0f-1cd9-4bda-ae3a-8d72148be563';

export interface VoiceCallCallbacks {
  onCallStarted?: () => void;
  onCallEnded?: () => void;
  onTranscription?: (text: string) => void;
  onAgentAnswer?: (text: string) => void;
  onError?: (error: any) => void;
  onSpeaking?: () => void;
  onListening?: () => void;
}

export class HamsaVoiceService {
  private agent: HamsaVoiceAgent | null = null;
  private callbacks: VoiceCallCallbacks = {};
  private transcript: string[] = [];

  constructor(callbacks: VoiceCallCallbacks = {}) {
    this.callbacks = callbacks;
  }

  async startCall(params?: Record<string, string>) {
    try {
      // Initialize the agent
      this.agent = new HamsaVoiceAgent(HAMSA_API_KEY);

      // Set up event listeners
      this.setupEventListeners();

      // Start the conversation
      await this.agent.start({
        agentId: HAMSA_AGENT_ID,
        params: params || {}
      });

      return this.agent;
    } catch (error) {
      console.error('Error starting voice call:', error);
      this.callbacks.onError?.(error);
      throw error;
    }
  }

  private setupEventListeners() {
    if (!this.agent) return;

    this.agent.on('callStarted', () => {
      console.log('Call started');
      this.transcript = [];
      this.callbacks.onCallStarted?.();
    });

    this.agent.on('callEnded', () => {
      console.log('Call ended');
      this.callbacks.onCallEnded?.();
      this.cleanup();
    });

    this.agent.on('transcriptionReceived', (text: string) => {
      console.log('User transcription:', text);
      this.mergeTranscriptEntry(`User: ${text}`);
      this.callbacks.onTranscription?.(text);
    });

    this.agent.on('answerReceived', (text: string) => {
      console.log('Agent answer:', text);
      this.mergeTranscriptEntry(`Agent: ${text}`);
      this.callbacks.onAgentAnswer?.(text);
    });

    this.agent.on('speaking', () => {
      this.callbacks.onSpeaking?.();
    });

    this.agent.on('listening', () => {
      this.callbacks.onListening?.();
    });

    this.agent.on('error', (error: any) => {
      console.error('Voice agent error:', error);
      this.callbacks.onError?.(error);
    });

    this.agent.on('closed', () => {
      console.log('Call closed');
      this.cleanup();
    });
  }

  pauseCall() {
    this.agent?.pause();
  }

  resumeCall() {
    this.agent?.resume();
  }

  endCall() {
    this.agent?.end();
    this.cleanup();
  }

  getTranscript(): string {
    return this.transcript.join('\n');
  }

  private mergeTranscriptEntry(entry: string) {
    const prefix = entry.slice(0, entry.indexOf(':') + 2);
    const content = entry.slice(prefix.length);
    const last = this.transcript[this.transcript.length - 1];
    if (last && last.startsWith(prefix)) {
      const lastContent = last.slice(prefix.length);
      if (content.startsWith(lastContent)) {
        this.transcript[this.transcript.length - 1] = entry;
        return;
      }
    }
    this.transcript.push(entry);
  }

  private cleanup() {
    this.agent = null;
  }

  isCallActive(): boolean {
    return this.agent !== null;
  }
}

