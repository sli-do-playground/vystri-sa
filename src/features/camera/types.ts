export interface PersonDetection {
  bbox: [number, number, number, number] // [x, y, width, height]
  score: number
  center: {
    x: number // normalized 0-1
    y: number // normalized 0-1
  }
}

export interface DetectionData {
  people: PersonDetection[]
  timestamp: number
  videoSize: {
    width: number
    height: number
  }
}

export interface TrackedPerson {
  id: number
  detection: PersonDetection
  color: string
  lastSeen: number
}

// 8-color palette for person identification
export const PERSON_COLORS = [
  '#FF6B6B', // coral
  '#4ECDC4', // turquoise
  '#FFD93D', // gold
  '#6BCB77', // mint
  '#A78BFA', // purple
  '#FB923C', // orange
  '#F472B6', // pink
  '#2DD4BF', // teal
] as const
