import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PropsWithChildren,
  type ReactNode,
} from 'react'
import { Eyes } from '../eyes/Eyes'
import { PersonEyesContainer } from '../eyes/PersonEyesContainer'
import { useEyes } from '../eyes/EyesProvider'
import type { TrackedPerson } from '../camera/types'

type FrameProps = PropsWithChildren<{
  menu?: ReactNode
  trackedPeople?: TrackedPerson[]
  useTrackedEyes?: boolean
}>

type MenuShift = {
  x: number
  y: number
}

type Rect = {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}

type MenuSide = 'left' | 'right'

type MenuLock = {
  active: boolean
  side: MenuSide | null
  target: MenuShift
}

const MENU_GAP = 8
const MENU_MARGIN = 6
const OVERLAP_TRIGGER_RATIO = 0.14
const OVERLAP_CLEAR_RATIO = 0.03
const OVERLAP_REEVAL_RATIO = 0.22
const STICKY_DISTANCE = 14
const STICKY_EASE = 0.22
const THROTTLE_MS = 100

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const toRect = (rect: DOMRect): Rect => ({
  left: rect.left,
  right: rect.right,
  top: rect.top,
  bottom: rect.bottom,
  width: rect.width,
  height: rect.height,
})

const offsetRect = (rect: Rect, dx: number, dy: number): Rect => ({
  left: rect.left + dx,
  right: rect.right + dx,
  top: rect.top + dy,
  bottom: rect.bottom + dy,
  width: rect.width,
  height: rect.height,
})

const getOverlapArea = (a: Rect, b: Rect) => {
  const width = Math.min(a.right, b.right) - Math.max(a.left, b.left)
  if (width <= 0) {
    return 0
  }
  const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  if (height <= 0) {
    return 0
  }
  return width * height
}

const lerp = (start: number, end: number, t: number) =>
  start + (end - start) * t

const computeTargetShift = (
  side: MenuSide,
  eye: Rect,
  baseMenuRect: Rect,
  frameRect: Rect,
): MenuShift => {
  const minX = frameRect.left - baseMenuRect.left + MENU_MARGIN
  const maxX = frameRect.right - baseMenuRect.right - MENU_MARGIN
  const nextX = clamp(
    side === 'right'
      ? eye.right - baseMenuRect.left + MENU_GAP
      : eye.left - baseMenuRect.right - MENU_GAP,
    minX,
    maxX,
  )

  let nextY = 0
  const shiftedRect = offsetRect(baseMenuRect, nextX, 0)
  if (getOverlapArea(shiftedRect, eye) > 0) {
    const desiredY = eye.bottom - baseMenuRect.top + MENU_GAP
    const maxY = frameRect.bottom - baseMenuRect.bottom - MENU_MARGIN
    nextY = clamp(desiredY, 0, maxY)
  }

  return { x: nextX, y: nextY }
}

