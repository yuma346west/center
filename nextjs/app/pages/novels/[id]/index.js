import Head from 'next/head'
import Link from 'next/link'
import { formatDate } from '../../../lib/client'
import { getPublishedNovel } from '../../../lib/db'

export const getServerSideProps = async ({ params }) => {
  const novel = getPublishedNovel(params.id)
  if (!novel) return { notFound: true }
  return { props: { novel } }
}

export default function NovelToc({ novel }) {
  return (
    <div className="page reader-page">
      <Head>
        <title>{novel.title}</title>
        {novel.synopsis && <meta name="description" content={novel.synopsis.slice(0, 120)} />}
      </Head>
      <nav>
        <Link href="/" className="back">
          ← 作品一覧
        </Link>
      </nav>
      <h1 className="novel-title">{novel.title}</h1>
      {novel.synopsis && <p className="synopsis">{novel.synopsis}</p>}
      <h2 className="toc-title">目次</h2>
      <ol className="toc">
        {novel.episodes.map((episode) => (
          <li key={episode.id}>
            <Link href={`/novels/${novel.id}/${episode.id}`}>
              <span>{episode.title}</span>
              <span className="muted small">{formatDate(episode.publishedAt)}</span>
            </Link>
          </li>
        ))}
        {!novel.episodes.length && <li className="empty">公開中の話はまだありません。</li>}
      </ol>
    </div>
  )
}
