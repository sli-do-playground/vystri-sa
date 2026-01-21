import { useRef, type PropsWithChildren } from 'react'
import { Eyes } from '../eyes/Eyes'
import { useEyes } from '../eyes/EyesProvider'

export const Frame = ({ children }: PropsWithChildren) => {
  const frameRef = useRef<HTMLDivElement>(null)
  const { state } = useEyes()

  return (
    <div className="frame" ref={frameRef} data-mood={state.mood}>
      <div className="frame__bezel">
        <div className="frame__inner">{children}</div>
      </div>
      <Eyes frameRef={frameRef} />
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
