import { useEffect, useRef, useState } from "react";

const DRAFT_KEY = "md-to-web:editor-draft";

export type SaveStatus = "idle" | "saving" | "saved";

export function useEditorAutosave(
  content: string,
  setContent: (content: string) => void,
  enabled = true,
) {
  const initialized = useRef(false);
  const skipNextSave = useRef(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

  // Restore saved draft only once on mount when enabled (never touch localStorage in edit mode).
  useEffect(() => {
    if (!enabled || initialized.current) return;
    initialized.current = true;
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      setContent(saved);
      setSaveStatus("saved");
    }
  }, [enabled, setContent]);

  // Debounced persist; clearing the editor removes the draft.
  useEffect(() => {
    if (!enabled || !initialized.current) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    if (!content) {
      localStorage.removeItem(DRAFT_KEY);
      setSaveStatus("idle");
      return;
    }

    setSaveStatus("saving");
    const timer = setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, content);
      setSaveStatus("saved");
    }, 600);

    return () => clearTimeout(timer);
  }, [enabled, content]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setSaveStatus("idle");
  };

  return { clearDraft, saveStatus };
}
