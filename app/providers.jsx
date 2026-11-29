'use client'

import { useState, useEffect, createContext, useContext } from 'react'
import { api } from '@/lib/api'

const AuthContext = createContext(null)

export function Providers({ children }) {
  const [user, setUser] = useState(null)
  const [company, setCompany] = useState(null)
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('bs_token')
    const savedUser = localStorage.getItem('bs_user')
    if (token && savedUser) {
      try {
        const u = JSON.parse(savedUser)
        setUser(u)
        api.auth.me().then(data => {
          if (data.success) {
            setUser(data.user)
            setCompany(data.company)
            localStorage.setItem('bs_user', JSON.stringify(data.user))
          }
        }).catch(() => {})
      } catch {}
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const data = await api.auth.login({ email, password })
    if (data.success) {
      localStorage.setItem('bs_token', data.token)
      localStorage.setItem('bs_user', JSON.stringify(data.user))
      setUser(data.user)
      const meData = await api.auth.me().catch(() => null)
      if (meData?.success) {
        setCompany(meData.company)
        setUser(meData.user)
        localStorage.setItem('bs_user', JSON.stringify(meData.user))
      }
    }
    return data
  }

  const register = async (companyName, email, password, customerSegment) => {
    const data = await api.auth.register({ companyName, email, password, customerSegment })
    if (data.success) {
      localStorage.setItem('bs_token', data.token)
      localStorage.setItem('bs_user', JSON.stringify(data.user))
      setUser(data.user)
      const meData = await api.auth.me().catch(() => null)
      if (meData?.success) {
        setCompany(meData.company)
        setUser(meData.user)
        localStorage.setItem('bs_user', JSON.stringify(meData.user))
      }
    }
    return data
  }

  const logout = async () => {
  try {
    if (localStorage.getItem('bs_token')) {
      await api.auth.logout()
    }
  } catch (error) {
    console.error('Logout API error:', error)
  } finally {
    localStorage.removeItem('bs_token')
    localStorage.removeItem('bs_user')
    setUser(null)
    setCompany(null)
  }
}

  const refreshCompany = async () => {
    const data = await api.company.get().catch(() => null)
    if (data?.success) setCompany(data.company)
  }

  if (!mounted || loading) return null

  return (
    <AuthContext.Provider value={{ user, company, login, register, logout, refreshCompany }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
