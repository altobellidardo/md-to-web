import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

// Pass Markdown as a prop (not JSX children) so Astro SSR never wraps it in <astro-slot>.
export function PostArticle({ content }: { content: string }) {
  return (
    <div className="prose prose-invert prose-editorial max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
