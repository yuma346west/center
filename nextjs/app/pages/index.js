import Head from 'next/head'
import Link from 'next/link'
import { formatDate } from '../lib/client'
import { listPublishedNovels } from '../lib/db'

const SITE_NAME = process.env.SITE_NAME || '小説ライブラリ'

export const getServerSideProps = async () => ({
  props: { novels: listPublishedNovels(), siteName: SITE_NAME },
})

export default function Home({ novels, siteName }) {
  return (
    <div className="page reader-page">
      <Head>
        <title>{siteName}</title>
      </Head>
      <header className="site-head">
        <h1>{siteName}</h1>
      </header>
      <ul className="novel-list">
        {novels.map((novel) => (
          <li key={novel.id}>
            <Link href={`/novels/${novel.id}`} className="novel-card">
              <span className="novel-card-title">{novel.title}</span>
              {novel.synopsis && <span className="synopsis-preview">{novel.synopsis}</span>}
              <span className="muted small">
                全 {novel.episodeCount} 話 ・ 更新 {formatDate(novel.updatedAt)}
              </span>
            </Link>
          </li>
        ))}
        {!novels.length && <li className="empty">公開中の作品はまだありません。</li>}
      </ul>
      <footer className="site-foot">
        <Link href="/admin" className="muted small">
          管理
        </Link>
      </footer>
    </div>
  )
}
