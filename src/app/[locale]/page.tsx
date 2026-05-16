import { headers } from 'next/headers'
import HomeClient from '@/components/home/home-client'
import { auth } from '@/lib/auth'

export default async function Home({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { locale } = await params
  const session = await auth.api.getSession({
    headers: await headers()
  })

  return <HomeClient initialUser={session?.user || null} />
}
