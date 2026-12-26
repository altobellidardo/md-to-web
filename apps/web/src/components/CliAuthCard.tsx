import { Terminal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api } from "@/lib/api";

export function CliAuthCard({
  code,
  isAuthenticated,
}: {
  code: string;
  isAuthenticated: boolean;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );

  const handleConfirm = async () => {
    setStatus("loading");
    try {
      const { error } = await api.api["cli-auth"].confirm.post({ code });
      if (error) {
        setStatus("error");
        toast.error("Code expired or invalid");
        return;
      }
      setStatus("done");
      toast.success("CLI authorized! You can close this tab.");
    } catch {
      setStatus("error");
      toast.error("Failed to authorize CLI");
    }
  };

  return (
    <Card className="sheet w-full max-w-md mx-auto text-center">
      <CardHeader className="items-center">
        <div className="size-11 rounded-lg bg-secondary border border-border flex items-center justify-center mb-2">
          <Terminal className="size-5 text-primary" aria-hidden="true" />
        </div>
        <CardTitle className="font-serif text-2xl font-medium">
          Authorize CLI
        </CardTitle>
        <CardDescription>
          Link your terminal session to your md to web account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="font-mono text-xs bg-background border border-input rounded-md py-2.5 px-3 break-all text-foreground">
          {code || "Missing code"}
        </div>

        {!isAuthenticated ? (
          <a
            href={`/auth/login?next=${encodeURIComponent(`/auth/cli?code=${code}`)}`}
          >
            <Button className="w-full h-11">Sign in first</Button>
          </a>
        ) : status === "done" ? (
          <p className="text-sm text-primary font-medium">
            Authorized. You can return to your terminal and close this tab.
          </p>
        ) : (
          <Button
            className="w-full h-11"
            disabled={!code || status === "loading"}
            onClick={handleConfirm}
          >
            {status === "loading" ? "Authorizing..." : "Approve CLI login"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
