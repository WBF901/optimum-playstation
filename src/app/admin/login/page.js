'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function LoginAdmin() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const isLoggedIn = localStorage.getItem('admin_logged_in') === 'true'
    if (isLoggedIn) {
      router.replace('/admin/dashboard')
      return
    }
    setCheckingSession(false)
  }, [router])

  const handleLogin = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    const cleanUsername = username.trim()
    if (!cleanUsername || !password) {
      setErrorMsg('Username dan password wajib diisi.')
      return
    }

    setLoading(true)

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUsername,
          password
        })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Username atau password salah.')
      }

      const user = data.user || {}
      localStorage.setItem('admin_logged_in', 'true')
      localStorage.setItem('admin_username', user.username || cleanUsername)
      localStorage.setItem('admin_fullname', user.full_name || user.username || cleanUsername)
      localStorage.setItem('admin_role', user.role || 'admin')

      router.push('/admin/dashboard')
    } catch (error) {
      setErrorMsg(error.message || 'Terjadi kesalahan saat login.')
    } finally {
      setLoading(false)
    }
  }

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <span className="text-xs font-medium tracking-wider text-zinc-400">
          Memeriksa sesi...
        </span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-7">
          <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-yellow-500 mb-2">
            <span className="w-2 h-2 rounded-full bg-yellow-500" />
            Optimum PlayStation
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Admin Login
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Masuk untuk mengelola meja, sesi, dan reservasi.
          </p>
        </div>

        <div className="bg-zinc-900/80 border border-zinc-800/90 rounded-2xl p-6 shadow-xl">
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-rose-500/10 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Username
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                autoFocus
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                placeholder="admin"
                className="w-full bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-yellow-500 transition-colors disabled:opacity-60"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  className="text-xs text-zinc-400 hover:text-yellow-400 transition-colors cursor-pointer"
                >
                  {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                placeholder="••••••••"
                className="w-full bg-zinc-950/90 border border-zinc-800 text-sm text-white placeholder:text-zinc-600 px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-yellow-500 transition-colors disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-yellow-500 hover:bg-yellow-400 active:bg-yellow-500 text-zinc-950 font-semibold text-sm py-2.5 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </form>
        </div>

        <div className="mt-5 flex items-center justify-between text-xs text-zinc-500 px-1">
          <span>Akun internal rental</span>
          <Link
            href="/"
            className="text-zinc-400 hover:text-white transition-colors"
          >
            ← Beranda
          </Link>
        </div>
      </div>
    </div>
  )
}