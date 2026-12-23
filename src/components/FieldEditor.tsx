import { useRef, useState, type ReactNode } from "react"
import { Box, Button, Checkbox, Collapse, FormControlLabel, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material"

import { TEXT_LIMITS, hasOptions } from "../compile"
import { KIND_LABELS, SELECT_DISPLAY_LABELS, TYPED_KINDS } from "../constants"
import type { FieldDefinition, FieldKind, FieldOption } from "../types"
import { useFocusAfter } from "./focus"
import { useIcons } from "./icons"
import { DragHandle, ToolButton, readableHelp, tapHeight } from "./parts"

export interface FieldEditorProps {
  field: FieldDefinition
  sectionId: string
  isFirst: boolean
  isLast: boolean
  /** 저장한 항목. 종류를 바꾸지 못한다 */
  locked?: boolean
  kinds: FieldKind[]
  showKey?: boolean
  isSelected?: boolean
  defaultExpanded?: boolean
  onSelect?: () => void
  onUpdate: (sectionId: string, fieldId: string, updates: Partial<FieldDefinition>) => void
  onKind: (fieldId: string, kind: FieldKind) => void
  onRemove: (sectionId: string, fieldId: string) => void
  onMove: (sectionId: string, fieldId: string, direction: "up" | "down") => void
  renderExtra?: (field: FieldDefinition, update: (updates: Partial<FieldDefinition>) => void) => ReactNode
  dragHandleProps?: Record<string, unknown>
}

const numberOrUndefined = (text: string) => (text.trim() === "" || isNaN(Number(text)) ? undefined : Number(text))

/** `fixed` 는 저장한 항목이다. 이름을 바꿔도 값은 그대로 둔다 */
function OptionsEditor({ options, fixed, onChange }: { options: FieldOption[]; fixed?: boolean; onChange: (options: FieldOption[]) => void }) {
  const icons = useIcons()
  const [draft, setDraft] = useState("")
  const [root, focusAfter] = useFocusAfter()
  const input = useRef<HTMLInputElement>(null)
  const taken = options.some((o) => o.value === draft.trim())
  // 저장하기 전에는 값이 이름을 따라간다. 처음 넣어 주는 "선택 1" 이 값으로 굳지 않게
  const rename = (o: FieldOption, label: string): FieldOption => ({ value: !fixed && o.value === o.label.trim() ? label.trim() : o.value, label })
  const twin = (o: FieldOption) => options.some((x) => x !== o && x.value === o.value)
  const add = () => {
    const label = draft.trim()
    if (!label || taken) return
    onChange([...options, { value: label, label }])
    setDraft("")
    input.current?.focus() // 이어서 더 넣을 수 있게. 휴대폰에서는 자판이 닫히지 않는다
  }
  return (
    <Box ref={root} role="group" aria-label="선택지" tabIndex={-1} sx={{ outline: "none" }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        선택지
      </Typography>
      <Stack spacing={0.75} sx={{ mt: 0.5 }}>
        {options.map((o, i) => (
          <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
            <TextField
              size="small"
              value={o.label}
              onChange={(e) => onChange(options.map((x, j) => (j === i ? rename(x, e.target.value) : x)))}
              sx={{ flex: 1 }}
              slotProps={{ htmlInput: { "aria-label": `선택지 ${i + 1}` } }}
              error={!o.label.trim() || twin(o)}
              helperText={twin(o) ? "같은 선택지가 있습니다." : o.label.trim() !== o.value ? `저장하는 값: ${o.value}` : undefined}
            />
            <Tooltip title="선택지 빼기">
              <Box component="span" sx={{ display: "flex", alignItems: "center", height: 40 }}>
                <ToolButton aria-label={`선택지 ${i + 1} 빼기`} disabled={options.length <= 1} onClick={() => (focusAfter((group) => group), onChange(options.filter((_, j) => j !== i)))}>
                  {icons.remove}
                </ToolButton>
              </Box>
            </Tooltip>
          </Stack>
        ))}
        <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
          <TextField
            size="small"
            inputRef={input}
            placeholder="선택지 이름"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault()
                add()
              }
            }}
            error={taken}
            helperText={taken ? "같은 선택지가 있습니다." : undefined}
            sx={{ flex: 1 }}
            slotProps={{ htmlInput: { "aria-label": "새 선택지" } }}
          />
          <Button size="small" variant="outlined" onClick={add} disabled={!draft.trim() || taken} sx={{ height: 40 }}>
            추가
          </Button>
        </Stack>
      </Stack>
    </Box>
  )
}

