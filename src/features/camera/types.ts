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
