import Link from "next/link";
import { Zap } from "lucide-react";

export function NavBar() {
  return (
    <nav className="flex items-center py-2">
      <Link href="/" className="flex items-center gap-5 group transition-all duration-300">
        <div className="relative">
          <div className="absolute -inset-2 bg-gradient-to-br from-primary/40 to-secondary/40 rounded-2xl blur-lg opacity-40 group-hover:opacity-60 transition duration-500"></div>
          <div className="relative size-12 bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] rounded-2xl flex items-center justify-center shadow-2xl rotate-3 group-hover:rotate-0 transition-transform duration-500">
             <Zap className="size-6 text-[#611108] fill-[#611108]/20" />
          </div>
        </div>
        <h1 className="text-xl font-semibold tracking-tighter text-foreground uppercase italic leading-none">md to web</h1>
      </Link>
    </nav>
  );
}
