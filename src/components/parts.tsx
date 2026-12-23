import { Box, IconButton, type BoxProps, type IconButtonProps } from "@mui/material"

/** 손가락으로 쓰는 화면. 폭이 아니라 가리키는 방법으로 가른다(태블릿도 손가락이다) */
const TOUCH = "@media (pointer: coarse)"

/** 글자 단추의 누르는 높이 */
export const tapHeight = { [TOUCH]: { minHeight: 44 } }

/** 잠긴 입력의 까닭. 입력과 함께 흐려지면 읽기 어렵다 */
export const readableHelp = { formHelperText: { disabled: false } }

/** 아이콘 단추. 마우스에서는 작게, 손가락에서는 44px */
export const ToolButton = ({ sx, ...rest }: IconButtonProps) => <IconButton size="small" sx={[{ [TOUCH]: { width: 44, height: 44 } }, ...(Array.isArray(sx) ? sx : [sx])]} {...rest} />

/**
 * 끌어 옮기는 손잡이.
 * 손가락으로 끌면 브라우저가 화면을 밀면서 끌기를 끊는다(pointercancel). 손잡이에서만 touchAction 을 꺼 막는다.
 */
export const DragHandle = ({ sx, ...rest }: BoxProps) => (
  <Box
    sx={[
      { display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: 28, height: 28, color: "text.disabled", cursor: "grab", touchAction: "none", userSelect: "none", WebkitTapHighlightColor: "transparent", [TOUCH]: { width: 44, height: 44 } },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
    {...rest}
  />
)
