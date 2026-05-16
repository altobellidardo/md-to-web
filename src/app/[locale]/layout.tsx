import type { Metadata } from 'next'
import { Outfit } from 'next/font/google'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from '@/hooks/use-auth'
import '../globals.css'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { auth } from '@/lib/auth'

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap'
})

export const metadata: Metadata = {
  title: 'md to web | Sophisticated Markdown Deployment Node',
  description:
    'Sophisticated markdown deployment node for premium late-night social experiences.',
  icons: {
    icon: [
      {
        url: '/favicon.svg',
        type: 'image/svg+xml'
      }
    ]
  }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export default async function RootLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  // Ensure that the incoming `locale` is valid
  if (!routing.locales.includes(locale as any)) {
    notFound()
  }

  // Enable static rendering
  setRequestLocale(locale)

  // Parallel fetch for messages and session
  const [messages, session] = await Promise.all([
    getMessages(),
    auth.api.getSession({
      headers: await headers()
    })
  ])

  return (
    <html lang={locale} className={`dark ${outfit.variable}`}>
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className="font-sans bg-background text-foreground antialiased min-h-screen">
        <NextIntlClientProvider messages={messages}>
          <AuthProvider initialUser={session?.user || null}>
            {children}
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: '#1c1b1b',
                  color: '#e5e2e1',
                  border: '1px solid rgba(255, 180, 167, 0.1)',
                  borderRadius: '1rem',
                  fontSize: '14px',
                  fontWeight: '600'
                }
              }}
            />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
