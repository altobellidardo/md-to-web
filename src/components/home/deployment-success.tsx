'use client'

import { CheckCircle2, Copy, ExternalLink } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Link } from '@/i18n/routing'

interface DeploymentSuccessProps {
  createdId: string
  onReset: () => void
}

export function DeploymentSuccess({
  createdId,
  onReset
}: DeploymentSuccessProps) {
  const t = useTranslations('Deployment')

  const copyToClipboard = () => {
    const url = `${window.location.origin}/post/${createdId}`
    navigator.clipboard.writeText(url)
    toast.success('Link copied to clipboard')
  }

  return (
    <Card className="w-full max-w-md bg-card/40 border-white/5 backdrop-blur-2xl rounded-[2rem] animate-in fade-in zoom-in duration-700 shadow-2xl">
      <CardHeader className="flex flex-col items-center text-center pb-2">
        <div className="size-20 bg-gradient-to-tr from-primary to-primary-container rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-primary/20 rotate-6 animate-float">
          <CheckCircle2 className="size-10 text-on-primary" />
        </div>
        <CardTitle className="text-3xl font-semibold tracking-tight text-foreground">
          {t('successTitle')}
        </CardTitle>
        <CardDescription className="text-muted-foreground mt-2 text-balance">
          {t('successSubtitle')}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-6">
        <div className="w-full p-4 bg-background/80 rounded-2xl border border-white/5 flex items-center justify-between group overflow-hidden">
          <span className="text-xs font-mono text-muted-foreground truncate mr-4 italic">
            {typeof window !== 'undefined'
              ? window.location.origin
                  .replace('http://', '')
                  .replace('https://', '')
              : ''}
            /post/{createdId}
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={copyToClipboard}
            className="size-9 bg-surface-container-high hover:bg-surface-container-highest rounded-xl transition-all text-primary active:scale-90"
            title={t('copyUrl')}
          >
            <Copy className="size-4" />
          </Button>
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-4 pt-4">
        <Button
          asChild
          className="w-full h-14 bg-gradient-to-b from-primary to-[#a03f30] text-on-primary hover:opacity-90 font-bold rounded-2xl transition-all duration-300 shadow-lg shadow-primary/10"
        >
          <Link href={`/post/${createdId}`}>
            {t('liveUrl')} <ExternalLink className="ml-2 size-5" />
          </Link>
        </Button>
        <Button
          variant="link"
          onClick={onReset}
          className="text-muted-foreground hover:text-primary transition-colors text-xs uppercase tracking-widest font-bold"
        >
          {t('newDeployment')}
        </Button>
      </CardFooter>
    </Card>
  )
}
