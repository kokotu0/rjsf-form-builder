/**
 * 편집기 시험. 빌드한 `dist/index.mjs` 를 jsdom 에 그린다.
 *
 *   npm run build && npm test
 */
import assert from "node:assert/strict"
import { after, test } from "node:test"

import { React, closeDom, draw, drawEditor, field, form, heads, pkg, ruleOf, section } from "./dom.mjs"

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

const read = () => document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent ?? document.activeElement.tagName

test("단추 이름에 무엇을 옮기고 지우는지 들어 있다", async () => {
  const view = await drawEditor({ initial: contact() })
  const names = [...view.host.querySelectorAll("button[aria-label], [aria-roledescription]")].filter((e) => !e.hasAttribute("aria-hidden")).map((e) => e.getAttribute("aria-label"))
  assert.equal(new Set(names).size, names.length, "이름이 같은 단추가 있다")
  for (const name of ["이름 위로", "전화 아래로", "메일 지우기", "이름 끌어서 옮기기", "s1 섹션 위로", "규칙 1 지우기"]) assert.ok(names.includes(name), name)
  await view.close()
})

test("끌기 안내를 한국어로, id 가 아니라 제목으로 읽는다", async () => {
  const view = await drawEditor({ initial: contact() })
  const handle = view.byLabel("이름 끌어서 옮기기")[0]
  assert.match(document.getElementById(handle.getAttribute("aria-describedby")).textContent, /^스페이스나 엔터를 눌러 집고/)
  const press = (code) => view.run(() => (handle.dispatchEvent(new window.KeyboardEvent("keydown", { code, key: code, bubbles: true, cancelable: true })), new Promise((done) => setTimeout(done, 60))))
  await press("Space")
  const said = [...document.querySelectorAll("[role=status]")].map((e) => e.textContent).join(" ")
  assert.match(said, /^\s*이름 (집음\. )?3개 중 1번째/)
  await press("Escape")
  await view.close()
})

test("자판으로 항목을 골라도 onFieldSelect 를 부른다", async () => {
  const picked = []
  const view = await drawEditor({ initial: contact(), props: { onFieldSelect: (id) => picked.push(id) } })
  const head = heads(view.host)[0]
  assert.equal(head.tagName, "BUTTON") // 엔터 · 스페이스가 클릭이 된다
  await view.click(head)
  assert.deepEqual(picked, ["id-field1"])
  await view.close()
})

test("지우거나 더한 뒤 초점이 가까운 곳에 남는다", async () => {
  const view = await drawEditor({ initial: { ...contact(), sections: [...contact().sections, section("s2", [])] } })
  const go = async (node) => (node.focus(), await view.click(node))
  await go(view.byLabel("전화 지우기")[0])
  assert.match(read(), /^메일/) // 다음 항목
  await go(view.byLabel("메일 지우기")[0])
  assert.match(read(), /^이름/) // 뒤에 없으면 앞 항목
  await go(view.byLabel("규칙 1 지우기")[0])
  assert.equal(read(), "규칙")
  await go(view.byLabel("s2 섹션 지우기")[0])
  assert.equal(read(), "s1 섹션")
  await go(view.button("항목 추가"))
  assert.equal(document.activeElement.value, "새 항목")
  await view.close()
})

test("항목을 보낼 섹션이 없으면 다른 종류를 고를 수 없고 까닭이 보인다", async () => {
  for (const [sections, blocked] of [[contact().sections, true], [[...contact().sections, section("s2", [])], false]]) {
    const view = await drawEditor({ initial: { ...contact(), sections } })
    await view.run(() => view.host.querySelector("[role=combobox]").dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0 })))
    const image = [...document.querySelectorAll("[role=option]")].find((e) => e.textContent.startsWith("이미지"))
    assert.equal(image.getAttribute("aria-disabled") === "true", blocked)
    assert.equal(image.textContent, blocked ? "이미지 (항목을 옮길 다른 섹션이 없습니다)" : "이미지")
    await view.close()
  }
})

