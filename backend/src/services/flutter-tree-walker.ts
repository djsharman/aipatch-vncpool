import {
  type WidgetNode,
  type PositionEntry,
  type ElementMapEntry,
  extractText,
  extractKey,
  getWidgetType,
  isInteractiveType,
} from './flutter-inspector.js'

interface IdCounter { value: number }
interface VisitContext {
  filter: string
  windowOffsetX: number
  windowOffsetY: number
  dpr: number
  positionsByType: Map<string, PositionEntry[]>
  typeCounters: Map<string, number>
  elements: ElementMapEntry[]
  idCounter: IdCounter
}

const shouldIncludeNode = (filter: string, isInteractive: boolean, isText: boolean): boolean => {
  if (filter === 'all') return true
  if (filter === 'interactive') return isInteractive
  return isText
}

interface BuildEntryArgs {
  node: WidgetNode
  type: string
  pos: PositionEntry
  windowOffsetX: number
  windowOffsetY: number
  dpr: number
  id: string
  isInteractive: boolean
}

const buildElementEntry = (args: BuildEntryArgs): ElementMapEntry => {
  const { node, type, pos, windowOffsetX, windowOffsetY, dpr, id, isInteractive } = args
  const screenX = Math.round(pos.x * dpr + windowOffsetX)
  const screenY = Math.round(pos.y * dpr + windowOffsetY)
  const screenW = Math.round(pos.width * dpr)
  const screenH = Math.round(pos.height * dpr)

  const entry: ElementMapEntry = {
    id, type,
    x: screenX, y: screenY, width: screenW, height: screenH,
    center: {
      x: Math.round(screenX + screenW / 2),
      y: Math.round(screenY + screenH / 2),
    },
    interactive: isInteractive,
  }

  const text = extractText(node)
  if (text) entry.text = text
  const key = extractKey(node)
  if (key) entry.key = key
  if (isInteractive) entry.enabled = true
  return entry
}

const consumePos = (ctx: VisitContext, type: string): PositionEntry | undefined => {
  const typeIndex = ctx.typeCounters.get(type) ?? 0
  ctx.typeCounters.set(type, typeIndex + 1)
  const posList = ctx.positionsByType.get(type)
  return posList ? posList[typeIndex] : undefined
}

const isRenderable = (pos: PositionEntry | undefined): pos is PositionEntry =>
  pos !== undefined && pos.width > 0 && pos.height > 0

const recordEntry = (ctx: VisitContext, node: WidgetNode, type: string, pos: PositionEntry, isInteractive: boolean): void => {
  const id = `widget_${String(ctx.idCounter.value++).padStart(3, '0')}`
  ctx.elements.push(buildElementEntry({
    node, type, pos,
    windowOffsetX: ctx.windowOffsetX,
    windowOffsetY: ctx.windowOffsetY,
    dpr: ctx.dpr, id, isInteractive,
  }))
}

const visitNode = (node: WidgetNode, ctx: VisitContext): void => {
  const type = getWidgetType(node)
  const isInteractive = isInteractiveType(type)
  const isText = type === 'Text' || type === 'RichText'

  const pos = consumePos(ctx, type)
  if (shouldIncludeNode(ctx.filter, isInteractive, isText) && isRenderable(pos)) {
    recordEntry(ctx, node, type, pos, isInteractive)
  }

  if (node.children) {
    for (const child of node.children) visitNode(child, ctx)
  }
}

const buildPositionsByType = (positions: PositionEntry[]): Map<string, PositionEntry[]> => {
  const map = new Map<string, PositionEntry[]>()
  for (const p of positions) {
    const list = map.get(p.type)
    if (list) list.push(p)
    else map.set(p.type, [p])
  }
  return map
}

export function walkWidgetTree(
  root: WidgetNode,
  positions: PositionEntry[],
  filter: string,
  windowOffsetX: number,
  windowOffsetY: number,
  dpr: number,
): ElementMapEntry[] {
  const ctx: VisitContext = {
    filter, windowOffsetX, windowOffsetY, dpr,
    positionsByType: buildPositionsByType(positions),
    typeCounters: new Map(),
    elements: [],
    idCounter: { value: 0 },
  }
  visitNode(root, ctx)
  return ctx.elements
}
