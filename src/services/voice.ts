export type VoiceOptions = {
  rate?: number
  pitch?: number
  voiceName?: string
}

export const speak = (text: string, options: VoiceOptions = {}) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    // Placeholder for server-side or unsupported environments.
    console.info(`[voice] ${text}`)
    return
  }

  const utterance = new SpeechSynthesisUtterance(text)
  const voices = window.speechSynthesis.getVoices()

  if (options.voiceName) {
    const match = voices.find((voice) => voice.name === options.voiceName)
    if (match) {
      utterance.voice = match
    }
  }

  utterance.rate = options.rate ?? 1
  utterance.pitch = options.pitch ?? 1

  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}
