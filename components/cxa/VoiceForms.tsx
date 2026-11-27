"use client";
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { extractVoiceFields, fieldAskedAbout, voiceFieldValue, type VoiceField, type VoiceFormSnapshot } from "../../services/cxa/voice-form";
import { destinationForm, voiceDestination, type VoiceDestination } from "../../services/cxa/voice-navigation";
import { Icon } from "./Shared";

type Target = { reveal: () => void; snapshot: () => VoiceFormSnapshot; apply: (values: Record<string,string>) => void };
type VoiceForms = {
  enabled: boolean;
  navigate: (destination: unknown) => Promise<unknown>;
  open: () => void;
  register: (id: string, target: Target) => () => void;
  focus: (id: string, key?: string) => void;
  snapshot: () => VoiceFormSnapshot | null;
  reveal: () => void;
  fill: (id: string, values: Record<string,unknown>) => { ok: boolean; updated: string[] };
  hear: (speaker: "member" | "assistant", text: string) => void;
  activeLabel: string;
  lastUpdate: { id: string; keys: string[]; label: string } | null;
};
const Context = createContext<VoiceForms | null>(null);
export function VoiceFormsProvider({ enabled, onOpen, onNavigate, onFormTypeChange, children }: { enabled: boolean; onNavigate: (destination: VoiceDestination) => void; onOpen: () => void; onFormTypeChange?: (type: "membership" | "support" | null) => void; children: ReactNode }) {
  const targets = useRef(new Map<string,Target>());
  const active = useRef<string | null>(null), focused = useRef<string | null>(null);
  const [activeLabel, setActiveLabel] = useState("");
  const [lastUpdate, setLastUpdate] = useState<VoiceForms["lastUpdate"]>(null);
  const focus = useCallback((id: string, key?: string) => {
    const target = targets.current.get(id); if (!target) return;
    if (active.current !== id) focused.current = null;
    active.current = id;
    if (key) focused.current = key;
    setActiveLabel(target.snapshot().label);
    onFormTypeChange?.(target.snapshot().formType);
  }, [onFormTypeChange]);
  const register = useCallback((id: string, target: Target) => {
    targets.current.set(id,target); focus(id);
    return () => {
      targets.current.delete(id);
      if (active.current === id) {
        active.current = null; focused.current = null; setActiveLabel(""); onFormTypeChange?.(null);
      }
    };
  }, [focus,onFormTypeChange]);
  const snapshot = useCallback(() => active.current ? targets.current.get(active.current)?.snapshot() || null : null, []);
  const reveal = useCallback(() => { if (active.current) targets.current.get(active.current)?.reveal(); }, []);
  const fill = useCallback((id: string, values: Record<string,unknown>) => {
    if (id !== active.current) return { ok: false, updated: [] };
    const target = targets.current.get(id), form = target?.snapshot();
    if (!target || !form) return { ok: false, updated: [] };
    const next: Record<string,string> = {};
    for (const field of form.fields) {
      const value = voiceFieldValue(field, values[field.key]);
      if (value !== null && value !== form.values[field.key]) next[field.key] = value;
    }
    const updated = Object.keys(next);
    if (updated.length) {
      target.apply(next);
      setLastUpdate({ id, keys: updated, label: form.fields.filter(f => updated.includes(f.key)).map(f => f.label).join("، ") });
    }
    return { ok: true, updated };
  }, []);
  const navigate = async (requested: unknown) => {
    const destination = voiceDestination(requested);
    if (!destination) return { ok: false, reason: "Destination unavailable" };
    focused.current = null;
    onNavigate(destination);
    // Let React commit the new view and register its editable fields before replying to Hamsa.
    await new Promise(resolve => setTimeout(resolve, 50));
    const expected = destinationForm(destination);
    if (!expected) return { ok: true, destination, form: null };
    const deadline = Date.now() + 5000;
    do {
      const form = snapshot();
      if (form?.formType === expected) { reveal(); return { ok: true, destination, form }; }
      await new Promise(resolve => setTimeout(resolve, 30));
    } while (Date.now() < deadline);
    return { ok: false, destination, reason: "Form not ready; call get_current_form again" };
  };
  const hear = useCallback((speaker: "member" | "assistant", text: string) => {
    const form = snapshot(); if (!form) return;
    if (speaker === "assistant") {
      focused.current = fieldAskedAbout(text,form.fields);
    } else fill(form.id, extractVoiceFields(text,form.fields,focused.current));
  }, [snapshot,fill]);
  return <Context.Provider value={{ enabled, navigate, open: onOpen, register, focus, snapshot, reveal, fill, hear, activeLabel, lastUpdate }}>{children}</Context.Provider>;
}
export function useVoiceForms() { const value = useContext(Context); if (!value) throw new Error("Voice forms provider missing"); return value; }
export function useVoiceFormTarget({ label, formType, fields, values, apply, enabled = true }: { label: string; formType: "membership" | "support"; fields: VoiceField[]; values: Record<string,string>; apply: (values: Record<string,string>) => void; enabled?: boolean }) {
  const id = useId(), voice = useVoiceForms();
  const formRef = useRef<HTMLFormElement>(null);
  const register = voice.register;
  const latest = useRef({ label,formType,fields,values,apply });
  useLayoutEffect(() => { latest.current = { label,formType,fields,values,apply }; });
  useEffect(() => {
    if (!enabled) return;
    return register(id, { reveal: () => formRef.current?.scrollIntoView({ block: "start", behavior: "instant" }), snapshot: () => ({ id, label: latest.current.label, formType: latest.current.formType, fields: latest.current.fields, values: latest.current.values }), apply: next => latest.current.apply(next) });
  }, [enabled,id,register]);
  const fieldProps = (key: string) => ({ name: key, onFocus: () => voice.focus(id,key), "data-voice-updated": voice.lastUpdate?.id === id && voice.lastUpdate.keys.includes(key) ? "true" : undefined });
  const button = enabled && voice.enabled ? <button type="button" className="cxa-button quiet voice-form-button" onClick={() => { voice.focus(id); voice.open(); }}><Icon name="mic" size={17} />املأ النموذج بصوتك</button> : null;
  const status = enabled && voice.lastUpdate?.id === id ? <p className="voice-form-update" role="status">تمت تعبئة: {voice.lastUpdate.label}. يمكنك تعديل البيانات قبل الإرسال.</p> : null;
  return { formRef, fieldProps, button, status, focus: () => voice.focus(id) };
}
