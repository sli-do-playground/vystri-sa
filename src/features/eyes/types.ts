export type EyesMood = 'calm' | 'alert' | 'happy' | 'angry' | 'sleepy'

export type EyesPoint = {
  x: number
  y: number
}

export type EyesCommand =
  | { type: 'mood'; mood: EyesMood }
  | { type: 'look'; point: EyesPoint }
  | { type: 'track'; point: EyesPoint }
  | { type: 'focus'; point: EyesPoint }
  | { type: 'speak'; text: string }
  | { type: 'reset' }

export type EyesSpeech = {
  text: string
  at: number
}

export type EyesState = {
  mood: EyesMood
  track: EyesPoint
  lookAt: EyesPoint | null
  speech: EyesSpeech | null
  auto: boolean
}
