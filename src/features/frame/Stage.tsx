import type { PropsWithChildren } from 'react'

export const Stage = ({ children }: PropsWithChildren) => {
  return (
    <div className="stage">
      <div className="stage__content">{children}</div>
    </div>
  )
}
