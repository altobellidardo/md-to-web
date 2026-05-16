'use client'

import { FileUp, Send } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useEditorAutosave } from '@/hooks/use-editor-autosave'
import { useFileUpload } from '@/hooks/use-file-upload'
import { useKeyboardShortcuts } from '@/hooks/use-keyboard-shortcuts'
import { cn } from '@/lib/utils'
import { EditorPreview } from './editor-preview'
import { EditorToolbar } from './editor-toolbar'

interface PublishFormProps {
  content: string
  setContent: (content: string) => void
  title: string
  setTitle: (title: string) => void
  onPublish: () => void
  isPublishing: boolean
  isZenMode: boolean
  toggleZenMode: () => void
}

export function PublishForm({
  content,
  setContent,
  title,
  setTitle,
  onPublish,
  isPublishing,
  isZenMode,
  toggleZenMode
}: PublishFormProps) {
  const t = useTranslations('Home')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  const handleScroll = (_e: React.UIEvent<HTMLTextAreaElement>) => {
    if (!textareaRef.current || !previewRef.current) return

    const textarea = textareaRef.current
    const preview = previewRef.current

    const percentage =
      textarea.scrollTop / (textarea.scrollHeight - textarea.clientHeight)
    preview.scrollTop =
      percentage * (preview.scrollHeight - preview.clientHeight)
  }

  const {
    isDragging,
    handleFileSelect,
    handleDragOver,
    handleDragLeave,
    handleDrop
  } = useFileUpload(setContent)

  useEditorAutosave(content, setContent)

  const applyFormat = (type: string) => {
    if (!textareaRef.current) return

    const textarea = textareaRef.current
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = content.substring(start, end)

    let replacement = ''
    switch (type) {
      case 'bold':
        replacement = `**${selectedText}**`
        break
      case 'italic':
        replacement = `*${selectedText}*`
        break
      case 'code':
        replacement = `\`${selectedText}\``
        break
      case 'link':
        replacement = `[${selectedText || 'link text'}](https://)`
        break
      case 'quote':
        replacement = `\n> ${selectedText}`
        break
      case 'h1':
        replacement = `\n# ${selectedText}`
        break
      case 'h2':
        replacement = `\n## ${selectedText}`
        break
      case 'h3':
        replacement = `\n### ${selectedText}`
        break
      case 'list':
        replacement = `\n- ${selectedText}`
        break
      case 'numbered-list':
        replacement = `\n1. ${selectedText}`
        break
    }

    const newContent =
      content.substring(0, start) + replacement + content.substring(end)
    setContent(newContent)

    // Maintain focus and update selection (rough estimate)
    setTimeout(() => {
      textarea.focus()
      const newCursorPos = start + replacement.length
      textarea.setSelectionRange(newCursorPos, newCursorPos)
    }, 0)
  }

  useKeyboardShortcuts({
    onBold: () => applyFormat('bold'),
    onItalic: () => applyFormat('italic'),
    onCode: () => applyFormat('code'),
    onLink: () => applyFormat('link'),
    onH1: () => applyFormat('h1'),
    onH2: () => applyFormat('h2'),
    onH3: () => applyFormat('h3'),
    onList: () => applyFormat('list'),
    onZenMode: toggleZenMode,
    onPublish: onPublish
  })

  return (
    <div
      className={cn(
        'flex flex-col gap-4 transition-all duration-500',
        isZenMode &&
          'fixed inset-0 z-50 p-4 lg:p-8 bg-background overflow-y-auto h-full max-h-screen'
      )}
    >
      <EditorToolbar
        onFormat={applyFormat}
        isZenMode={isZenMode}
        toggleZenMode={toggleZenMode}
      />

      {/* Optional Title Field */}
      <div
        className={cn(
          'relative transition-all duration-300',
          isZenMode ? 'mb-2' : 'mb-0'
        )}
      >
        <Input
          placeholder={t('titlePlaceholder') || 'Optional Narrative Title...'}
          value={title}
          onChange={(e) => setTitle(e.target.value.substring(0, 100))}
          className="h-14 px-8 bg-card/40 border-white/5 rounded-2xl text-lg font-medium tracking-tight placeholder:text-muted-foreground/20 focus-visible:ring-primary/20 transition-all duration-500"
        />
        <div className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground/20 uppercase tracking-[0.2em] font-mono pointer-events-none">
          {title.length}/100
        </div>
      </div>

      <div
        className={cn(
          'relative group flex flex-col lg:grid lg:grid-cols-2 transition-all duration-300 border border-white/5 rounded-[1.5rem] overflow-hidden bg-card/60 backdrop-blur-xl shadow-2xl',
          isDragging && 'scale-[1.01]',
          isZenMode ? 'flex-1 min-h-0' : 'min-h-[80vh]'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="relative flex flex-col min-h-[50vh] lg:min-h-0 h-full border-b lg:border-b-0 lg:border-r border-white/5">
          <div className="absolute -inset-1 bg-gradient-to-br from-primary/20 to-transparent opacity-25 group-focus-within:opacity-40 transition duration-1000 pointer-events-none"></div>
          <label htmlFor="markdown-editor" className="sr-only">
            {t('editorPlaceholder')}
          </label>
          <Textarea
            id="markdown-editor"
            ref={textareaRef}
            onScroll={handleScroll}
            className="flex-1 p-5 sm:p-8 lg:p-10 bg-transparent text-foreground border-none focus-visible:ring-0 font-mono text-sm leading-relaxed placeholder:text-muted-foreground/30 italic resize-none custom-scrollbar"
            placeholder={t('editorPlaceholder')}
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".md,.txt,text/markdown,text/plain"
            className="hidden"
          />

          <div className="absolute bottom-4 right-5 sm:bottom-6 sm:right-8 lg:bottom-8 lg:right-10 flex items-center gap-4 z-10">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              className="size-10 bg-surface-container-high hover:bg-surface-container-highest rounded-xl text-primary transition-all active:scale-90 border border-white/5"
              title="Upload Source File"
            >
              <FileUp className="size-5" />
            </Button>
            <div className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-[0.4em] font-mono hidden sm:block">
              {t('characters', { count: content.length })}
            </div>
          </div>
        </div>

        <EditorPreview ref={previewRef} content={content} />
      </div>

      <div className={cn('flex justify-end mt-4', isZenMode && 'pb-6 mt-2')}>
        <Button
          onClick={onPublish}
          disabled={isPublishing || !content.trim()}
          className={cn(
            'h-16 px-12 bg-gradient-to-b from-[#ffb4a7] to-[#e06f5d] text-[#611108] hover:from-[#ffc4ba] hover:to-[#ffb4a7] font-bold rounded-2xl transition-all duration-500 shadow-[0_0_30px_rgba(255,180,167,0.2)] hover:shadow-[0_0_40px_rgba(255,180,167,0.4)] hover:scale-[1.02] active:scale-[0.95] border-t border-white/20 uppercase tracking-widest text-xs',
            isZenMode && 'h-11 px-6 rounded-xl'
          )}
        >
          {isPublishing ? t('publishing') : t('publishButton')}
          <Send
            className={cn(
              'ml-3 size-4 stroke-[3px]',
              isZenMode && 'ml-2 size-3.5'
            )}
          />
        </Button>
      </div>
    </div>
  )
}
