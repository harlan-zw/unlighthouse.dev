import { defineExternalCheck, pass, unavailable, warn } from '@harlan-zw/nuxt-checkin/external'
import { command, isStagedPulldCheckout } from '../lib/commands.mjs'
import { readPulldGitHubSnapshot } from '../lib/github-snapshot.ts'

export default defineExternalCheck({
  id: 'repository.git',
  async run(context) {
    if (isStagedPulldCheckout(context)) {
      const snapshot = await readPulldGitHubSnapshot(context.env, context.now)
      if (snapshot._tag === 'Unavailable')
        return unavailable(snapshot.reason)
      if (snapshot._tag !== 'Available')
        return unavailable('The controller GitHub snapshot is unavailable.')
      if (!snapshot.branchHeadSha) {
        return {
          ...warn('Main branch ref is missing from the controller snapshot.', {
            since: context.since.toISOString(),
            until: context.now.toISOString(),
            branch: 'main',
            head: null,
            latestWorkflowRunHeadSha: snapshot.runs[0]?.headSha ?? null,
            dirtyFiles: [],
            commitsSinceLastRun: [],
            source: 'pulld-snapshot',
          }),
          coverage: 'incomplete',
        }
      }
      return pass({
        since: context.since.toISOString(),
        until: context.now.toISOString(),
        branch: 'main',
        head: snapshot.branchHeadSha,
        dirtyFiles: [],
        commitsSinceLastRun: [],
        source: 'pulld-snapshot',
      })
    }

    const commits = await command(context, 'git', ['log', `--since=${context.since.toISOString()}`, '--pretty=format:%H%x09%aI%x09%s'])
    return pass({
      since: context.since.toISOString(),
      until: context.now.toISOString(),
      branch: await command(context, 'git', ['branch', '--show-current']),
      head: await command(context, 'git', ['rev-parse', 'HEAD']),
      dirtyFiles: (await command(context, 'git', ['status', '--short'])).split('\n').filter(Boolean),
      commitsSinceLastRun: commits.split('\n').filter(Boolean).map((line) => {
        const [sha, authoredAt, ...subject] = line.split('\t')
        return {
          sha,
          authoredAt,
          subject: subject.join('\t'),
        }
      }),
    })
  },
})
