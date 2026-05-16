import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface EditorPreviewProps {
  content: string
}

const MarkdownComponents: Components = {
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  )
}

export function EditorPreview({
  content,
  ref
}: EditorPreviewProps & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className="flex-1 p-5 sm:p-8 lg:p-10 text-foreground overflow-y-auto max-h-[50vh] lg:max-h-[80vh] custom-scrollbar"
    >
      <div
        className="prose prose-invert prose-zinc max-w-none 
        prose-headings:font-semibold prose-headings:tracking-tighter prose-headings:uppercase prose-headings:text-foreground
        prose-p:text-muted-foreground prose-p:leading-relaxed prose-p:text-base
        prose-a:text-primary prose-a:no-underline hover:prose-a:opacity-80 prose-a:transition-opacity
        prose-code:text-primary prose-code:bg-primary/5 prose-code:px-2 prose-code:py-0.5 prose-code:rounded-lg prose-code:before:content-none prose-code:after:content-none prose-code:font-mono prose-code:text-sm
        prose-pre:bg-background/50 prose-pre:border prose-pre:border-white/5 prose-pre:rounded-2xl prose-pre:p-6
        prose-img:rounded-2xl prose-img:shadow-xl
        prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-primary/5 prose-blockquote:py-4 prose-blockquote:px-8 prose-blockquote:rounded-r-2xl prose-blockquote:italic prose-blockquote:text-muted-foreground"
      >
        {content ? (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={MarkdownComponents}
          >
            {content}
          </ReactMarkdown>
        ) : (
          <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-muted-foreground/20 italic">
            <p>Awaiting deployment narrative…</p>
          </div>
        )}
      </div>
    </div>
  )
}
