/**
 * 편집기 시험에 쓰는 화면. jsdom 위에 빌드한 `dist/index.mjs` 를 그린다.
 */
import { JSDOM } from "jsdom"

const dom = new JSDOM('<!doctype html><html lang="ko"><body></body></html>', { url: "http://localhost/", pretendToBeVisual: true })
const { window } = dom
const put = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
put("window", window)
put("document", window.document)
put("navigator", window.navigator)
for (const name of Object.getOwnPropertyNames(window)) if (/^(HTML|SVG|DOM|Document|ShadowRoot|Node|Element|Event|Mutation|Keyboard|Mouse|Focus|Input|getComputedStyle|(request|cancel)AnimationFrame)/.test(name) && !(name in globalThis)) put(name, window[name])
put("IS_REACT_ACT_ENVIRONMENT", true)

export const React = (await import("react")).default
const { act } = React
const { createRoot } = await import("react-dom/client")
export const pkg = await import("../dist/index.mjs")

const roots = new Set()

/** 그리고, 누르고, 읽는 데 쓰는 것을 돌려준다 */
export async function draw(element) {
  const host = window.document.body.appendChild(window.document.createElement("div"))
  const root = createRoot(host)
  roots.add(root)
  await act(async () => root.render(element))
  return {
    host,
    run: (work) => act(async () => work()),
    rerender: (next) => act(async () => root.render(next)),
    click: (node) => act(async () => node.click()),
    type: (input, value) =>
      act(async () => {
        const proto = input.tagName === "TEXTAREA" ? window.HTMLTextAreaElement : window.HTMLInputElement
        Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(input, value)
        input.dispatchEvent(new window.Event("input", { bubbles: true }))
      }),
    byLabel: (text) => [...window.document.querySelectorAll("[aria-label]")].filter((e) => e.getAttribute("aria-label") === text),
    button: (text) => [...window.document.querySelectorAll("button")].find((b) => b.textContent.trim() === text),
    close: () => act(async () => (roots.delete(root), root.unmount(), host.remove())),
  }
}

/** 훅을 바깥에서 만들어 편집기에 넘긴다. `current` 로 훅을 읽는다 */
export async function drawEditor({ initial, options, props } = {}) {
  const held = {}
  const Host = () => {
    held.current = pkg.useFormBuilder(initial, options)
    return React.createElement(pkg.FormBuilder, { builder: held.current, ...props })
  }
  return { ...(await draw(React.createElement(Host))), get builder() { return held.current } }
}

/** 그 요소에 걸린 스타일 규칙의 값. jsdom 의 getComputedStyle 은 touch-action 을 모른다 */
export const ruleOf = (node, name) =>
  [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => /^\.[\w-]+$/.test(rule.selectorText ?? "") && node.matches(rule.selectorText))
    .map((rule) => rule.style.getPropertyValue(name))
    .filter(Boolean)
    .at(-1)

/** 항목마다 펼치고 접는 머리 줄 */
export const heads = (host) => [...host.querySelectorAll("[aria-expanded]")].filter((e) => e.getAttribute("role") !== "combobox")

export const field = (name, title, kind = "text", more = {}) => ({ id: `id-${name}`, name, kind, required: false, schema: { title }, ui: {}, ...more })
export const section = (id, fields, more = {}) => ({ id, name: id, title: id, type: "fields", ui: { grid: 1 }, fields, ...more })
export const form = (sections, rules = []) => ({ id: "form", nextKey: 9, sections, rules })

/** 실패해서 닫지 못한 것까지 치운다. 열린 창의 타이머가 남으면 시험이 끝나지 않는다 */
export const closeDom = async () => {
  await act(async () => roots.forEach((root) => root.unmount()))
  window.close()
}
