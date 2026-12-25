/** Levels of folders that may nest, a top-level folder being the first. */
export const MAX_BOT_FOLDER_LEVELS = 3

/** Child id to parent id for every folder whose declared parent exists and keeps the nesting acyclic and within the cap. */
export function validBotFolderParents(
  folders: readonly { id: string; parent?: unknown }[]
): Map<string, string> {
  const declared = new Map(
    folders.map(({ id, parent }) => [id, typeof parent === 'string' ? parent : undefined])
  )
  const kept = new Map<string, string>()
  const levels = new Map<string, number>()
  const visiting = new Set<string>()
  const levelOf = (id: string): number => {
    const known = levels.get(id)
    if (known !== undefined) {
      return known
    }
    const parent = declared.get(id)
    let level = 1
    if (parent && parent !== id && declared.has(parent) && !visiting.has(parent)) {
      visiting.add(id)
      const above = levelOf(parent)
      visiting.delete(id)
      if (above < MAX_BOT_FOLDER_LEVELS) {
        kept.set(id, parent)
        level = above + 1
      }
    }
    levels.set(id, level)
    return level
  }
  for (const { id } of folders) {
    levelOf(id)
  }
  return kept
}
