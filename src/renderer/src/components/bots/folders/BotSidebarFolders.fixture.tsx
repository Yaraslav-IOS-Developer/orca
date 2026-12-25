import type React from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { stubBots } from '../../../component-fixtures/fixture-bots'
import { makeFolderWorkspace } from '@/store/folder-workspaces/folder-workspace.test-fixture'
import { mascotAvatar } from '../../../../../shared/bot-avatar'
import { makeTestBot } from '../../../../../shared/bots/bot.test-fixture'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { chatPaneKey } from '../../../../../shared/agent-session/view/chat-pane-address'
import { acceptedAgentStatuses } from '@/store/slices/agent-status/status-ownership/accepted-agent-statuses'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'
import { ConfirmationDialogProvider } from '../../dismiss/confirmation/confirmation-dialog'
import { SidebarBotsSection } from '../sidebar/SidebarBotsSection'
import { BOT_FOLDER_KEY, notifyBotFolders } from './bot-folder-preference'
import { botSidebarEntryKey } from '../bot-sidebar-entry-keys'
import type { BotFolder } from './bot-sidebar-folders'
import type { AppState } from '@/store/types'
import { LineageGuidesFixturePreview } from '../../sidebar/worktree-list/rows/lineage-guides-fixture-preview'
import {
  FIXTURE_REPO,
  makeWorktree,
  seedWorkspaces
} from '../../sidebar/worktree-card-slot-fixture-seeds'
import type { GroupHeaderRow } from '../../../../../shared/sidebar-list/row-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { WorktreeItemRow } from '../../sidebar/worktree-list/listing/renderable-rows'

const NOW = Date.now()
const bot = (id: string, name: string, avatar: Parameters<typeof mascotAvatar>[0], order: number) =>
  makeTestBot({
    id,
    name,
    avatar: mascotAvatar(avatar),
    folderWorkspaceId: `fw-${id}`,
    chatSessionId: `chat-${id}`,
    sidebarOrder: order
  })
const bots = [
  bot('chief', 'Chief of staff', 'K2', 0),
  bot('assistant', 'Personal assistant', 'H1', 1),
  bot('speed', 'Speed improvements', 'B1', 2),
  bot('design', 'Design review', 'F1', 3),
  bot('triage', 'Issue triage', 'K2', 4),
  bot('launch', 'Launch posts and weekly digest', 'H1', 5),
  bot('brand', 'Brand voice', 'B1', 6),
  bot('community', 'Community manager', 'F1', 7)
]
const keyOf = (id: string) => botSidebarEntryKey(bots.find((each) => each.id === id)!)
const folder = (name: string, emoji: string, folded: boolean, ids: string[]): BotFolder => ({
  id: name,
  name,
  icon: { type: 'emoji', emoji },
  folded,
  keys: ids.map(keyOf)
})
const layout = {
  folders: [
    folder('Product and design', '🧑‍🎨', true, ['design']),
    folder('Engineering', '🔨', true, ['triage']),
    folder('Marketing', '📣', false, ['launch', 'brand', 'community'])
  ],
  loose: []
}
const counts = { chief: 10, assistant: 9, speed: 1, design: 3, triage: 140, brand: 1 }

const status = (
  id: string,
  state: AgentStatusEntry['state'],
  minutes: number,
  text: string
): AgentStatusEntry => ({
  paneKey: chatPaneKey(`chat-${id}`),
  worktreeId: folderWorkspaceKey(`fw-${id}`),
  agentType: 'claude',
  prompt: '',
  state,
  updatedAt: NOW - minutes * 60_000,
  stateStartedAt: NOW - minutes * 60_000,
  stateHistory: [],
  lastAssistantMessage: text
})
const statuses = [
  status('launch', 'done', 60, 'I’ll check for activity on the launch thread'),
  status('community', 'working', 1, 'I’ll check the current time')
]

