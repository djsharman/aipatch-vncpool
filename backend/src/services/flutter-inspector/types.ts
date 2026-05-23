export interface ElementMapEntry {
  id: string
  type: string
  text?: string
  hint?: string
  key?: string
  x: number
  y: number
  width: number
  height: number
  center: { x: number; y: number }
  interactive: boolean
  enabled?: boolean
}

export interface ElementDetail extends ElementMapEntry {
  properties: Record<string, unknown>
  children: string[]
  parent?: string
}

export interface ElementMap {
  appWindow: {
    width: number
    height: number
    devicePixelRatio: number
  }
  elements: ElementMapEntry[]
}

export interface WidgetNode {
  valueId: string
  description: string
  children?: WidgetNode[]
  creationLocation?: { file: string; line: number; column: number; name?: string }
  textPreview?: string
  properties?: Array<{ name: string; description: string; value?: unknown }>
}

export interface PositionEntry {
  type: string
  x: number
  y: number
  width: number
  height: number
}

const INTERACTIVE_TYPES = new Set([
  'ElevatedButton', 'TextButton', 'OutlinedButton', 'FilledButton',
  'IconButton', 'FloatingActionButton', 'PopupMenuButton', 'DropdownButton',
  'TextField', 'TextFormField', 'Switch', 'Checkbox', 'Radio',
  'Slider', 'RangeSlider', 'ToggleButtons',
  'InkWell', 'GestureDetector', 'InkResponse', 'Listener',
  'ListTile', 'CheckboxListTile', 'SwitchListTile', 'RadioListTile',
  'Tab', 'TabBar', 'BottomNavigationBar', 'NavigationRail',
  'ExpansionTile', 'ExpansionPanel',
  'Dismissible', 'Draggable', 'LongPressDraggable',
  'CupertinoButton', 'CupertinoTextField', 'CupertinoSwitch', 'CupertinoSlider',
  'DropdownButtonFormField', 'Autocomplete',
])

export function isInteractiveType(type: string): boolean {
  return INTERACTIVE_TYPES.has(type)
}

export function extractText(node: WidgetNode): string | undefined {
  if (node.textPreview) return node.textPreview
  const match = node.description.match(/^Text\("(.+)"\)$/)
  if (match) return match[1]
  return undefined
}

export function extractKey(node: WidgetNode): string | undefined {
  if (node.properties) {
    const keyProp = node.properties.find(p => p.name === 'key')
    if (keyProp && keyProp.description !== 'null') return String(keyProp.description)
  }
  const match = node.description.match(/\[(\w+)\]/)
  if (match) return match[1]
  return undefined
}

export function getWidgetType(node: WidgetNode): string {
  if (node.creationLocation?.name) return node.creationLocation.name
  const match = node.description.match(/^(\w+)/)
  return match ? match[1] : node.description
}
