import { Calendar, ExternalLink, Layers, Plus, Search } from 'lucide-react'
import { headers } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import ReactMarkdown from 'react-markdown'
import { DeletePostButton } from '@/components/dashboard/delete-post-button'
import { NavBar } from '@/components/layout/nav-bar'
import { SiteFooter } from '@/components/layout/site-footer'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Link, redirect } from '@/i18n/routing'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

export default async function DashboardPage({
  params
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  const requestHeaders = await headers()
  const [t, session] = await Promise.all([
    getTranslations('Dashboard'),
    auth.api.getSession({ headers: requestHeaders })
  ])

  if (!session) {
    redirect({ href: '/auth/login', locale })
    return null
  }

  const posts = await prisma.post.findMany({
    where: {
      userId: session.user.id
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  return (
    <main className="flex min-h-screen flex-col items-center pt-4 px-6 pb-6 lg:pt-8 lg:px-12 lg:pb-12 relative overflow-hidden bg-background">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 size-[500px] bg-primary/5 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 size-[500px] bg-secondary/5 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="z-10 w-full max-w-6xl flex flex-col gap-10">
        <header className="flex flex-col gap-8">
          <NavBar />

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mt-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-primary/60 mb-2">
                <Layers className="size-4" />
                <span className="text-[10px] font-bold uppercase tracking-[0.3em]">
                  {t('subtitle')}
                </span>
              </div>
              <h1 className="text-4xl font-semibold tracking-tighter text-foreground italic uppercase">
                {t('title')}
              </h1>
              <p className="text-muted-foreground/40 text-xs font-mono uppercase tracking-widest mt-2">
                {t('totalNodes', { count: posts.length })}
              </p>
            </div>

            <Link href="/">
              <Button className="h-12 px-8 bg-white/5 border border-white/10 text-foreground hover:bg-white/10 hover:scale-105 active:scale-95 transition-all rounded-xl font-bold uppercase tracking-widest text-[10px]">
                <Plus className="size-4 mr-2 text-primary" />{' '}
                {locale === 'es'
                  ? 'Inicializar Nuevo Nodo'
                  : 'Initialize New Node'}
              </Button>
            </Link>
          </div>
        </header>

        <section className="flex-1 min-h-[50vh] mt-4">
          {posts.length === 0 ? (
            <Card className="p-16 border-dashed border-white/5 bg-transparent rounded-[3rem] text-center flex flex-col items-center gap-6">
              <div className="size-20 bg-white/5 rounded-3xl flex items-center justify-center border border-white/5 opacity-40">
                <Search className="size-8 text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-muted-foreground/60 italic uppercase tracking-tight">
                  {t('noNodesTitle')}
                </h3>
                <p className="text-xs text-muted-foreground/30 max-w-xs mx-auto leading-relaxed">
                  {t('noNodesDescription')}
                </p>
              </div>
              <Link href="/">
                <Button
                  variant="link"
                  className="text-primary text-[10px] font-bold uppercase tracking-widest hover:no-underline hover:text-white transition-colors"
                >
                  {locale === 'es' ? 'Volver al Enlace' : 'Return to Uplink'}
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  deleteNodeLabel={t('deleteNode')}
                  viewNodeLabel={t('viewNode')}
                />
              ))}
            </div>
          )}
        </section>

        <SiteFooter />
      </div>
    </main>
  )
}

function PostCard({
  post,
  deleteNodeLabel,
  viewNodeLabel
}: {
  post: any
  deleteNodeLabel: string
  viewNodeLabel: string
}) {
  const date = new Date(post.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })

  return (
    <Card className="group relative bg-[#121111]/40 border-white/5 backdrop-blur-xl rounded-[2rem] overflow-hidden flex flex-col h-[320px] transition-all duration-500 hover:scale-[1.02] hover:bg-[#121111]/60 hover:shadow-[0_20px_50px_rgba(0,0,0,0.4)] border-t-white/10">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>

      <div className="p-6 sm:p-8 flex flex-col h-full">
        <div className="flex justify-between items-start mb-6">
          <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground/30 uppercase tracking-[0.2em]">
            <Calendar className="size-3" />
            {date}
          </div>
          <div className="text-[10px] font-mono text-muted-foreground/20 group-hover:text-primary/30 transition-colors uppercase">
            ID: {post.id.slice(-6)}
          </div>
        </div>

        <div className="flex-1 overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#121111] z-10"></div>
          <div className="prose prose-invert prose-xs opacity-50 group-hover:opacity-80 transition-opacity duration-500 pointer-events-none line-clamp-6">
            <ReactMarkdown>{post.content}</ReactMarkdown>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 pt-6 border-t border-white/5 relative z-20">
          <Link href={`/post/${post.id}`} className="flex-1">
            <Button
              variant="ghost"
              className="w-full h-11 bg-white/5 border border-white/5 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:text-primary hover:bg-white/10 transition-all"
            >
              {viewNodeLabel} <ExternalLink className="ml-2 size-3" />
            </Button>
          </Link>
          <DeletePostButton postId={post.id} title={deleteNodeLabel} />
        </div>
      </div>
    </Card>
  )
}