export const Frame = ({
  children,
  menu,
  trackedPeople = [],
  useTrackedEyes = true,
}: FrameProps) => {
  const frameRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const lastMeasureRef = useRef<number>(0)
  const shiftRef = useRef<MenuShift>({ x: 0, y: 0 })
  const lockRef = useRef<MenuLock>({
    active: false,
    side: null,
    target: { x: 0, y: 0 },
  })
  const [menuShift, setMenuShift] = useState<MenuShift>({ x: 0, y: 0 })
  const { state } = useEyes()
  const showTracked = useTrackedEyes && trackedPeople.length > 0
  const hasMenu = Boolean(menu)

  const updateShift = useCallback((next: MenuShift) => {
    const current = shiftRef.current
    if (Math.abs(current.x - next.x) < 2.5 && Math.abs(current.y - next.y) < 2.5) {
      return
    }
    shiftRef.current = next
    setMenuShift(next)
  }, [])

  const measureMenu = useCallback(() => {
    const now = performance.now()
    if (now - lastMeasureRef.current < THROTTLE_MS) {
      return
    }
    lastMeasureRef.current = now

    const frame = frameRef.current
    const menuElement = menuRef.current
    if (!frame || !menuElement) {
      return
    }

    const eyeElements = frame.querySelectorAll<HTMLElement>(
      '.eyes, .person-eyes',
    )
    if (eyeElements.length === 0) {
      lockRef.current = { active: false, side: null, target: { x: 0, y: 0 } }
      updateShift({ x: 0, y: 0 })
      return
    }

    const frameRect = toRect(frame.getBoundingClientRect())
    const menuRect = toRect(menuElement.getBoundingClientRect())
    const baseMenuRect = offsetRect(
      menuRect,
      -shiftRef.current.x,
      -shiftRef.current.y,
    )

    const menuArea = Math.max(1, baseMenuRect.width * baseMenuRect.height)
    let bestBaseOverlap = 0
    let bestBaseEye: Rect | null = null
    let bestCurrentOverlap = 0
    let bestCurrentEye: Rect | null = null
    const currentRect = offsetRect(
      baseMenuRect,
      shiftRef.current.x,
      shiftRef.current.y,
    )

    eyeElements.forEach((eye) => {
      const eyeRect = toRect(eye.getBoundingClientRect())
      const baseOverlap = getOverlapArea(baseMenuRect, eyeRect)
      if (baseOverlap > bestBaseOverlap) {
        bestBaseOverlap = baseOverlap
        bestBaseEye = eyeRect
      }
      const currentOverlap = getOverlapArea(currentRect, eyeRect)
      if (currentOverlap > bestCurrentOverlap) {
        bestCurrentOverlap = currentOverlap
        bestCurrentEye = eyeRect
      }
    })

    if (!bestBaseEye && !bestCurrentEye) {
      lockRef.current = { active: false, side: null, target: { x: 0, y: 0 } }
      updateShift({ x: 0, y: 0 })
      return
    }

    const baseRatio = bestBaseOverlap / menuArea
    const currentRatio = bestCurrentOverlap / menuArea
    const isCentered =
      Math.abs(shiftRef.current.x) < 0.5 &&
      Math.abs(shiftRef.current.y) < 0.5

    if (currentRatio <= OVERLAP_CLEAR_RATIO) {
      if (baseRatio <= OVERLAP_CLEAR_RATIO) {
        lockRef.current = { active: false, side: null, target: { x: 0, y: 0 } }
        updateShift({ x: 0, y: 0 })
      }
      return
    }

    if (!lockRef.current.active && isCentered && baseRatio < OVERLAP_TRIGGER_RATIO) {
      return
    }

    const preferredEye: Rect | null =
      bestCurrentOverlap >= bestBaseOverlap ? bestCurrentEye : bestBaseEye
    const targetEye = preferredEye ?? bestCurrentEye ?? bestBaseEye

    if (!targetEye) {
      lockRef.current = { active: false, side: null, target: { x: 0, y: 0 } }
      updateShift({ x: 0, y: 0 })
      return
    }

    const resolvedEye = targetEye as Rect
    const baseCenterX = (baseMenuRect.left + baseMenuRect.right) / 2
    const eyeCenterX = (resolvedEye.left + resolvedEye.right) / 2

    if (!lockRef.current.active) {
      const side: MenuSide = eyeCenterX <= baseCenterX ? 'right' : 'left'
      lockRef.current = {
        active: true,
        side,
        target: computeTargetShift(side, resolvedEye, baseMenuRect, frameRect),
      }
    } else if (currentRatio >= OVERLAP_REEVAL_RATIO) {
      const side =
        lockRef.current.side ?? (eyeCenterX <= baseCenterX ? 'right' : 'left')
      lockRef.current = {
        active: true,
        side,
        target: computeTargetShift(side, resolvedEye, baseMenuRect, frameRect),
      }
    }

    const { target } = lockRef.current
    const currentShift = shiftRef.current
    const smoothX =
      Math.abs(target.x - currentShift.x) < STICKY_DISTANCE
        ? currentShift.x
        : lerp(currentShift.x, target.x, STICKY_EASE)
    const smoothY =
      Math.abs(target.y - currentShift.y) < STICKY_DISTANCE
        ? currentShift.y
        : lerp(currentShift.y, target.y, STICKY_EASE)

    updateShift({ x: smoothX, y: smoothY })
  }, [updateShift])

  const scheduleMeasure = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current)
    }
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null
      measureMenu()
    })
  }, [measureMenu])

  useLayoutEffect(() => {
    if (!hasMenu) {
      lockRef.current = { active: false, side: null, target: { x: 0, y: 0 } }
      updateShift({ x: 0, y: 0 })
      return
    }
    scheduleMeasure()
  }, [hasMenu, scheduleMeasure, state.track, trackedPeople, updateShift])

  useLayoutEffect(() => {
    if (!hasMenu) {
      return undefined
    }
    const frame = frameRef.current
    const menuElement = menuRef.current
    if (!frame || !menuElement) {
      return undefined
    }

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => scheduleMeasure())
      observer.observe(frame)
      observer.observe(menuElement)
      return () => observer.disconnect()
    }

    const handleResize = () => scheduleMeasure()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [hasMenu, scheduleMeasure])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const menuStyle = {
    '--menu-shift-x': `${menuShift.x}px`,
    '--menu-shift-y': `${menuShift.y}px`,
  } as CSSProperties

  return (
    <div className="frame" ref={frameRef} data-mood={state.mood}>
      <div className="frame__bezel">
        <div className="frame__inner">{children}</div>
      </div>
      {menu ? (
        <div className="frame__menu" ref={menuRef} style={menuStyle}>
          {menu}
        </div>
      ) : null}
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
