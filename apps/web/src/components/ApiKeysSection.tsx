import { Check, Copy, KeyRound, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scope: string;
  expiresAt: string | Date | null;
  lastUsedAt: string | Date | null;
  createdAt: string | Date;
}

export function ApiKeysSection() {
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"write" | "read">("write");
  const [expiresIn, setExpiresIn] = useState<"never" | "30d" | "90d">("90d");
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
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
  }, []);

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
    <Card className="sheet max-w-2xl mx-auto mt-6 animate-enter-delayed">
      <CardHeader>
        <CardTitle className="font-serif text-2xl font-medium flex items-center gap-2">
          <KeyRound className="size-5 text-primary" aria-hidden="true" />
          API keys
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Generate revocable tokens for scripts, CI/CD, and AI agents using{" "}
          <code className="font-mono text-xs text-foreground">
            Authorization: Bearer
          </code>
          .
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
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
                className="h-9 px-3 shrink-0"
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
                placeholder="e.g. Claude Code / CI"
                maxLength={60}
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
                className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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

        <div className="space-y-2 border-t border-border pt-4">
          {loading ? (
            <p className="text-xs text-muted-foreground">Loading keys...</p>
          ) : keys.length === 0 ? (
            <p className="text-xs text-muted-foreground">No API keys yet.</p>
          ) : (
            keys.map((k) => {
              const isConfirming = confirmDeleteId === k.id;
              return (
                <div
                  key={k.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">
                        {k.name}
                      </span>
                      <span className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                        {k.scope}
                      </span>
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
                        className="h-8 px-2.5 text-xs"
                      >
                        Revoke
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 px-2.5 text-xs"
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
                      className="size-8 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
