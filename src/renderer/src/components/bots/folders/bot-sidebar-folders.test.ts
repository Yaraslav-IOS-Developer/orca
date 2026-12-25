import { expect, it } from 'vitest'
import { arrangeFolders } from './bot-folder-arrange'
import { moveToFolder, readFolderLayout } from './bot-sidebar-folders'
import { canNestFolder } from './bot-folder-tree'
import { deleteBotFolder, nestFolder } from './bot-folder-nesting'

it('keeps a disconnected host’s placement through a partial roster move and reload', () => {
  const saved = readFolderLayout(
    JSON.stringify({
      folders: [
        { id: 'work', name: 'Work', icon: 'Box', folded: true, keys: ['peer/a', 'local/a'] },
        { id: 'home', name: 'Home', icon: 'Star', folded: false, keys: ['local/b', 'local/c'] }
      ],
      loose: []
    })
  )
  const moved = moveToFolder(saved, ['local/a', 'local/b'], { folder: 'home' })
  const restored = readFolderLayout(JSON.stringify(moved))
  const roster = ['local/a', 'peer/a', 'local/b', 'local/c'].map((id) => ({ id }))
  const { rows } = arrangeFolders(roster, restored, true)
  expect(rows.map((row) => row.id)).toEqual([
    'folder:work',
    'folder:home',
    'local/b',
    'local/c',
    'local/a'
  ])
  expect(restored.folders[0]?.keys).toEqual(['peer/a'])
})

it('does not refile a bot when another window has moved its drop target', () => {
  const layout = readFolderLayout(
    JSON.stringify({
      folders: [
        { id: 'work', name: 'Work', keys: ['local/a'] },
        { id: 'home', name: 'Home', keys: ['peer/b'] }
      ]
    })
  )
  const moved = moveToFolder(layout, ['peer/b'], { folder: 'work' })
  const stale = moveToFolder(moved, ['local/a'], { folder: 'home', relativeTo: 'peer/b' })
  expect(stale.folders.map((f) => f.keys)).toEqual([['local/a', 'peer/b'], []])
})

const nestedLayout = () =>
  readFolderLayout(
    JSON.stringify({
      folders: [
        { id: 'a', name: 'A', keys: ['x'] },
        { id: 'b', name: 'B', keys: ['y'], parent: 'a' },
        { id: 'c', name: 'C', keys: ['z'], parent: 'b' },
        { id: 'd', name: 'D', keys: [] }
      ],
      loose: ['w', 'folder:d']
    })
  )

it('loads a cyclic or dangling nesting without losing a folder or a bot', () => {
  const layout = readFolderLayout(
    JSON.stringify({
      folders: [
        { id: 'a', name: 'A', keys: ['x'], parent: 'b' },
        { id: 'b', name: 'B', keys: ['y'], parent: 'a' },
        { id: 'c', name: 'C', keys: ['z'], parent: 'missing' }
      ],
      loose: []
    })
  )
  expect(layout.folders.flatMap((f) => f.keys).sort()).toEqual(['x', 'y', 'z'])
  const { rows } = arrangeFolders(
    ['x', 'y', 'z'].map((id) => ({ id })),
    layout,
    false
  )
  expect(rows.filter((row) => 'kind' in row).length).toBe(3)
})

it('shows nested folders inside their parent with every bot counted', () => {
  const roster = ['x', 'y', 'z', 'w'].map((id) => ({ id }))
  const { rows } = arrangeFolders(roster, nestedLayout(), true)
  expect(rows.map((row) => row.id)).toEqual([
    'folder:a',
    'folder:b',
    'folder:c',
    'z',
    'y',
    'x',
    'w',
    'folder:d'
  ])
  const top = rows[0]
  expect(top && 'members' in top ? top.members.map((m) => m.id) : []).toEqual(['z', 'y', 'x'])
})

it('moves a deleted folder’s folders and bots up one level instead of dropping them', () => {
  const inner = deleteBotFolder(nestedLayout(), 'b')
  expect(inner.folders.find((f) => f.id === 'c')?.parent).toBe('a')
  expect(inner.folders.find((f) => f.id === 'a')?.keys).toEqual(['x', 'y'])
  const outer = deleteBotFolder(nestedLayout(), 'a')
  expect(outer.folders.find((f) => f.id === 'b')?.parent).toBeUndefined()
  expect(
    readFolderLayout(JSON.stringify(outer))
      .folders.map((f) => f.id)
      .sort()
  ).toEqual(['b', 'c', 'd'])
})

it('refuses to nest a folder inside itself or past the depth cap', () => {
  const layout = nestedLayout()
  expect(canNestFolder(layout, 'a', 'c')).toBe(false)
  expect(canNestFolder(layout, 'd', 'c')).toBe(false)
  expect(canNestFolder(layout, 'c', 'd')).toBe(true)
  expect(nestFolder(layout, 'a', 'c')).toBe(layout)
  const flat = nestFolder(layout, 'c', null)
  expect(flat.folders.find((f) => f.id === 'c')?.parent).toBeUndefined()
  expect(
    readFolderLayout(JSON.stringify(flat))
      .folders.map((f) => f.id)
      .sort()
  ).toEqual(['a', 'b', 'c', 'd'])
})
