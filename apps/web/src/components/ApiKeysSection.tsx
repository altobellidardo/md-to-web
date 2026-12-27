import { Check, Copy, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scope: string;
  expiresAt: string | Date | null;
  lastUsedAt: string | Date | null;
  createdAt: string | Date;
}

export function ApiKeysSection({
  initialKeys,
}: {
  initialKeys?: ApiKeyItem[];
}) {
  const [keys, setKeys] = useState<ApiKeyItem[]>(initialKeys ?? []);
  const [loading, setLoading] = useState(initialKeys === undefined);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"write" | "read">("write");
  const [expiresIn, setExpiresIn] = useState<"never" | "30d" | "90d">("90d");
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (initialKeys !== undefined) return;
    let active = true;
    api.api["api-keys"]
      .get()
      .then(({ data }) => {
        if (!active) return;
        if (Array.isArray(data)) {
          setKeys(data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialKeys]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Enter a name for the API key");
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await api.api["api-keys"].post({
        name: trimmed,
        scope,
        expiresIn,
      });
      if (error || !data || !("key" in data)) {
        toast.error("Failed to create API key");
        return;
      }
      setNewKey(data.key);
      setKeys((prev) => [
        {
          id: data.id,
          name: data.name,
          keyPrefix: data.keyPrefix,
          scope: data.scope,
          expiresAt: data.expiresAt,
          lastUsedAt: data.lastUsedAt,
          createdAt: data.createdAt,
        },
        ...prev,
      ]);
      setName("");
      toast.success("API key created");
    } catch {
      toast.error("Unexpected error while creating API key");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      const { error } = await api.api["api-keys"]({ id }).delete();
      if (error) {
        toast.error("Failed to revoke API key");
        return;
      }
      setKeys((prev) => prev.filter((k) => k.id !== id));
      setConfirmDeleteId(null);
      toast.success("API key revoked");
    } catch {
      toast.error("Unexpected error while revoking API key");
    }
  };

  const handleCopy = async () => {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically");
    }
  };

  return (
    <section
      aria-labelledby="api-keys-heading"
      className="space-y-5 border-t border-border pt-8"
    >
      <div className="space-y-1">
        <h2
          id="api-keys-heading"
          className="font-serif text-2xl font-medium tracking-tight"
        >
          API keys
        </h2>
        <p className="text-sm text-muted-foreground">
          Bearer tokens for CLI, CI/CD, and scripts.
        </p>
      </div>

      {newKey && (
        <div className="rounded-lg border border-primary/40 bg-background p-4 space-y-2 animate-fade">
          <p className="text-xs font-medium text-primary">
            Copy this key now — it will not be shown again.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded bg-surface-raised px-3 py-2 font-mono text-xs text-foreground">
              {newKey}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopy}
              className="h-10 px-3 shrink-0"
            >
              {copied ? (
                <Check className="size-4 mr-1" aria-hidden="true" />
              ) : (
                <Copy className="size-4 mr-1" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={handleCreate} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div className="space-y-1.5">
            <label
              htmlFor="api-key-name"
              className="block text-xs font-medium text-muted-foreground"
            >
              Name
            </label>
            <Input
              id="api-key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CI / Agent"
              maxLength={60}
              className="h-10 bg-secondary"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="api-key-scope"
              className="block text-xs font-medium text-muted-foreground"
            >
              Scope
            </label>
            <select
              id="api-key-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as "write" | "read")}
              className="h-10 rounded-md border border-border bg-secondary px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="write">Read &amp; write</option>
              <option value="read">Read only</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="api-key-expiry"
              className="block text-xs font-medium text-muted-foreground"
            >
              Expires
            </label>
            <select
              id="api-key-expiry"
              value={expiresIn}
              onChange={(e) =>
                setExpiresIn(e.target.value as "never" | "30d" | "90d")
              }
              className="h-10 rounded-md border border-border bg-secondary px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <option value="30d">30 days</option>
              <option value="90d">90 days</option>
              <option value="never">Never</option>
            </select>
          </div>
        </div>

        <Button type="submit" disabled={creating} className="h-10 px-4">
          <Plus className="size-4 mr-1.5" aria-hidden="true" />
          {creating ? "Creating..." : "Create API key"}
        </Button>
      </form>

      <div className="space-y-2 pt-2">
        {loading ? (
          <Skeleton className="h-14 w-full" />
        ) : keys.length === 0 ? (
          <p className="text-xs text-muted-foreground">No API keys yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-background/40">
            {keys.map((k) => {
              const isConfirming = confirmDeleteId === k.id;
              return (
                <li
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">
                        {k.name}
                      </span>
                      {k.scope === "read" && (
                        <span className="rounded bg-surface-raised border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                          Read-only
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {k.keyPrefix}…
                      {k.expiresAt
                        ? ` · exp ${new Date(k.expiresAt).toLocaleDateString()}`
                        : " · never expires"}
                      {k.lastUsedAt
                        ? ` · used ${new Date(k.lastUsedAt).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => handleRevoke(k.id)}
                        className="h-10 px-3 text-xs"
                      >
                        Revoke
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-10 px-3 text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Revoke ${k.name}`}
                      onClick={() => setConfirmDeleteId(k.id)}
                      className="size-10 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
