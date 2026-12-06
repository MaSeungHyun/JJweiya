import { createContext } from 'react'

/** 폰 프레임 요소. 다이얼로그를 화면 전체가 아니라 프레임 안에 띄우려고 쓴다. */
export const FrameContext = createContext<HTMLElement | null>(null)
