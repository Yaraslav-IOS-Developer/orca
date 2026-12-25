import { translate } from '@/i18n/i18n'
import {
  sanitizeRepoIcon,
  type RepoIcon
} from '../../../../../shared/repository/appearance/repo-icon'
import { movingKeys } from './bot-folder-drop-plan'
import { folderChain, rootFolders } from './bot-folder-tree'
import { validBotFolderParents } from '../../../../../shared/bots/folders/bot-folder-parents'
import { normalizeRepoBadgeColor } from '../../../../../shared/repository/appearance/repo-badge-color'

export type FolderIcon = string | Exclude<RepoIcon, { type: 'lucide' }>

function readIcon(raw: unknown): FolderIcon {
  if (typeof raw === 'string') {
    return raw
  }
  const icon = sanitizeRepoIcon(raw)
  if (!icon || (icon.type === 'image' && icon.source !== 'upload')) {
    return 'Layers'
  }
  return icon.type === 'lucide' ? icon.name : icon
}

export type BotFolder = {
  id: string
  name: string
  icon: FolderIcon
  color?: string
  folded: boolean
  keys: string[]
  /** The folder this one sits in. Folders without it are top level. */
  parent?: string
}
// loose stores the manual order starting at the first ungrouped entry. Older writers retain unknown row keys.
// Only top-level folders have a folder: entry in loose; nested ones are ordered by their place in folders.
export type FolderLayout = { folders: BotFolder[]; loose: string[] }
export type FolderPlacement = { folder: string | null; relativeTo?: string; after?: boolean }

export function folderNameKey(name: string): string {
  return name.trim().normalize('NFKC').toLowerCase()
}

export function readFolderLayout(raw: string | null): FolderLayout {
  if (!raw) {
    return { folders: [], loose: [] }
  }
  const value: FolderLayout = JSON.parse(raw)
  const claimed = new Set<string>()
  const ids = new Set<string>()
  const clean = (keys: string[], root = false): string[] =>
    keys.filter((key) => {
      if (typeof key !== 'string' || !key || claimed.has(key)) {
        return false
      }
      if (key.startsWith('folder:') && (!root || !ids.has(key.slice(7)))) {
        return false
      }
      claimed.add(key)
      return true
    })
  const read = value.folders.map(({ id, name, icon, color, folded, keys, parent }) => {
    if (typeof id !== 'string' || !id || ids.has(id) || typeof name !== 'string' || !name.trim()) {
      throw new Error(translate('bots.folders.invalid', 'Invalid bot folder'))
    }
    ids.add(id)
    return {
      id,
      name,
      icon: readIcon(icon),
      color: normalizeRepoBadgeColor(color) ?? undefined,
      folded: folded === true,
      keys: clean(keys),
      parent
    }
  })
  const parents = validBotFolderParents(read)
  const folders: BotFolder[] = read.map(({ parent: _declared, ...folder }) => {
    const parent = parents.get(folder.id)
    return parent ? { ...folder, parent } : folder
  })
  const nested = new Set(folders.filter((f) => f.parent).map((f) => `folder:${f.id}`))
  return withFolderSlots(
    folders,
    clean(value.loose ?? [], true).filter((key) => !nested.has(key))
  )
}

export function isFolderKey(key: string): boolean {
  return key.startsWith('folder:')
}

// The folder list owns relative folder order, including after a reorder in an older client.
export function withFolderSlots(folders: BotFolder[], keys: string[]): FolderLayout {
  const roots = rootFolders(folders)
  const nested = roots.length === folders.length ? [] : folders.filter((f) => f.parent)
  const all = nested.length ? [...roots, ...nested] : folders
  const hidden = new Set(nested.map((f) => `folder:${f.id}`))
  const order = nested.length ? keys.filter((key) => !hidden.has(key)) : keys
  const first = order.findIndex((key) => !isFolderKey(key))
  if (first === -1) {
    return { folders: all, loose: [] }
  }
  const suffix = order.slice(first)
  let index = roots.length - suffix.filter(isFolderKey).length
  const loose = suffix.map((key) => (isFolderKey(key) ? `folder:${roots[index++]!.id}` : key))
  return { folders: all, loose }
}

export function rootOrder(layout: FolderLayout, unplaced: readonly string[]): string[] {
  const roots = rootFolders(layout.folders)
  const leading = roots.length - layout.loose.filter(isFolderKey).length
  return [
    ...roots.slice(0, leading).map((folder) => `folder:${folder.id}`),
    ...unplaced,
    ...layout.loose
  ]
}