test("FormView 는 검사에 걸리면 맨 위 오류로 간다", async () => {
  const options = [{ value: "a", label: "가" }]
  const fields = [field("field1", "이름"), field("field2", "제품", "select", { required: true, schema: { title: "제품", options } }), field("field3", "메모", "textarea", { required: true })]
  const { jsonSchema, uiSchema } = pkg.compileDefinition(form([section("s1", fields)]))
  for (const [formData, role] of [[{}, "combobox"], [{ field2: "a" }, null]]) {
    const ref = React.createRef()
    const view = await draw(React.createElement(pkg.FormView, { ref, schema: jsonSchema, uiSchema, formData, onChange() {} }))
    await view.run(() => assert.equal(ref.current.validate(), false))
    assert.equal(document.activeElement.getAttribute("role"), role)
    assert.equal(document.activeElement.tagName, role ? "DIV" : "TEXTAREA")
    await view.close()
  }
})

test("kinds · sectionTypes 로 좁히면 새로 더하는 것도 그 안에서 만든다", async () => {
  const image = section("s2", [], { type: "image" })
  const view = await drawEditor({ initial: { ...contact(), sections: [...contact().sections, image] }, props: { kinds: ["number", "date"], sectionTypes: ["description", "fields"] } })
  await view.click(view.button("항목 추가"))
  assert.equal(view.builder.fields.at(-1).kind, "number")
  // 저장한 섹션의 종류가 목록에 없어도 비어 보이지 않는다
  assert.deepEqual([...view.host.querySelectorAll("[role=combobox]")].filter((e) => e.textContent === "이미지").length, 1)
  await view.close()
  for (const [sectionTypes, type] of [[["description"], "description"], [[], "fields"]]) {
    const only = await drawEditor({ initial: contact(), props: { sectionTypes } })
    await only.click(only.button("섹션 추가"))
    assert.equal(only.builder.form.sections.at(-1).type, type)
    await only.close()
  }
})

test("onChange 는 builder 를 넘겨도 고칠 때마다 부른다", async () => {
  const outside = []
  const view = await drawEditor({ initial: contact(), props: { onChange: (definition, schemas) => outside.push([definition.nextKey, Object.keys(schemas.jsonSchema.properties).length]) } })
  assert.deepEqual(outside, []) // 처음 값으로는 부르지 않는다
  await view.click(view.button("항목 추가"))
  assert.deepEqual(outside, [[10, 4]])
  await view.close()
  const inside = []
  const own = await draw(React.createElement(pkg.FormBuilder, { initialForm: contact(), onChange: (definition) => inside.push(definition.nextKey) }))
  await own.click(own.button("항목 추가"))
  assert.deepEqual(inside, [10]) // 두 번 부르지 않는다
  await own.close()
})

test("이미지: 너비 · 높이가 양식에 쓰이고, 주소를 고치면 미리보기가 다시 보인다", async () => {
  const view = await drawEditor({ initial: form([section("s1", [field("field1", "이름")]), section("s2", [], { type: "image" })]) })
  const dialog = () => document.querySelector("[role=dialog]")
  const input = (label) => [...dialog().querySelectorAll("label")].find((l) => l.textContent === label).parentElement.querySelector("input")
  await view.click(view.button("이미지 넣기"))
  await view.type(input("이미지 URL"), "https://x.test/typo")
  await view.run(() => dialog().querySelector("img").dispatchEvent(new window.Event("error")))
  assert.match(dialog().textContent, /불러오지 못했습니다/)
  await view.type(input("이미지 URL"), "https://x.test/a.png")
  assert.equal(dialog().querySelector("img").src, "https://x.test/a.png")
  await view.type(input("너비"), "120")
  await view.type(input("높이"), "50%")
  await view.click(view.button("저장"))
  const { jsonSchema, uiSchema } = view.builder.schemas
  assert.deepEqual(uiSchema["ui:options"].sections[1], { type: "image", title: "s2", fields: [], grid: 1, src: "https://x.test/a.png", width: 120, height: "50%" })
  const shown = await draw(React.createElement(pkg.FormView, { schema: jsonSchema, uiSchema, formData: {}, onChange() {} }))
  assert.deepEqual([shown.host.querySelector("img").style.width, shown.host.querySelector("img").style.height], ["120px", "50%"])
  await shown.close()
  await view.close()
})
