import {
  Check,
  Columns2,
  Copy,
  Eye,
  Maximize2,
  Minimize2,
  PenLine,
  Send,
  Upload,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useEditorAutosave } from "@/hooks/use-editor-autosave";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const MarkdownPreview = lazy(() => import("./MarkdownPreview"));

interface HomeEditorProps {
  initialUser: { id: string; name: string; email: string } | null;
}

export function HomeEditor({ initialUser }: HomeEditorProps) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [mode, setMode] = useState<"write" | "split" | "preview">("write");
  const [isZen, setIsZen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const syncLock = useRef<"editor" | "preview" | null>(null);

  const { clearDraft, saveStatus } = useEditorAutosave(content, setContent);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  const toggleZen = useCallback((next?: boolean) => {
    const update = () => {
      flushSync(() => {
        setIsZen((prev) => (typeof next === "boolean" ? next : !prev));
      });
    };

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        finished: Promise<void>;
      };
    };

    if (!doc.startViewTransition) {
      update();
      textareaRef.current?.focus();
      return;
    }

    const transition = doc.startViewTransition(update);
    transition.finished.finally(() => {
      textareaRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!isZen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggleZen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZen, toggleZen]);

  // Auto-grow textarea height in non-zen Write mode so there is no inner scrollbar.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (mode === "write" && !isZen) {
      el.style.height = "auto";
      const minHeight = Math.round(window.innerHeight * 0.56);
      el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
    } else {
      el.style.height = "";
    }
  }, [content, mode, isZen]);

  const handleEditorScroll = () => {
    if (mode !== "split" || syncLock.current === "preview") return;
    const editor = textareaRef.current;
    const preview = previewScrollRef.current;
    if (!editor || !preview) return;
    const maxEditor = editor.scrollHeight - editor.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;
    if (maxEditor <= 0 || maxPreview <= 0) return;
    syncLock.current = "editor";
    preview.scrollTop = (editor.scrollTop / maxEditor) * maxPreview;
    requestAnimationFrame(() => {
      syncLock.current = null;
    });
  };

  const handlePreviewScroll = () => {
    if (mode !== "split" || syncLock.current === "editor") return;
    const editor = textareaRef.current;
    const preview = previewScrollRef.current;
    if (!editor || !preview) return;
    const maxEditor = editor.scrollHeight - editor.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;
    if (maxEditor <= 0 || maxPreview <= 0) return;
    syncLock.current = "preview";
    editor.scrollTop = (preview.scrollTop / maxPreview) * maxEditor;
    requestAnimationFrame(() => {
      syncLock.current = null;
    });
  };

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
        toast.error("Failed to publish post. Please try again.");
        return;
      }

      clearDraft();
      setCreatedId(data.id);
      window.dispatchEvent(new CustomEvent("md-to-web:post-published"));
      toast.success("Published!");
    } catch {
      toast.error("Could not reach the server while publishing");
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
      <Card className="sheet max-w-xl mx-auto mt-10 p-4 sm:p-6 animate-enter">
        <CardHeader className="text-center">
          <CardTitle className="font-serif text-3xl font-medium tracking-tight text-foreground">
            Your page is live
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-center text-sm text-muted-foreground">
            Share this link anywhere. It opens as a standalone reading page.
          </p>
          <div className="flex items-center gap-2 bg-background border border-input rounded-lg p-1.5">
            <label htmlFor="published-url" className="sr-only">
              Published URL
            </label>
            <input
              id="published-url"
              readOnly
              value={postUrl}
              className="flex-1 min-w-0 bg-transparent text-sm px-2 outline-none text-foreground font-mono"
            />
            <Button
              size="icon"
              variant="secondary"
              aria-label="Copy published URL"
              onClick={() => handleCopy(postUrl)}
            >
              {copied ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <a href={`/post/${createdId}`}>
              <Button className="h-10 px-5">Open page</Button>
            </a>
            <Button
              variant="outline"
              className="h-10 px-5"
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
    <section
      aria-label="Markdown editor"
      className={cn(
        "w-full flex flex-col gap-3 animate-enter-delayed",
        isZen && "fixed inset-0 z-50 bg-background p-0 gap-0 animate-fade",
      )}
    >
      <div
        className={cn(
          "sheet editor-vt rounded-xl overflow-hidden flex flex-col flex-1 min-h-0",
          isZen && "rounded-none border-0 shadow-none h-screen",
        )}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4 py-3 border-b border-border bg-background/40">
          <Input
            id="post-title"
            aria-label="Post title (optional)"
            placeholder="Untitled note..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            className="w-full sm:w-auto sm:flex-1 sm:max-w-sm h-10 bg-secondary border-border text-sm"
          />

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
            <div
              role="tablist"
              aria-label="Editor view"
              className="inline-flex items-center rounded-md bg-background border border-border p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "write"}
                onClick={() => setMode("write")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-9 px-3 rounded-[5px] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  mode === "write"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <PenLine className="size-3.5" aria-hidden="true" />
                Write
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "split"}
                onClick={() => setMode("split")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-9 px-3 rounded-[5px] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  mode === "split"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Columns2 className="size-3.5" aria-hidden="true" />
                Split
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "preview"}
                onClick={() => setMode("preview")}
                className={cn(
                  "inline-flex items-center gap-1.5 h-9 px-3 rounded-[5px] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  mode === "preview"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Eye className="size-3.5" aria-hidden="true" />
                Preview
              </button>
            </div>

            <div className="flex items-center gap-1.5">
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
                className="h-10 px-2.5 text-muted-foreground hover:text-foreground"
                aria-label="Import markdown file"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">Import</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-10 text-muted-foreground hover:text-foreground"
                aria-label={isZen ? "Exit fullscreen" : "Enter fullscreen"}
                onClick={() => toggleZen()}
              >
                {isZen ? (
                  <Minimize2 className="size-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="size-4" aria-hidden="true" />
                )}
              </Button>
              <Button
                size="sm"
                className="h-10 px-4 font-medium active:scale-[0.98] transition-transform"
                onClick={handlePublish}
                disabled={isPublishing || !content.trim()}
              >
                <Send className="size-3.5 mr-1.5" aria-hidden="true" />
                {isPublishing ? "Publishing..." : "Publish"}
              </Button>
            </div>
          </div>
        </div>

        {/* Editor / Split / Preview body */}
        {mode === "write" ? (
          <Textarea
            ref={textareaRef}
            id="post-content"
            aria-label="Markdown content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={"# Hello world\n\nStart writing in Markdown..."}
            className={cn(
              "font-mono text-sm leading-[1.65] resize-none rounded-none border-0 bg-transparent p-5 sm:p-8 custom-scrollbar focus-visible:ring-0 focus-visible:ring-offset-0 animate-fade",
              isZen
                ? "flex-1 min-h-0 overflow-y-auto text-base leading-[1.75] px-6 sm:px-[max(2rem,calc((100%-78ch)/2))] py-8 sm:py-12"
                : "min-h-[56vh] overflow-hidden",
            )}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                handlePublish();
              }
            }}
          />
        ) : mode === "split" ? (
          <div
            className={cn(
              "grid grid-cols-1 md:grid-cols-2 min-h-0 animate-fade",
              isZen ? "flex-1 h-full" : "h-[62vh]",
            )}
          >
            <Textarea
              ref={textareaRef}
              id="post-content"
              aria-label="Markdown content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onScroll={handleEditorScroll}
              placeholder={"# Hello world\n\nStart writing in Markdown..."}
              className="h-full min-h-0 font-mono text-sm leading-[1.65] resize-none rounded-none border-0 border-b md:border-b-0 md:border-r border-border bg-transparent p-5 sm:p-6 custom-scrollbar focus-visible:ring-0 focus-visible:ring-offset-0"
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  handlePublish();
                }
              }}
            />
            <div
              ref={previewScrollRef}
              onScroll={handlePreviewScroll}
              className="h-full min-h-0 p-5 sm:p-8 overflow-y-auto custom-scrollbar min-w-0"
            >
              <Suspense
                fallback={
                  <p className="text-sm text-muted-foreground">
                    Rendering preview...
                  </p>
                }
              >
                <MarkdownPreview title={title} content={content} />
              </Suspense>
            </div>
          </div>
        ) : (
          <div
            className={cn(
              "p-6 sm:p-10 overflow-y-auto custom-scrollbar animate-fade",
              isZen ? "flex-1 min-h-0" : "min-h-[56vh]",
            )}
          >
            <Suspense
              fallback={
                <p className="text-sm text-muted-foreground">
                  Rendering preview...
                </p>
              }
            >
              <MarkdownPreview title={title} content={content} />
            </Suspense>
          </div>
        )}

        {/* Quiet status strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-t border-border text-xs text-muted-foreground tabular-nums">
          <div className="flex items-center gap-3">
            <span>
              {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount}{" "}
              chars
            </span>
            {saveStatus === "saving" && (
              <span className="animate-fade text-muted-foreground">
                Saving locally…
              </span>
            )}
            {saveStatus === "saved" && (
              <span className="inline-flex items-center gap-1 text-primary/90 animate-fade">
                <Check className="size-3" aria-hidden="true" />
                Saved locally
              </span>
            )}
          </div>
          <span className="hidden sm:inline">
            Press{" "}
            <kbd className="font-mono px-1.5 py-0.5 rounded bg-secondary border border-border text-[11px] text-foreground">
              Ctrl+Enter
            </kbd>{" "}
            to publish
          </span>
        </div>
      </div>
    </section>
  );
}
