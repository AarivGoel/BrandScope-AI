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

  // Step 1: send email + password. If correct, the server emails a one-time code
  // and responds with otpRequired: true instead of a token — no login happens yet.
  const login = async (email, password) => {
    const data = await api.auth.login({ email, password })
    return data
  }

  // Step 2: send the emailed code. Only on success do we actually get a token
  // and consider the user logged in.
  const verifyLoginOtp = async (email, code) => {
    const data = await api.auth.verifyOtp({ email, code })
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

  // Step 1: submit the form. The server emails a code instead of creating the
  // account right away.
  const register = async (companyName, email, password, customerSegment) => {
    const data = await api.auth.register({ companyName, email, password, customerSegment })
    return data
  }

  // Step 2: submit the emailed code. Only on success is the account actually
  // created and a token issued.
  const verifyRegisterOtp = async (email, code) => {
    const data = await api.auth.verifyRegisterOtp({ email, code })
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
    <AuthContext.Provider value={{ user, company, login, verifyLoginOtp, register, verifyRegisterOtp, logout, refreshCompany }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}