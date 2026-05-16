import { useEffect } from 'react'

interface ShortcutHandlers {
  onBold: () => void
  onItalic: () => void
  onCode: () => void
  onLink: () => void
  onH1: () => void
  onH2: () => void
  onH3: () => void
  onList: () => void
  onZenMode: () => void
  onPublish: () => void
}

export function useKeyboardShortcuts({
  onBold,
  onItalic,
  onCode,
  onLink,
  onH1,
  onH2,
  onH3,
  onList,
  onZenMode,
  onPublish
}: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.shiftKey) {
          switch (e.key) {
            case '1':
              e.preventDefault()
              onH1()
              break
            case '2':
              e.preventDefault()
              onH2()
              break
            case '3':
              e.preventDefault()
              onH3()
              break
          }
        } else {
          switch (e.key) {
            case 'b':
              e.preventDefault()
              onBold()
              break
            case 'i':
              e.preventDefault()
              onItalic()
              break
            case 'e':
              e.preventDefault()
              onCode()
              break
            case 'k':
              e.preventDefault()
              onLink()
              break
            case 'l':
              e.preventDefault()
              onList()
              break
            case 'j':
              e.preventDefault()
              onZenMode()
              break
            case 'Enter':
              e.preventDefault()
              onPublish()
              break
          }
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    onBold,
    onItalic,
    onPublish,
    onZenMode,
    onLink,
    onH1,
    onList,
    onH3,
    onH2,
    onCode
  ])
}
