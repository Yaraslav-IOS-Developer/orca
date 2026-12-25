import { useEffect } from 'react'
import { Check, FolderKanban, FolderMinus } from 'lucide-react'
import { RepoMark } from '@/components/repo/RepoMark'
import { resolveRepoHeaderColor } from '@/components/sidebar/worktree-list/rows/project-header-color'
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
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { saveFolders } from './bot-folder-storage'
import type { BotFolder } from './bot-sidebar-folders'

export type LinkedProject = { name: string; color: string; active: boolean }

/** The folder's project, or null when none is linked or it was removed. */
export function useLinkedProject(projectId: string | undefined): LinkedProject | null {
  const repo = useAppStoreKey('repos', (repos) =>
    projectId ? repos.find((each) => each.id === projectId) : undefined
  )
  const active = useAppStoreKey('activeRepoId')
  return repo
    ? {
        name: repo.displayName,
        color: resolveRepoHeaderColor(repo.badgeColor),
        active: active === repo.id
      }
    : null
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
