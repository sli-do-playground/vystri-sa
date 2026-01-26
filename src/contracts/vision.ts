export type NormalizedPoint = {
  x: number
  y: number
}

type VisionEventBase = {
  source?: string
}

export type VisionEvent =
  | (VisionEventBase & {
      type: 'posture.bad'
      point: NormalizedPoint
      severity?: number
      snapshotUrl?: string
    })
  | (VisionEventBase & {
      type: 'posture.good'
      point?: NormalizedPoint
    })
  | (VisionEventBase & {
      type: 'movement.activity'
      point: NormalizedPoint
      intensity?: number
    })
  | (VisionEventBase & {
      type: 'movement.enter'
      point: NormalizedPoint
    })
  | (VisionEventBase & {
      type: 'movement.exit'
      point: NormalizedPoint
    })
  | (VisionEventBase & {
      type: 'cleanup.needed'
      point?: NormalizedPoint
    })
  | (VisionEventBase & {
      type: 'cleanup.ok'
    })
  | (VisionEventBase & {
      type: 'debug.note'
      message: string
      data?: Record<string, unknown>
    })
