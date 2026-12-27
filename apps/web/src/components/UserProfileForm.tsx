import { Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export interface PasskeyItem {
  id: string;
  name?: string | null;
  createdAt?: string | Date | null;
}

export function UserProfileForm({
  initialUser,
  initialPasskeys,
}: {
  initialUser: { id: string; name: string; email: string };
  initialPasskeys?: PasskeyItem[];
}) {
  const [name, setName] = useState(initialUser.name);
  const [savedName, setSavedName] = useState(initialUser.name);
  const [saving, setSaving] = useState(false);

  const [passkeys, setPasskeys] = useState<PasskeyItem[]>(
    initialPasskeys ?? [],
  );
  const [loadingPasskeys, setLoadingPasskeys] = useState(
    initialPasskeys === undefined,
  );
  const [passkeyName, setPasskeyName] = useState("");
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPasskeys = useCallback(async () => {
    try {
      const { data } = await authClient.passkey.listUserPasskeys();
      if (Array.isArray(data)) {
        setPasskeys(data as PasskeyItem[]);
      }
    } catch {
      // ignore initial load failure
    } finally {
      setLoadingPasskeys(false);
    }
  }, []);

  useEffect(() => {
    if (initialPasskeys === undefined) {
      loadPasskeys();
    }
  }, [initialPasskeys, loadPasskeys]);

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
      setSavedName(data.name);
      toast.success("Profile updated");
    } catch {
      toast.error("Could not reach the server");
    } finally {
      setSaving(false);
    }
  };

  const handleAddPasskey = async () => {
    setAddingPasskey(true);
    try {
      const { error } = await authClient.passkey.addPasskey({
        name: passkeyName.trim() || `Device ${passkeys.length + 1}`,
      });
      if (error) {
        toast.error(error.message || "Could not add passkey");
        return;
      }
      setPasskeyName("");
      toast.success("Passkey added");
      await loadPasskeys();
    } catch {
      toast.error("Passkey registration cancelled");
    } finally {
      setAddingPasskey(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    if (passkeys.length <= 1) {
      toast.error("Add another passkey before removing your last one");
      return;
    }
    setDeletingId(id);
    try {
      const { error } = await authClient.passkey.deletePasskey({ id });
      if (error) {
        toast.error(error.message || "Failed to remove passkey");
        return;
      }
      setPasskeys((prev) => prev.filter((k) => k.id !== id));
      toast.success("Passkey removed");
    } catch {
      toast.error("Failed to remove passkey");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-10">
      <section aria-labelledby="profile-heading" className="space-y-5">
        <h2
          id="profile-heading"
          className="font-serif text-2xl font-medium tracking-tight"
        >
          Profile
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-email"
                className="block text-xs font-medium text-muted-foreground"
              >
                Email
              </label>
              <Input
                id="profile-email"
                name="email"
                type="email"
                value={initialUser.email}
                disabled
                className="h-10 bg-background"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium text-muted-foreground"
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
                className="h-10 bg-secondary"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={saving || name.trim() === savedName}
            className="h-10 px-5"
          >
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </section>

      <section
        aria-labelledby="passkeys-heading"
        className="space-y-4 border-t border-border pt-8"
      >
        <div className="space-y-1">
          <h2
            id="passkeys-heading"
            className="font-serif text-2xl font-medium tracking-tight"
          >
            Passkeys
          </h2>
          <p className="text-sm text-muted-foreground">
            Add a backup device so you do not lose access.
          </p>
        </div>

        {loadingPasskeys ? (
          <Skeleton className="h-14 w-full" />
        ) : passkeys.length > 0 ? (
          <ul className="divide-y divide-border rounded-lg border border-border bg-background/40">
            {passkeys.map((pk) => (
              <li
                key={pk.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {pk.name || "Passkey"}
                  </p>
                  {pk.createdAt && (
                    <p className="text-xs text-muted-foreground font-mono tabular-nums">
                      {new Date(pk.createdAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={deletingId === pk.id || passkeys.length <= 1}
                  aria-label={`Remove ${pk.name || "passkey"}`}
                  onClick={() => handleDeletePasskey(pk.id)}
                  className="size-10 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No passkeys registered.
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            id="new-passkey-name"
            aria-label="New passkey label"
            placeholder="e.g. Laptop, Phone, Bitwarden"
            value={passkeyName}
            onChange={(e) => setPasskeyName(e.target.value)}
            className="h-10 bg-secondary flex-1"
          />
          <Button
            type="button"
            variant="secondary"
            disabled={addingPasskey}
            onClick={handleAddPasskey}
            className="h-10 px-4 shrink-0"
          >
            <Plus className="size-4 mr-1.5" aria-hidden="true" />
            {addingPasskey ? "Adding..." : "Add passkey"}
          </Button>
        </div>
      </section>
    </div>
  );
}
