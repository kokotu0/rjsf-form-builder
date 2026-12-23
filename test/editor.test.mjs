/**
 * 편집기 시험. 빌드한 `dist/index.mjs` 를 jsdom 에 그린다.
 *
 *   npm run build && npm test
 */
import assert from "node:assert/strict"
import { after, test } from "node:test"

import { closeDom, drawEditor, field, form, heads, ruleOf, section } from "./dom.mjs"

after(closeDom)

test("손잡이에서는 브라우저가 화면을 밀지 않는다(손가락으로 끌 수 있다)", async () => {
  const view = await drawEditor({ initial: form([section("s1", [field("field1", "이름"), field("field2", "전화", "phone")])]) })
  const handles = [...view.host.querySelectorAll("[aria-roledescription]")]
  assert.equal(handles.length, 3) // 섹션 하나, 항목 둘
  for (const handle of handles) assert.equal(ruleOf(handle, "touch-action"), "none")
  await view.close()
})

test("좁은 화면에서 머리 줄의 단추는 펼친 곳으로 내려간다", async () => {
  const view = await drawEditor({ initial: form([section("s1", [field("field1", "이름"), field("field2", "전화", "phone")])]) })
  await view.click(heads(view.host)[1])
  await view.click(view.button("위로"))
  assert.deepEqual(view.builder.fields.map((f) => f.name), ["field2", "field1"])
  await view.click(view.button("항목 지우기"))
  assert.deepEqual(view.builder.fields.map((f) => f.name), ["field1"])
  await view.close()
})
