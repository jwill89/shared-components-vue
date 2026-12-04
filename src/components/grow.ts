// A text box that grows with its text, as KitTextarea's `grow` and KitMarkdownEditor's Markdown
// view do. The browser sizes the box where it can (`field-sizing: content`, in its stylesheet);
// elsewhere it is measured: its height let go, then set to what its text takes, at each change
// of the text and of the box's width. A box drawn only some of the time is measured from when it
// is drawn.
import { nextTick, onBeforeUnmount, watch, type ShallowRef, type WatchSource } from 'vue'

export function useGrow(
  box: Readonly<ShallowRef<HTMLTextAreaElement | null>>,
  grows: () => boolean,
  text: WatchSource,
): void {
  const measured = typeof CSS === 'undefined' || !CSS.supports('field-sizing', 'content')
  let width = 0
  let watcher: ResizeObserver | undefined

  function fit(): void {
    const element = box.value
    if (!grows() || !measured || !element) {
      return
    }
    const edges = element.offsetHeight - element.clientHeight
    element.style.height = 'auto'
    element.style.height = `${String(element.scrollHeight + edges)}px`
  }

  watch([text, grows], () => {
    void nextTick(fit)
  })

  watch(
    box,
    (element) => {
      watcher?.disconnect()
      watcher = undefined
      if (!element) {
        return
      }
      fit()
      if (measured && typeof ResizeObserver !== 'undefined') {
        width = 0
        watcher = new ResizeObserver(([entry]) => {
          const now = entry?.contentRect.width ?? 0
          if (now !== width) {
            width = now
            fit()
          }
        })
        watcher.observe(element)
      }
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => {
    watcher?.disconnect()
  })
}
