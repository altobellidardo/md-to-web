'use client'

import { useRouter } from 'next/navigation'
import type React from 'react'
import { createContext, use, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

interface User {
  id: string
  name: string
  email: string
  image?: string | null
}

interface AuthContextType {
  user: User | null
  loading: boolean
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({
  children,
  initialUser = null
}: {
  children: React.ReactNode
  initialUser?: User | null
}) {
  const [user, setUser] = useState<User | null>(initialUser)
  const [loading, setLoading] = useState(initialUser === null)
  const { push, refresh: routerRefresh } = useRouter()

  const refresh = async () => {
    try {
      const res = await fetch('/api/auth/get-session')
      if (res.ok) {
        const data = await res.json()
        setUser(data?.user || null)
      } else {
        setUser(null)
      }
    } catch (_err) {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Only fetch if we don't have an initial user or if we need to sync
    if (!initialUser) {
      refresh()
    } else {
      setLoading(false)
    }
  }, [initialUser, refresh])

  const logout = async () => {
    try {
      await fetch('/api/auth/sign-out', { method: 'POST' })
      setUser(null)
      toast.success('Signed out successfully')
      push('/')
      routerRefresh()
    } catch (_err) {
      toast.error('Failed to sign out')
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = use(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
