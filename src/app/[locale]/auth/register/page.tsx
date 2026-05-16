'use client'

import {
  ArrowRight,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
  Zap
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/hooks/use-auth'
import { Link } from '@/i18n/routing'
import { cn } from '@/lib/utils'

export default function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isPending, startTransition] = useTransition()
  const { push, refresh: routerRefresh } = useRouter()
  const { refresh } = useAuth()
  const t = useTranslations('Auth')

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault()

    startTransition(async () => {
      try {
        const res = await fetch('/api/auth/sign-up/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password })
        })

        if (res.ok) {
          toast.success('Identity initialized. Welcome to the network.')
          await refresh()
          push('/')
          routerRefresh()
        } else {
          const data = await res.json()
          toast.error(data.message || 'Registration sequence failed')
        }
      } catch (_err) {
        toast.error('Network synchronization error')
      }
    })
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden font-sans">
      <div className="absolute top-[-10%] left-[-10%] size-[600px] bg-secondary/10 rounded-full blur-[140px] pointer-events-none animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] size-[600px] bg-primary/5 rounded-full blur-[140px] pointer-events-none"></div>

      <div className="w-full max-w-[460px] relative z-10 group">
        <div className="absolute -inset-1 bg-gradient-to-br from-secondary/20 via-transparent to-primary/20 rounded-[3rem] blur-xl opacity-50 group-hover:opacity-100 transition duration-1000"></div>

        <Card className="relative w-full p-8 sm:p-12 border-white/5 bg-[#121111]/80 backdrop-blur-3xl rounded-[2.8rem] shadow-[0_30px_100px_rgba(0,0,0,0.6)] border-t-white/10">
          <div className="flex flex-col items-center gap-8 mb-12">
            <div className="relative">
              <div className="absolute -inset-4 bg-secondary/20 rounded-full blur-2xl animate-pulse"></div>
              <div className="relative size-20 bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] rounded-[2rem] flex items-center justify-center shadow-[0_15px_40px_rgba(224,111,93,0.3)] rotate-6 transition-transform hover:rotate-0 duration-500">
                <Zap className="size-10 text-[#611108] fill-[#611108]/20" />
              </div>
            </div>

            <div className="text-center space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground italic uppercase">
                {t('registerTitle')}
              </h1>
              <p className="text-[11px] font-bold text-muted-foreground/40 uppercase tracking-[0.4em] leading-relaxed">
                {t('registerSubtitle')}
              </p>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-2.5">
              <div className="flex justify-between items-center ml-1">
                <label
                  htmlFor="reg-name"
                  className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-[0.25em]"
                >
                  {t('nameLabel')}
                </label>
                <UserIcon className="size-3 text-muted-foreground/20" />
              </div>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-14 px-6 bg-white/5 rounded-2xl border border-white/10 focus:border-primary/40 focus:ring-1 focus:ring-primary/40 transition-all outline-none text-[13px] placeholder:text-muted-foreground/20"
                placeholder={t('namePlaceholder')}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between items-center ml-1">
                <label
                  htmlFor="reg-email"
                  className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-[0.25em]"
                >
                  {t('emailLabel')}
                </label>
                <Mail className="size-3 text-muted-foreground/20" />
              </div>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-14 px-6 bg-white/5 rounded-2xl border border-white/10 focus:border-primary/40 focus:ring-1 focus:ring-primary/40 transition-all outline-none text-[13px] placeholder:text-muted-foreground/20"
                placeholder={t('emailPlaceholder')}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between items-center ml-1">
                <label
                  htmlFor="reg-password"
                  className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-[0.25em]"
                >
                  {t('passwordLabel')}
                </label>
                <Lock className="size-3 text-muted-foreground/20" />
              </div>
              <input
                id="reg-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-14 px-6 bg-white/5 rounded-2xl border border-white/10 focus:border-primary/40 focus:ring-1 focus:ring-primary/40 transition-all outline-none text-[13px] placeholder:text-muted-foreground/20"
                placeholder={t('passwordPlaceholder')}
              />
            </div>

            <Button
              type="submit"
              disabled={isPending}
              className={cn(
                'w-full h-16 bg-gradient-to-b from-[#ffb4a7] to-[#e06f5d] text-[#611108] font-black rounded-[1.4rem] hover:shadow-[0_10px_30px_rgba(224,111,93,0.3)] transition-all uppercase tracking-[0.2em] text-[11px] border-t border-white/20 mt-4',
                isPending
                  ? 'opacity-80'
                  : 'hover:scale-[1.02] active:scale-[0.97]'
              )}
            >
              {isPending ? (
                <Loader2 className="size-6 animate-spin" />
              ) : (
                <>
                  {t('registerButton')}
                  <ArrowRight className="ml-3 size-4 stroke-[3px]" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-12 flex flex-col items-center gap-4">
            <div className="h-px w-12 bg-white/5"></div>
            <div className="text-[10px] text-muted-foreground/40 uppercase tracking-widest font-medium">
              {t('hasAccount')}{' '}
              <Link
                href="/auth/login"
                className="text-primary hover:text-[#ffc4ba] transition-colors font-bold ml-1 underline-offset-4 decoration-primary/30 underline"
              >
                {t('registerRedirect')}
              </Link>
            </div>
          </div>
        </Card>

        <div className="mt-8 flex items-center justify-center gap-2 text-muted-foreground/20">
          <ShieldCheck className="size-3" />
          <span className="text-[9px] uppercase tracking-[0.3em] font-bold">
            Secure Protocol 1.0
          </span>
        </div>
      </div>
    </main>
  )
}
