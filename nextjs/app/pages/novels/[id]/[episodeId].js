import Head from 'next/head'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { getPublishedEpisode } from '../../../lib/db'

export const getServerSideProps = async ({ params }) => {
  const data = getPublishedEpisode(params.id, params.episodeId)
  if (!data) return { notFound: true }
  return { props: data }
}

export default function Reader({ novel, episode, prev, next }) {
  const [vertical, setVertical] = useState(false)

  useEffect(() => {
    setVertical(localStorage.getItem('reader-vertical') === '1')
  }, [])

  const toggle = () => {
    setVertical((v) => {
      localStorage.setItem('reader-vertical', v ? '0' : '1')
      return !v
    })
  }

  const pager = (
    <nav className="pager">
      {prev ? <Link href={`/novels/${novel.id}/${prev.id}`}>← 前の話</Link> : <span />}
      <Link href={`/novels/${novel.id}`}>目次</Link>
      {next ? <Link href={`/novels/${novel.id}/${next.id}`}>次の話 →</Link> : <span />}
    </nav>
  )

  return (
    <div className="page reader-page">
      <Head>
        <title>{`${episode.title} - ${novel.title}`}</title>
      </Head>
      <nav className="reader-top">
        <Link href={`/novels/${novel.id}`} className="back">
          ← {novel.title}
        </Link>
        <button type="button" className="btn btn-small" onClick={toggle}>
          {vertical ? '横書きにする' : '縦書きにする'}
        </button>
      </nav>
      <article>
        <h1 className="episode-title">{episode.title}</h1>
        <div className={vertical ? 'episode-body vertical' : 'episode-body'}>{episode.body}</div>
      </article>
      {pager}
    </div>
  )
}
