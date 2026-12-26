import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

export default function MarkdownPreview({
  title,
  content,
}: {
  title: string;
  content: string;
}) {
  return (
    <div className="max-w-[70ch] mx-auto w-full">
      {title && (
        <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-foreground mb-6 text-balance">
          {title}
        </h2>
      )}
      <div className="prose prose-invert prose-editorial max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSanitize]}
        >
          {content || "*Nothing to preview yet. Switch to Write to begin.*"}
        </ReactMarkdown>
      </div>
    </div>
  );
}
