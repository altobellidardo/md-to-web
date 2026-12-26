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

export function AuthForm({
  mode,
  allowSignup = true,
}: {
  mode: "login" | "register";
  allowSignup?: boolean;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const isLogin = mode === "login";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = isLogin
        ? "/api/auth/sign-in/email"
        : "/api/auth/sign-up/email";
      const body = isLogin ? { email, password } : { name, email, password };

      const res = await fetch(`${getPublicApiUrl()}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          message?: string;
        };
        toast.error(err.message || "Authentication failed");
        return;
      }

      toast.success(isLogin ? "Welcome back!" : "Account created!");
      const params = new URLSearchParams(window.location.search);
      window.location.href = params.get("next") || "/";
    } catch {
      toast.error("Could not reach the API server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="sheet w-full max-w-md mx-auto">
      <CardHeader className="space-y-1.5">
        <CardTitle className="font-serif text-3xl font-medium tracking-tight">
          {isLogin ? "Sign in" : "Create account"}
        </CardTitle>
        <CardDescription>
          {isLogin
            ? "Sign in to publish and manage your Markdown pages."
            : "Start publishing Markdown from your browser or CLI."}
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          {!isLogin && (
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
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                className="h-11 bg-secondary"
              />
            </div>
          )}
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
          <div className="flex flex-col gap-2">
            <label
              htmlFor="auth-password"
              className="block text-sm font-medium text-foreground"
            >
              Password
            </label>
            <Input
              id="auth-password"
              name="password"
              required
              type="password"
              minLength={8}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 bg-secondary"
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3 border-t-0 bg-transparent pt-2">
          <Button type="submit" className="w-full h-11" disabled={loading}>
            {loading
              ? "Please wait..."
              : isLogin
                ? "Sign in"
                : "Create account"}
          </Button>
          {isLogin && allowSignup && (
            <p className="text-sm text-muted-foreground">
              New here?{" "}
              <a href="/auth/register" className="text-primary underline">
                Create an account
              </a>
            </p>
          )}
          {!isLogin && (
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <a href="/auth/login" className="text-primary underline">
                Sign in
              </a>
            </p>
          )}
        </CardFooter>
      </form>
    </Card>
  );
}