/** 항목 하나. 머리 줄을 누르면 펼치고 접는다 */
export const FieldEditor = ({
  field,
  sectionId,
  isFirst,
  isLast,
  locked,
  kinds,
  showKey = true,
  isSelected,
  defaultExpanded = false,
  onSelect,
  onUpdate,
  onKind,
  onRemove,
  onMove,
  renderExtra,
  dragHandleProps,
}: FieldEditorProps) => {
  const icons = useIcons()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const update = (updates: Partial<FieldDefinition>) => onUpdate(sectionId, field.id, updates)
  const setSchema = (patch: Partial<FieldDefinition["schema"]>) => update({ schema: { ...field.schema, ...patch } })
  const setUi = (patch: Partial<FieldDefinition["ui"]>) => update({ ui: { ...field.ui, ...patch } })
  const kind = field.kind
  const title = field.schema.title.trim() || "제목 없음"

  return (
    <Box
      role="group"
      aria-label={title}
      data-field={field.id}
      onClick={onSelect}
      sx={{ border: 1, borderColor: isSelected ? "primary.main" : "divider", borderRadius: 1, bgcolor: "background.paper", mb: 1, overflow: "hidden" }}
    >
      <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", p: 0.5, minHeight: 44 }}>
        {dragHandleProps && (
          <DragHandle {...dragHandleProps} aria-label={`${title} 끌어서 옮기기`} onClick={(e) => e.stopPropagation()}>
            {icons.drag}
          </DragHandle>
        )}
        <Box
          component="button"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          sx={{ ...tapHeight, border: 0, bgcolor: "transparent", color: "inherit", font: "inherit", textAlign: "left", flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", alignContent: "center", columnGap: 1, cursor: "pointer", px: 0, py: 0.5, pl: dragHandleProps ? 0 : 1 }}
        >
          {/* 자리가 모자라면 제목은 온전히 두고 나머지가 아랫줄로 내려간다 */}
          <Typography component="span" variant="body2" noWrap sx={{ fontWeight: 500, minWidth: 0, maxWidth: "100%" }}>
            {title}
          </Typography>
          <Stack component="span" direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
            {field.required && (
              <Typography variant="caption" sx={{ color: "error.main", flexShrink: 0 }}>
                필수
              </Typography>
            )}
            <Typography variant="caption" noWrap sx={{ color: "text.secondary", flexShrink: 0 }}>
              {KIND_LABELS[kind]}
            </Typography>
            {showKey && (
              <Typography variant="caption" noWrap sx={{ color: "text.secondary", fontFamily: "monospace", minWidth: 0 }}>
                {field.name}
              </Typography>
            )}
          </Stack>
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ display: { xs: "none", sm: "flex" } }}>
          <ToolButton aria-label={`${title} 위로`} disabled={isFirst} onClick={(e) => (e.stopPropagation(), onMove(sectionId, field.id, "up"))}>
            {icons.up}
          </ToolButton>
          <ToolButton aria-label={`${title} 아래로`} disabled={isLast} onClick={(e) => (e.stopPropagation(), onMove(sectionId, field.id, "down"))}>
            {icons.down}
          </ToolButton>
          <ToolButton aria-label={`${title} 지우기`} onClick={(e) => (e.stopPropagation(), onRemove(sectionId, field.id))}>
            {icons.remove}
          </ToolButton>
        </Stack>
        {/* 머리 줄 단추와 하는 일이 같다. 자판과 화면 낭독에는 머리 줄 하나만 둔다 */}
        <ToolButton aria-hidden tabIndex={-1} onClick={(e) => (e.stopPropagation(), setExpanded((v) => !v))}>
          {expanded ? icons.collapse : icons.expand}
        </ToolButton>
      </Stack>

      <Collapse in={expanded} unmountOnExit>
        <Stack spacing={1.5} sx={{ px: 1.5, pb: 1.5, pt: 1, borderTop: 1, borderColor: "divider" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <TextField size="small" label="제목" value={field.schema.title} onChange={(e) => setSchema({ title: e.target.value })} sx={{ flex: 2 }} />
            <TextField
              select
              size="small"
              label="종류"
              value={kind}
              onChange={(e) => onKind(field.id, e.target.value as FieldKind)}
              disabled={locked}
              helperText={locked ? "저장한 뒤에는 바꿀 수 없습니다." : undefined}
              slotProps={readableHelp}
              sx={{ flex: 1, minWidth: 140 }}
            >
              {(kinds.includes(kind) ? kinds : [kind, ...kinds]).map((k) => (
                <MenuItem key={k} value={k}>
                  {KIND_LABELS[k]}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <TextField size="small" label="설명" value={field.schema.description ?? ""} onChange={(e) => setSchema({ description: e.target.value || undefined })} />

          {TYPED_KINDS.includes(kind) && (
            <TextField size="small" label="안내 문구" value={field.ui.placeholder ?? ""} onChange={(e) => setUi({ placeholder: e.target.value || undefined })} />
          )}

          {(kind === "text" || kind === "textarea") && (
            <TextField
              size="small"
              type="number"
              label="최대 글자 수"
              value={field.schema.maxLength ?? ""}
              placeholder={String(TEXT_LIMITS[kind][0])}
              error={field.schema.maxLength !== undefined && !(field.schema.maxLength >= 1 && field.schema.maxLength <= TEXT_LIMITS[kind][1])}
              helperText={`1 ~ ${TEXT_LIMITS[kind][1].toLocaleString()}`}
              onChange={(e) => setSchema({ maxLength: numberOrUndefined(e.target.value) })}
              slotProps={{ htmlInput: { min: 1, max: TEXT_LIMITS[kind][1] } }}
              sx={{ maxWidth: 180 }}
            />
          )}

          {(kind === "number" || kind === "integer") && (
            <Stack direction="row" spacing={1}>
              <TextField size="small" type="number" label="최솟값" value={field.schema.minimum ?? ""} onChange={(e) => setSchema({ minimum: numberOrUndefined(e.target.value) })} sx={{ flex: 1 }} />
              <TextField size="small" type="number" label="최댓값" value={field.schema.maximum ?? ""} onChange={(e) => setSchema({ maximum: numberOrUndefined(e.target.value) })} sx={{ flex: 1 }} />
            </Stack>
          )}

          {kind === "select" && (
            <TextField select size="small" label="보이는 모양" value={field.ui.widget === "radio" ? "radio" : "select"} onChange={(e) => setUi({ widget: e.target.value as "select" | "radio" })} sx={{ maxWidth: 200 }}>
              {(["select", "radio"] as const).map((w) => (
                <MenuItem key={w} value={w}>
                  {SELECT_DISPLAY_LABELS[w]}
                </MenuItem>
              ))}
            </TextField>
          )}

          {hasOptions(kind) && <OptionsEditor options={field.schema.options ?? []} fixed={locked} onChange={(options) => setSchema({ options })} />}

          <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <FormControlLabel control={<Checkbox size="small" checked={field.required} onChange={(e) => update({ required: e.target.checked })} />} label={<Typography variant="body2">필수</Typography>} />
            {renderExtra?.(field, update)}
          </Stack>

          {/* 좁은 화면에서는 머리 줄의 자리를 제목에 주고 단추를 여기로 내린다 */}
          <Stack direction="row" spacing={1} useFlexGap sx={{ display: { xs: "flex", sm: "none" }, borderTop: 1, borderColor: "divider", pt: 1 }}>
            <Button size="small" startIcon={icons.up} disabled={isFirst} onClick={(e) => (e.stopPropagation(), onMove(sectionId, field.id, "up"))} sx={tapHeight}>
              위로
            </Button>
            <Button size="small" startIcon={icons.down} disabled={isLast} onClick={(e) => (e.stopPropagation(), onMove(sectionId, field.id, "down"))} sx={tapHeight}>
              아래로
            </Button>
            <Button size="small" color="error" startIcon={icons.remove} onClick={(e) => (e.stopPropagation(), onRemove(sectionId, field.id))} sx={{ ...tapHeight, ml: "auto" }}>
              항목 지우기
            </Button>
          </Stack>
        </Stack>
      </Collapse>
    </Box>
  )
}
