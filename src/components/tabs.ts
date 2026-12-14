/**
 * One tab of a KitTabs: its part is the slot named by its key. Named with its keys,
 * `KitTab<'books' | 'loans'>`, a list of them binds to a model of those keys alone.
 */
export interface KitTab<K extends string = string> {
  key: K
  label: string
  /** How many things its part holds, shown after its words and read with them. */
  count?: number
}
