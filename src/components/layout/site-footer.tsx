import { Shield, User, Zap } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className="w-full relative mt-32 pb-16 px-6 overflow-hidden">
      {/* Decorative background element */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>

      <div className="max-w-6xl mx-auto pt-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] flex items-center justify-center shadow-lg shadow-[#ffb4a7]/20">
                <Zap className="size-5 text-[#611108]" />
              </div>
              <span className="text-lg font-semibold tracking-tighter uppercase italic">
                md to web
              </span>
            </div>

            <p className="text-muted-foreground/60 text-sm max-w-sm leading-relaxed">
              Sophisticated markdown deployment node for premium late-night
              social experiences.
            </p>
          </div>

          <div className="flex flex-col gap-4 mb-1">
            <div className="flex items-center gap-3 group">
              <User className="size-4 text-primary" />
              <a
                href="https://github.com/altobellidardo"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground/60 text-sm"
              >
                Made with passion by{' '}
                <span className="group-hover:text-primary transition-colors duration-300 uppercase">
                  Altobellidardo
                </span>
              </a>
            </div>

            <div className="flex items-center gap-3">
              <div className="size-4 flex items-center justify-center">
                <div className="size-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary/60">
                Uplink Operational
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function ContentVerified() {
  return (
    <div className="mt-32 px-6 flex justify-center">
      <div className="group relative py-3 px-6 rounded-full border border-white/5 bg-white/5 backdrop-blur-sm flex items-center gap-4 overflow-hidden transition-all hover:border-primary/20 hover:bg-primary/5">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000"></div>
        <Shield className="size-3.5 text-primary/50" />
        <span className="text-[9px] font-semibold uppercase tracking-[0.3em] text-muted-foreground/40 group-hover:text-primary/60 transition-colors">
          Encrypted Narrative Verification Active
        </span>
        <div className="w-px h-3 bg-white/10"></div>
        <span className="text-[9px] font-mono text-muted-foreground/20 italic">
          0x7F4A…B92
        </span>
      </div>
    </div>
  )
}
