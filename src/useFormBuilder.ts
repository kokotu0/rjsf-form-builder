import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { compileDefinition, defaultKey, emptyDefinition, fieldsOf, hasOptions, kindsOf, tidyRules, uid } from "./compile"
import { TYPED_KINDS } from "./constants"
import type { FieldDefinition, FieldKind, FormDefinition, FormRule, SectionDefinition, UseFormBuilderOptions, UseFormBuilderReturn } from "./types"

function move<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

const firstOption = () => [{ value: "선택 1", label: "선택 1" }]

/** 종류를 바꿀 때 남길 것만 남긴다. 제목 · 설명 · 필수 · extra 는 그대로 */
function withKind(field: FieldDefinition, kind: FieldKind): FieldDefinition {
  const { title, description, options } = field.schema
  return {
    ...field,
    kind,
    schema: { title, description, ...(hasOptions(kind) ? { options: options?.length ? options : firstOption() } : {}) },
    // 선택에 안내 문구가 남으면 선택지처럼 보이는데 편집기에서 지울 수 없다
    ui: TYPED_KINDS.includes(kind) ? { placeholder: field.ui.placeholder } : {},
  }
}

const mapFields = (form: FormDefinition, change: (f: FieldDefinition) => FieldDefinition): FormDefinition => ({
  ...form,
  sections: form.sections.map((s) => ({ ...s, fields: s.fields.map(change) })),
})

const keysOf = (form: FormDefinition) => new Set(form.sections.flatMap((s) => s.fields.map((f) => f.name)))

/** index 섹션의 항목을 앞에서 가장 가까운 항목 섹션으로 보낸다. 앞에 없으면 뒤로, 아무 데도 없으면 null */
function sendFields(sections: SectionDefinition[], index: number): SectionDefinition[] | null {
  const { fields } = sections[index]
  if (fields.length === 0) return sections
  let to = index - 1
  while (to >= 0 && sections[to].type !== "fields") to -= 1
  if (to < 0) to = sections.findIndex((s, i) => i > index && s.type === "fields")
  if (to < 0) return null
  return sections.map((s, i) => (i === index ? { ...s, fields: [] } : i !== to ? s : { ...s, fields: to < index ? [...s.fields, ...fields] : [...fields, ...s.fields] }))
}

/**
 * 정의를 들고 고치는 훅. 그리는 것은 `FormBuilder` 가 하고, 직접 그려도 된다.
 *
 * - 항목 키는 `keyOf(nextKey)` 로 매기고 nextKey 를 올린다. 지운 번호는 다시 쓰지 않는다
 * - 키는 겹치지 않는다. 겹치면 스키마에서 항목 하나가 사라진다
 * - `locked` 의 키는 종류를 바꾸지 못한다. 기본은 처음 정의나 `loadForm` 으로 읽은 정의에 든 항목이다
 * - 정의가 바뀌면 `onChange(definition, schemas)` 를 부른다
 */
