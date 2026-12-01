import Head from 'next/head'
import NovelWorkspace from '../../../components/NovelWorkspace'
import { adminPage } from '../../../lib/auth'
import { ApiError, getMap, getNovel, listEpisodes, listMemos } from '../../../lib/db'

export const getServerSideProps = adminPage(async ({ params }) => {
  try {
    const novel = getNovel(params.id)
    return {
      props: {
        novel,
        episodes: listEpisodes(novel.id),
        memos: listMemos(novel.id),
        mapNodes: getMap(novel.id).nodes,
      },
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { notFound: true }
    throw error
  }
})

export default function NovelPage(props) {
  return (
    <>
      <Head>
        <title>{props.novel.title} - 執筆</title>
        <meta name="robots" content="noindex" />
      </Head>
      <NovelWorkspace {...props} />
    </>
  )
}
