import { useEffect, useRef, useState } from "react";

const DRAFT_KEY = "md-to-web:editor-draft";

export type SaveStatus = "idle" | "saving" | "saved";

export function useEditorAutosave(
  content: string,
  setContent: (content: string) => void,
) {
  const initialized = useRef(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");

  // Restore saved draft only once on mount (prevents restoring when user clears editor).
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      setContent(saved);
      setSaveStatus("saved");
    }
  }, [setContent]);

  // Debounced persist; clearing the editor removes the draft.
  useEffect(() => {
    if (!initialized.current) return;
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
  }, [content]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setSaveStatus("idle");
  };

  return { clearDraft, saveStatus };
}
