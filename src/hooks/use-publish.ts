import { useState } from "react";
import { fetchApi } from "@/lib/eden";
import { toast } from "react-hot-toast";

export function usePublish() {
  const [isPublishing, setIsPublishing] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const publish = async (content: string) => {
    if (!content.trim()) return;

    setIsPublishing(true);
    try {
      const { data, error } = await fetchApi("/api/posts", {
        method: "POST",
        body: { content },
      });

      if (error) {
        toast.error("Protocol failure: Unable to publish");
        console.error(error);
        return null;
      } else {
        const res = data as { id: string };
        setCreatedId(res.id);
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
