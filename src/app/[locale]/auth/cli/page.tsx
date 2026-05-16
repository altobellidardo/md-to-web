'use client'

import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Terminal
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { use, useState, useTransition } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/hooks/use-auth'
import { redirect } from '@/i18n/routing'

export default function CLIAuthPage({
  params: paramsPromise,
  searchParams: searchParamsPromise
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ code?: string }>
}) {
  const { code } = use(searchParamsPromise)
  const { user, loading: authLoading } = useAuth()
  const t = useTranslations('CLIAuth')
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [isPending, startTransition] = useTransition()

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="size-10 text-primary/40 animate-spin" />
      </div>
    )
  }

  if (!user) {
    redirect({ href: '/auth/login', locale: (use(paramsPromise)).locale })
    return null
  }

  if (!code) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-background">
        <Card className="p-10 border-white/5 bg-card/60 backdrop-blur-2xl rounded-[2.5rem] text-center">
          <p className="text-destructive font-bold">{t('invalidCode')}</p>
        </Card>
      </main>
    )
  }

  const handleAuthorize = () => {
    startTransition(async () => {
      try {
        const res = await fetch('/api/cli-auth/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code })
        })

        if (res.ok) {
          setIsAuthorized(true)
          toast.success(t('successTitle'))
        } else {
          toast.error(t('invalidCode'))
        }
      } catch (_err) {
        toast.error('Connection failure')
      }
    })
  }

  if (isAuthorized) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[500px] bg-primary/10 rounded-full blur-[120px] pointer-events-none"></div>
        <Card className="w-full max-w-md p-10 border-white/5 bg-card/60 backdrop-blur-2xl rounded-[2.5rem] text-center shadow-2xl relative z-10 animate-in fade-in zoom-in duration-500">
          <div className="size-20 bg-gradient-to-tr from-primary to-[#e06f5d] rounded-3xl flex items-center justify-center mb-8 mx-auto shadow-xl shadow-primary/20">
            <CheckCircle2 className="size-10 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground mb-4 italic uppercase">
            {t('successTitle')}
          </h1>
          <p className="text-muted-foreground/60 leading-relaxed text-sm">
            {t('successSubtitle')}
          </p>
        </Card>
      </main>
    )
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden font-sans">
      <div className="absolute top-[-10%] right-[-10%] size-[600px] bg-primary/10 rounded-full blur-[140px] pointer-events-none"></div>

      <div className="w-full max-w-[480px] relative z-10 group">
        <div className="absolute -inset-1 bg-gradient-to-br from-primary/20 via-transparent to-secondary/20 rounded-[3rem] blur-xl opacity-50"></div>

        <Card className="relative w-full p-8 sm:p-12 border-white/5 bg-[#121111]/80 backdrop-blur-3xl rounded-[2.8rem] shadow-[0_30px_100px_rgba(0,0,0,0.6)] border-t-white/10">
          <div className="flex flex-col items-center gap-8 mb-10 text-center">
            <div className="relative">
              <div className="absolute -inset-4 bg-primary/20 rounded-full blur-2xl animate-pulse"></div>
              <div className="relative size-20 bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] rounded-[2rem] flex items-center justify-center shadow-2xl rotate-6">
                <Terminal className="size-10 text-[#611108]" />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground italic uppercase">
                {t('title')}
              </h1>
              <p className="text-[11px] font-bold text-muted-foreground/40 uppercase tracking-[0.2em] leading-relaxed">
                {t('subtitle')}
              </p>
            </div>
          </div>

          <div className="space-y-8">
            <div className="p-6 bg-white/5 rounded-2xl border border-white/10 text-center space-y-2">
              <label className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-[0.25em]">
                {t('codeLabel')}
              </label>
              <div className="text-2xl font-mono text-primary font-bold tracking-[0.3em]">
                {code}
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 bg-amber-500/5 rounded-xl border border-amber-500/10">
              <ShieldCheck className="size-5 text-amber-500/50 shrink-0" />
              <p className="text-[10px] text-amber-500/50 font-bold uppercase tracking-widest leading-normal">
                {t('warning')}
              </p>
            </div>

            <Button
              onClick={handleAuthorize}
              disabled={isPending}
              className="w-full h-16 bg-gradient-to-b from-[#ffb4a7] to-[#e06f5d] text-[#611108] font-black rounded-[1.4rem] hover:scale-[1.02] active:scale-[0.97] transition-all uppercase tracking-[0.2em] text-[11px] border-t border-white/20"
            >
              {isPending ? (
                <Loader2 className="size-6 animate-spin" />
              ) : (
                <>
                  {t('authorizeButton')}
                  <ArrowRight className="ml-3 size-4 stroke-[3px]" />
                </>
              )}
            </Button>
          </div>
        </Card>
      </div>
    </main>
  )
}
