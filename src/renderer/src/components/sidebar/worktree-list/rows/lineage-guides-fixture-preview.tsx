import React from 'react'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { selectDrawsWorktreeCardV2 } from '@/store/appearance/worktree-card-style'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../../../shared/execution-host/execution-host'
import { EMPTY_WINDOW_OWNERSHIP_LOOKUP } from '../../../../../../shared/window-ownership/window-ownership-lookup'
import { createLineageToggleHandlerCache } from '../../workspace-card/identity/worktree-lineage-toggle-handler-cache'
import { buildLineageRowProjection } from '../listing/lineage-row-projection'
import type { WorktreeItemRow } from '../listing/renderable-rows'
import { renderWorktreeItemRow, type WorktreeItemRowContext } from './item-row'
import { LineageGuides } from './lineage-guides'
import { ProjectBotLinkPill } from '@/components/bots/folders/BotFolderProjectLink'
import { RepoMark } from '@/components/repo/RepoMark'
import type { GroupHeaderRow } from '../../../../../../shared/sidebar-list/row-types'
import { HEADER_ROW_TAIL_GAP } from '../viewport/virtual-rows'
import { getProjectCellBottomInset, getProjectCellRows, withProjectCell } from './project-cell'

const noop = (): void => {}
const rowContext: Omit<WorktreeItemRowContext, 'settings' | 'getLineageToggleHandler'> = {
  defaultHostId: LOCAL_EXECUTION_HOST_ID,
  ownershipIndex: EMPTY_WINDOW_OWNERSHIP_LOOKUP,
  groupBy: 'repo',
  multipleProjects: false,
  groupKeyByRowKey: new Map(),
  agentSendTargetWorktreeId: null,
  worktreeDragState: {
    draggingWorktreeId: null,
    sourceGroupKey: null,
    dropIndex: null,
    dropIndicatorY: null,
    previewOffsetsByWorktreeId: new Map(),
    pointerY: null,
    lineageDropTargetIdentity: null
  },
  nativeLineageDropTargetIdentity: null,
  activeWorktreeId: null,
  activeWorkspaceExecutionHostId: null,
  currentWorktreeId: null,
  highlightedRevealRowKey: null,
  selectedWorktreeIds: new Set(),
  selectedWorktrees: [],
  getActiveSurfaceVariant: () => 'primary',
  onSelectionGesture: () => false,
  onContextMenuSelect: () => [],
  onImmediateActivate: noop,
  onRowClickCapture: noop,
  onRowPointerDown: noop
}

export function LineageGuidesFixturePreview({
  rows,
  newCardStyle,
  onToggleGroup
}: {
  rows: readonly (WorktreeItemRow | GroupHeaderRow)[]
  newCardStyle: boolean
  onToggleGroup?: (key: string) => void
}): React.JSX.Element {
  const settings = useAppStoreKey('settings')
  const v2 = useAppStore(selectDrawsWorktreeCardV2) && newCardStyle
  const ctx: WorktreeItemRowContext = {
    ...rowContext,
    settings,
    getLineageToggleHandler: onToggleGroup
      ? createLineageToggleHandlerCache(onToggleGroup)
      : () => noop
  }
  const projection = buildLineageRowProjection(
    rows,
    ctx.groupBy,
    newCardStyle,
    newCardStyle && !v2,
    {
      v2
    }
  )
  const cells = getProjectCellRows(rows, ctx.groupBy)
  return (
    <div className="bg-worktree-sidebar py-1.5 text-worktree-sidebar-foreground">
      {rows.map((row, index) => {
        const frame = projection.frames[index]
        const cell = cells[index]
        if (row.type === 'header') {
          const wrapped = (
            <div
              key={row.key}
              className={cn('relative', index > 0 && 'pt-1')}
              style={{ marginBottom: HEADER_ROW_TAIL_GAP }}
            >
              <div className="group flex h-[26px] items-center gap-1.5 pt-1 pl-2.5 pr-2">
                {row.repo ? <RepoMark repo={row.repo} size="md" /> : null}
                <div className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-4">
                  {row.label}
                </div>
                {row.repo ? (
                  <ProjectBotLinkPill projectId={row.repo.id} badgeColor={row.repo.badgeColor} />
                ) : null}
              </div>
            </div>
          )
          return withProjectCell(wrapped, cell, {
            top: index > 0 ? 4 : 0,
            bottom: getProjectCellBottomInset(row.type, cell?.place ?? 'middle', 0)
          })
        }
        const wrapped = (
          <div
            key={row.rowKey}
            className="relative"
            data-worktree-lineage-row={frame.guides ? '' : undefined}
            style={{
              paddingTop: frame.before,
              paddingBottom: frame.closing + frame.after
            }}
          >
            {frame.guides && (
              <LineageGuides guides={frame.guides} before={frame.before} hidden={false} />
            )}
            <div className="relative">{renderWorktreeItemRow(ctx, row, frame)}</div>
          </div>
        )
        return withProjectCell(wrapped, cell, {
          top: 0,
          bottom: getProjectCellBottomInset(row.type, cell?.place ?? 'middle', frame.after)
        })
      })}
    </div>
  )
}
