import type { ElementMapEntry, PositionEntry, WidgetNode } from './types.js'
import type { VmServiceClient } from './vm-client.js'

const POSITION_EVAL_EXPR = '(() { final items = <String>[]; void v(Element e) { final ro = e.renderObject; if (ro is RenderBox && ro.hasSize && ro.attached) { try { final p = ro.localToGlobal(Offset.zero); final s = ro.size; items.add(e.widget.runtimeType.toString() + "," + p.dx.round().toString() + "," + p.dy.round().toString() + "," + s.width.round().toString() + "," + s.height.round().toString()); } catch (_) {} } e.visitChildren(v); } WidgetsBinding.instance.rootElement!.visitChildren(v); return items.join(";"); })()'

export async function getGlobalPositions(client: VmServiceClient, isolateId: string): Promise<PositionEntry[]> {
  const isoInfo = await client.call('getIsolate', { isolateId }) as { rootLib?: { id: string } }
  const rootLibId = isoInfo?.rootLib?.id
  if (!rootLibId) throw new Error('Cannot find root library for evaluate()')

  const evalResult = await client.call('evaluate', {
    isolateId,
    targetId: rootLibId,
    expression: POSITION_EVAL_EXPR,
  }) as { valueAsString?: string; valueAsStringIsTruncated?: boolean; id?: string }

  let posStr = evalResult?.valueAsString
  if (evalResult?.id && (!posStr || evalResult.valueAsStringIsTruncated)) {
    const obj = await client.call('getObject', { isolateId, objectId: evalResult.id }) as { valueAsString?: string }
    posStr = obj?.valueAsString ?? posStr
  }

  if (!posStr) return []

  const entries: PositionEntry[] = []
  for (const item of posStr.split(';')) {
    const parts = item.split(',')
    if (parts.length !== 5) continue
    entries.push({
      type: parts[0],
      x: parseInt(parts[1], 10),
      y: parseInt(parts[2], 10),
      width: parseInt(parts[3], 10),
      height: parseInt(parts[4], 10),
    })
  }
  return entries
}

export async function walkTree(
  client: VmServiceClient,
  isolateId: string,
  filter: string,
  windowOffsetX: number,
  windowOffsetY: number,
  dpr: number,
): Promise<ElementMapEntry[]> {
  const { walkWidgetTree } = await import('../flutter-tree-walker.js')
  const objectGroup = `vncpool_inspect_${Date.now()}`
  const treeResult = await client.call('ext.flutter.inspector.getRootWidgetSummaryTree', {
    isolateId, objectGroup,
  }) as { result: WidgetNode }
  const root = treeResult?.result ?? treeResult as unknown as WidgetNode
  if (!root) throw new Error('Failed to get widget tree root')

  const positions = await getGlobalPositions(client, isolateId)
  const elements = walkWidgetTree(root, positions, filter, windowOffsetX, windowOffsetY, dpr)

  try {
    await client.call('ext.flutter.inspector.disposeGroup', { isolateId, objectGroup })
  } catch { /* non-fatal */ }

  return elements
}
