import { useState, type ReactNode } from "react"
import { DndContext } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Box, Button, MenuItem, Stack, TextField, Typography } from "@mui/material"

import { GRID_CHOICES, SECTION_TYPE_LABELS } from "../constants"
import type { FieldDefinition, FieldKind, ImageContent, SectionDefinition, SectionType } from "../types"
import { ImageModal } from "./ImageModal"
import { SortableFieldEditor } from "./SortableFieldEditor"
import { useDrag } from "./drag"
import { useIcons } from "./icons"
import { DragHandle, ToolButton, readableHelp, tapHeight } from "./parts"

export interface SectionEditorProps {
  section: SectionDefinition
  isFirst: boolean
  isLast: boolean
  /** 섹션이 하나뿐이면 지우지 못한다 */
  canRemove: boolean
  /** 항목을 보낼 다른 섹션이 없으면 종류를 바꾸지 못한다. 기본 true */
  canChangeType?: boolean
  kinds: FieldKind[]
  sectionTypes: SectionType[]
  locked: ReadonlyMap<string, FieldKind>
  showKeys?: boolean
  /** 막 더한 항목. 펼친 채로 보인다 */
  openFieldId?: string | null
  selectedFieldId?: string | null
  onFieldSelect?: (fieldId: string | null) => void
  onUpdate: (sectionId: string, updates: Partial<SectionDefinition>) => void
  onRemove: (sectionId: string) => void
  onMove: (sectionId: string, direction: "up" | "down") => void
  onAddField: (sectionId: string) => void
  onUpdateField: (sectionId: string, fieldId: string, updates: Partial<FieldDefinition>) => void
  onKind: (fieldId: string, kind: FieldKind) => void
  onRemoveField: (sectionId: string, fieldId: string) => void
  onMoveField: (sectionId: string, fieldId: string, direction: "up" | "down") => void
  onReorderField: (sectionId: string, activeId: string, overId: string) => void
  renderFieldExtra?: (field: FieldDefinition, update: (updates: Partial<FieldDefinition>) => void) => ReactNode
  /** 섹션 끝에서 넘어갈 곳이 있는지. 첫 항목의 위, 끝 항목의 아래 단추에 쓴다 */
  hasPrevFields?: boolean
  hasNextFields?: boolean
  dragHandleProps?: Record<string, unknown>
}

/** 화면 낭독과 단추 이름에 쓰는 섹션 이름 */
export const sectionName = (section: SectionDefinition) => (section.title.trim() ? `${section.title.trim()} 섹션` : "제목 없는 섹션")

