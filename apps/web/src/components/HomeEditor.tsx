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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useEditorAutosave } from "@/hooks/use-editor-autosave";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const MarkdownPreview = lazy(() => import("./MarkdownPreview"));

interface EditingPost {
  id: string;
  slug: string | null;
  title: string | null;
  content: string;
  expiresAt?: string | null;
}

interface HomeEditorProps {
  initialUser: { id: string; name: string; email: string } | null;
  editingPost?: EditingPost | null;
}

function getLineAnchors(container: HTMLElement) {
  const nodes = Array.from(
    container.querySelectorAll<HTMLElement>("[data-line]"),
  );
  const anchors: Array<{ line: number; top: number }> = [];
  const containerRect = container.getBoundingClientRect();
  for (const el of nodes) {
    const line = Number(el.dataset.line);
    if (!Number.isFinite(line) || line <= 0) continue;
    const top =
      el.getBoundingClientRect().top - containerRect.top + container.scrollTop;
    anchors.push({ line, top });
  }
  anchors.sort((a, b) => a.line - b.line);
  return anchors;
}

function toSlugPreview(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function HomeEditor({
  initialUser,
  editingPost = null,
}: HomeEditorProps) {
  const isEditing = Boolean(editingPost);
  const [title, setTitle] = useState(editingPost?.title ?? "");
  const [slug, setSlug] = useState(editingPost?.slug ?? "");
  const [ttl, setTtl] = useState<"keep" | "never" | "24h" | "7d">(
    isEditing ? "keep" : "never",
  );
  const [content, setContent] = useState(editingPost?.content ?? "");
  const [mode, setMode] = useState<"write" | "split" | "preview">("write");
  const [isZen, setIsZen] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [savedPost, setSavedPost] = useState<{
    id: string;
    slug: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const syncLock = useRef<"editor" | "preview" | null>(null);
  const anchorsRef = useRef<Array<{ line: number; top: number }>>([]);
  const totalLinesRef = useRef(1);
  const editorMetricsRef = useRef({ lineHeight: 23, padTop: 0 });

  const { clearDraft, saveStatus } = useEditorAutosave(
    content,
    setContent,
    !isEditing,
  );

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
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (showPublishModal) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [showPublishModal]);

  useEffect(() => {
    if (!isZen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !showPublishModal) {
        toggleZen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isZen, showPublishModal, toggleZen]);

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

  // Keep line count, editor typography metrics, and cached [data-line] offsets fresh without forcing reflows on every scroll tick.
  useEffect(() => {
    totalLinesRef.current = Math.max(content.split("\n").length, 1);
    if (mode !== "split") {
      anchorsRef.current = [];
      return;
    }
    const preview = previewScrollRef.current;
    const editor = textareaRef.current;
    if (!preview) return;
    const measure = () => {
      anchorsRef.current = getLineAnchors(preview);
      if (editor) {
        const style = getComputedStyle(editor);
        editorMetricsRef.current = {
          lineHeight: Number.parseFloat(style.lineHeight) || 23,
          padTop: Number.parseFloat(style.paddingTop) || 0,
        };
      }
    };
    const raf = requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(preview);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [content, mode]);

  // AST source-line scroll sync: maps editor line <-> cached preview [data-line] element offset.
  const handleEditorScroll = () => {
    if (mode !== "split" || syncLock.current === "preview") return;
    const editor = textareaRef.current;
    const preview = previewScrollRef.current;
    if (!editor || !preview) return;
    const maxEditor = editor.scrollHeight - editor.clientHeight;
    const maxPreview = preview.scrollHeight - preview.clientHeight;
    if (maxEditor <= 0 || maxPreview <= 0) return;

    const totalLines = totalLinesRef.current;
    const { lineHeight, padTop } = editorMetricsRef.current;
    const currentLine = Math.max(
      1,
      Math.min(totalLines, (editor.scrollTop - padTop) / lineHeight + 1),
    );

    const anchors = anchorsRef.current;
    let targetTop = (editor.scrollTop / maxEditor) * maxPreview;
    if (anchors.length >= 2) {
      let prev = { line: 1, top: 0 };
      let next = { line: totalLines, top: maxPreview };
      for (const a of anchors) {
        if (a.line <= currentLine) prev = a;
        if (a.line >= currentLine) {
          next = a;
          break;
        }
      }
      const span = next.line - prev.line;
      const ratio = span > 0 ? (currentLine - prev.line) / span : 0;
      targetTop = prev.top + ratio * (next.top - prev.top);
    }

    syncLock.current = "editor";
    preview.scrollTop = Math.max(0, Math.min(maxPreview, targetTop));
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

    const totalLines = totalLinesRef.current;
    const { lineHeight, padTop } = editorMetricsRef.current;

    const anchors = anchorsRef.current;
    let targetTop = (preview.scrollTop / maxPreview) * maxEditor;
    if (anchors.length >= 2) {
      const y = preview.scrollTop;
      let prev = { line: 1, top: 0 };
      let next = { line: totalLines, top: maxPreview };
      for (const a of anchors) {
        if (a.top <= y) prev = a;
        if (a.top >= y) {
          next = a;
          break;
        }
      }
      const span = next.top - prev.top;
      const ratio = span > 0 ? (y - prev.top) / span : 0;
      const targetLine = prev.line + ratio * (next.line - prev.line);
      targetTop = (targetLine - 1) * lineHeight + padTop;
    }

    syncLock.current = "preview";
    editor.scrollTop = Math.max(0, Math.min(maxEditor, targetTop));
    requestAnimationFrame(() => {
      syncLock.current = null;
    });
  };

  const openPublishDialog = () => {
    if (!content.trim()) {
      toast.error("Write some Markdown before publishing");
      return;
    }
    if (!initialUser) {
      toast.error("Please sign in to publish");
      window.location.href = "/auth/login";
      return;
    }
    if (!slug && title.trim()) {
      setSlug(toSlugPreview(title));
    }
    setShowPublishModal(true);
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
      if (isEditing && editingPost) {
        const { data, error } = await api.api
          .posts({ id: editingPost.id })
          .patch({
            content,
            title: title.trim(),
            slug: slug.trim(),
            ...(ttl !== "keep" ? { ttl } : {}),
          });
        if (error || !data || !("id" in data)) {
          const val = (error as { value?: { error?: string } } | null)?.value;
          toast.error(val?.error || "Failed to save changes.");
          return;
        }
        setShowPublishModal(false);
        setSavedPost({ id: data.id, slug: data.slug ?? null });
        toast.success("Changes saved!");
        return;
      }

      const { data, error } = await api.api.posts.post({
        content,
        title: title.trim() || undefined,
        slug: slug.trim(),
        ttl: ttl === "keep" ? "never" : ttl,
      });

      if (error || !data || !("id" in data)) {
        const val = (error as { value?: { error?: string } } | null)?.value;
        toast.error(val?.error || "Failed to publish post. Please try again.");
        return;
      }

      clearDraft();
      setShowPublishModal(false);
      setSavedPost({ id: data.id, slug: data.slug ?? null });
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
    e.target.value = "";
    if (!file) return;
    if (!file.name.endsWith(".md") && !file.name.endsWith(".txt")) {
      toast.error("Please select a .md or .txt file");
      return;
    }
    if (file.size > 100_000) {
      toast.error("File is too large (max 100 KB)");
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
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link automatically");
    }
  };

  if (savedPost) {
    const routeSegment = savedPost.slug || savedPost.id;
    const postUrl = `${window.location.origin}/post/${routeSegment}`;
    return (
      <Card className="sheet max-w-xl mx-auto mt-10 p-4 sm:p-6 animate-enter">
        <CardHeader className="text-center">
          <CardTitle className="font-serif text-3xl font-medium tracking-tight text-foreground">
            {isEditing ? "Changes saved" : "Your page is live"}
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
            <Button asChild className="h-10 px-5">
              <a href={`/post/${routeSegment}`}>Open page</a>
            </Button>
            {isEditing ? (
              <Button asChild variant="outline" className="h-10 px-5">
                <a href="/dashboard">Back to dashboard</a>
              </Button>
            ) : (
              <Button
                variant="outline"
                className="h-10 px-5"
                onClick={() => {
                  setSavedPost(null);
                  setTitle("");
                  setSlug("");
                  setContent("");
                }}
              >
                Write another
              </Button>
            )}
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
              onKeyDown={(e) => {
                const order: Array<"write" | "split" | "preview"> = [
                  "write",
                  "split",
                  "preview",
                ];
                const idx = order.indexOf(mode);
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  setMode(order[(idx + 1) % order.length]!);
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  setMode(order[(idx - 1 + order.length) % order.length]!);
                }
              }}
            >
              <button
                type="button"
                id="tab-write"
                role="tab"
                aria-selected={mode === "write"}
                aria-controls="editor-tabpanel"
                tabIndex={mode === "write" ? 0 : -1}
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
                id="tab-split"
                role="tab"
                aria-selected={mode === "split"}
                aria-controls="editor-tabpanel"
                tabIndex={mode === "split" ? 0 : -1}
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
                id="tab-preview"
                role="tab"
                aria-selected={mode === "preview"}
                aria-controls="editor-tabpanel"
                tabIndex={mode === "preview" ? 0 : -1}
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
                onClick={openPublishDialog}
                disabled={isPublishing || !content.trim()}
              >
                <Send className="size-3.5 mr-1.5" aria-hidden="true" />
                {isPublishing
                  ? isEditing
                    ? "Saving..."
                    : "Publishing..."
                  : isEditing
                    ? "Save changes"
                    : "Publish"}
              </Button>
            </div>
          </div>
        </div>

        {/* Editor / Split / Preview body */}
        <div
          id="editor-tabpanel"
          role="tabpanel"
          aria-labelledby={`tab-${mode}`}
          className="flex flex-col flex-1 min-h-0"
        >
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
                  openPublishDialog();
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
                    openPublishDialog();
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
                    <div className="space-y-3 max-w-[70ch] mx-auto">
                      <Skeleton className="h-7 w-2/5" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                    </div>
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
                  <div className="space-y-3 max-w-[70ch] mx-auto">
                    <Skeleton className="h-7 w-2/5" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                }
              >
                <MarkdownPreview title={title} content={content} />
              </Suspense>
            </div>
          )}
        </div>

        {/* Quiet status strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-t border-border text-xs text-muted-foreground tabular-nums">
          <div className="flex items-center gap-3">
            <span>
              {wordCount} {wordCount === 1 ? "word" : "words"} · {charCount}{" "}
              chars
            </span>
            {!isEditing && saveStatus === "saving" && (
              <span className="animate-fade text-muted-foreground">
                Saving locally…
              </span>
            )}
            {!isEditing && saveStatus === "saved" && (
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
            to {isEditing ? "save" : "publish"}
          </span>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="publish-dialog-title"
        className="modal-dialog"
        onCancel={(e) => {
          if (isPublishing) {
            e.preventDefault();
            return;
          }
          setShowPublishModal(false);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !isPublishing) {
            setShowPublishModal(false);
          }
        }}
      >
        {showPublishModal && (
          <Card className="sheet w-full animate-enter">
            <CardHeader className="space-y-1.5">
              <CardTitle
                as="h2"
                id="publish-dialog-title"
                className="font-serif text-2xl font-medium tracking-tight"
              >
                {isEditing ? "Save changes" : "Publish page"}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Leave slug blank to use a generated ID.
              </p>
            </CardHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handlePublish();
              }}
            >
              <CardContent className="space-y-3">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="publish-slug"
                    className="block text-sm font-medium text-foreground"
                  >
                    Custom slug (optional)
                  </label>
                  <Input
                    id="publish-slug"
                    name="slug"
                    autoFocus
                    maxLength={80}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="my-note"
                    className="h-11 bg-secondary font-mono text-sm"
                  />
                  <p className="text-xs font-mono text-muted-foreground truncate">
                    /post/{toSlugPreview(slug) || "<generated-id>"}
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-1">
                  <label
                    htmlFor="publish-ttl"
                    className="block text-sm font-medium text-foreground"
                  >
                    Expiration
                  </label>
                  <select
                    id="publish-ttl"
                    name="ttl"
                    value={ttl}
                    onChange={(e) =>
                      setTtl(e.target.value as "keep" | "never" | "24h" | "7d")
                    }
                    className="h-11 rounded-md border border-border bg-secondary px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {isEditing && (
                      <option value="keep">
                        {editingPost?.expiresAt
                          ? `Keep current (exp ${new Date(editingPost.expiresAt).toLocaleDateString()})`
                          : "Keep current (never expires)"}
                      </option>
                    )}
                    <option value="never">Never expires</option>
                    <option value="24h">24 hours</option>
                    <option value="7d">7 days</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-3">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 px-4"
                    disabled={isPublishing}
                    onClick={() => setShowPublishModal(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="h-10 px-5"
                    disabled={isPublishing}
                  >
                    {isPublishing
                      ? isEditing
                        ? "Saving..."
                        : "Publishing..."
                      : isEditing
                        ? "Save changes"
                        : "Confirm & Publish"}
                  </Button>
                </div>
              </CardContent>
            </form>
          </Card>
        )}
      </dialog>
    </section>
  );
}
