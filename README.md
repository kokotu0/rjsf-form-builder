# RJSF Form Builder

[react-jsonschema-form](https://github.com/rjsf-team/react-jsonschema-form)(RJSF) 6 과 MUI 로 양식을 만들고 그리는 패키지입니다.
편집기(`FormBuilder`), 정의를 다루는 훅(`useFormBuilder`), 정의를 JSON Schema · UI Schema 로 바꾸는 순수 함수(`compileDefinition`),
저장한 양식을 그리는 `FormView` 가 들어 있습니다.

React 18 · 19, MUI 7 · 9, RJSF 6. MUI 6 은 `@rjsf/mui` 6 이 받지 않아 함께 설치되지 않습니다.

[설치](#설치) · [빠른 시작](#빠른-시작) · [정의와 스키마](#정의와-스키마) · [편집기](#편집기-formbuilder) · [훅](#훅-useformbuilder) · [그리기](#그리기-formview) ·
[저장 전 검사](#저장-전-검사) · [React 없이](#react-없이) · [서버에서 검사](#서버에서-검사) · [문구 바꾸기](#문구-바꾸기) · [아직 없는 것](#아직-없는-것)

## 설치

```bash
npm install @kokotu0/rjsf-form-builder
npm install @rjsf/core @rjsf/mui @rjsf/utils @rjsf/validator-ajv8
npm install @mui/material @mui/icons-material @emotion/react @emotion/styled
```

Next.js App Router 에서는 `"use client"` 를 적은 파일에서 가져옵니다.

## 빠른 시작

```tsx
import { useState } from "react"
import { FormBuilder, FormView, useFormBuilder } from "@kokotu0/rjsf-form-builder"

function App() {
  const builder = useFormBuilder()
  const [data, setData] = useState({})
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))", gap: 16 }}>
      <FormBuilder builder={builder} />
      <FormView schema={builder.schemas.jsonSchema} uiSchema={builder.schemas.uiSchema} formData={data} onChange={setData} />
    </div>
  )
}
```

### 저장하고 다시 열기

저장할 것은 둘입니다. `builder.form`(정의)은 다시 편집할 때, `builder.schemas`(스키마)는 양식을 그리고 서버에서 검사할 때 씁니다.

```tsx
import { useEffect } from "react"
import { FormBuilder, checkDefinition, useFormBuilder, type FormDefinition, type FormSchemas } from "@kokotu0/rjsf-form-builder"

function EditPage({ load, save }: { load: () => Promise<FormDefinition>; save: (form: FormDefinition, schemas: FormSchemas) => void }) {
  const builder = useFormBuilder()
  const { loadForm } = builder
  useEffect(() => {
    load().then((form) => loadForm(form))
  }, [load, loadForm])

  const problems = checkDefinition(builder.form)
  return (
    <>
      <FormBuilder builder={builder} />
      {problems.map((p, i) => (
        <p key={i}>{p.message}</p>
      ))}
      <button disabled={problems.length > 0} onClick={() => save(builder.form, builder.schemas)}>
        저장
      </button>
    </>
  )
}
```

`useFormBuilder(정의)` 는 처음 그릴 때 한 번만 읽습니다. 정의를 받아 오는 화면이라면 위처럼 `loadForm` 을 쓰거나, 받은 뒤에 그리세요.

## 정의와 스키마

```
FormDefinition { id, nextKey, sections, rules }
  └── SectionDefinition { id, name, title, description, type, fields, ui: { grid } }
        └── FieldDefinition { id, name, kind, required, schema, ui, extra }
```

- **data 는 평평합니다.** 섹션은 배치일 뿐이고 루트 uiSchema 의 `ui:options.sections` 에
  `{ title, fields, grid, description }` 로 적습니다. `ObjectFieldTemplate` 이 이것을 읽어 섹션마다 그립니다.
  항목을 다른 섹션으로 옮겨도 값 자리는 그대로입니다.
- **키는 `field1`, `field2` … 입니다.** `nextKey` 가 다음 번호이고 지운 번호는 다시 쓰지 않습니다.
  `useFormBuilder(정의, { keyOf })` 로 키 만드는 법을 바꿀 수 있습니다.
- **`kind`** 가 항목 종류입니다: `text` `textarea` `phone` `email` `number` `integer` `date` `select` `multiselect` `checkbox`.
- **선택지는 `{ value, label }` 입니다.** 저장하기 전에는 값이 이름을 따라가고, 저장한(잠긴) 항목은 이름을 바꿔도 값이 그대로입니다.
  `select` 는 `oneOf: [{ const, title }]`, `multiselect` 는 `items.oneOf` 와 `uniqueItems` 로 바뀝니다.
- **루트 `required`** 는 항목의 `required` 에서 만듭니다. `required` 는 키가 있는지만 보므로 필수인 글에는 `minLength: 1`,
  여러 개 선택에는 `minItems: 1`, 체크에는 `enum: [true]` 를 함께 싣습니다. 필수 체크는 "꼭 체크해야 함"(예: 동의)입니다.
- **`extra`** 의 `x-` 로 시작하는 설정을 항목 스키마에 그대로 싣습니다. 예: `{ "x-summary": "lead" }`.
- **전화번호** 는 입력한 그대로 둡니다. 숫자, `+`, `-`, 괄호, 점, 빈칸을 받습니다(`PHONE_PATTERN`).
- **글 길이**: `text` 는 기본 200자(최대 2000), `textarea` 는 기본 5000자(최대 20000). 1 보다 작으면 기본값을 쓰고 최대를 넘으면 최대로 자릅니다.
- **규칙 `oneOfRequired`**: 고른 항목 중 하나는 값이 있어야 합니다. 스키마에는 루트 `anyOf`
  (규칙이 여럿이면 `allOf` 안의 `anyOf`)와 `x-rules` 로 들어갑니다. 없는 항목을 가리키는 키는 빼고, 남는 항목이 없는 규칙은 싣지 않습니다.
  RJSF 6 은 루트 `anyOf` 를 고르기 상자로 그리므로, `FormView` 는 `renderSchema` 로 빼고 그린 뒤
  `rulesValidate` 로 같은 규칙을 검사합니다.

### 항목 종류 `kind`

| `kind` | 편집기 이름 | JSON Schema | 쓰는 설정 |
| --- | --- | --- | --- |
| `text` | 한 줄 글 | `string`, `maxLength` | `schema.maxLength`, `ui.placeholder` |
| `textarea` | 여러 줄 글 | `string`, `maxLength` | `schema.maxLength`, `ui.placeholder` |
| `phone` | 전화번호 | `string`, `pattern` | `ui.placeholder` |
| `email` | 이메일 | `string`, `format: email` | `ui.placeholder` |
| `number` `integer` | 숫자, 숫자(정수) | `number` `integer` | `schema.minimum` · `maximum`, `ui.placeholder` |
| `date` | 날짜 | `string`, `format: date` | |
| `select` | 선택 | `string`, `oneOf` | `schema.options`, `ui.widget`: `"select"` · `"radio"` |
| `multiselect` | 여러 개 선택 | `array`, `items.oneOf` | `schema.options` |
| `checkbox` | 체크 | `boolean` | |

모든 종류가 `schema.title`, `schema.description`, `required`, `extra` 를 씁니다.

### 섹션 종류 `type`

| `type` | 그리는 것 | 쓰는 설정 |
| --- | --- | --- |
| `fields` | 제목, 설명, 항목 | `fields`, `ui.grid`(한 줄에 놓는 수 1 ~ 3. 좁은 화면에서는 늘 한 줄에 하나) |
| `image` | 제목, 이미지 | `content: { url, file, alt, width, height }`, `ui.grid`(2 는 1/2 폭, 3 은 1/3 폭) |
| `description` | 제목, 글 | `description` |

- 편집기에서 올린 그림은 `content.file` 에 data URL 로 들어가고 `uiSchema` 에도 그대로 실립니다. 큰 사진은 `content.url` 에 주소로 넣으세요.
- `name` 은 앱이 섹션을 가리킬 때 쓰라고 둔 이름입니다. 이 패키지는 쓰지 않습니다.

## 편집기 `FormBuilder`

```tsx
<FormBuilder
  builder={builder}
  kinds={["text", "phone", "select"]}
  sectionTypes={["fields"]}
  renderFieldExtra={(field, update) => (
    <label>
      요약에 넣기
      <input type="checkbox" checked={!!field.extra?.["x-summary"]} onChange={(e) => update({ extra: { ...field.extra, "x-summary": e.target.checked || undefined } })} />
    </label>
  )}
/>
```

| prop | 기본값 | 뜻 |
| --- | --- | --- |
| `builder` | | `useFormBuilder` 가 돌려준 것. 없으면 안에서 만듭니다 |
| `initialForm` `keyOf` `locked` | | `builder` 가 없을 때만 씁니다. 뜻은 [훅](#훅-useformbuilder)과 같습니다 |
| `onChange(definition, schemas)` | | 고칠 때마다. 처음 값으로는 부르지 않습니다 |
| `onSchemaChange(jsonSchema)` `onUiSchemaChange(uiSchema)` | | 스키마가 바뀔 때마다. 처음 그릴 때도 부릅니다 |
| `kinds` | 모두 | 고를 수 있는 항목 종류. 새 항목은 `text`, 목록에 없으면 첫 종류로 만듭니다 |
| `sectionTypes` | 모두 | 고를 수 있는 섹션 종류. 하나면 고르기를 숨깁니다 |
| `showRules` | `true` | 규칙 편집 |
| `showKeys` | `true` | 항목 키(`field1`) 보이기 |
| `renderFieldExtra(field, update)` | | 항목 편집 아래에 붙일 것 |
| `icons` | MUI 아이콘 | `add` `remove` `up` `down` `drag` `expand` `collapse` 를 바꿉니다. 나머지는 기본값(`DEFAULT_ICONS`) |
| `selectedFieldId` | | 테두리로 드러낼 항목의 id 나 키 |
| `onFieldSelect(fieldId)` | | 항목을 누르거나 자판으로 펼칠 때 |

- 처음 정의나 `loadForm(정의)` 으로 읽은 정의에 든 항목(저장한 항목)은 잠깁니다. 종류와 키를 바꾸지 못하고, 선택지 이름을 바꿔도 값이 그대로입니다.
- 섹션을 지우거나 이미지 · 설명으로 바꾸면 항목은 옆 섹션으로 옮깁니다. 옮길 섹션이 없으면 할 수 없습니다. 항목을 지우면 규칙에서도 빠집니다.
- 항목은 같은 섹션 안에서 끌어 옮깁니다. 다른 섹션으로는 "위로 · 아래로"로 넘깁니다.
- 끌기는 마우스, 손가락, 자판(손잡이에서 스페이스 → 화살표 → 스페이스)으로 됩니다. 손가락으로 쓰는 화면에서는 단추가 44px 로 커집니다.
- 600px 보다 좁은 화면에서는 항목의 위로 · 아래로 · 지우기가 펼친 곳 아래에 있습니다.
- 색과 글꼴, 어두운 화면은 앱의 MUI 테마를 따릅니다.
- 편집기를 직접 짤 때는 `SectionEditor` `FieldEditor` `RulesEditor` 를 따로 쓸 수 있습니다. 상태는 모두 props 로 받습니다.

## 훅 `useFormBuilder`

```ts
const builder = useFormBuilder(정의, { keyOf: (n) => `q${n}`, onChange: (definition, schemas) => {} })
```

| 옵션 | 뜻 |
| --- | --- |
| `keyOf(n)` | 항목 키 만들기. 기본은 `field<번호>`(`defaultKey`) |
| `locked` | 종류와 키를 바꾸지 못하게 할 `Map<키, 종류>`. 기본은 처음 정의나 `loadForm` 으로 읽은 정의의 항목. 잠그지 않으려면 `new Map()` |
| `onChange(definition, schemas)` | 고칠 때마다. 처음 값으로는 부르지 않습니다 |

| 돌려주는 것 | 뜻 |
| --- | --- |
| `form` `schemas` | 정의와 `{ jsonSchema, uiSchema }` |
| `fields` | 섹션과 상관없이 늘어놓은 항목 |
| `locked` | 잠긴 키와 종류 |
| `addField(sectionId, field?)` | 항목을 끝에 더하고 돌려줍니다. 이미 쓰는 `name` 을 주면 번호로 매깁니다 |
| `updateField(sectionId, fieldId, updates)` | `name` 을 바꾸면 규칙도 따라옵니다. 비었거나 다른 항목이 쓰는 키로는 바뀌지 않습니다 |
| `setKind(fieldId, kind)` | 종류를 바꾸고 맞지 않는 설정을 비웁니다. 잠긴 항목은 그대로입니다 |
| `removeField(sectionId, fieldId)` | 규칙에서도 뺍니다 |
| `moveField(sectionId, fieldId, "up" \| "down")` | 섹션 끝에서 넘어가면 옆 섹션으로 갑니다 |
| `reorderField(sectionId, activeId, overId)` | 섹션 안에서 `overId` 자리로 |
| `addSection(section?)` `updateSection(id, updates)` `removeSection(id)` `moveSection(id, "up" \| "down")` `reorderSection(activeId, overId)` | 섹션을 다룹니다. 마지막 하나는 지워지지 않습니다 |
| `setRules(rules)` | 규칙을 통째로 바꿉니다 |
| `getSection(id)` `getField(sectionId, fieldId)` `toSchemas()` | 찾기, 지금 정의의 스키마 |
| `loadForm(definition, locked?)` | 다른 정의로 갈아 끼우고 그 항목을 잠급니다. 되돌리기라면 `loadForm(이전정의, builder.locked)` |
| `reset()` | 빈 정의로. 잠금도 없어집니다 |

코드로 만들 수도 있습니다:

```ts
const section = builder.addSection({ title: "문의", ui: { grid: 2 } })
builder.addField(section.id, { kind: "email", required: true, schema: { title: "이메일" } })
builder.addField(section.id, { kind: "select", schema: { title: "제품", options: [{ value: "sensor", label: "온도 센서" }] } })
```

## 그리기 `FormView`

```tsx
const ref = useRef<FormViewHandle>(null)

<FormView ref={ref} schema={jsonSchema} uiSchema={uiSchema} formData={data} onChange={setData} />
<button onClick={() => ref.current?.validate() && send(data)}>보내기</button>
```

| prop | 뜻 |
| --- | --- |
| `schema` `uiSchema` | 저장한 스키마 그대로 |
| `formData` `onChange(data)` | 값과 바뀔 때마다. `{ field1: "홍길동" }` 처럼 평평합니다 |
| `extraErrors` | 서버 오류. `{ field2: ["이미 접수된 번호입니다."] }`. 고쳐도 남으므로 `onChange` 에서 바뀐 키를 빼서 다시 넘기세요. `validate()` 의 결과에는 들지 않습니다 |
| `disabled` `readonly` | 둘 다 입력을 끕니다 |
| `idPrefix` | 한 화면에 양식이 둘일 때 입력 id 가 겹치지 않게. 기본 `root` |
| `widgets` | RJSF 위젯 바꾸기 |
| `messages` | 오류 문구. [문구 바꾸기](#문구-바꾸기) |
| `focusFirstError` | 검사에 걸리면 맨 위 오류의 입력으로 갑니다. 기본 `true` |
| `onSubmit(data)` | 양식 안의 제출 단추를 켰을 때 |

- `ref.current.validate()` 는 화면에 오류를 보이고 통과하면 `true` 를 돌려줍니다.
- 빈 값은 키를 빼거나 `undefined` 로 넘기세요. 필수가 아닌 이메일 · 전화번호 · 날짜에 `""` 를 넘기면 형식 오류가 됩니다.
- 양식 안에 제출 단추를 두려면 저장한 uiSchema 에 덮어 씁니다:

```tsx
<FormView
  schema={jsonSchema}
  uiSchema={{ ...uiSchema, "ui:submitButtonOptions": { norender: false, submitText: "보내기" } }}
  formData={data}
  onChange={setData}
  onSubmit={send}
/>
```

### RJSF `Form` 을 직접 쓸 때

```tsx
import Form from "@rjsf/mui"
import validator from "@rjsf/validator-ajv8"
import { FORM_STATE_BEHAVIOR, customTemplates, customWidgets, renderSchema, rulesValidate, transformErrors } from "@kokotu0/rjsf-form-builder"

const { schema, rules } = renderSchema(jsonSchema)
<Form
  schema={schema}
  uiSchema={uiSchema}
  templates={customTemplates}
  widgets={customWidgets}
  customValidate={rulesValidate(rules)}
  transformErrors={transformErrors}
  experimental_defaultFormStateBehavior={FORM_STATE_BEHAVIOR}
  validator={validator}
/>
```

- `FORM_STATE_BEHAVIOR` 는 선택에 첫 선택지를 미리 넣지 않게 합니다. 넣으면 필수 검사가 걸리지 않습니다.
- `customTemplates` 는 `ObjectFieldTemplate`(섹션 배치)과 `SubmitButton` 입니다.
- `customWidgets` 는 `phone`(`PhoneNumberWidget`, 전화번호 글자만 받음)과 `updown`(`UpDownWidget`, 증감 숫자)입니다.
  편집기로 만든 양식은 쓰지 않습니다. uiSchema 를 손으로 고칠 때 `"ui:widget": "phone"` 처럼 부릅니다.

## 저장 전 검사

`checkDefinition(builder.form)` 은 `{ fieldId?, message }` 목록을 돌려줍니다. 비면 저장해도 됩니다.

- 항목이 하나도 없음, 제목이 빔
- 키가 비었거나 겹침, 종류를 알 수 없음(0.1 에서 저장한 정의)
- 선택지가 없음, 이름이나 값이 빔, 값이 겹침
- 최솟값이 최댓값보다 큼
- 규칙의 항목이 둘보다 적음, 안내 문구가 빔

`fieldId` 를 `<FormBuilder selectedFieldId>` 에 넘기면 그 항목이 드러납니다.

## React 없이

```ts
import { compileDefinition, checkDefinition } from "@kokotu0/rjsf-form-builder/compile"
```

`/compile` 은 React 를 가져오지 않습니다(2KB). 서버나 node 시험에서 씁니다. 아래는 루트에서도 가져올 수 있습니다.

| 함수 | 뜻 |
| --- | --- |
| `compileDefinition(definition)` | 정의 → `{ jsonSchema, uiSchema }`. 편집 도중의 정의로도 늘 맞는 스키마를 냅니다 |
| `checkDefinition(definition)` | [저장 전 검사](#저장-전-검사) |
| `renderSchema(jsonSchema)` | 규칙을 뺀 그리기용 스키마와 규칙 `{ schema, rules }` |
| `brokenRules(rules, data)` | 어긴 규칙마다 `{ keys, message }` |
| `rulesValidate(rules)` | RJSF `customValidate` |
| `emptyDefinition()` | 빈 정의(항목 섹션 하나) |
| `fieldsOf(definition)` `kindsOf(definition)` | 항목 목록, `Map<키, 종류>`(`locked` 에 넘길 수 있음) |
| `tidyRules(definition)` | 없는 항목을 뺀 규칙 |
| `fieldJsonSchema(field)` `fieldUiSchema(field)` `ruleSchema(rules)` | `compileDefinition` 의 조각 |
| `isFilled(value)` `hasOptions(kind)` `defaultKey(n)` | 값이 있는지, 선택지를 쓰는 종류인지, 기본 키 |
| `uid()` | 정의를 손으로 만들 때 쓰는 임의 id. `/compile` 에만 있습니다 |

상수는 `FIELD_KINDS`(모든 종류), `TEXT_LIMITS`(글자 수 기본과 최대), `PHONE_PATTERN`, `FORM_STATE_BEHAVIOR` 입니다.
편집기에 보이는 이름 `KIND_LABELS` `SECTION_TYPE_LABELS` `SELECT_DISPLAY_LABELS` 는 루트에만 있습니다.

## 서버에서 검사

저장한 `jsonSchema` 를 그대로 씁니다. ajv 는 기본 설정이 `x-rules` 를 모르는 키워드로 막으므로 `strict: false` 가 필요합니다.

```ts
import Ajv from "ajv"
import addFormats from "ajv-formats"

const ajv = new Ajv({ allErrors: true, strict: false })
addFormats(ajv) // 없으면 이메일 · 날짜를 검사하지 않는다
const validate = ajv.compile(jsonSchema)
if (!validate(data)) console.log(validate.errors)
```

- Python 의 `jsonschema` 는 `x-` 설정을 그냥 지나칩니다. 이메일 · 날짜는 `format_checker` 를 넘겨야 봅니다.
- 규칙의 `anyOf` 는 키가 있는지만 봅니다. 여러 개 선택을 모두 풀면 `FormView` 도 빈 목록을 넘기므로, 화면과 같은 기준으로 보려면
  `brokenRules(jsonSchema["x-rules"] ?? [], data)` 를 함께 부르세요. 어긴 규칙을 돌려줍니다.
- 스키마에 없는 키는 막지 않습니다. 막으려면 `{ ...jsonSchema, additionalProperties: false }` 로 검사하세요.

## 문구 바꾸기

- **오류 문구** 는 한국어이고 항목마다 하나만 보입니다. `<FormView messages={{ required: () => "Required" }} />` 로 바꿉니다.
  키는 ajv 오류 이름(`required` `format` `pattern` `minLength` `maxLength` `minimum` `maximum` `minItems` `enum` `oneOf` `type` …)이고, 함수는 RJSF 오류를 받습니다.
  RJSF `Form` 을 직접 쓰면 `transformErrors={koreanErrors(messages)}` 입니다. 기본 문구는 `ERROR_MESSAGES` 에 있습니다.
- **규칙 문구** 는 규칙마다 편집기에서 적습니다. 처음 값은 `DEFAULT_RULE_MESSAGE` 입니다.
- **편집기 화면의 글** 은 한국어로만 나옵니다. 바꾸는 설정은 아직 없습니다.

## 아직 없는 것

- 조건부 항목(어떤 값일 때만 보이기), 반복되는 줄(배열)과 중첩, 여러 쪽으로 나누기
- 파일 첨부 항목, 기본값, 스키마에 `x-` 가 아닌 설정 싣기. 필요하면 `builder.schemas` 를 저장하기 전에 고쳐 씁니다
- 되돌리기. `onChange` 로 정의를 쌓아 두고 `loadForm(이전정의, builder.locked)` 으로 만들 수 있습니다
- 정의에 적힌 형식 버전. 0.1 정의는 `kind` 가 없는 것으로 알아봅니다

## 0.2.0 다음에 바뀐 것

- MUI 9 에 설치됩니다
- 필수인 글 · 여러 개 선택 · 체크가 빈 값으로 통과하지 않습니다. 이미 저장한 스키마는 정의를 다시 저장해야 바뀝니다
- `loadForm` 으로 읽은 항목이 잠깁니다. 되돌리기에는 `loadForm(이전정의, builder.locked)` 를 씁니다
- 저장하기 전에는 선택지 값이 이름을 따라갑니다
- `builder` 를 넘긴 `FormBuilder` 도 `onChange` 를 부릅니다
- `FormView` 가 검사에 걸리면 맨 위 오류로 갑니다. `focusFirstError={false}` 로 끕니다
- 편집기 단추의 `aria-label` 에 항목 제목이 들어갑니다

## 0.1 에서 바뀐 것 (0.2.0)

- data 를 섹션마다 중첩하지 않고 평평하게 둡니다. 0.1 정의와 스키마는 그대로 읽지 못합니다
- `FieldDefinition.kind`, `FormDefinition.nextKey`, `FormDefinition.rules`, `FieldDefinition.extra` 를 더했습니다
- `FieldSchema` 는 `title` `description` `maxLength` `minimum` `maximum` `options` 만 둡니다. `enum` · `enumNames` 는 `options` 로 바뀌었습니다
- 항목 키를 nanoid 대신 `field<번호>` 로 매깁니다
- 루트 `required` 를 항목의 필수에서 만듭니다(0.1 은 늘 빈 목록이었습니다)
- 전화번호 위젯이 `010-0000-0000` 꼴로 바꾸지 않습니다
- 파일 항목, 날짜+시간, URL, 비밀번호 형식, 슬라이더 · 증감 숫자 고르기, 섹션 배경색 · 머리 이미지를 뺐습니다. 증감 숫자 위젯은 `customWidgets.updown` 으로 남아 있습니다
- `FormBuilder` 의 `onChange` 가 `(definition, schemas)` 를 받습니다
- `FormView`, `RulesEditor`, `checkDefinition`, `renderSchema`, `rulesValidate`, `transformErrors` 를 더했습니다
- 화면 문구에서 그림 문자를 뺐습니다
- peer: MUI 6 · 7, RJSF 6

0.1 정의를 옮기려면 항목마다 `kind` 를 넣고 `enum` 을 `options` 로 바꿉니다. 키(`name`)는 그대로 두어야 받아 둔 값과 이어집니다.
받아 둔 값은 섹션마다 한 겹 싸여 있으므로 `Object.assign({}, ...Object.values(data))` 로 풉니다.

| 0.1 의 `schema` · `ui` | `kind` |
| --- | --- |
| `string` | `text` |
| `string`, `widget: "textarea"` · `"phone"` | `textarea` · `phone` |
| `string`, `format: "email"` · `"date"` | `email` · `date` |
| `string` 과 `enum` · `enumNames` | `select`, `options: [{ value, label }]` |
| `array` 와 `items.enum` | `multiselect`, `options` |
| `number` · `integer` · `boolean` | `number` · `integer` · `checkbox` |

## 개발

```bash
npm ci
npm run playground          # http://localhost:5180. src 를 바로 읽고 고치면 다시 그린다. PORT 로 바꾼다
npm run lint                # 타입 검사. 시험장과 예제도 함께 본다
npm run build && npm test   # 변환은 node 만으로, 편집기는 jsdom 에 그려서
```

## 라이선스

MIT
