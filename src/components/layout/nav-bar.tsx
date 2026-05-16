'use client'

import { Globe, LogOut, User as UserIcon, Zap } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { Link, useRouter } from '@/i18n/routing'

export function NavBar() {
  const { user, logout } = useAuth()
  const t = useTranslations('Common')
  const locale = useLocale()
  const { replace } = useRouter()

  const toggleLocale = () => {
    const nextLocale = locale === 'en' ? 'es' : 'en'
    const pathname = window.location.pathname.replace(/^\/(en|es)/, '') || '/'
    replace(pathname, { locale: nextLocale })
  }

  return (
    <nav className="flex w-full items-center justify-between py-2">
      <Link
        href="/"
        className="flex items-center gap-5 group transition-all duration-300"
      >
        <div className="relative">
          <div className="absolute -inset-2 bg-gradient-to-br from-primary/40 to-secondary/40 rounded-2xl blur-lg opacity-40 group-hover:opacity-60 transition duration-500"></div>
          <div className="relative size-12 bg-gradient-to-br from-[#ffb4a7] to-[#e06f5d] rounded-2xl flex items-center justify-center shadow-2xl rotate-3 group-hover:rotate-0 transition-transform duration-500">
            <Zap className="size-6 text-[#611108] fill-[#611108]/20" />
          </div>
        </div>
        <h1 className="text-xl font-semibold tracking-tighter text-foreground uppercase italic leading-none">
          md to web
        </h1>
      </Link>

      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleLocale}
          className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 hover:text-primary transition-colors"
        >
          <Globe className="size-3.5 mr-2" />
          {locale === 'en' ? 'ES' : 'EN'}
        </Button>

        {user ? (
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="hidden sm:block">
              <Button
                variant="ghost"
                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 hover:text-primary transition-colors"
              >
                {t('dashboard')}
              </Button>
            </Link>
            <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-surface-container-high rounded-xl border border-white/5">
              <UserIcon className="size-3.5 text-primary" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">
                {user.name}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/40 hover:text-primary hover:bg-transparent transition-colors group"
            >
              <LogOut className="size-4 mr-2 group-hover:-translate-x-1 transition-transform" />
              {t('logout')}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <Link href="/auth/login">
              <Button
                variant="ghost"
                className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60 hover:text-primary"
              >
                {t('login')}
              </Button>
            </Link>
            <Link href="/auth/register">
              <Button className="h-10 px-6 bg-surface-container-high text-primary hover:bg-surface-container-highest font-bold rounded-xl border border-white/5 uppercase tracking-widest text-[10px]">
                {t('register')}
              </Button>
            </Link>
          </div>
        )}
      </div>
    </nav>
  )
}
