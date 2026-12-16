// A control drawn inside a wrapper of the kit's (an edge, a row with its words) takes the
// attributes an app gives it, an `aria-label` or a `data-` hook among them, on the control
// itself, where a screen reader or a test looks for them; the wrapper takes its class and style,
// which place and size the whole. Used with `defineOptions({ inheritAttrs: false })`.
import { computed, useAttrs } from 'vue'
import type { ComputedRef } from 'vue'

export function splitAttrs(): {
  outer: ComputedRef<Record<string, unknown>>
  inner: ComputedRef<Record<string, unknown>>
} {
  const attrs = useAttrs()
  return {
    outer: computed(() => ({ class: attrs.class, style: attrs.style })),
    inner: computed(() => {
      const { class: _class, style: _style, ...rest } = attrs
      return rest
    }),
  }
}
