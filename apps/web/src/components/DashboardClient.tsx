import { Clock, ExternalLink, Eye, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

interface PostItem {
  id: string;
  slug: string | null;
  title: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

interface AnalyticsData {
  totalViews: number;
  daily: Array<{ day: string; views: number }>;
  byPost: Array<{
    postId: string;
    slug: string | null;
    title: string | null;
    views: number;
  }>;
  topReferrers: Array<{ referrer: string; views: number }>;
}

export function DashboardClient({
  initialPosts,
  initialAnalytics = null,
}: {
  initialPosts: PostItem[];
  initialAnalytics?: AnalyticsData | null;
}) {
  const [posts, setPosts] = useState<PostItem[]>(initialPosts);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const viewsByPost = new Map(
    (initialAnalytics?.byPost ?? []).map((p) => [p.postId, p.views]),
  );
  const maxDaily = Math.max(
    1,
    ...(initialAnalytics?.daily.map((d) => d.views) ?? [0]),
  );

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await api.api.posts({ id }).delete();
      if (error) {
        toast.error("Failed to delete post");
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setConfirmingId(null);
      toast.success("Post deleted");
    } catch {
      toast.error("Unexpected error while deleting");
    } finally {
      setDeletingId(null);
    }
  };

  if (posts.length === 0) {
    return (
      <Card className="sheet p-10 text-center space-y-4 animate-enter">
        <p className="text-muted-foreground">
          You haven&apos;t published any pages yet.
        </p>
        <div>
          <a href="/">
            <Button className="h-10 px-5">Write your first post</Button>
          </a>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-enter-delayed">
      {initialAnalytics && (
        <Card className="sheet">
          <CardHeader className="flex flex-row flex-wrap items-baseline justify-between gap-2 pb-3">
            <div>
              <CardTitle className="font-serif text-xl font-medium">
                Views (last 14 days)
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Cookie-free, privacy-first counts. Bots ignored.
              </p>
            </div>
            <p className="font-mono text-2xl font-medium text-foreground tabular-nums">
              {initialAnalytics.totalViews}
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              className="flex items-end gap-1.5 h-24 pt-2"
              role="img"
              aria-label={`Daily views over the last 14 days, total ${initialAnalytics.totalViews}`}
            >
              {initialAnalytics.daily.map((d) => {
                const pct =
                  d.views > 0 ? Math.max(8, (d.views / maxDaily) * 100) : 2;
                return (
                  <div
                    key={d.day}
                    title={`${d.day}: ${d.views} views`}
                    className="flex-1 flex flex-col items-center justify-end h-full"
                  >
                    <div
                      className={`w-full rounded-sm transition-all ${
                        d.views > 0 ? "bg-primary" : "bg-border"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground tabular-nums">
              <span>{initialAnalytics.daily[0]?.day}</span>
              <span>
                {initialAnalytics.daily[initialAnalytics.daily.length - 1]?.day}
              </span>
            </div>
            {initialAnalytics.topReferrers.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  Top referrers:
                </span>
                {initialAnalytics.topReferrers.map((r) => (
                  <span key={r.referrer} className="font-mono tabular-nums">
                    {r.referrer} ({r.views})
                  </span>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((item) => {
          const displayTitle = item.title || "Untitled";
          const routeSegment = item.slug || item.id;
          const isConfirming = confirmingId === item.id;
          const viewCount = viewsByPost.get(item.id) ?? 0;
          return (
            <Card key={item.id} className="sheet flex flex-col justify-between">
              <CardHeader>
                <CardTitle className="truncate font-serif text-xl font-medium">
                  {displayTitle}
                </CardTitle>
                <p className="text-xs text-muted-foreground font-mono tabular-nums truncate">
                  {new Date(item.createdAt).toLocaleDateString()} · /post/
                  {routeSegment}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="size-3" aria-hidden="true" />
                    {viewCount} {viewCount === 1 ? "view" : "views"}
                  </span>
                  {item.expiresAt && (
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Clock className="size-3" aria-hidden="true" />
                      exp {new Date(item.expiresAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2 pt-0">
                {isConfirming ? (
                  <div className="flex w-full items-center justify-between gap-2 animate-fade">
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                      className="h-10 px-3 flex-1"
                    >
                      {deletingId === item.id
                        ? "Deleting..."
                        : "Confirm delete"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deletingId === item.id}
                      onClick={() => setConfirmingId(null)}
                      className="h-10 px-3"
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <a href={`/post/${routeSegment}`}>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-10 px-3"
                        >
                          <ExternalLink
                            className="size-3.5 mr-1.5"
                            aria-hidden="true"
                          />
                          Open
                        </Button>
                      </a>
                      <a href={`/edit/${item.id}`}>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${displayTitle}`}
                          className="h-10 px-3 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil
                            className="size-3.5 mr-1.5"
                            aria-hidden="true"
                          />
                          Edit
                        </Button>
                      </a>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setConfirmingId(item.id)}
                      aria-label={`Delete ${displayTitle}`}
                      className="size-10 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
