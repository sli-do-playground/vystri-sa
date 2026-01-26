export type VoiceOptions = {
  rate?: number
  pitch?: number
  lang?: string
  voiceName?: string
  voiceHints?: string[]
  langHints?: string[]
  volume?: number
}

type VoiceProfile = {
  rate: number
  pitch: number
  volume: number
  lang?: string
  voiceName?: string
  voiceHints?: string[]
  langHints?: string[]
}

const defaultProfile: VoiceProfile = {
  rate: 1.25,
  pitch: 0.7,
  volume: 1,
  lang: 'ru-RU',
  voiceHints: ['Russian', 'ru-RU', 'ru_', 'Milena', 'Yuri', 'Dmitry', 'Irina'],
  langHints: ['ru-RU', 'ru'],
}

let activeProfile: VoiceProfile = { ...defaultProfile }
let voicesCache: SpeechSynthesisVoice[] = []
let voicesPromise: Promise<SpeechSynthesisVoice[]> | null = null

const VOICE_LOAD_TIMEOUT_MS = 700

export const setVoiceProfile = (profile: Partial<VoiceProfile>) => {
  activeProfile = { ...activeProfile, ...profile }
}

const normalize = (value: string) => value.toLowerCase()

const getSpeechSynthesis = () => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null
  }
  return window.speechSynthesis
}

const refreshVoices = (synth: SpeechSynthesis) => {
  const voices = synth.getVoices()
  if (voices.length) {
    voicesCache = voices
  }
  return voices
}

const loadVoices = () => {
  const synth = getSpeechSynthesis()
  if (!synth) {
    return Promise.resolve([])
  }

  if (voicesCache.length) {
    return Promise.resolve(voicesCache)
  }

  const existing = refreshVoices(synth)
  if (existing.length) {
    return Promise.resolve(existing)
  }

  if (voicesPromise) {
    return voicesPromise
  }

  voicesPromise = new Promise((resolve) => {
    let settled = false
    let timeoutId: number | null = null

    const finalize = () => {
      if (settled) {
        return
      }
      settled = true
      if (timeoutId) {
        window.clearTimeout(timeoutId)
      }
      synth.removeEventListener('voiceschanged', handleVoicesChanged)
      voicesPromise = null
      resolve(refreshVoices(synth))
    }

    const handleVoicesChanged = () => {
      finalize()
    }

    synth.addEventListener('voiceschanged', handleVoicesChanged)
    timeoutId = window.setTimeout(finalize, VOICE_LOAD_TIMEOUT_MS)
  })

  return voicesPromise
}

const pickVoice = (
  voices: SpeechSynthesisVoice[],
  options: VoiceOptions,
  profile: VoiceProfile,
) => {
  if (!voices.length) {
    return null
  }

  if (options.voiceName) {
    const directMatch = voices.find((voice) => voice.name === options.voiceName)
    if (directMatch) {
      return directMatch
    }
  }

  if (profile.voiceName) {
    const profileMatch = voices.find(
      (voice) => voice.name === profile.voiceName,
    )
    if (profileMatch) {
      return profileMatch
    }
  }

  const nameHints = [
    ...(options.voiceHints ?? []),
    ...(profile.voiceHints ?? []),
  ].map(normalize)
  const langHints = [
    ...(options.langHints ?? []),
    ...(profile.langHints ?? []),
  ].map(normalize)

  const byName = nameHints.length
    ? voices.find((voice) =>
        nameHints.some((hint) => normalize(voice.name).includes(hint)),
      )
    : undefined
  if (byName) {
    return byName
  }

  const byLang = langHints.length
    ? voices.find((voice) =>
        langHints.some((hint) => normalize(voice.lang).includes(hint)),
      )
    : undefined
  if (byLang) {
    return byLang
  }

  const fallbackNameHints = ['english', 'en-us', 'united states']
  const fallbackLangHints = ['en-us']

  return (
    voices.find((voice) =>
      fallbackNameHints.some((hint) =>
        normalize(voice.name).includes(hint),
      ),
    ) ??
    voices.find((voice) =>
      fallbackLangHints.some((hint) => normalize(voice.lang).includes(hint)),
    ) ??
    null
  )
}

export const preloadVoices = () => {
  if (!getSpeechSynthesis()) {
    return
  }
  void loadVoices()
}

const getUtteranceLang = (
  options: VoiceOptions,
  voice: SpeechSynthesisVoice | null,
  profile: VoiceProfile,
) => {
  return (
    options.lang ??
    voice?.lang ??
    profile.lang ??
    profile.langHints?.[0] ??
    undefined
  )
}

const speakWithVoices = async (text: string, options: VoiceOptions) => {
  const synth = getSpeechSynthesis()
  if (!synth) {
    return
  }

  const voices = await loadVoices()
  const selectedVoice = pickVoice(voices, options, activeProfile)
  const utterance = new SpeechSynthesisUtterance(text)

  if (selectedVoice) {
    utterance.voice = selectedVoice
  }

  const utteranceLang = getUtteranceLang(options, selectedVoice, activeProfile)
  if (utteranceLang) {
    utterance.lang = utteranceLang
  }

  utterance.rate = options.rate ?? activeProfile.rate
  utterance.pitch = options.pitch ?? activeProfile.pitch
  utterance.volume = options.volume ?? activeProfile.volume

  synth.cancel()
  synth.speak(utterance)
}

export const speak = (text: string, options: VoiceOptions = {}) => {
  if (!getSpeechSynthesis()) {
    // Placeholder for server-side or unsupported environments.
    console.info(`[voice] ${text}`)
    return
  }

  void speakWithVoices(text, options)
}