// Seed manual order from the current non-Manual display order before applying a positional drop.
export function snapshotVisibleOrder(
  layout: FolderLayout,
  visibleOrder: readonly string[]
): FolderLayout {
  const rank = new Map(visibleOrder.map((key, index) => [key, index]))
  const sortVisible = (keys: readonly string[]): string[] => {
    const visible: string[] = []
    const hidden: string[] = []
    for (const key of keys) {
      if (rank.has(key)) {
        visible.push(key)
      } else {
        hidden.push(key)
      }
    }
    visible.sort((left, right) => rank.get(left)! - rank.get(right)!)
    return [...visible, ...hidden]
  }
  const folders = layout.folders.map((folder) => ({
    ...folder,
    keys: sortVisible(folder.keys)
  }))
  const filed = new Set(folders.flatMap((folder) => folder.keys))
  const visibleLoose = visibleOrder.filter((key) => !filed.has(key))
  const hiddenLoose = layout.loose.filter(
    (key) => !isFolderKey(key) && !filed.has(key) && !rank.has(key)
  )
  return withFolderSlots(folders, [
    ...rootFolders(folders).map((folder) => `folder:${folder.id}`),
    ...visibleLoose,
    ...hiddenLoose
  ])
}

// Only explicit moves remove keys. A missing entry may be filtered or on an offline host.
export function moveToFolder(
  layout: FolderLayout,
  keys: readonly string[],
  place: FolderPlacement,
  looseOrder: readonly string[] = []
): FolderLayout {
  const dest = place.folder === null ? null : layout.folders.find((f) => f.id === place.folder)
  if (dest === undefined || (!layout.folders.length && !layout.loose.length)) {
    return layout
  }
  const anchor = place.relativeTo
  const filed = new Set(layout.folders.flatMap((f) => f.keys))
  const moving = movingKeys(layout, keys, place)
  if (!moving.size || (place.relativeTo && moving.has(place.relativeTo))) {
    return layout
  }
  const remove = (items: string[]): string[] => items.filter((k) => !moving.has(k))
  // Removing membership alone must not switch future top-level drags from host to device order.
  if (!dest && !anchor && !layout.loose.length) {
    return {
      ...layout,
      folders: layout.folders.map((f) => ({ ...f, keys: remove(f.keys) }))
    }
  }
  // Include hidden rows on the first manual drag, but don't pin host order for a no-op.
  const known = new Set(layout.loose)
  const unplaced = looseOrder.filter((k) => !known.has(k) && !filed.has(k))
  const before = dest?.keys ?? rootOrder(layout, unplaced)
  const next = remove(before)
  const index = anchor ? next.indexOf(anchor) : -1
  // A different window may have moved the anchor or deleted the dragged folder.
  if (
    (anchor && index === -1) ||
    keys.some((key) => key.startsWith('folder:') && !before.includes(key))
  ) {
    return layout
  }
  next.splice(anchor ? index + Number(!!place.after) : next.length, 0, ...moving)
  if (before.length === next.length && before.every((key, i) => key === next[i])) {
    return layout
  }
  const folders = layout.folders.map((f) => ({
    ...f,
    keys: dest === f ? next : remove(f.keys)
  }))
  if (dest) {
    const order = layout.loose.some(isFolderKey) ? [...unplaced, ...layout.loose] : layout.loose
    return withFolderSlots(folders, remove(order))
  }
  if (keys.some(isFolderKey)) {
    const byId = new Map(folders.map((folder) => [`folder:${folder.id}`, folder]))
    return withFolderSlots(
      [
        ...next.filter(isFolderKey).map((key) => byId.get(key)!),
        ...folders.filter((f) => f.parent)
      ],
      next
    )
  }
  return withFolderSlots(folders, next)
}

export function reorderFolder(
  layout: FolderLayout,
  id: string,
  target: string,
  after: boolean,
  manualOrder?: readonly string[]
): FolderLayout {
  const moved = layout.folders.find((f) => `folder:${f.id}` === id)
  if (moved?.parent) {
    const sibling = layout.folders.find((f) => `folder:${f.id}` === target)
    if (!sibling || sibling === moved || sibling.parent !== moved.parent) {
      return layout
    }
    const rest = layout.folders.filter((f) => f !== moved)
    rest.splice(rest.indexOf(sibling) + Number(after), 0, moved)
    return rest.every((f, i) => f === layout.folders[i]) ? layout : { ...layout, folders: rest }
  }
  // Over something inside another folder, a top-level folder goes beside that whole folder.
  const targetFolder = layout.folders.find((f) => `folder:${f.id}` === target)
  if (targetFolder?.parent) {
    target = `folder:${folderChain(layout, targetFolder.id).at(-1)!.id}`
  }
  if (manualOrder && (layout.loose.length || !target.startsWith('folder:'))) {
    return moveToFolder(layout, [id], { folder: null, relativeTo: target, after }, manualOrder)
  }
  const folders = rootFolders(layout.folders)
  const from = folders.findIndex((f) => `folder:${f.id}` === id)
  const to = folders.findIndex((f) => `folder:${f.id}` === target)
  if (from === -1 || to === -1 || from === to) {
    return layout
  }
  const index = to - Number(from < to) + Number(after)
  if (from === index) {
    return layout
  }
  folders.splice(index, 0, ...folders.splice(from, 1))
  return withFolderSlots([...folders, ...layout.folders.filter((f) => f.parent)], layout.loose)
}
