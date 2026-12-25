import { withFolderSlots, type BotFolder, type FolderLayout } from './bot-sidebar-folders'
import { canNestFolder, folderById, folderChain, rootFolders } from './bot-folder-tree'

/** Files a folder, with everything in it, inside another or at top level, where it sits beside the folder it left. */
export function nestFolder(layout: FolderLayout, id: string, parent: string | null): FolderLayout {
  const folder = folderById(layout, id)
  if (!folder || (folder.parent ?? null) === parent || !canNestFolder(layout, id, parent)) {
    return layout
  }
  const key = `folder:${id}`
  if (parent !== null) {
    const folders = layout.folders.map((f) =>
      f.id === id ? { ...f, parent } : f.id === parent ? { ...f, folded: false } : f
    )
    return withFolderSlots(
      folders,
      layout.loose.filter((k) => k !== key)
    )
  }
  const anchor = folderChain(layout, id).at(-1)!
  const { parent: _left, ...top } = folder
  const roots = rootFolders(layout.folders)
  roots.splice(roots.findIndex((f) => f.id === anchor.id) + 1, 0, top)
  const at = layout.loose.indexOf(`folder:${anchor.id}`)
  const loose = at === -1 ? layout.loose : layout.loose.toSpliced(at + 1, 0, key)
  return withFolderSlots(
    [...roots, ...layout.folders.filter((f) => f.parent && f.id !== id)],
    loose
  )
}

// What was inside moves up one level: folders and, from a nested folder, bots too.
export function deleteBotFolder(layout: FolderLayout, id: string): FolderLayout {
  const gone = folderById(layout, id)
  const key = `folder:${id}`
  if (!gone) {
    return layout
  }
  const lift = ({ parent: _left, ...f }: BotFolder): BotFolder =>
    gone.parent ? { ...f, parent: gone.parent } : f
  if (gone.parent) {
    return withFolderSlots(
      layout.folders
        .filter((f) => f.id !== id)
        .map((f) =>
          f.parent === id
            ? lift(f)
            : f.id === gone.parent
              ? { ...f, keys: [...f.keys, ...gone.keys] }
              : f
        ),
      layout.loose
    )
  }
  const roots = rootFolders(layout.folders)
  const lifted = layout.folders.filter((f) => f.parent === id).map(lift)
  roots.splice(
    roots.findIndex((f) => f.id === id),
    1,
    ...lifted
  )
  const nested = layout.folders.filter((f) => f.parent && f.parent !== id)
  return withFolderSlots(
    [...roots, ...nested],
    layout.loose.flatMap((k) => (k === key ? lifted.map((f) => `folder:${f.id}`) : [k]))
  )
}