const sidebar = (
  width: number,
  foldersOn = true,
  folderLayout: { folders: BotFolder[]; loose: string[] } = layout,
  projects: Partial<AppState> = {},
  above: React.ReactNode = null,
  seed?: () => void
) =>
  defineFixture({
    width,
    store: {
      folderWorkspaces: bots.map((each) =>
        makeFolderWorkspace({
          id: each.folderWorkspaceId,
          projectGroupId: 'bots',
          name: each.name,
          folderPath: `/home/me/.orca/bots/${each.id}`,
          isUnread: each.id === 'chief' || each.id === 'launch'
        })
      ),
      agentStatusByPaneKey: acceptedAgentStatuses(statuses.map((entry) => [entry.paneKey, entry])),
      ...projects
    },
    setup: () => {
      seed?.()
      if (foldersOn) {
        localStorage.setItem(BOT_FOLDER_KEY, JSON.stringify(folderLayout))
      } else {
        localStorage.removeItem(BOT_FOLDER_KEY)
      }
      notifyBotFolders()
      stubBots(bots, undefined, {
        results: {
          'bots.list': { bots, needsYou: counts, needsYouAt: NOW },
          'bots.upNext.unseen': { unseen: { assistant: 4, speed: 5, launch: 1 } }
        }
      })
    },
    render: () => (
      <ConfirmationDialogProvider>
        <div className="flex flex-col bg-worktree-sidebar py-2 text-worktree-sidebar-foreground">
          {above}
          <SidebarBotsSection onOpenBot={() => {}} />
        </div>
      </ConfirmationDialogProvider>
    )
  })

export const grouped = sidebar(240)
export const groupedWide = sidebar(320)
export const ungrouped = sidebar(240, false)

const linkedLayout = {
  folders: [
    { ...layout.folders[1], projectId: 'repo-orca', color: '#8b5cf6' },
    { ...layout.folders[2], projectId: 'repo-notes', color: '#f97316' },
    layout.folders[0]
  ],
  loose: []
}
const projectRepos = [
  { id: 'repo-orca', path: '/repo/orca', displayName: 'orca', badgeColor: '#8b5cf6', addedAt: 0 },
  { id: 'repo-notes', path: '/repo/notes', displayName: 'notes', badgeColor: '#f97316', addedAt: 0 }
]

// Engineering is linked to the active project, Marketing to another one.
export const linkedToProject = sidebar(260, true, linkedLayout, {
  repos: projectRepos,
  activeRepoId: 'repo-orca'
})

const NOW_MS = Date.now()
const linkedRepos: Repo[] = [
  { ...FIXTURE_REPO, id: 'repo-orca', displayName: 'orca', badgeColor: '#8b5cf6' },
  { ...FIXTURE_REPO, id: 'repo-plain', displayName: 'main', badgeColor: null as never }
]
const projectRows = (): (GroupHeaderRow | WorktreeItemRow)[] =>
  linkedRepos.flatMap((repo) => {
    const seed = { id: `wt-${repo.id}`, name: 'main', agents: [], lastActivityMinutesAgo: 5 }
    return [
      {
        type: 'header' as const,
        key: `repo:${repo.id}`,
        label: repo.displayName,
        count: 1,
        icon: { kind: 'project' as const },
        repo
      },
      {
        type: 'item' as const,
        rowKey: seed.id,
        sectionKey: `repo:${repo.id}`,
        worktree: { ...makeWorktree(seed, NOW_MS), repoId: repo.id },
        repo,
        depth: 0,
        groupDepth: 0,
        isLastLineageChild: false,
        lineageChildCount: 0,
        lineageChildRefs: [],
        lineageGroupKey: undefined,
        lineageCollapsed: false
      }
    ]
  })
const plainLayout = {
  folders: [
    { ...layout.folders[1], projectId: 'repo-plain' },
    { ...layout.folders[2], projectId: 'repo-orca', color: '#8b5cf6' },
    layout.folders[0]
  ],
  loose: []
}
const withProjects = (activeRepoId: string) =>
  sidebar(
    280,
    true,
    plainLayout,
    { repos: linkedRepos, activeRepoId },
    <LineageGuidesFixturePreview rows={projectRows()} newCardStyle />,
    () =>
      seedWorkspaces(
        linkedRepos.map((repo) => ({
          id: `wt-${repo.id}`,
          name: 'main',
          agents: [],
          lastActivityMinutesAgo: 5
        })),
        NOW_MS
      )
  )

// Project cells with the bot-count pill, folders below; "main" has no badge colour.
export const projectActiveColoured = withProjects('repo-orca')
export const projectActiveNoColour = withProjects('repo-plain')
