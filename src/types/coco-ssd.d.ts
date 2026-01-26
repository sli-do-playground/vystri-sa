declare module '@tensorflow-models/coco-ssd' {
  export interface DetectedObject {
    bbox: [number, number, number, number]
    class: string
    score: number
  }

  export interface ObjectDetection {
    detect(
      input:
        | HTMLVideoElement
        | HTMLImageElement
        | HTMLCanvasElement
        | ImageData
        | OffscreenCanvas
        | ImageBitmap
    ): Promise<DetectedObject[]>
  }

  export function load(): Promise<ObjectDetection>
}
