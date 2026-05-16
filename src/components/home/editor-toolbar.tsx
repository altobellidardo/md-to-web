import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Keyboard,
  Link,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Quote,
  X
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface EditorToolbarProps {
  onFormat: (type: string) => void
  isZenMode: boolean
  toggleZenMode: () => void
}

export function EditorToolbar({
  onFormat,
  isZenMode,
  toggleZenMode
}: EditorToolbarProps) {
  const [showShortcuts, setShowShortcuts] = useState(false)

  const tools = [
    { id: 'h1', icon: Heading1, label: 'Heading 1', type: 'h1' },
    { id: 'h2', icon: Heading2, label: 'Heading 2', type: 'h2' },
    { id: 'h3', icon: Heading3, label: 'Heading 3', type: 'h3' },
    { id: 'sep-1', separator: true },
    { id: 'bold', icon: Bold, label: 'Bold', type: 'bold' },
    { id: 'italic', icon: Italic, label: 'Italic', type: 'italic' },
    { id: 'code', icon: Code, label: 'Code', type: 'code' },
    { id: 'sep-2', separator: true },
    { id: 'link', icon: Link, label: 'Link', type: 'link' },
    { id: 'quote', icon: Quote, label: 'Quote', type: 'quote' },
    { id: 'list', icon: List, label: 'List', type: 'list' },
    {
      id: 'numbered-list',
      icon: ListOrdered,
      label: 'Numbered List',
      type: 'numbered-list'
    }
  ]

  const shortcuts = [
    { keys: ['Ctrl', 'B'], description: 'Bold' },
    { keys: ['Ctrl', 'I'], description: 'Italic' },
    { keys: ['Ctrl', 'E'], description: 'Inline Code' },
    { keys: ['Ctrl', 'K'], description: 'Hyperlink' },
    { keys: ['Ctrl', 'Shift', '1-3'], description: 'Heading 1-3' },
    { keys: ['Ctrl', 'L'], description: 'Bullet List' },
    { keys: ['Ctrl', 'J'], description: 'Zen Mode' },
    { keys: ['Ctrl', 'Enter'], description: 'Deploy Protocol' }
  ]

  return (
    <>
      <div
        className={cn(
          'flex flex-col sm:flex-row items-center justify-between p-2 mb-4 bg-background/40 backdrop-blur-xl border border-white/5 rounded-2xl transition-all duration-300 gap-4 sm:gap-0',
          isZenMode && 'mb-2 p-1.5'
        )}
      >
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 custom-scrollbar">
          {tools.map((tool) =>
            tool.separator ? (
              <div
                key={tool.id}
                className="min-w-[1px] w-px h-6 bg-white/5 mx-1 flex-shrink-0"
              />
            ) : (
              <Button
                key={tool.id}
                variant="ghost"
                size="icon"
                className="size-9 text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl transition-all flex-shrink-0"
                onClick={() => tool.type && onFormat(tool.type)}
                title={tool.label}
              >
                {tool.icon && <tool.icon className="size-4" />}
              </Button>
            )
          )}
        </div>

        <div className="flex items-center gap-1 w-full sm:w-auto justify-end border-t sm:border-t-0 border-white/5 pt-2 sm:pt-0">
          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl transition-all"
            onClick={() => setShowShortcuts(true)}
            title="Keyboard Shortcuts"
          >
            <Keyboard className="size-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl transition-all"
            onClick={toggleZenMode}
            title={isZenMode ? 'Exit Zen Mode' : 'Zen Mode'}
          >
            {isZenMode ? (
              <Minimize2 className="size-4" />
            ) : (
              <Maximize2 className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {showShortcuts && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-card border border-white/10 rounded-[2rem] shadow-2xl p-8 animate-in zoom-in-95 duration-200">
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-6 right-6 size-8 rounded-full hover:bg-white/5"
              onClick={() => setShowShortcuts(false)}
            >
              <X className="size-4" />
            </Button>

            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-xl">
                <Keyboard className="size-5 text-primary" />
              </div>
              <h3 className="text-lg font-semibold tracking-tight">
                Keyboard Shortcuts
              </h3>
            </div>

            <div className="space-y-4">
              {shortcuts.map((shortcut) => (
                <div
                  key={shortcut.description}
                  className="flex items-center justify-between"
                >
                  <span className="text-sm text-muted-foreground font-medium">
                    {shortcut.description}
                  </span>
                  <div className="flex gap-1.5">
                    {shortcut.keys.map((key) => (
                      <kbd
                        key={key}
                        className="px-2 py-1 bg-white/5 border border-white/10 rounded-md text-[10px] font-bold font-mono text-primary uppercase shadow-sm"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
