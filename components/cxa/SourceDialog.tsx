"use client";
import { useEffect, useRef } from "react";
import { Knowledge } from "../../domain/types";
import { DemoBadge, date } from "./Shared";

export default function SourceDialog({
  source,
  onClose,
}: {
  source: Knowledge;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="cxa-source-dialog"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
      aria-labelledby="source-title"
    >
      <section className="cxa-modal">
        <button
          className="cxa-modal-close"
          aria-label="إغلاق المصدر"
          onClick={onClose}
          autoFocus
        >
          ×
        </button>
        <DemoBadge demo={source.demo} />
        <h2 id="source-title">{source.title}</h2>
        <p className="cxa-answer-text">{source.content}</p>
        {source.url && (
          <a href={source.url} target="_blank" rel="noreferrer">
            فتح المصدر المعتمد ↗
          </a>
        )}
        <small>آخر تحديث: {date(source.updatedAt)}</small>
      </section>
    </dialog>
  );
}