export const useFormBuilder = (initialForm?: FormDefinition, options: UseFormBuilderOptions = {}): UseFormBuilderReturn => {
  const [form, setForm] = useState<FormDefinition>(() => initialForm ?? emptyDefinition())
  const [saved, setSaved] = useState<ReadonlyMap<string, FieldKind>>(() => (initialForm ? kindsOf(initialForm) : new Map()))
  const locked = options.locked ?? saved
  const keyOf = options.keyOf ?? defaultKey

  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  const first = useRef(form)
  const schemas = useMemo(() => compileDefinition(form), [form])
  useEffect(() => {
    if (form !== first.current) latest.current.onChange?.(form, schemas)
  }, [form, schemas])

  // ============ 섹션 ============

  const addSection = useCallback((partial?: Partial<SectionDefinition>) => {
    const id = partial?.id ?? uid()
    const section: SectionDefinition = { id, title: "새 섹션", type: "fields", fields: [], ui: { grid: 1 }, ...partial, name: partial?.name || `section_${id}` }
    setForm((prev) => ({ ...prev, sections: [...prev.sections, section] }))
    return section
  }, [])

  const updateSection = useCallback((sectionId: string, updates: Partial<SectionDefinition>) => {
    setForm((prev) => {
      const index = prev.sections.findIndex((s) => s.id === sectionId)
      if (index < 0) return prev
      const next = prev.sections.map((s, i) => (i === index ? { ...s, ...updates } : s))
      // 항목 섹션이 아닌 것으로 바꾸면 항목은 옆 섹션으로 보낸다. 보낼 곳이 없으면 바꾸지 않는다
      const sections = next[index].type === "fields" ? next : sendFields(next, index)
      return sections ? { ...prev, sections } : prev
    })
  }, [])

  const removeSection = useCallback((sectionId: string) => {
    setForm((prev) => {
      const index = prev.sections.findIndex((s) => s.id === sectionId)
      const sections = index < 0 || prev.sections.length <= 1 ? null : sendFields(prev.sections, index)
      return sections ? { ...prev, sections: sections.filter((s) => s.id !== sectionId) } : prev
    })
  }, [])

  const moveSection = useCallback((sectionId: string, direction: "up" | "down") => {
    setForm((prev) => {
      const index = prev.sections.findIndex((s) => s.id === sectionId)
      return { ...prev, sections: move(prev.sections, index, index + (direction === "up" ? -1 : 1)) }
    })
  }, [])

  const reorderSection = useCallback((activeId: string, overId: string) => {
    setForm((prev) => ({
      ...prev,
      sections: move(prev.sections, prev.sections.findIndex((s) => s.id === activeId), prev.sections.findIndex((s) => s.id === overId)),
    }))
  }, [])

  // ============ 항목 ============

  // 같은 틱에 여럿을 더해도 키가 겹치지 않게 다음 번호와 쓰는 키를 따로 센다
  const nextKey = useRef(1)
  const taken = useRef(new Set<string>())
  useEffect(() => {
    nextKey.current = Math.max(nextKey.current, form.nextKey || 1)
    taken.current = keysOf(form)
  }, [form])

  const addField = useCallback(
    (sectionId: string, partial?: Partial<FieldDefinition>) => {
      const kind = partial?.kind ?? "text"
      let name = partial?.name ?? ""
      // nextKey 가 없거나 어긋난 정의(손으로 적은 것)도 있으므로 쓰는 키는 건너뛴다. keyOf 가 늘 같은 키를 주면 그만둔다
      for (let left = taken.current.size + 1; left > 0 && (!name || taken.current.has(name)); left--) {
        name = keyOf(nextKey.current)
        nextKey.current += 1
      }
      taken.current.add(name)
      const made: FieldDefinition = {
        id: uid(),
        required: false,
        ui: {},
        ...partial,
        kind,
        schema: { title: "새 항목", ...partial?.schema, ...(hasOptions(kind) ? { options: partial?.schema?.options ?? firstOption() } : {}) },
        name,
      }
      const after = nextKey.current
      setForm((prev) => ({
        ...prev,
        nextKey: Math.max(prev.nextKey || 1, after),
        sections: prev.sections.map((s) => (s.id === sectionId ? { ...s, fields: [...s.fields, made] } : s)),
      }))
      return made
    },
    [keyOf],
  )

  const updateField = useCallback(
    (_sectionId: string, fieldId: string, updates: Partial<FieldDefinition>) => {
      setForm((prev) => {
        const before = prev.sections.flatMap((s) => s.fields).find((f) => f.id === fieldId)
        if (!before) return prev
        // 잠긴 키는 이름과 종류를 그대로 둔다. 비었거나 다른 항목이 쓰는 키로도 바꾸지 않는다
        const fixed = locked.has(before.name)
        const name = fixed || !updates.name?.trim() || keysOf(prev).has(updates.name) ? before.name : updates.name
        const kind = fixed ? before.kind : (updates.kind ?? before.kind)
        const after = { ...(kind === before.kind ? before : withKind(before, kind)), ...updates, name, kind }
        const next = mapFields(prev, (f) => (f.id === fieldId ? after : f))
        // 규칙은 키로 항목을 가리키므로 함께 바꾼다
        return name === before.name ? next : { ...next, rules: prev.rules?.map((r) => ({ ...r, keys: r.keys.map((k) => (k === before.name ? name : k)) })) }
      })
    },
    [locked],
  )

  const setKind = useCallback(
    (fieldId: string, kind: FieldKind) => {
      setForm((prev) => mapFields(prev, (f) => (f.id !== fieldId || locked.has(f.name) || f.kind === kind ? f : withKind(f, kind))))
    },
    [locked],
  )

  const removeField = useCallback((_sectionId: string, fieldId: string) => {
    setForm((prev) => {
      const next = { ...prev, sections: prev.sections.map((s) => ({ ...s, fields: s.fields.filter((f) => f.id !== fieldId) })) }
      return { ...next, rules: tidyRules(next) }
    })
  }, [])

  const moveField = useCallback((_sectionId: string, fieldId: string, direction: "up" | "down") => {
    setForm((prev) => {
      const step = direction === "up" ? -1 : 1
      const at = prev.sections.findIndex((s) => s.fields.some((f) => f.id === fieldId))
      if (at < 0) return prev
      const fields = prev.sections[at].fields
      const index = fields.findIndex((f) => f.id === fieldId)
      if (index + step >= 0 && index + step < fields.length) {
        return { ...prev, sections: prev.sections.map((s, i) => (i === at ? { ...s, fields: move(fields, index, index + step) } : s)) }
      }
      let neighbour = at + step
      while (neighbour >= 0 && neighbour < prev.sections.length && prev.sections[neighbour].type !== "fields") neighbour += step
      if (neighbour < 0 || neighbour >= prev.sections.length) return prev
      const field = fields[index]
      return {
        ...prev,
        sections: prev.sections.map((s, i) => {
          if (i === at) return { ...s, fields: s.fields.filter((f) => f.id !== fieldId) }
          if (i === neighbour) return { ...s, fields: step > 0 ? [field, ...s.fields] : [...s.fields, field] }
          return s
        }),
      }
    })
  }, [])

  const reorderField = useCallback((sectionId: string, activeId: string, overId: string) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId ? { ...s, fields: move(s.fields, s.fields.findIndex((f) => f.id === activeId), s.fields.findIndex((f) => f.id === overId)) } : s,
      ),
    }))
  }, [])

  const setRules = useCallback((rules: FormRule[]) => setForm((prev) => ({ ...prev, rules })), [])

  // ============ 그 밖 ============

  const toSchemas = useCallback(() => compileDefinition(form), [form])
  const getSection = useCallback((sectionId: string) => form.sections.find((s) => s.id === sectionId), [form.sections])
  const getField = useCallback((sectionId: string, fieldId: string) => form.sections.find((s) => s.id === sectionId)?.fields.find((f) => f.id === fieldId), [form.sections])
  const reset = useCallback(() => (setSaved(new Map()), setForm(emptyDefinition())), [])
  const loadForm = useCallback((next: FormDefinition, lock?: ReadonlyMap<string, FieldKind>) => (setSaved(lock ?? kindsOf(next)), setForm(next)), [])
  const fields = useMemo(() => fieldsOf(form), [form])

  return {
    form,
    schemas,
    fields,
    locked,
    addSection,
    updateSection,
    removeSection,
    moveSection,
    reorderSection,
    addField,
    updateField,
    setKind,
    removeField,
    moveField,
    reorderField,
    setRules,
    toSchemas,
    getSection,
    getField,
    reset,
    loadForm,
  }
}

export default useFormBuilder