export const SectionEditor = ({
  section,
  isFirst,
  isLast,
  canRemove,
  canChangeType = true,
  kinds,
  sectionTypes,
  locked,
  showKeys,
  openFieldId,
  selectedFieldId,
  onFieldSelect,
  onUpdate,
  onRemove,
  onMove,
  onAddField,
  onUpdateField,
  onKind,
  onRemoveField,
  onMoveField,
  onReorderField,
  renderFieldExtra,
  hasPrevFields,
  hasNextFields,
  dragHandleProps,
}: SectionEditorProps) => {
  const icons = useIcons()
  // 여는 번호를 key 로 써서 열 때마다 저장된 값에서 시작한다. 취소한 입력이 남지 않게
  const [image, setImage] = useState({ open: false, times: 0 })
  const drag = useDrag(
    section.fields.map((f) => ({ id: f.id, title: f.schema.title.trim() || "제목 없음" })),
    (activeId, overId) => onReorderField(section.id, activeId, overId),
  )
  const name = sectionName(section)
  const content = section.content as ImageContent | undefined
  const imageSrc = content?.url || content?.file

  return (
    <Box role="group" aria-label={name} data-section={section.id} tabIndex={-1} sx={{ border: 1, borderColor: "divider", borderRadius: 1.5, bgcolor: "background.default", p: 1.5, mb: 2 }}>
      {/* 좁은 화면에서는 손잡이와 단추가 윗줄로 가고 입력이 폭을 다 쓴다 */}
      <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gridTemplateAreas: { xs: '"drag . tools" "form form form"', sm: '"drag form tools"' }, columnGap: 0.5, rowGap: 0.5, alignItems: "start", mb: 1 }}>
        {dragHandleProps && (
          <DragHandle {...dragHandleProps} aria-label={`${name} 끌어서 옮기기`} sx={{ gridArea: "drag", mt: { sm: 0.75 } }}>
            {icons.drag}
          </DragHandle>
        )}
        <Stack spacing={1} sx={{ gridArea: "form", minWidth: 0 }}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {sectionTypes.length > 1 && (
              <TextField select size="small" label="섹션 종류" disabled={!canChangeType} helperText={canChangeType ? undefined : "항목이 든 섹션이 하나뿐이라 바꿀 수 없습니다."} slotProps={readableHelp} value={section.type} onChange={(e) => onUpdate(section.id, { type: e.target.value as SectionType })} sx={{ flex: "1 1 110px" }}>
                {(sectionTypes.includes(section.type) ? sectionTypes : [section.type, ...sectionTypes]).map((t) => (
                  <MenuItem key={t} value={t}>
                    {SECTION_TYPE_LABELS[t]}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField size="small" label="섹션 제목" placeholder="비워 두면 제목 없이 보입니다" value={section.title} onChange={(e) => onUpdate(section.id, { title: e.target.value })} sx={{ flex: "6 1 180px" }} />
            {section.type !== "description" && (
              <TextField
                select
                size="small"
                label={section.type === "image" ? "크기" : "한 줄에"}
                value={section.ui.grid ?? 1}
                onChange={(e) => onUpdate(section.id, { ui: { ...section.ui, grid: Number(e.target.value) } })}
                sx={{ flex: "1 1 100px" }}
              >
                {GRID_CHOICES.map((n) => (
                  <MenuItem key={n} value={n}>
                    {section.type === "image" ? (n === 1 ? "전체" : `1/${n}`) : `${n}개`}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Stack>
          {section.type !== "image" && (
            <TextField
              size="small"
              label={section.type === "description" ? "설명 글" : "섹션 설명"}
              multiline={section.type === "description"}
              minRows={section.type === "description" ? 3 : undefined}
              value={section.description ?? ""}
              onChange={(e) => onUpdate(section.id, { description: e.target.value || undefined })}
            />
          )}
        </Stack>
        <Stack direction="row" spacing={0.5} sx={{ gridArea: "tools" }}>
          <ToolButton aria-label={`${name} 위로`} disabled={isFirst} onClick={() => onMove(section.id, "up")}>
            {icons.up}
          </ToolButton>
          <ToolButton aria-label={`${name} 아래로`} disabled={isLast} onClick={() => onMove(section.id, "down")}>
            {icons.down}
          </ToolButton>
          <ToolButton aria-label={`${name} 지우기`} disabled={!canRemove} onClick={() => onRemove(section.id)}>
            {icons.remove}
          </ToolButton>
        </Stack>
      </Box>

      {section.type === "fields" && (
        <>
          {section.fields.length === 0 ? (
            <Typography variant="body2" sx={{ color: "text.secondary", py: 2, textAlign: "center" }}>
              항목이 없습니다.
            </Typography>
          ) : (
            <DndContext {...drag}>
              <SortableContext items={section.fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                {section.fields.map((field, index) => (
                  <SortableFieldEditor
                    key={field.id}
                    field={field}
                    sectionId={section.id}
                    isFirst={index === 0 && !hasPrevFields}
                    isLast={index === section.fields.length - 1 && !hasNextFields}
                    locked={locked.has(field.name)}
                    kinds={kinds}
                    showKey={showKeys}
                    defaultExpanded={field.id === openFieldId}
                    isSelected={selectedFieldId === field.id}
                    onSelect={onFieldSelect ? () => onFieldSelect(field.id) : undefined}
                    onUpdate={onUpdateField}
                    onKind={onKind}
                    onRemove={onRemoveField}
                    onMove={onMoveField}
                    renderExtra={renderFieldExtra}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}
          <Button size="small" startIcon={icons.add} onClick={() => onAddField(section.id)} sx={tapHeight}>
            항목 추가
          </Button>
        </>
      )}

      {section.type === "image" && (
        <Box>
          {imageSrc && <Box component="img" src={imageSrc} alt={content?.alt ?? ""} sx={{ display: "block", maxWidth: "100%", maxHeight: 200, borderRadius: 1, mb: 1 }} />}
          <Button size="small" variant="outlined" onClick={() => setImage({ open: true, times: image.times + 1 })} sx={tapHeight}>
            {imageSrc ? "이미지 바꾸기" : "이미지 넣기"}
          </Button>
          <ImageModal key={image.times} open={image.open} onClose={() => setImage({ ...image, open: false })} onSave={(next) => onUpdate(section.id, { content: next })} initialContent={content} />
        </Box>
      )}
    </Box>
  )
}
