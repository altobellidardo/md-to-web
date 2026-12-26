import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

function withLine<T extends keyof React.JSX.IntrinsicElements>(Tag: T) {
  return ({
    node,
    ...props
  }: React.ComponentPropsWithoutRef<T> & {
    node?: { position?: { start?: { line?: number } } };
  }) => {
    const Component = Tag as React.ElementType;
    return <Component data-line={node?.position?.start?.line} {...props} />;
  };
}

const syncComponents: Components = {
  p: withLine("p"),
  h1: withLine("h1"),
  h2: withLine("h2"),
  h3: withLine("h3"),
  h4: withLine("h4"),
  h5: withLine("h5"),
  h6: withLine("h6"),
  pre: withLine("pre"),
  blockquote: withLine("blockquote"),
  li: withLine("li"),
  hr: withLine("hr"),
  table: withLine("table"),
};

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
          components={syncComponents}
        >
          {content || "*Nothing to preview yet. Switch to Write to begin.*"}
        </ReactMarkdown>
      </div>
    </div>
  );
}
