import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import ItemsCreator from '../../../../../src/views/AppContent/ItemsCreator.vue'

import { showError, showSuccess } from '@nextcloud/dialogs'
import { store } from '../../setupStore.js'

vi.mock('@nextcloud/dialogs', async (importOriginal) => {
	const original = await importOriginal()
	return {
		...original,
		showError: vi.fn(),
		showSuccess: vi.fn(),
	}
})

/**
 * Mounts the items creator with the given props
 *
 * @param {object} props The component props
 * @return {object} The mounted wrapper
 */
const mountCreator = (props = {}) => {
	return mount(ItemsCreator, {
		props: {
			path: '',
			collection: 'folders',
			...props,
		},
		global: {
			plugins: [store],
			stubs: {
				NcBreadcrumbs: true,
				NcBreadcrumb: true,
				NcSelect: true,
				RouterLink: true,
			},
		},
	})
}

describe('ItemsCreator.vue', () => {
	'use strict'

	let createItemSpy

	beforeEach(() => {
		vi.clearAllMocks()
		createItemSpy = vi.fn(async (context, item) => item)
		vi.spyOn(store, 'dispatch').mockImplementation((type, payload) => {
			if (type === 'createItem') {
				return createItemSpy(store, payload)
			}
			return Promise.resolve()
		})
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	/**
	 * Returns the item payload of the first item sent to the server
	 *
	 * @return {object} The payload of the created item
	 */
	const createdPayload = () => createItemSpy.mock.calls[0][1].response

	describe('required fields', () => {
		it('rejects an empty name and does not call the server', async () => {
			const wrapper = mountCreator()
			await wrapper.vm.addItem()
			expect(createItemSpy).not.toHaveBeenCalled()
			expect(wrapper.vm.nameError).toBe('Item name must not be empty.')
			expect(wrapper.vm.submitted).toBe(true)
		})

		it('rejects a name consisting only of whitespaces', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = '   '
			await wrapper.vm.addItem()
			expect(createItemSpy).not.toHaveBeenCalled()
			expect(wrapper.vm.nameError).toBe('Item name must not be empty.')
		})

		it('creates the item as soon as a name is given and clears the error', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			await wrapper.vm.addItem()
			expect(createItemSpy).toHaveBeenCalledTimes(1)
			expect(createdPayload().name).toBe('Lamp')
			expect(wrapper.vm.nameError).toBe('')
		})
	})

	describe('optional GTIN field', () => {
		it('accepts an empty GTIN', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			expect(wrapper.vm.gtinError).toBe('')
			await wrapper.vm.addItem()
			expect(createdPayload().gtin).toBe('')
		})

		it('rejects a GTIN with the wrong length', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.item.gtin = '12345'
			expect(wrapper.vm.gtinError).toBe('The GTIN must consist of 13 digits.')
			await wrapper.vm.addItem()
			expect(createItemSpy).not.toHaveBeenCalled()
		})

		it('rejects a GTIN with an invalid checksum', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.item.gtin = '1234567890123'
			expect(wrapper.vm.gtinError).toBe('The GTIN provided is invalid.')
			await wrapper.vm.addItem()
			expect(createItemSpy).not.toHaveBeenCalled()
		})

		it('accepts a valid GTIN and sends it to the server', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.item.gtin = '4006381333931'
			expect(wrapper.vm.gtinError).toBe('')
			await wrapper.vm.addItem()
			expect(createdPayload().gtin).toBe('4006381333931')
		})
	})

	describe('optional item fields', () => {
		it('sends empty optionals and no instance for a name-only item', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			await wrapper.vm.addItem()
			expect(createdPayload()).toEqual({
				name: 'Lamp',
				maker: '',
				description: '',
				item_number: '',
				link: '',
				gtin: '',
				details: '',
				comment: '',
				type: '',
				tags: [],
				instances: [],
				path: '',
			})
		})

		it('sends all optional item fields to the server', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.item.maker = 'Acme'
			wrapper.vm.item.description = 'A lamp'
			wrapper.vm.item.itemNumber = 'L-1'
			wrapper.vm.item.link = 'https://acme.example'
			wrapper.vm.item.details = 'Brass'
			wrapper.vm.item.comment = 'Fragile'
			await wrapper.vm.addItem()
			const payload = createdPayload()
			expect(payload.maker).toBe('Acme')
			expect(payload.description).toBe('A lamp')
			expect(payload.item_number).toBe('L-1')
			expect(payload.link).toBe('https://acme.example')
			expect(payload.details).toBe('Brass')
			expect(payload.comment).toBe('Fragile')
		})

		it('normalizes typed tags to tag objects', () => {
			const wrapper = mountCreator()
			wrapper.vm.setTags(['newtag', { id: 1, name: 'oldtag' }])
			expect(wrapper.vm.item.tags).toEqual([{ name: 'newtag' }, { id: 1, name: 'oldtag' }])
		})

		it('renders all optional form fields', () => {
			const wrapper = mountCreator()
			const formPane = wrapper.find('#items-creator-pane-form')
			expect(formPane.find('input[type="date"]').exists()).toBe(true)
			expect(formPane.findAll('textarea').length).toBe(4)
		})
	})

	describe('optional instance fields', () => {
		it('omits the instance when all instance fields are empty', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			await wrapper.vm.addItem()
			expect(createdPayload().instances).toEqual([])
		})

		it('sends a single instance when the instance fields are filled', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.instance.place = 'Shelf A'
			wrapper.vm.instance.price = '9.99'
			wrapper.vm.instance.count = '2'
			wrapper.vm.instance.available = '1'
			wrapper.vm.instance.vendor = 'Acme'
			wrapper.vm.instance.date = '2026-03-15'
			wrapper.vm.instance.comment = 'Instance comment'
			await wrapper.vm.addItem()
			expect(createdPayload().instances).toEqual([{
				place: 'Shelf A',
				price: '9.99',
				count: '2',
				available: '1',
				vendor: 'Acme',
				date: '2026-03-15',
				comment: 'Instance comment',
			}])
		})

		it('treats a partially filled instance as an instance', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.instance.place = 'Shelf A'
			await wrapper.vm.addItem()
			expect(createdPayload().instances).toHaveLength(1)
			expect(createdPayload().instances[0].place).toBe('Shelf A')
		})

		it('prefixes the instance place with the current place path', async () => {
			const wrapper = mountCreator({ collection: 'places', path: 'Shelf A' })
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.instance.place = 'Sub Shelf'
			await wrapper.vm.addItem()
			const payload = createdPayload()
			expect(payload.path).toBe('')
			expect(payload.instances[0].place).toBe('Shelf A/Sub Shelf')
		})

		it('places the item into the current folder path', async () => {
			const wrapper = mountCreator({ path: 'Electronics' })
			wrapper.vm.item.name = 'Lamp'
			await wrapper.vm.addItem()
			expect(createdPayload().path).toBe('Electronics')
		})
	})

	describe('server responses', () => {
		it('resets the form and shows a success message after creation', async () => {
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			wrapper.vm.instance.place = 'Shelf A'
			await wrapper.vm.addItem()
			expect(showSuccess).toHaveBeenCalledWith('Item "Lamp" was created.')
			expect(wrapper.vm.item.name).toBe('')
			expect(wrapper.vm.instance.place).toBe('')
			expect(wrapper.vm.submitted).toBe(false)
		})

		it('shows the server error and keeps the form on failure', async () => {
			createItemSpy.mockRejectedValueOnce({ response: { data: { message: 'Item name must not exceed 100 characters.' } } })
			const wrapper = mountCreator()
			wrapper.vm.item.name = 'Lamp'
			await wrapper.vm.addItem()
			expect(showError).toHaveBeenCalledWith('Item name must not exceed 100 characters.')
			expect(wrapper.vm.item.name).toBe('Lamp')
			expect(wrapper.vm.saving).toBe(false)
		})
	})
})
