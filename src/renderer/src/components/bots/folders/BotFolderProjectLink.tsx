import { useEffect, useMemo, type ReactNode } from 'react'
import { Check, FolderKanban, FolderMinus, Link } from 'lucide-react'
import { RepoMark } from '@/components/repo/RepoMark'
import {
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { findWorktreeById } from '@/store/github/refresh/worktree-refresh'
import { useAppStoreFields, useAppStoreKey } from '@/store/use-app-store-keys'
import { isBotFolderKey } from '#shared/bots/folders/bot-folder-tree'
import { normalizeRepoBadgeColor } from '../../../../../shared/repository/appearance/repo-badge-color'
import { cn } from '@/lib/class-names'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { saveFolders, useBotFolderLayout } from './bot-folder-storage'
import type { BotFolder } from './bot-sidebar-folders'

export type LinkedProject = { name: string; color: string; active: boolean }

const NEUTRAL_BADGE_COLOR = '#737373'
/** Used when a project has no badge colour of its own, so a link is never grey. */
export const DEFAULT_PROJECT_LINK_COLOR = 'rgb(120, 160, 255)'

/** The colour a folder and its project share: the badge colour, else a blue accent. */
export function resolveProjectLinkColor(badgeColor: string | null | undefined): string {
  const normalized = normalizeRepoBadgeColor(badgeColor)
  return normalized && normalized !== NEUTRAL_BADGE_COLOR ? normalized : DEFAULT_PROJECT_LINK_COLOR
}

/** The project of the open workspace; falls back to the stored active project. */
function useActiveProjectId(): string | null {
  return useAppStoreFields(
    [
      'activeWorktreeId',
      'activeRepoId',
      'repos',
      'worktreesByRepo',
      'activeWorkspaceExecutionHostId'
    ],
    (state) => {
      const open = state.activeWorktreeId ? findWorktreeById(state, state.activeWorktreeId) : null
      return open?.repoId ?? state.activeRepoId
    }
  )
}

/** The folder's project, or null when none is linked or it was removed. */
export function useLinkedProject(projectId: string | undefined): LinkedProject | null {
  const repo = useAppStoreKey('repos', (repos) =>
    projectId ? repos.find((each) => each.id === projectId) : undefined
  )
  const active = useActiveProjectId()
  return repo
    ? {
        name: repo.displayName,
        color: resolveProjectLinkColor(repo.badgeColor),
        active: active === repo.id
      }
    : null
}

function countBots(folders: readonly BotFolder[], folder: BotFolder, seen: Set<string>): number {
  if (seen.has(folder.id)) {
    return 0
  }
  seen.add(folder.id)
  return folder.keys.reduce((sum, key) => {
    if (!isBotFolderKey(key)) {
      return sum + 1
    }
    const child = folders.find((each) => `folder:${each.id}` === key)
    return child ? sum + countBots(folders, child, seen) : sum
  }, 0)
}

/** Bot folders linked to a project, with the bots inside them (nested folders included). */
export function useProjectBotLinks(projectId: string | undefined): {
  count: number
  names: string[]
} | null {
  const { folders } = useBotFolderLayout()
  return useMemo(() => {
    const linked = projectId ? folders.filter((folder) => folder.projectId === projectId) : []
    if (linked.length === 0) {
      return null
    }
    const seen = new Set<string>()
    return {
      count: linked.reduce((sum, folder) => sum + countBots(folders, folder, seen), 0),
      names: linked.map((folder) => folder.name)
    }
  }, [folders, projectId])
}

/** A small pill: the link icon and a label, in the project's colour. */
export function ProjectLinkChip({
  color,
  children,
  className
}: {
  color: string
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex h-4 min-w-0 shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[10px] leading-4 font-medium',
        className
      )}
      style={{
        color,
        background: `color-mix(in srgb, ${color} 18%, transparent)`,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 40%, transparent)`
      }}
    >
      <Link className="size-2.5 shrink-0" />
      {children}
    </span>
  )
}

/** A project header's pill: how many bots sit in the folders linked to it. */
export function ProjectBotLinkPill({
  projectId,
  badgeColor
}: {
  projectId: string
  badgeColor: string | null | undefined
}) {
  const links = useProjectBotLinks(projectId)
  if (!links) {
    return null
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="shrink-0 can-hover:group-hover:invisible">
          <ProjectLinkChip color={resolveProjectLinkColor(badgeColor)}>
            {links.count}
          </ProjectLinkChip>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">{links.names.join(', ')}</TooltipContent>
    </Tooltip>
  )
}

function withProject(
  { projectId: _previous, ...folder }: BotFolder,
  projectId: string | undefined
) {
  return projectId ? { ...folder, projectId } : folder
}

/** A link to a project that was deleted is dropped; nothing is dropped before projects are known. */
export function useDropStaleProjectLinks(enabled: boolean, folders: readonly BotFolder[]): void {
  const repos = useAppStoreKey('repos')
  useEffect(() => {
    if (!enabled || repos.length === 0) {
      return
    }
    const known = new Set(repos.map((repo) => repo.id))
    if (!folders.some((folder) => folder.projectId && !known.has(folder.projectId))) {
      return
    }
    void saveFolders((layout) => ({
      ...layout,
      folders: layout.folders.map((folder) =>
        folder.projectId && !known.has(folder.projectId) ? withProject(folder, undefined) : folder
      )
    }))
  }, [enabled, folders, repos])
}

export function FolderProjectSubmenu({ folder, context }: { folder: BotFolder; context: boolean }) {
  const t = useTranslate()
  const repos = useAppStoreKey('repos')
  const Sub = context ? ContextMenuSub : DropdownMenuSub
  const Trigger = context ? ContextMenuSubTrigger : DropdownMenuSubTrigger
  const Content = context ? ContextMenuSubContent : DropdownMenuSubContent
  const Item = context ? ContextMenuItem : DropdownMenuItem
  const link = (projectId: string | undefined) =>
    void saveFolders((layout) => ({
      ...layout,
      folders: layout.folders.map((each) =>
        each.id === folder.id ? withProject(each, projectId) : each
      )
    }))
  return (
    <Sub>
      <Trigger>
        <FolderKanban />
        {t('bots.folders.project', 'Linked project')}
      </Trigger>
      <Content className="w-52">
        <div className="scrollbar-sleek max-h-80 overflow-y-auto">
          <Item disabled={!folder.projectId} onSelect={() => link(undefined)}>
            <FolderMinus />
            {t('bots.folders.projectNone', 'No project')}
          </Item>
          {repos.map((repo) => (
            <Item key={repo.id} onSelect={() => link(repo.id)}>
              <RepoMark repo={repo} size="sm" />
              <span className="min-w-0 flex-1 truncate" title={repo.displayName}>
                {repo.displayName}
              </span>
              {folder.projectId === repo.id && <Check />}
            </Item>
          ))}
        </div>
      </Content>
    </Sub>
  )
}
