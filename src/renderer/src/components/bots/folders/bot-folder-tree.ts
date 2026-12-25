import { MAX_BOT_FOLDER_LEVELS } from '../../../../../shared/bots/folders/bot-folder-parents'
import type { BotFolder, FolderLayout } from './bot-sidebar-folders'

export const rootFolders = (folders: readonly BotFolder[]): BotFolder[] =>
  folders.filter((f) => !f.parent)

export function folderById(layout: FolderLayout, id: string): BotFolder | undefined {
  return layout.folders.find((f) => f.id === id)
}

/** The folder, then the folders it sits in, innermost first. */
export function folderChain(layout: FolderLayout, id: string | undefined): BotFolder[] {
  const chain: BotFolder[] = []
  for (let at = id && folderById(layout, id); at && chain.length < MAX_BOT_FOLDER_LEVELS;) {
    chain.push(at)
    at = at.parent ? folderById(layout, at.parent) : undefined
  }
  return chain
}

/** Every folder, each followed by the folders inside it. */
export function folderTreeOrder(layout: FolderLayout): { folder: BotFolder; depth: number }[] {
  const out: { folder: BotFolder; depth: number }[] = []
  const walk = (parent: string | undefined, depth: number): void => {
    for (const folder of layout.folders) {
      if (folder.parent === parent && depth < MAX_BOT_FOLDER_LEVELS) {
        out.push({ folder, depth })
        walk(folder.id, depth + 1)
      }
    }
  }
  walk(undefined, 0)
  return out
}

function folderSubtree(layout: FolderLayout, id: string): BotFolder[] {
  const found: BotFolder[] = []
  const walk = (parent: string, level: number): void => {
    for (const f of layout.folders) {
      if (f.parent === parent && level < MAX_BOT_FOLDER_LEVELS) {
        found.push(f)
        walk(f.id, level + 1)
      }
    }
  }
  walk(id, 1)
  return found
}

/** Keys of the bots filed in the folder or in any folder inside it. */
export function folderSubtreeKeys(layout: FolderLayout, id: string): string[] {
  const own = folderById(layout, id)?.keys ?? []
  return [...own, ...folderSubtree(layout, id).flatMap((f) => f.keys)]
}

/** Whether `id` may sit in `parent` (null: top level): not in itself or below itself, within the depth cap. */
export function canNestFolder(layout: FolderLayout, id: string, parent: string | null): boolean {
  if (!folderById(layout, id)) {
    return false
  }
  if (parent === null) {
    return true
  }
  if (parent === id || folderSubtree(layout, id).some((f) => f.id === parent)) {
    return false
  }
  const height =
    1 +
    Math.max(
      0,
      ...folderSubtree(layout, id).map(
        (f) => folderChain(layout, f.id).length - folderChain(layout, id).length
      )
    )
  return folderChain(layout, parent).length + height <= MAX_BOT_FOLDER_LEVELS
}
