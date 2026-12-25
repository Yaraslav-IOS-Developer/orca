import { folderChain } from './bot-folder-tree'
import { moveToFolder, type FolderLayout } from './bot-sidebar-folders'

export function placeCreatedBotInFolder(
  layout: FolderLayout,
  folderId: string,
  entryKey: string,
  looseOrder: readonly string[],
  expand = true
): FolderLayout {
  const folder = layout.folders.find((f) => f.id === folderId)
  // Another window can move the bot while its avatar is uploading.
  if (
    !folder ||
    layout.loose.includes(entryKey) ||
    layout.folders.some((item) => item.keys.includes(entryKey))
  ) {
    return layout
  }
  const moved = moveToFolder(layout, [entryKey], { folder: folderId }, looseOrder)
  const closed = new Set(
    folderChain(moved, folderId)
      .filter((f) => f.folded)
      .map((f) => f.id)
  )
  if (!expand || !closed.size) {
    return moved
  }
  return {
    ...moved,
    folders: moved.folders.map((f) => (closed.has(f.id) ? { ...f, folded: false } : f))
  }
}
