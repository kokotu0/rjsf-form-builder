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

const contact = () => form([section("s1", [field("field1", "이름"), field("field2", "전화", "phone"), field("field3", "메일", "email")])], [{ type: "oneOfRequired", keys: ["field2", "field3"], message: "둘 중 하나" }])
const open = { locked: new Map() }

test("키를 바꾸면 규칙이 따라오고, 겹치거나 빈 키로는 바꾸지 않는다", async () => {
  const view = await drawEditor({ initial: contact(), options: open })
  const names = () => view.builder.fields.map((f) => f.name)
  await view.run(() => view.builder.updateField("s1", "id-field2", { name: "phone" }))
  assert.deepEqual(names(), ["field1", "phone", "field3"])
  assert.deepEqual(view.builder.form.rules[0].keys, ["phone", "field3"])
  await view.run(() => view.builder.updateField("s1", "id-field3", { name: "phone", required: true }))
  await view.run(() => view.builder.updateField("s1", "id-field1", { name: " " }))
  assert.deepEqual(names(), ["field1", "phone", "field3"])
  assert.equal(view.builder.fields[2].required, true) // 나머지 고침은 들어간다
  await view.close()
})

test("다음 번호가 없거나 어긋난 정의에 더해도 키가 겹치지 않는다", async () => {
  for (const nextKey of [undefined, 1]) {
    const view = await drawEditor({ initial: { ...contact(), nextKey } })
    await view.run(() => {
      view.builder.addField("s1")
      view.builder.addField("s1", { name: "email" })
      view.builder.addField("s1", { name: "email" })
    })
    assert.deepEqual(view.builder.fields.map((f) => f.name), ["field1", "field2", "field3", "field4", "email", "field5"])
    assert.equal(view.builder.form.nextKey, 6)
    await view.close()
  }
})

test("loadForm 으로 읽은 항목은 잠기고, 앞 정의의 잠금은 남지 않는다", async () => {
  const view = await drawEditor({ initial: form([section("old", [field("other", "옛 항목")])]) })
  assert.deepEqual([...view.builder.locked.keys()], ["other"])
  await view.run(() => view.builder.loadForm(contact()))
  assert.deepEqual([...view.builder.locked.keys()], ["field1", "field2", "field3"])
  await view.run(() => view.builder.setKind("id-field1", "number"))
  assert.equal(view.builder.fields[0].kind, "text")
  // 되돌리기: 잠금을 그대로 넘기면 아직 저장하지 않은 항목은 잠기지 않는다
  await view.run(() => view.builder.addField("s1"))
  await view.run(() => view.builder.loadForm(view.builder.form, view.builder.locked))
  assert.equal(view.builder.locked.has(view.builder.fields[3].name), false)
  await view.run(() => view.builder.reset())
  assert.equal(view.builder.locked.size, 0)
  await view.close()
})

test("종류를 바꾸거나 선택을 더할 때 선택지와 안내 문구가 맞다", async () => {
  const view = await drawEditor({ initial: contact(), options: open })
  const first = [{ value: "선택 1", label: "선택 1" }]
  await view.run(() => view.builder.addField("s1", { kind: "select", schema: { title: "제품" } }))
  assert.deepEqual(view.builder.fields[3].schema, { title: "제품", options: first })
  await view.run(() => view.builder.updateField("s1", "id-field1", { ui: { placeholder: "홍길동" } }))
  await view.run(() => view.builder.updateField("s1", "id-field1", { kind: "select" }))
  assert.deepEqual(view.builder.fields[0].schema.options, first)
  assert.deepEqual(view.builder.schemas.uiSchema.field1, { "ui:widget": "select" })
  await view.close()
})

test("항목 섹션을 다른 종류로 바꾸면 항목은 가장 가까운 앞 섹션으로 간다", async () => {
  const view = await drawEditor({ initial: form([section("s1", [field("a", "가")]), section("s2", [field("b", "나")]), section("s3", [field("c", "다")])]) })
  await view.run(() => view.builder.updateSection("s3", { type: "image" }))
  assert.deepEqual(view.builder.form.sections.map((s) => s.fields.map((f) => f.name)), [["a"], ["b", "c"], []])
  await view.close()
})

test("저장하기 전에는 선택지 값이 이름을 따라가고, 저장한 항목은 그대로다", async () => {
  const pick = () => form([section("s1", [field("field1", "제품", "select", { schema: { title: "제품", options: [{ value: "선택 1", label: "선택 1" }, { value: "KR", label: "한국" }] } })])])
  for (const [options, first] of [[open, "온도 센서"], [undefined, "선택 1"]]) {
    const view = await drawEditor({ initial: pick(), options })
    await view.click(heads(view.host)[0])
    for (const typed of ["", "온", "온도 센서"]) await view.type(view.byLabel("선택지 1")[0], typed)
    await view.type(view.byLabel("선택지 2")[0], "대한민국")
    assert.deepEqual(view.builder.fields[0].schema.options, [{ value: first, label: "온도 센서" }, { value: "KR", label: "대한민국" }])
    await view.close()
  }
})
