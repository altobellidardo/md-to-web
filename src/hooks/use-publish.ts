import { useState } from "react";
import { fetchApi } from "@/lib/eden";
import { toast } from "react-hot-toast";
import { useAuth } from "./use-auth";
import { useRouter } from "next/navigation";

export function usePublish() {
  const [isPublishing, setIsPublishing] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const { user } = useAuth();
  const router = useRouter();

  const publish = async (content: string, title?: string) => {
    if (!content.trim()) return;

    if (!user) {
      toast.error("Identity required for deployment");
      router.push("/auth/login");
      return null;
    }

    setIsPublishing(true);
    try {
      const { data, error } = await fetchApi("/api/posts", {
        method: "POST",
        body: { 
          content,
          title: title?.trim() || undefined 
        },
      });

      if (error) {
        toast.error("Protocol failure: Unable to publish");
        console.error(error);
        return null;
      } else {
        const res = data as { id: string };
        setCreatedId(res.id);
        
        // Clear local draft upon success
        localStorage.removeItem("editor-draft");
        
        toast.success("Deployment successful");
        return res.id;
      }
    } catch (error) {
      toast.error("Unexpected system error");
      return null;
    } finally {
      setIsPublishing(false);
    }
  };

  const reset = () => {
    setCreatedId(null);
  };

  return { publish, isPublishing, createdId, reset };
}
