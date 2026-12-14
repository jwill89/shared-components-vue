import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ModelPage from './ModelPage.vue'
import { kept, openOptions, option, unmountKept } from './helpers'

afterEach(unmountKept)

// What each control hands back is what its types say, which ModelPage.vue binds to models that
// hold nothing else.
describe('what a control hands back', () => {
  it('is an option’s value from a KitSelect', async () => {
    const page = kept(mount(ModelPage, { attachTo: document.body }))
    await page.get('[aria-label="Select"]').trigger('keydown', { key: 'Enter' })
    await flushPromises()
    option('Week').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    await flushPromises()
    expect(page.vm.select).toBe('week')
  })

  it('is an option’s value from a KitCombobox, even when the one chosen is picked again', async () => {
    const page = kept(mount(ModelPage, { attachTo: document.body }))
    await page.get('input#one').trigger('click')
    await flushPromises()
    expect(openOptions()).toEqual(['Day', 'Week'])
    option('Day').click()
    await flushPromises()
    expect(page.vm.combobox).toBe('day')
  })

  it('is null from a KitCombobox only when it is cleared', async () => {
    const page = kept(mount(ModelPage, { attachTo: document.body }))
    await page.get('button[aria-label="Clear"]').trigger('click')
    expect(page.vm.cleared).toBeNull()
    expect(page.findAll('button[aria-label="Clear"]')).toHaveLength(0)
  })

  it('is always a list from a control given several', async () => {
    const page = kept(mount(ModelPage, { attachTo: document.body }))
    await page.get('button[aria-label="Remove Day"]').trigger('click')
    expect(page.vm.list).toEqual([])

    const [day, week] = page.findAll('#segments button')
    await week?.trigger('click')
    expect(page.vm.segments).toEqual(['day', 'week'])
    await day?.trigger('click')
    await week?.trigger('click')
    expect(page.vm.segments).toEqual([])
  })

  it('is the one chosen from a KitSegmentedControl, pressed again or not', async () => {
    const page = kept(mount(ModelPage, { attachTo: document.body }))
    const [, week] = page.findAll('#segment button')
    await week?.trigger('click')
    expect(page.vm.segment).toBe('week')
    await week?.trigger('click')
    expect(page.vm.segment).toBe('week')
  })
})
