import { NavBar } from "@/components/layout/nav-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import Link from "next/link";
import { ArrowLeft, Cpu } from "lucide-react";

interface InfoPageProps {
  title: string;
  description: string;
  content: string;
}

export function InfoPage({ title, description, content }: InfoPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center pt-4 px-6 pb-6 lg:pt-8 lg:px-12 lg:pb-12 relative overflow-hidden bg-background">
      {/* Background Decor */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[600px] bg-primary/5 blur-[120px] rounded-full pointer-events-none"></div>
      
      <div className="z-10 w-full max-w-4xl flex flex-col gap-12">
        <NavBar />

        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <Link 
            href="/" 
            className="group flex items-center gap-3 text-muted-foreground/40 hover:text-primary transition-all text-[10px] font-bold uppercase tracking-[0.2em]"
          >
            <div className="size-8 bg-white/5 rounded-lg flex items-center justify-center group-hover:bg-primary/5 border border-white/5 transition-colors">
              <ArrowLeft className="size-3.5" />
            </div>
            Return to Core
          </Link>

          <div className="space-y-4">
            <h2 className="text-4xl lg:text-5xl font-semibold tracking-tighter uppercase italic text-foreground">
              {title}
            </h2>
            <p className="text-muted-foreground/60 text-lg max-w-2xl leading-relaxed">
              {description}
            </p>
          </div>

          <div className="p-12 lg:p-16 rounded-[2.5rem] bg-card/40 border border-white/5 backdrop-blur-xl flex flex-col items-start gap-8 min-h-[30vh]">
            <div className="size-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Cpu className="size-6 text-primary/40" />
            </div>
            <div className="prose prose-invert prose-zinc max-w-none">
              <p className="text-muted-foreground/80 leading-relaxed whitespace-pre-line">
                {content}
              </p>
            </div>
          </div>
        </div>

        <SiteFooter />
      </div>
    </main>
  );
}
