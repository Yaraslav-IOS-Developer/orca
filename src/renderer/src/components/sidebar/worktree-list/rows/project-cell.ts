import React from 'react'
import type { RenderRow } from '../listing/render-row'
import { HEADER_ROW_TAIL_GAP } from '../viewport/virtual-rows'
import { resolveProjectGroupHeaderColor } from './project-header-color'

export type ProjectCellPlace = 'first' | 'middle' | 'last' | 'only'

export type ProjectCellRow = {
  color: string
  place: ProjectCellPlace
}

// Why: cards are tight now, so the last card keeps this much room above the cell's bottom border.
const PROJECT_CELL_BOTTOM_PADDING = 3

export function getProjectCellBottomInset(
  rowType: RenderRow['type'],
  place: ProjectCellPlace,
  rowAfter: number
): number {
  if (rowType === 'header') {
    // Why: the header slot is taller than its box; the cell covers that tail so no gap shows before the first card.
    return place === 'only' ? 0 : -HEADER_ROW_TAIL_GAP
  }
  const closes = place === 'last' || place === 'only'
  return closes && rowType === 'item' ? Math.max(0, rowAfter - PROJECT_CELL_BOTTOM_PADDING) : 0
}

type CellIndex = { groupBy: string; byRow: readonly (ProjectCellRow | null)[] }

const cellIndexCache = new WeakMap<readonly RenderRow[], CellIndex>()

// Why: a project header and the rows under it read as one cell; this only marks rows, so row heights stay untouched.
export function getProjectCellRows(
  rows: readonly RenderRow[],
  groupBy: string
): readonly (ProjectCellRow | null)[] {
  const cached = cellIndexCache.get(rows)
  if (cached && cached.groupBy === groupBy) {
    return cached.byRow
  }
  const byRow: (ProjectCellRow | null)[] = Array.from({ length: rows.length }, () => null)
  let start = -1
  let color: string | undefined
  const close = (end: number): void => {
    if (start < 0 || !color) {
      start = -1
      return
    }
    for (let i = start; i <= end; i += 1) {
      const place: ProjectCellPlace =
        start === end ? 'only' : i === start ? 'first' : i === end ? 'last' : 'middle'
      byRow[i] = { color, place }
    }
    start = -1
  }
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]
    if (row.type === 'header' || row.type === 'host-header') {
      close(i - 1)
      color =
        row.type === 'header' && row.repo
          ? resolveProjectGroupHeaderColor({
              groupBy,
              headerKey: row.key,
              badgeColor: row.repo.badgeColor
            })
          : undefined
      start = color ? i : -1
    }
  }
  close(rows.length - 1)
  cellIndexCache.set(rows, { groupBy, byRow })
  return byRow
}

export function withProjectCell(
  element: React.JSX.Element,
  cell: ProjectCellRow | null,
  insets: { top: number; bottom: number }
): React.JSX.Element {
  if (!cell) {
    return element
  }
  const style: React.CSSProperties & Record<`--${string}`, string> = {
    ...element.props.style,
    '--project-cell-color': cell.color,
    '--project-cell-top': `${insets.top}px`,
    '--project-cell-bottom': `${insets.bottom}px`
  }
  return React.cloneElement(element, { 'data-project-cell': cell.place, style })
}
