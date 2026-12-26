import { useEffect, useRef } from "react";

const DRAFT_KEY = "md-to-web:editor-draft";

export function useEditorAutosave(
  content: string,
  setContent: (content: string) => void,
) {
  const initialized = useRef(false);

  // Restore saved draft only once on mount (prevents restoring when user clears editor).
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) {
      setContent(saved);
    }
  }, [setContent]);

  // Debounced persist; clearing the editor removes the draft.
  useEffect(() => {
    if (!initialized.current) return;
    const timer = setTimeout(() => {
      if (content) {
        localStorage.setItem(DRAFT_KEY, content);
      } else {
        localStorage.removeItem(DRAFT_KEY);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [content]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
  };

  return { clearDraft };
}
