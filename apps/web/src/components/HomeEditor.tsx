import {
  Check,
  Copy,
  Eye,
  Maximize2,
  Minimize2,
  PenLine,
  Send,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useEditorAutosave } from "@/hooks/use-editor-autosave";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface HomeEditorProps {
  initialUser: { id: string; name: string; email: string } | null;
}

export function HomeEditor({ initialUser }: HomeEditorProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [isZen, setIsZen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { clearDraft } = useEditorAutosave(content, setContent);

  const handlePublish = async () => {
    if (!content.trim()) {
      toast.error("Write some Markdown before publishing");
      return;
    }
    if (!initialUser) {
      toast.error("Please sign in to publish");
      window.location.href = "/auth/login";
      return;
    }

    setIsPublishing(true);
    try {
      const { data, error } = await api.api.posts.post({
        content,
        title: title.trim() || undefined,
      });

      if (error || !data || !("id" in data)) {
        toast.error("Failed to publish post");
        return;
      }

      clearDraft();
      setCreatedId(data.id);
      toast.success("Post published!");
    } catch {
      toast.error("Unexpected error while publishing");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".md") && !file.name.endsWith(".txt")) {
      toast.error("Please select a .md or .txt file");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === "string") {
        setContent(ev.target.result);
        if (!title) {
          setTitle(file.name.replace(/\.(md|txt)$/i, ""));
        }
        toast.success(`Loaded ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  const handleCopy = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  if (createdId) {
    const postUrl = `${window.location.origin}/post/${createdId}`;
    return (
      <Card className="glass-card max-w-xl mx-auto mt-16 p-6 text-center">
        <CardHeader>
          <CardTitle className="text-2xl font-semibold tracking-tight uppercase text-primary">
            Published!
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-muted-foreground">
            Your Markdown page is live and ready to share.
          </p>
          <div className="flex items-center gap-2 bg-background/60 border border-white/10 rounded-lg p-2">
            <input
              readOnly
              value={postUrl}
              className="flex-1 bg-transparent text-sm px-2 outline-none text-foreground font-mono"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleCopy(postUrl)}
            >
              {copied ? (
                <Check className="size-4" />
              ) : (
                <Copy className="size-4" />
              )}
            </Button>
          </div>
          <div className="flex justify-center gap-3">
            <a href={`/post/${createdId}`}>
              <Button>View post</Button>
            </a>
            <Button
              variant="outline"
              onClick={() => {
                setCreatedId(null);
                setTitle("");
                setContent("");
              }}
            >
              Write another
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      className={cn(
        "w-full flex flex-col gap-4 transition-all",
        isZen && "fixed inset-0 z-50 bg-background p-6",
      )}
    >
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <Input
          placeholder="Optional title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          className="sm:max-w-md bg-white/5 border-white/10"
        />
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.txt,text/markdown,text/plain"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            title="Upload .md file"
          >
            <Upload className="size-4 mr-1.5" />
            Import
          </Button>
          <Button
            variant={mode === "write" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("write")}
          >
            <PenLine className="size-4 mr-1.5" />
            Write
          </Button>
          <Button
            variant={mode === "preview" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setMode("preview")}
          >
            <Eye className="size-4 mr-1.5" />
            Preview
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsZen((v) => !v)}
            title={isZen ? "Exit zen mode" : "Zen mode"}
          >
            {isZen ? (
              <Minimize2 className="size-4" />
            ) : (
              <Maximize2 className="size-4" />
            )}
          </Button>
          <Button
            size="sm"
            onClick={handlePublish}
            disabled={isPublishing || !content.trim()}
          >
            <Send className="size-4 mr-1.5" />
            {isPublishing ? "Publishing..." : "Publish"}
          </Button>
        </div>
      </div>

      {mode === "write" ? (
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="# Write your Markdown here..."
          className={cn(
            "font-mono text-sm leading-relaxed resize-none bg-white/[0.03] border-white/10 p-5 custom-scrollbar",
            isZen ? "flex-1 min-h-0" : "min-h-[60vh]",
          )}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handlePublish();
            }
          }}
        />
      ) : (
        <article
          className={cn(
            "glass-card rounded-xl p-8 overflow-y-auto custom-scrollbar",
            isZen ? "flex-1 min-h-0" : "min-h-[60vh]",
          )}
        >
          {title && (
            <h1 className="text-3xl font-semibold tracking-tight mb-6">
              {title}
            </h1>
          )}
          <div className="prose prose-invert max-w-none prose-a:text-primary">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
            >
              {content || "*Nothing to preview yet.*"}
            </ReactMarkdown>
          </div>
        </article>
      )}
    </div>
  );
}
