import { EventEmitter } from 'events'

export const poolEvents = new EventEmitter()
poolEvents.setMaxListeners(200) // one per connected browser tab

export function notifyChange(): void {
  poolEvents.emit('change')
}
