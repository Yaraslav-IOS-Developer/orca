import { useAppStore } from '@/store'
import { getDefaultSettings } from '../../../../../../shared/orca-profiles/constants'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import type { Worktree } from '../../../../../../shared/worktree/types'
import type { Repo } from '../../../../../../shared/repository/repo-types'
import type { GroupHeaderRow } from '../../../../../../shared/sidebar-list/row-types'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces,
  type WorkspaceSeed
} from '../../worktree-card-slot-fixture-seeds'
import type { WorktreeItemRow } from '../listing/renderable-rows'
import { LineageGuidesFixturePreview } from './lineage-guides-fixture-preview'

const now = Date.now()
const REPOS: Repo[] = [
  { ...FIXTURE_REPO, id: 'repo-orca', displayName: 'orca', badgeColor: '#8b5cf6' },
  { ...FIXTURE_REPO, id: 'repo-serials', displayName: 'serials', badgeColor: '#22c55e' },
  { ...FIXTURE_REPO, id: 'repo-notes', displayName: 'notes', badgeColor: '#f97316' }
]

const SEEDS: Record<string, WorkspaceSeed[]> = {
  'repo-orca': [
    {
      id: 'wt-main',
      name: 'main',
      agents: [{ agentType: 'claude', state: 'working', minutesAgo: 1, toolName: 'Read' }],
      lastActivityMinutesAgo: 1
    },
    { id: 'wt-flag', name: 'add-experiment-flag', agents: [], lastActivityMinutesAgo: 240 }
  ],
  'repo-serials': [
    { id: 'wt-s1', name: 'fix-episode-sort', agents: [], lastActivityMinutesAgo: 5760 }
  ]
}

const worktrees = new Map<string, Worktree>()
function header(repo: Repo): GroupHeaderRow {
  return {
    type: 'header',
    key: `repo:${repo.id}`,
    label: repo.displayName,
    count: SEEDS[repo.id]?.length ?? 0,
    icon: { kind: 'project' },
    repo
  }
}
function items(repo: Repo): WorktreeItemRow[] {
  return (SEEDS[repo.id] ?? []).map((seed) => {
    const worktree = { ...makeWorktree(seed, now), repoId: repo.id }
    worktrees.set(seed.id, worktree)
    return {
      type: 'item',
      rowKey: seed.id,
      sectionKey: `repo:${repo.id}`,
      worktree,
      repo,
      depth: 0,
      groupDepth: 0,
      isLastLineageChild: false,
      lineageChildCount: 0,
      lineageChildRefs: [],
      lineageGroupKey: undefined,
      lineageCollapsed: false
    }
  })
}

const rows = [
  header(REPOS[0]),
  ...items(REPOS[0]),
  header(REPOS[1]),
  ...items(REPOS[1]),
  header(REPOS[2])
]

export const projectsGrouped = defineFixture({
  width: 300,
  setup: () => {
    seedWorkspaces(Object.values(SEEDS).flat(), now)
    useAppStore.setState({
      settings: { ...getDefaultSettings('/home/fixture'), experimentalNewWorktreeCardStyle: true },
      worktreeCardProperties: ['status', 'branch', 'inline-agents']
    })
  },
  render: () => <LineageGuidesFixturePreview rows={rows} newCardStyle />
})
