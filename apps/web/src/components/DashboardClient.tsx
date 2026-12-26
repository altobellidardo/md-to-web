import { ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

interface PostItem {
  id: string;
  title: string | null;
  createdAt: string;
}

export function DashboardClient({
  initialPosts,
}: {
  initialPosts: PostItem[];
}) {
  const [posts, setPosts] = useState<PostItem[]>(initialPosts);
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
      toast.success("Post deleted");
    } catch {
      toast.error("Unexpected error while deleting");
    } finally {
      setDeletingId(null);
    }
  };

  if (posts.length === 0) {
    return (
      <Card className="glass-card p-10 text-center">
        <p className="text-muted-foreground mb-4">
          You haven&apos;t published any posts yet.
        </p>
        <a href="/">
          <Button>Create your first post</Button>
        </a>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((item) => (
        <Card
          key={item.id}
          className="glass-card flex flex-col justify-between"
        >
          <CardHeader>
            <CardTitle className="truncate text-base">
              {item.title || "Untitled"}
            </CardTitle>
            <p className="text-xs text-muted-foreground font-mono">
              {new Date(item.createdAt).toLocaleDateString()} · {item.id}
            </p>
          </CardHeader>
          <CardContent className="flex items-center justify-between pt-0">
            <a href={`/post/${item.id}`}>
              <Button variant="secondary" size="sm">
                <ExternalLink className="size-3.5 mr-1.5" />
                Open
              </Button>
            </a>
            <Button
              variant="ghost"
              size="icon"
              disabled={deletingId === item.id}
              onClick={() => handleDelete(item.id)}
              title="Delete post"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
