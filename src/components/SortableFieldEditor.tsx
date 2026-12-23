import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { FieldEditor, type FieldEditorProps } from "./FieldEditor"

export const SortableFieldEditor = (props: FieldEditorProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: props.field.id, attributes: { roleDescription: "끌기 손잡이" } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    // 끄는 것이 뒤에 오는 것 밑으로 들어가지 않게
    ...(isDragging ? { position: "relative", zIndex: 1 } as const : {}),
  }

  return (
    <div ref={setNodeRef} style={style}>
      <FieldEditor {...props} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  )
}

