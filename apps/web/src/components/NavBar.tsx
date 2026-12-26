import { LogOut, User as UserIcon, Zap } from "lucide-react";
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
  allowSignup = true,
}: {
  initialUser?: SessionUser | null;
  allowSignup?: boolean;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [canSignup, setCanSignup] = useState(allowSignup);

  useEffect(() => {
    if (!initialUser) {
      fetch(`${getPublicApiUrl()}/api/auth/get-session`, {
        credentials: "include",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => setUser(data?.user ?? null))
        .catch(() => setUser(null));
    }
    fetch(`${getPublicApiUrl()}/api/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.allowSignup === "boolean") {
          setCanSignup(data.allowSignup);
        }
      })
      .catch(() => undefined);
  }, [initialUser]);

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
    <nav className="flex w-full items-center justify-between py-4 border-b border-white/5">
      <a href="/" className="flex items-center gap-4 group">
        <div className="relative">
          <div className="absolute -inset-2 bg-gradient-to-br from-primary/40 to-secondary/40 rounded-2xl blur-lg opacity-40 group-hover:opacity-60 transition duration-500" />
          <div className="relative size-10 bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] rounded-xl flex items-center justify-center shadow-xl rotate-3 group-hover:rotate-0 transition-transform duration-500">
            <Zap className="size-5 text-[#611108] fill-[#611108]/20" />
          </div>
        </div>
        <span className="text-lg font-semibold tracking-tighter text-foreground uppercase italic">
          md to web
        </span>
      </a>

      <div className="flex items-center gap-3">
        {user ? (
          <>
            <a href="/dashboard">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary"
              >
                Dashboard
              </Button>
            </a>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg border border-white/10">
              <UserIcon className="size-3.5 text-primary" />
              <span className="text-xs font-medium text-muted-foreground">
                {user.name}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary"
            >
              <LogOut className="size-4 mr-1.5" />
              Logout
            </Button>
          </>
        ) : (
          <>
            <a href="/auth/login">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary"
              >
                Login
              </Button>
            </a>
            {canSignup && (
              <a href="/auth/register">
                <Button
                  size="sm"
                  className="text-xs font-bold uppercase tracking-widest rounded-lg"
                >
                  Register
                </Button>
              </a>
            )}
          </>
        )}
      </div>
    </nav>
  );
}
