import { useEffect, useState } from 'react'
import { eyesSceneMachine, type SceneSnapshot } from './sceneMachine'

export const useSceneStore = () => {
  const [snapshot, setSnapshot] = useState<SceneSnapshot>(() =>
    eyesSceneMachine.getSnapshot(),
  )

  useEffect(() => {
    return eyesSceneMachine.subscribe(() => {
      setSnapshot(eyesSceneMachine.getSnapshot())
    })
  }, [])

  return snapshot
}
