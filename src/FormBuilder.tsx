import { useEffect, useMemo, useRef, useState } from "react"
import { Box, Button, Stack } from "@mui/material"
import { DndContext } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"

import { FIELD_KINDS } from "./compile"
import { useFormBuilder } from "./useFormBuilder"
import { RulesEditor, SortableSectionEditor } from "./components"
import { sectionName } from "./components/SectionEditor"
import { useDrag } from "./components/drag"
import { byData, useFocusAfter } from "./components/focus"
import { DEFAULT_ICONS, IconsContext } from "./components/icons"
import { tapHeight } from "./components/parts"
import type { FormBuilderProps, SectionDefinition, SectionType } from "./types"

const ALL_SECTION_TYPES: SectionType[] = ["fields", "image", "description"]

/**
 * 양식 편집기. 섹션 → 항목 → 규칙 순으로 그린다.
 *
 * - `builder` 를 넘기면 그 훅을 그린다. 정의 · 스키마는 훅에서 읽는다
 * - 넘기지 않으면 `initialForm` 으로 안에서 만든다. 이때만 `initialForm` · `keyOf` · `locked` 를 쓴다
 * - `onChange` · `onSchemaChange` · `onUiSchemaChange` 는 어느 쪽이든 부른다
 */
const FormBuilder = ({
  builder: outer,
  initialForm,
  keyOf,
  locked,
  onChange,
  onSchemaChange,
  onUiSchemaChange,
  kinds = FIELD_KINDS,
  sectionTypes = ALL_SECTION_TYPES,
  showRules = true,
  showKeys = true,
  renderFieldExtra,
  icons,
  selectedFieldId,
  onFieldSelect,
}: FormBuilderProps) => {
  const own = useFormBuilder(initialForm, { keyOf, locked })
  const builder = outer ?? own
  const { form, schemas } = builder
  const [openFieldId, setOpenFieldId] = useState<string | null>(null)

  const listeners = useRef({ onChange, onSchemaChange, onUiSchemaChange })
  useEffect(() => {
    listeners.current = { onChange, onSchemaChange, onUiSchemaChange }
  })
  const first = useRef(form)
  useEffect(() => {
    // onChange 는 고쳤을 때만, 스키마 둘은 처음 그릴 때도 부른다
    if (form !== first.current) listeners.current.onChange?.(form, schemas)
    listeners.current.onSchemaChange?.(schemas.jsonSchema)
    listeners.current.onUiSchemaChange?.(schemas.uiSchema)
  }, [form, schemas])

  const drag = useDrag(
    form.sections.map((s) => ({ id: s.id, title: sectionName(s) })),
    builder.reorderSection,
  )

  const [root, focusAfter] = useFocusAfter()
  // 더하면 제목으로 간다. 골라 두어 바로 고쳐 쓸 수 있게 한다
  const addField = (sectionId: string) => {
    const { id } = builder.addField(sectionId, { kind: kinds.includes("text") ? "text" : kinds[0] })
    setOpenFieldId(id)
    focusAfter((el) => {
      const title = byData(el, "field", id)?.querySelector("input")
      title?.select()
      return title
    })
  }
  // 지우면 다음 것으로, 없으면 앞 것으로 간다
  const near = (ids: string[], id: string) => ids[ids.indexOf(id) + 1] ?? ids[ids.indexOf(id) - 1]
  const removeField = (sectionId: string, fieldId: string) => {
    const next = near(builder.getSection(sectionId)?.fields.map((f) => f.id) ?? [], fieldId)
    focusAfter((el) => byData(el, "field", next)?.querySelector<HTMLElement>("[aria-expanded]") ?? byData(el, "section", sectionId))
    builder.removeField(sectionId, fieldId)
  }
  const removeSection = (sectionId: string) => {
    const next = near(form.sections.map((s) => s.id), sectionId)
    focusAfter((el) => byData(el, "section", next))
    builder.removeSection(sectionId)
  }

  const mergedIcons = useMemo(() => ({ ...DEFAULT_ICONS, ...icons }), [icons])
  const fieldSections = form.sections.map((s) => s.type === "fields")
  // 지우거나 종류를 바꾸면 항목은 옆 섹션으로 간다. 보낼 곳이 없으면 할 수 없다
  const canSend = (section: SectionDefinition) => section.fields.length === 0 || fieldSections.filter(Boolean).length > 1
  // 항목 이름으로 고른 것도 받는다(미리보기에서 누른 항목)
  const selected = selectedFieldId ? (builder.fields.find((f) => f.id === selectedFieldId || f.name === selectedFieldId)?.id ?? null) : null

  return (
    <IconsContext.Provider value={mergedIcons}>
      <Box ref={root}>
        <DndContext {...drag}>
          <SortableContext items={form.sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
            {form.sections.map((section, index) => (
              <SortableSectionEditor
                key={section.id}
                section={section}
                isFirst={index === 0}
                isLast={index === form.sections.length - 1}
                canRemove={form.sections.length > 1 && canSend(section)}
                canChangeType={section.type !== "fields" || canSend(section)}
                kinds={kinds}
                sectionTypes={sectionTypes}
                locked={builder.locked}
                showKeys={showKeys}
                openFieldId={openFieldId}
                selectedFieldId={selected}
                onFieldSelect={onFieldSelect}
                onUpdate={builder.updateSection}
                onRemove={removeSection}
                onMove={builder.moveSection}
                onAddField={addField}
                onUpdateField={builder.updateField}
                onKind={builder.setKind}
                onRemoveField={removeField}
                onMoveField={builder.moveField}
                onReorderField={builder.reorderField}
                renderFieldExtra={renderFieldExtra}
                hasPrevFields={fieldSections.slice(0, index).some(Boolean)}
                hasNextFields={fieldSections.slice(index + 1).some(Boolean)}
              />
            ))}
          </SortableContext>
        </DndContext>

        <Stack direction="row" spacing={1} sx={{ mb: showRules ? 3 : 0 }}>
          <Button size="small" variant="outlined" startIcon={mergedIcons.add} onClick={() => builder.addSection({ type: sectionTypes.includes("fields") ? "fields" : (sectionTypes[0] ?? "fields") })} sx={tapHeight}>
            섹션 추가
          </Button>
        </Stack>

        {showRules && <RulesEditor rules={form.rules ?? []} fields={builder.fields} onChange={builder.setRules} />}
      </Box>
    </IconsContext.Provider>
  )
}

export { FormBuilder }
