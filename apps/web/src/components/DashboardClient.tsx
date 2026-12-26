import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

interface PostItem {
  id: string;
  slug: string | null;
  title: string | null;
  createdAt: string;
}

export function DashboardClient({
  initialPosts,
}: {
  initialPosts: PostItem[];
}) {
  const [posts, setPosts] = useState<PostItem[]>(initialPosts);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-enter-delayed">
      {posts.map((item) => {
        const displayTitle = item.title || "Untitled";
        const routeSegment = item.slug || item.id;
        const isConfirming = confirmingId === item.id;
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
                    {deletingId === item.id ? "Deleting..." : "Confirm delete"}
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
  );
}
