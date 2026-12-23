import { useId } from "react"
import { KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DndContextProps, type UniqueIdentifier } from "@dnd-kit/core"
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable"

/**
 * 섹션과 항목을 끌어 옮기는 설정. 돌려준 것을 `DndContext` 에 그대로 넘긴다.
 * dnd-kit 의 화면 낭독 안내는 영어이고 옮기는 것을 id 로 읽으므로, 제목과 자리로 읽게 바꾼다.
 */
export function useDrag(items: { id: string; title: string }[], onReorder: (activeId: string, overId: string) => void): DndContextProps {
  const id = useId() // 서버에서 그린 것과 안내 글의 id 가 어긋나지 않게
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const title = (at: UniqueIdentifier) => items.find((x) => x.id === at)?.title ?? ""
  const place = (at: UniqueIdentifier) => `${items.length}개 중 ${items.findIndex((x) => x.id === at) + 1}번째`
  return {
    id,
    sensors,
    collisionDetection: closestCenter,
    onDragEnd: ({ active, over }) => {
      if (over && active.id !== over.id) onReorder(String(active.id), String(over.id))
    },
    accessibility: {
      screenReaderInstructions: { draggable: "스페이스나 엔터를 눌러 집고 위아래 화살표로 옮깁니다. 다시 누르면 놓고, Esc 를 누르면 그만둡니다." },
      announcements: {
        onDragStart: ({ active }) => `${title(active.id)} 집음. ${place(active.id)}`,
        onDragOver: ({ active, over }) => (over ? `${title(active.id)} ${place(over.id)}` : undefined),
        onDragEnd: ({ active, over }) => `${title(active.id)} 놓음. ${place((over ?? active).id)}`,
        onDragCancel: ({ active }) => `${title(active.id)} 옮기기를 그만둠. ${place(active.id)}`,
      },
    },
  }
}
