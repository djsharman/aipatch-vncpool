import { getClient } from './flutter-inspector/vm-client.js'
import { walkTree } from './flutter-inspector/positions.js'
import { getAppWindowGeometry } from './flutter-inspector/detect.js'
import type { ElementDetail, ElementMap } from './flutter-inspector/types.js'

export type {
  ElementMapEntry, ElementDetail, ElementMap,
  WidgetNode, PositionEntry,
} from './flutter-inspector/types.js'
export { extractText, extractKey, getWidgetType, isInteractiveType } from './flutter-inspector/types.js'
export { closeConnection } from './flutter-inspector/vm-client.js'
export { detectVmServiceUri } from './flutter-inspector/detect.js'

export async function inspectFlutterWidgets(
  vmServiceUri: string,
  displayNumber: number,
  filter: 'interactive' | 'text' | 'all',
): Promise<ElementMap> {
  const { client, isolateId } = await getClient(vmServiceUri)
  const windowGeom = await getAppWindowGeometry(displayNumber)

  let dpr = 1.0
  try {
    const flutterView = await client.call('ext.flutter.inspector.getDisplayRefreshRate', { isolateId }) as { result?: { devicePixelRatio?: number } }
    if (flutterView?.result?.devicePixelRatio) dpr = flutterView.result.devicePixelRatio
  } catch { /* DPR detection failed — use 1.0 (common for headless/Xvfb) */ }

  const elements = await walkTree(client, isolateId, filter, windowGeom.x, windowGeom.y, dpr)

  return {
    appWindow: { width: windowGeom.width, height: windowGeom.height, devicePixelRatio: dpr },
    elements,
  }
}

export async function inspectFlutterElement(
  vmServiceUri: string,
  elementId: string,
  displayNumber: number,
): Promise<ElementDetail | null> {
  const fullMap = await inspectFlutterWidgets(vmServiceUri, displayNumber, 'all')
  const element = fullMap.elements.find(e => e.id === elementId)
  if (!element) return null
  return { ...element, properties: {}, children: [], parent: undefined }
}
