import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export function UserProfileForm({
  initialUser,
}: {
  initialUser: { id: string; name: string; email: string };
}) {
  const [name, setName] = useState(initialUser.name);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Name cannot be empty");
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await api.api.me.patch({ name: trimmed });
      if (error || !data || !("name" in data)) {
        toast.error("Failed to update name");
        return;
      }
      setName(data.name);
      toast.success("Profile updated");
    } catch {
      toast.error("Could not reach the server");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="sheet max-w-md mx-auto w-full animate-enter">
      <CardHeader className="space-y-1.5">
        <CardTitle className="font-serif text-3xl font-medium tracking-tight">
          Profile
        </CardTitle>
        <CardDescription>
          Update the display name shown on your account.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="profile-email"
              className="block text-sm font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="profile-email"
              name="email"
              type="email"
              value={initialUser.email}
              disabled
              className="h-11 bg-background"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="profile-name"
              className="block text-sm font-medium text-foreground"
            >
              Name
            </label>
            <Input
              id="profile-name"
              name="name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="h-11 bg-secondary"
            />
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-3 border-t-0 bg-transparent pt-2">
          <Button
            type="submit"
            disabled={saving || name.trim() === initialUser.name}
            className="h-11 px-5"
          >
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
