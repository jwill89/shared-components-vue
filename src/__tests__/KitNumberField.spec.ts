import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import KitFormField from '../components/KitFormField.vue'
import type { KitFieldBinding } from '../components/KitFormField.vue'
import KitNumberField from '../components/KitNumberField.vue'
import { axeFindings, kept, unmountKept } from './helpers'

afterEach(unmountKept)

/**
 * A click of a mouse on a step button, as Reka reads it: a press on the button and a release
 * anywhere. Test Utils' own trigger leaves out the pointer's type, which Reka takes for a touch
 * held down.
 */
async function press(button: Element | undefined): Promise<void> {
  button?.dispatchEvent(
    new PointerEvent('pointerdown', {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      bubbles: true,
    }),
  )
  window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse' }))
  await nextTick()
}

/** A number box, its model kept in step as a page's v-model keeps it. */
function numberField(props: Record<string, unknown>, slots: Record<string, () => unknown> = {}) {
  const wrapper = kept(
    mount(KitNumberField, {
      props: {
        ...props,
        'onUpdate:modelValue': (value: number | undefined) =>
          wrapper.setProps({ modelValue: value }),
      },
      slots,
      attachTo: document.body,
    }),
  )
  return wrapper
}

describe('KitNumberField', () => {
  it('is named from outside a field, by an aria-label or labelledBy on the control itself', async () => {
    const wrapper = kept(
      mount(
        {
          render: () =>
            h('div', [
              h('h3', { id: 'shelf-heading' }, 'Shelf'),
              h(KitNumberField, {
                modelValue: 3,
                labelledBy: 'shelf-heading',
                class: 'shelf-control',
              }),
              h(KitNumberField, { modelValue: 3, 'aria-label': 'Spines', 'data-test': 'spines' }),
            ]),
        },
        { attachTo: document.body },
      ),
    )
    const [byHeading, byLabel] = wrapper.findAll('input')
    expect(byHeading?.attributes('aria-labelledby')).toBe('shelf-heading')
    expect(byLabel?.attributes('aria-label')).toBe('Spines')
    expect(byLabel?.attributes('data-test')).toBe('spines')
    // Its class and style place the whole: they stay on its wrapper.
    expect(byHeading?.classes()).not.toContain('shelf-control')
    expect(wrapper.find('.shelf-control').exists()).toBe(true)
    expect(await axeFindings(wrapper)).toEqual([])
  })

  it('puts its id on the number box, and names its step buttons', () => {
    const wrapper = numberField({ modelValue: 3, id: 'copies' })
    const input = wrapper.get('input')
    expect(input.attributes('id')).toBe('copies')
    expect(input.element.value).toBe('3')
    const [decrease, increase] = wrapper.findAll('button')
    expect(decrease?.attributes('aria-label')).toBe('Decrease')
    expect(increase?.attributes('aria-label')).toBe('Increase')
    // The arrow keys do the buttons' work, so Tab passes them by.
    expect(decrease?.attributes('tabindex')).toBe('-1')
    expect(increase?.attributes('tabindex')).toBe('-1')
  })

  it('steps with the arrow keys and holds to its bounds', async () => {
    const wrapper = numberField({ modelValue: 9, min: 0, max: 10, step: 1 })
    const input = wrapper.get('input')
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.props('modelValue')).toBe(10)
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.props('modelValue')).toBe(10)
    await input.trigger('keydown', { key: 'Home' })
    expect(wrapper.props('modelValue')).toBe(0)
  })

  it('steps with its buttons', async () => {
    const wrapper = numberField({ modelValue: 2, step: 2 })
    // Reka listens for the press once the buttons are in place, a tick after mounting.
    await nextTick()
    const [decrease, increase] = wrapper.findAll('button')
    await press(increase?.element)
    expect(wrapper.props('modelValue')).toBe(4)
    await press(decrease?.element)
    expect(wrapper.props('modelValue')).toBe(2)
  })

  it('groups thousands unless told how to write the number', () => {
    expect(numberField({ modelValue: 1969 }).get('input').element.value).toBe('1,969')
    const year = numberField({ modelValue: 1969, formatOptions: { useGrouping: false } })
    expect(year.get('input').element.value).toBe('1969')
    const share = numberField({ modelValue: 0.25, step: 0.01, formatOptions: { style: 'percent' } })
    expect(share.get('input').element.value).toBe('25%')
  })

  /** What the model holds, and the box shows, once `text` is typed and the box is left. */
  async function typed(text: string, props: Record<string, unknown>) {
    const wrapper = numberField(props)
    const input = wrapper.get('input')
    await input.setValue(text)
    await input.trigger('blur')
    return { value: wrapper.props('modelValue'), shown: input.element.value }
  }

  it('keeps the decimals typed where its format allows more than its step has', async () => {
    const inches = { min: 0, max: 20, formatOptions: { maximumFractionDigits: 4 } }
    expect(await typed('9.25', inches)).toEqual({ value: 9.25, shown: '9.25' })
    // Still held to its bounds, and to the decimals it is written with.
    expect(await typed('20.5', inches)).toEqual({ value: 20, shown: '20' })
    expect(await typed('9.123456', inches)).toEqual({ value: 9.1235, shown: '9.1235' })
    const edge = { step: 0.1, formatOptions: { maximumFractionDigits: 2 } }
    expect(await typed('1.25', edge)).toEqual({ value: 1.25, shown: '1.25' })
    const share = { step: 0.01, formatOptions: { style: 'percent', maximumFractionDigits: 1 } }
    expect(await typed('12.5%', share)).toEqual({ value: 0.125, shown: '12.5%' })
  })

  it('leaves a number with finer decimals than its step as it is when only passed through', async () => {
    const wrapper = numberField({ modelValue: 9.25, formatOptions: { maximumFractionDigits: 4 } })
    await wrapper.get('input').trigger('focus')
    await wrapper.get('input').trigger('blur')
    expect(wrapper.props('modelValue')).toBe(9.25)
    // The step is what the keys move it by.
    await wrapper.get('input').trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.props('modelValue')).toBe(10.25)
  })

  it('holds a typed number to its step otherwise', async () => {
    expect((await typed('9.25', {})).value).toBe(9)
    expect((await typed('7', { step: 5, formatOptions: { maximumFractionDigits: 0 } })).value).toBe(
      5,
    )
    const quarters = { step: 0.25, formatOptions: { maximumFractionDigits: 2 } }
    expect((await typed('1.3', quarters)).value).toBe(1.25)
    const whole = { step: 0.01, formatOptions: { style: 'percent', maximumFractionDigits: 0 } }
    expect((await typed('12.6%', whole)).value).toBe(0.13)
  })

  it('says it is in error, and what describes it', () => {
    const wrapper = numberField({ modelValue: 1, describedBy: 'copies-error', invalid: true })
    expect(wrapper.classes()).toContain('is-invalid')
    const input = wrapper.get('input')
    expect(input.attributes('aria-describedby')).toBe('copies-error')
    expect(input.attributes('aria-invalid')).toBe('true')
  })

  it('draws the app’s icons on its step buttons when given them', () => {
    const wrapper = numberField(
      { modelValue: 1 },
      {
        decrease: () => h('svg', { 'data-icon': 'minus' }),
        increase: () => h('svg', { 'data-icon': 'plus' }),
      },
    )
    expect(wrapper.find('[data-icon="minus"]').exists()).toBe(true)
    expect(wrapper.find('[data-icon="plus"]').exists()).toBe(true)
  })

  it('can be disabled', () => {
    const wrapper = numberField({ modelValue: 1, disabled: true })
    expect(wrapper.get('input').attributes('disabled')).toBeDefined()
    for (const button of wrapper.findAll('button')) {
      expect(button.attributes('disabled')).toBeDefined()
    }
  })

  it('sits in a KitFormField, named by its label, with nothing axe finds', async () => {
    const wrapper = kept(
      mount(KitFormField, {
        props: { label: 'Copies', error: 'At least one copy.' },
        slots: {
          default: (field: KitFieldBinding) =>
            h(KitNumberField, { ...field, modelValue: 0, min: 0 }),
        },
        attachTo: document.body,
      }),
    )
    const input = wrapper.get('input')
    expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('aria-describedby')).toMatch(/-error$/)
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(await axeFindings(wrapper)).toEqual([])
  })
})
