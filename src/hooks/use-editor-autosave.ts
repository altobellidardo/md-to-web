import { useEffect } from 'react'

export function useEditorAutosave(
  content: string,
  setContent: (content: string) => void
) {
  // Load draft on mount
  useEffect(() => {
    const saved = localStorage.getItem('editor-draft')
    if (saved && !content) {
      setContent(saved)
    }
  }, [setContent, content])

  // Save draft on change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (content) {
        localStorage.setItem('editor-draft', content)
      }
    }, 1000) // 1s debounce

    return () => clearTimeout(timer)
  }, [content])

  const clearDraft = () => {
    localStorage.removeItem('editor-draft')
  }

  return { clearDraft }
}
