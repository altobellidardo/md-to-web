import ReactMarkdown, { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { Hexagon } from "lucide-react";
import { ContentVerified } from "@/components/layout/site-footer";

interface PostViewerProps {
  content: string;
  title?: string;
}

const MarkdownComponents: Components = {
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noopener noreferrer" />
  ),
};

export function PostViewer({ content, title }: PostViewerProps) {
  return (
    <article className="relative w-full glass-card rounded-[2.5rem] p-8 lg:p-16 shadow-2xl overflow-hidden group">
      {/* Hexagonal Identity Watermark */}
      <div className="absolute top-0 right-0 p-10 opacity-[0.03] pointer-events-none group-hover:opacity-[0.05] transition-opacity duration-1000">
        <Hexagon className="size-64 rotate-12 text-primary" strokeWidth={0.5} />
      </div>

      {/* Progress Accent */}
      <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-transparent via-primary/30 to-transparent"></div>
      
      {title && (
        <header className="mb-12 relative z-10">
          <h1 className="text-4xl lg:text-5xl font-semibold tracking-tighter uppercase text-foreground mb-4">
            {title}
          </h1>
          <div className="h-1 w-20 bg-primary/40 rounded-full"></div>
        </header>
      )}

      <div className="prose prose-invert prose-zinc max-w-none 
        prose-headings:font-semibold prose-headings:tracking-tighter prose-headings:uppercase prose-headings:text-foreground
        prose-p:text-muted-foreground prose-p:leading-relaxed prose-p:text-lg
        prose-a:text-primary prose-a:no-underline hover:prose-a:opacity-80 prose-a:transition-opacity
        prose-code:text-primary prose-code:bg-primary/5 prose-code:px-2 prose-code:py-0.5 prose-code:rounded-lg prose-code:before:content-none prose-code:after:content-none prose-code:font-mono prose-code:text-sm
        prose-pre:bg-background/50 prose-pre:border prose-pre:border-white/5 prose-pre:rounded-[2rem] prose-pre:p-8 prose-pre:shadow-inner
        prose-img:rounded-[2.5rem] prose-img:shadow-2xl
        prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-primary/5 prose-blockquote:py-6 prose-blockquote:px-10 prose-blockquote:rounded-r-[2rem] prose-blockquote:italic prose-blockquote:text-muted-foreground"
      >
        <ReactMarkdown 
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSanitize]}
          components={MarkdownComponents}
        >
          {content}
        </ReactMarkdown>
      </div>

      <ContentVerified />
    </article>
  );
}
