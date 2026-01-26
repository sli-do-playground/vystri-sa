import { useRef, type PropsWithChildren, type ReactNode } from 'react'
import { Eyes } from '../eyes/Eyes'
import { PersonEyesContainer } from '../eyes/PersonEyesContainer'
import { useEyes } from '../eyes/EyesProvider'
import type { TrackedPerson } from '../camera/types'

type FrameProps = PropsWithChildren<{
  menu?: ReactNode
  trackedPeople?: TrackedPerson[]
}>

export const Frame = ({ children, menu, trackedPeople = [] }: FrameProps) => {
  const frameRef = useRef<HTMLDivElement>(null)
  const { state } = useEyes()
  const showTracked = trackedPeople.length > 0

  return (
    <div className="frame" ref={frameRef} data-mood={state.mood}>
      <div className="frame__bezel">
        <div className="frame__inner">{children}</div>
      </div>
      {menu ? <div className="frame__menu">{menu}</div> : null}
      {showTracked ? (
        <PersonEyesContainer trackedPeople={trackedPeople} frameRef={frameRef} />
      ) : (
        <Eyes frameRef={frameRef} />
      )}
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
