/**
 * README 가 공개 API 를 빠뜨리지 않았는지 본다. 이름을 더하고 문서를 잊으면 여기서 걸린다.
 */
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { after, test } from "node:test"

import * as compile from "../dist/compile.mjs"
import { closeDom, pkg } from "./dom.mjs"

after(closeDom)

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")
const readme = read("README.md")
const has = (name) => new RegExp(`(^|[^\\w])${name}([^\\w]|$)`).test(readme)

test("내보내는 이름이 모두 README 에 있다", () => {
  assert.deepEqual([...Object.keys(pkg), ...Object.keys(compile)].filter((name) => !has(name)), [])
})

test("props · 옵션 · 돌려주는 것이 모두 README 에 있다", () => {
  const members = (source, name) => {
    const body = source.match(new RegExp(`export interface ${name} \\{\\n([\\s\\S]*?)\\n\\}`))[1]
    return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1])
  }
  const types = read("src/types.ts")
  for (const name of ["FormBuilderProps", "UseFormBuilderOptions", "UseFormBuilderReturn", "FormDefinition", "SectionDefinition", "FieldDefinition", "FieldSchema", "FieldUiSchema", "ImageContent", "FormBuilderIcons"]) {
    assert.deepEqual(members(types, name).filter((key) => !has(key)), [], name)
  }
  assert.deepEqual(members(read("src/components/FormView.tsx"), "FormViewProps").filter((key) => !has(key)), [])
})
