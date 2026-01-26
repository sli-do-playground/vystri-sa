import { useRef, type PropsWithChildren } from 'react'
import { PersonEyesContainer } from '../eyes/PersonEyesContainer'
import { useEyes } from '../eyes/EyesProvider'
import type { TrackedPerson } from '../camera/types'

interface FrameProps extends PropsWithChildren {
  trackedPeople?: TrackedPerson[]
}

export const Frame = ({ children, trackedPeople = [] }: FrameProps) => {
  const frameRef = useRef<HTMLDivElement>(null)
  const { state } = useEyes()

  return (
    <div className="frame" ref={frameRef} data-mood={state.mood}>
      <div className="frame__bezel">
        <div className="frame__inner">{children}</div>
      </div>
      <PersonEyesContainer trackedPeople={trackedPeople} frameRef={frameRef} />
      <div className="frame__flames" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      {state.speech ? (
        <div className="frame__speech" key={state.speech.at}>
          {state.speech.text}
        </div>
      ) : null}
    </div>
  )
}
