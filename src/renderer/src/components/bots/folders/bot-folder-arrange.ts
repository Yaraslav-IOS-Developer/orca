import { rootFolders } from './bot-folder-tree'
import { rootOrder, type BotFolder, type FolderLayout } from './bot-sidebar-folders'

/** `members` holds every bot in the folder, including those in folders inside it. */
export type FolderRow<T> = {
  kind: 'folder'
  id: string
  folder: BotFolder
  members: T[]
  /** 0 for a top-level folder. */
  depth: number
  /** The folders this one sits in, outermost first. */
  path: string[]
}
export function arrangeFolders<T extends { id: string }>(
  entries: readonly T[],
  layout: FolderLayout,
  manual: boolean
) {
  const byKey = new Map<string, BotFolder>()
  const buckets = new Map<string, T[]>()
  const children = new Map<string, BotFolder[]>()
  for (const folder of layout.folders) {
    buckets.set(folder.id, [])
    for (const key of folder.keys) {
      byKey.set(key, folder)
    }
    if (folder.parent) {
      children.set(folder.parent, [...(children.get(folder.parent) ?? []), folder])
    }
  }
  const loose = new Map<string, T>()
  for (const entry of entries) {
    const folder = byKey.get(entry.id)
    if (folder) {
      buckets.get(folder.id)?.push(entry)
    } else {
      loose.set(entry.id, entry)
    }
  }
  function ordered(items: T[], keys: string[]): T[] {
    if (!manual || !keys.length) {
      return items
    }
    const positions = new Map(keys.map((key, i) => [key, i]))
    return items.sort((a, b) => (positions.get(a.id) ?? -1) - (positions.get(b.id) ?? -1))
  }
  const visible: T[] = []
  const all: T[] = []
  const rows: (T | FolderRow<T>)[] = []
  const placed = new Map<string, FolderRow<T>>()
  const folders = new Map(rootFolders(layout.folders).map((f) => [`folder:${f.id}`, f]))
  const known = new Set(layout.loose)
  const order = manual
    ? rootOrder(
        layout,
        [...loose.keys()].filter((key) => !known.has(key))
      )
    : [...folders.keys(), ...loose.keys()]
  const rootIds = order.filter((id) => folders.has(id) || loose.has(id))
  // Folders inside come first, then the bots filed directly. Folded or hidden rows still count as members.
  const place = (folder: BotFolder, path: string[], shown: boolean): T[] => {
    const row: FolderRow<T> = {
      kind: 'folder',
      id: `folder:${folder.id}`,
      folder,
      members: [],
      depth: path.length,
      path
    }
    placed.set(folder.id, row)
    if (shown) {
      rows.push(row)
    }
    const open = shown && !folder.folded
    const members = (children.get(folder.id) ?? []).flatMap((child) =>
      place(child, [...path, folder.id], open)
    )
    const direct = ordered(buckets.get(folder.id) ?? [], folder.keys)
    all.push(...direct)
    if (open) {
      visible.push(...direct)
      rows.push(...direct)
    }
    row.members = [...members, ...direct]
    return row.members
  }
  for (const id of rootIds) {
    const folder = folders.get(id)
    if (folder) {
      place(folder, [], true)
      continue
    }
    const entry = loose.get(id)
    if (entry) {
      rows.push(entry)
      visible.push(entry)
      all.push(entry)
    }
  }
  return { rows, visible, all, byKey, rootIds, placed }
}
