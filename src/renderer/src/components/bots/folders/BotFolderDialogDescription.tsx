import { DialogDescription } from '@/components/ui/dialog'
import { useTranslate } from '@/i18n/use-translate'
import type { FolderAction } from './BotFolderMenu'

export function BotFolderDialogDescription({
  kind,
  name,
  moving,
  parentName,
  hasFolders = false
}: {
  kind: FolderAction['kind']
  name: string
  /** How many entries the action moves. */
  moving: number
  /** The folder a folder being deleted sits in. */
  parentName?: string
  /** A folder being deleted holds folders. */
  hasFolders?: boolean
}) {
  const t = useTranslate()
  return (
    <DialogDescription
      className={kind === 'add' || kind === 'icon' || kind === 'rename' ? 'sr-only' : 'break-words'}
    >
      {kind === 'icon'
        ? name
        : kind === 'delete'
          ? parentName
            ? t(
                'bots.folders.keepUp',
                'Delete “{{name}}”? Its bots, group chats and folders move up into “{{parent}}”. All conversations are kept.',
                { name, parent: parentName }
              )
            : hasFolders
              ? t(
                  'bots.folders.keepFolders',
                  'Delete “{{name}}”? Its folders become top-level folders, and its bots and group chats return to the top level. All conversations are kept.',
                  { name }
                )
              : t(
                  'bots.folders.keep',
                  'Delete “{{name}}”? Bots and group chats return to the top level. All conversations are kept.',
                  { name }
                )
          : kind === 'add'
            ? t('bots.folders.moveInto', 'Move the selected entries into “{{name}}”.', {
                name
              })
            : kind === 'new' && moving
              ? t('bots.folders.moveCount', 'Move selection into a new folder ({{count}}).', {
                  count: moving
                })
              : t(
                  'bots.folders.explain',
                  'Keep related bots and group chats together in your sidebar.'
                )}
    </DialogDescription>
  )
}
