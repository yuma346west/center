import Head from 'next/head'
import { useState } from 'react'
import { isAdmin, isDevDefaultPassword } from '../../lib/auth'
import { api } from '../../lib/client'

export async function getServerSideProps({ req }) {
  if (isAdmin(req)) return { redirect: { destination: '/admin', permanent: false } }
  return { props: { devHint: isDevDefaultPassword() } }
}

export default function Login({ devHint }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('POST', '/api/auth/login', { password })
      window.location.href = '/admin'
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <div className="app-screen login">
      <Head>
        <title>ログイン</title>
        <meta name="robots" content="noindex" />
      </Head>
      <form className="login-form" onSubmit={submit}>
        <h1>管理者ログイン</h1>
        <div className="field">
          <label htmlFor="password">パスワード</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="error">{error}</p>}
        {devHint && <p className="muted small">開発モードの初期パスワードは admin です（ADMIN_PASSWORD で変更）。</p>}
        <button className="btn btn-primary" disabled={busy || !password}>
          ログイン
        </button>
      </form>
    </div>
  )
}
