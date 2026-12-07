import { defineCachedHandler } from 'nitro/cache'
import { initOctokitRequestHandler } from '~~/server/utils/github'

export default defineCachedHandler(async (e) => {
  const { octokit, repo, owner } = initOctokitRequestHandler(e)
  const { data } = await octokit.request('GET /search/issues', {
    q: `repo:${owner}/${repo} is:issue is:closed`,
    per_page: 1,
  })
  return data.total_count
}, {
  // last for 1 week
  maxAge: 60 * 60 * 24 * 7,
})
