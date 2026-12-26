import { LogOut, User as UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getPublicApiUrl } from "@/lib/api";

interface SessionUser {
  id: string;
  name: string;
  email: string;
}

export function NavBar({
  initialUser = null,
  allowSignup,
}: {
  initialUser?: SessionUser | null;
  allowSignup?: boolean;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [canSignup, setCanSignup] = useState(allowSignup ?? true);

  useEffect(() => {
    if (initialUser === null) {
      fetch(`${getPublicApiUrl()}/api/auth/get-session`, {
        credentials: "include",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => setUser(data?.user ?? null))
        .catch(() => setUser(null));
    }
    if (allowSignup === undefined) {
      fetch(`${getPublicApiUrl()}/api/status`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.allowSignup === "boolean") {
            setCanSignup(data.allowSignup);
          }
        })
        .catch(() => undefined);
    }
  }, [initialUser, allowSignup]);

  const handleLogout = async () => {
    try {
      await fetch(`${getPublicApiUrl()}/api/auth/sign-out`, {
        method: "POST",
        credentials: "include",
      });
      setUser(null);
      toast.success("Signed out");
      window.location.href = "/";
    } catch {
      toast.error("Failed to sign out");
    }
  };

  return (
    <header className="w-full border-b border-border">
      <nav
        aria-label="Primary navigation"
        className="flex w-full items-center justify-between gap-4 py-4"
      >
        <a
          href="/"
          className="inline-flex items-center gap-2.5 text-foreground hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-8 items-center justify-center rounded-md bg-secondary border border-input font-mono text-xs font-medium text-primary"
          >
            md
          </span>
          <span className="font-serif text-xl font-medium tracking-tight">
            md to web
          </span>
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          <a href="/cli">
            <Button
              variant="ghost"
              size="sm"
              className="h-10 px-3 text-muted-foreground hover:text-foreground"
            >
              CLI
            </Button>
          </a>
          {user ? (
            <>
              <a href="/dashboard">
                <Button variant="ghost" size="sm" className="h-10 px-3">
                  Dashboard
                </Button>
              </a>
              <a
                href="/user"
                aria-label={`Profile settings for ${user.name}`}
                className="inline-flex items-center gap-2 px-3 h-10 rounded-md bg-secondary border border-border text-sm text-muted-foreground hover:text-foreground hover:border-input transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <UserIcon
                  className="size-3.5 text-primary shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline max-w-[160px] truncate">
                  {user.name}
                </span>
              </a>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="h-10 px-3 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="size-4 sm:mr-1.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
                <span className="sr-only sm:hidden">Logout</span>
              </Button>
            </>
          ) : (
            <>
              <a href="/auth/login">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 px-3 text-muted-foreground hover:text-foreground"
                >
                  Sign in
                </Button>
              </a>
              {canSignup && (
                <a href="/auth/register">
                  <Button variant="outline" size="sm" className="h-10 px-3.5">
                    Create account
                  </Button>
                </a>
              )}
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
