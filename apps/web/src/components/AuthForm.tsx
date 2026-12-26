import { KeyRound } from "lucide-react";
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
import { getPublicApiUrl } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export function AuthForm({
  mode,
  allowSignup = true,
}: {
  mode: "login" | "register";
  allowSignup?: boolean;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";

  const redirectNext = () => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("next") ?? "";
    // Only allow safe same-origin relative paths (block javascript:, //, /\ and external URLs).
    if (
      raw.startsWith("/") &&
      !raw.startsWith("//") &&
      !raw.startsWith("/\\")
    ) {
      try {
        const parsed = new URL(raw, window.location.origin);
        if (parsed.origin === window.location.origin) {
          window.location.href = `${parsed.pathname}${parsed.search}${parsed.hash}`;
          return;
        }
      } catch {
        // fall through to "/"
      }
    }
    window.location.href = "/";
  };

  const handlePasskeySignIn = async () => {
    setLoading(true);
    try {
      const { error } = await authClient.signIn.passkey();
      if (error) {
        toast.error(error.message || "Passkey sign-in failed");
        return;
      }
      toast.success("Welcome back!");
      redirectNext();
    } catch {
      toast.error("Passkey sign-in cancelled or unavailable");
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const initRes = await fetch(
        `${getPublicApiUrl()}/api/auth/passkey-signup-init`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name: name.trim(), email: email.trim() }),
        },
      );
      const initData = (await initRes.json().catch(() => ({}))) as {
        context?: string;
        error?: string;
      };
      if (!initRes.ok || !initData.context) {
        toast.error(initData.error || "Could not start registration");
        return;
      }

      const { error } = await authClient.passkey.addPasskey({
        name: "Primary passkey",
        context: initData.context,
        createSession: true,
      });

      if (error) {
        toast.error(error.message || "Passkey registration failed");
        return;
      }

      toast.success("Account created with passkey!");
      redirectNext();
    } catch {
      toast.error("Passkey registration cancelled or unavailable");
    } finally {
      setLoading(false);
    }
  };

  if (isLogin) {
    return (
      <Card className="sheet w-full max-w-md mx-auto animate-enter">
        <CardHeader className="space-y-1.5 text-center">
          <div className="mx-auto mb-2 size-11 rounded-lg bg-secondary border border-border flex items-center justify-center">
            <KeyRound className="size-5 text-primary" aria-hidden="true" />
          </div>
          <CardTitle className="font-serif text-3xl font-medium tracking-tight">
            Sign in
          </CardTitle>
          <CardDescription>
            Use your device passkey — Touch ID, Face ID, Windows Hello, or your
            password manager.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-4 border-t-0 bg-transparent pt-2">
          <Button
            type="button"
            className="w-full h-11"
            disabled={loading}
            onClick={handlePasskeySignIn}
          >
            <KeyRound className="size-4 mr-2" aria-hidden="true" />
            {loading ? "Waiting for passkey..." : "Sign in with passkey"}
          </Button>
          {allowSignup && (
            <p className="text-sm text-muted-foreground">
              New here?{" "}
              <a href="/auth/register" className="text-primary underline">
                Create an account
              </a>
            </p>
          )}
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="sheet w-full max-w-md mx-auto animate-enter">
      <CardHeader className="space-y-1.5">
        <CardTitle className="font-serif text-3xl font-medium tracking-tight">
          Create account
        </CardTitle>
        <CardDescription>
          No passwords to remember. Your passkey syncs across your devices.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handlePasskeyRegister}>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="auth-name"
              className="block text-sm font-medium text-foreground"
            >
              Name
            </label>
            <Input
              id="auth-name"
              name="name"
              required
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="h-11 bg-secondary"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor="auth-email"
              className="block text-sm font-medium text-foreground"
            >
              Email
            </label>
            <Input
              id="auth-email"
              name="email"
              required
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 bg-secondary"
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4 border-t-0 bg-transparent pt-2">
          <Button type="submit" className="w-full h-11" disabled={loading}>
            <KeyRound className="size-4 mr-2" aria-hidden="true" />
            {loading ? "Waiting for passkey..." : "Create account with passkey"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <a href="/auth/login" className="text-primary underline">
              Sign in
            </a>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
