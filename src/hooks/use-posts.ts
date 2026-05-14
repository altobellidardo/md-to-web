"use client";

import { useState, useCallback, useEffect } from "react";
import { fetchApi } from "@/lib/eden";
import { toast } from "react-hot-toast";

export interface Post {
  id: string;
  content: string;
  createdAt: string;
  userId: string;
}

export function usePosts() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<any>(null);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await fetchApi("/api/posts", {
        method: "GET",
      });

      if (error) {
        setError(error);
        toast.error("Failed to synchronize nodes");
      } else {
        setPosts(data as Post[]);
      }
    } catch (err) {
      setError(err);
      toast.error("Uplink error while fetching nodes");
    } finally {
      setLoading(false);
    }
  }, []);

  const deletePost = async (id: string) => {
    const originalPosts = [...posts];
    setPosts(posts.filter((p) => p.id !== id)); // Optimistic update

    try {
      const { error } = await fetchApi("/api/posts/:id", {
        method: "DELETE",
        params: { id },
      });

      if (error) {
        setPosts(originalPosts);
        toast.error("Decommission sequence failed");
        return false;
      }

      toast.success("Node decommissioned successfully");
      return true;
    } catch (err) {
      setPosts(originalPosts);
      toast.error("Unexpected decommissioning failure");
      return false;
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  return { posts, loading, error, fetchPosts, deletePost };
}
