import { useEffect, useRef } from "react"

type Find = (root: HTMLElement) => HTMLElement | null | undefined

/**
 * 목록에서 더하거나 지운 뒤 초점을 둘 곳. 두지 않으면 누른 단추와 함께 초점이 사라져
 * 자판이나 화면 낭독으로 쓰는 사람이 화면 맨 위로 튕긴다.
 * 돌려준 함수를 고치기와 함께 부르면, 다시 그린 뒤 찾아서 초점을 옮긴다.
 */
export function useFocusAfter() {
  const root = useRef<HTMLDivElement>(null)
  const find = useRef<Find | null>(null)
  useEffect(() => {
    if (!find.current || !root.current) return
    find.current(root.current)?.focus()
    find.current = null
  })
  const focusAfter = (next: Find) => {
    find.current = next
  }
  return [root, focusAfter] as const
}

/** `data-field` · `data-section` 으로 찾는다. id 에 어떤 글자가 와도 되게 선택자를 쓰지 않는다 */
export const byData = (root: HTMLElement, name: "field" | "section", id: string | undefined) => (id === undefined ? undefined : [...root.querySelectorAll<HTMLElement>(`[data-${name}]`)].find((e) => e.dataset[name] === id))
