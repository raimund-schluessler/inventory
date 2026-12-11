<!--
Nextcloud - Inventory

@author Raimund Schlüßler
@copyright 2017 Raimund Schlüßler <raimund.schluessler@mailbox.org>

This library is free software; you can redistribute it and/or
modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
License as published by the Free Software Foundation; either
version 3 of the License, or any later version.

This library is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU AFFERO GENERAL PUBLIC LICENSE for more details.

You should have received a copy of the GNU Affero General Public
License along with this library.  If not, see <http://www.gnu.org/licenses/>.

-->

<template>
	<div>
		<div id="controls">
			<NcBreadcrumbs>
				<NcBreadcrumb v-for="(crumb, index) in breadcrumbs"
					:key="crumb.path"
					:name="crumb.name"
					:to="crumb.path">
					<template v-if="index === 0" #icon>
						<component :is="breadcrumbIcon"
							:size="20" />
					</template>
				</NcBreadcrumb>
				<NcBreadcrumb :name="t('inventory', 'Add items')" />
			</NcBreadcrumbs>
		</div>
		<div class="items-creator">
			<div class="items-creator__tabs" role="tablist">
				<button v-for="tab in tabs"
					:id="`items-creator-tab-${tab.id}`"
					:key="tab.id"
					:aria-controls="`items-creator-pane-${tab.id}`"
					:aria-selected="activeTab === tab.id"
					class="items-creator__tab"
					:class="{ 'items-creator__tab--active': activeTab === tab.id }"
					role="tab"
					type="button"
					@click="activeTab = tab.id">
					{{ tab.name }}
				</button>
			</div>
			<!-- Single item form -->
			<div v-show="activeTab === 'form'"
				id="items-creator-pane-form"
				aria-labelledby="items-creator-tab-form"
				class="items-creator__pane"
				role="tabpanel">
				<form class="items-creator__form" @submit.prevent="addItem">
					<fieldset class="items-creator__fieldset">
						<legend class="items-creator__legend">
							{{ t('inventory', 'Item') }}
						</legend>
						<div class="items-creator__grid">
							<NcInputField ref="nameField"
								v-model="item.name"
								:error="!!nameError"
								:helper-text="nameError"
								:label="t('inventory', 'Name')"
								maxlength="100" />
							<NcInputField v-model="item.maker"
								:label="t('inventory', 'Maker')"
								maxlength="100" />
							<NcInputField v-model="item.itemNumber"
								:label="t('inventory', 'Item number')" />
							<NcInputField v-model="item.gtin"
								:error="!!gtinError"
								:helper-text="gtinError"
								:label="t('inventory', 'GTIN')"
								maxlength="13" />
							<NcInputField v-model="item.link"
								class="items-creator__field--full"
								:label="t('inventory', 'Link')"
								maxlength="255" />
							<NcTextArea v-model="item.description"
								class="items-creator__field--full"
								:label="t('inventory', 'Description')" />
							<NcTextArea v-model="item.details"
								class="items-creator__field--full"
								:label="t('inventory', 'Details')" />
							<NcTextArea v-model="item.comment"
								class="items-creator__field--full"
								:label="t('inventory', 'Comment')" />
							<div class="items-creator__field items-creator__field--full items-creator__field--stacked">
								<span class="items-creator__field-label">
									{{ t('inventory', 'Tags') }}
								</span>
								<NcSelect :model-value="item.tags"
									:close-on-select="false"
									:multiple="true"
									label="name"
									:options="tagsAvailable"
									:placeholder="t('inventory', 'Select tags')"
									taggable
									:tag-placeholder="t('inventory', 'Add this as a new tag')"
									@update:model-value="setTags">
									<template #no-options>
										{{ t('inventory', 'No tag available. Create one!') }}
									</template>
								</NcSelect>
							</div>
						</div>
					</fieldset>
					<fieldset class="items-creator__fieldset">
						<legend class="items-creator__legend">
							{{ t('inventory', 'Instance (optional)') }}
						</legend>
						<div class="items-creator__grid">
							<NcInputField v-model="instance.place"
								:label="t('inventory', 'Place')" />
							<NcInputField v-model="instance.price"
								:label="t('inventory', 'Price')" />
							<NcInputField v-model="instance.count"
								:label="t('inventory', 'Count')"
								type="number" />
							<NcInputField v-model="instance.available"
								:label="t('inventory', 'Available')"
								type="number" />
							<NcInputField v-model="instance.vendor"
								:label="t('inventory', 'Vendor')" />
							<NcInputField v-model="instance.date"
								:label="t('inventory', 'Date')"
								type="date" />
							<NcTextArea v-model="instance.comment"
								class="items-creator__field--full"
								:label="t('inventory', 'Comment')" />
						</div>
					</fieldset>
					<div class="items-creator__actions">
						<NcButton :disabled="!canAdd"
							type="submit"
							variant="primary">
							<template #icon>
								<Plus :size="20" />
							</template>
							{{ t('inventory', 'Add item') }}
						</NcButton>
					</div>
				</form>
			</div>
			<!-- Multiple items via CSV -->
			<div v-show="activeTab === 'csv'"
				id="items-creator-pane-csv"
				aria-labelledby="items-creator-tab-csv"
				class="items-creator__pane"
				role="tabpanel">
				<div class="items-creator__header">
					{{ t('inventory', 'Add multiple new items (as comma separated list).') }}
					<br>
					{{ t('inventory', 'Expects csv with the fields:') }}
					<span v-for="field in fields" :key="field">
						&lt;{{ field }}&gt;;
					</span>
				</div>
				<div class="items-creator__csv">
					<textarea v-model="rawInput" />
					{{ t('inventory', 'Items:') }}
					<div>
						<EntityTable :items="items"
							:allow-deletion="false" />
					</div>
					<NcButton class="button-enlist" :disabled="!canEnlist" @click="enlist">
						<template #icon>
							<Plus :size="20" />
						</template>
						{{ t('inventory', 'Enlist') }}
					</NcButton>
				</div>
			</div>
		</div>
	</div>
</template>

<script>
import EntityTable from '../../components/EntityTable/EntityTable.vue'
import Item from '../../models/item.js'
import { encodePath } from '../../utils/encodePath.js'

import { showError, showSuccess } from '@nextcloud/dialogs'
import { translate as t } from '@nextcloud/l10n'
import {
	NcBreadcrumb,
	NcBreadcrumbs,
	NcButton,
	NcInputField,
	NcSelect,
	NcTextArea,
} from '@nextcloud/vue'

import Folder from 'vue-material-design-icons/Folder.vue'
import MapMarker from 'vue-material-design-icons/MapMarker.vue'
import Plus from 'vue-material-design-icons/Plus.vue'

import Papa from 'papaparse'
import { mapActions, mapGetters } from 'vuex'

export default {
	components: {
		EntityTable,
		NcBreadcrumb,
		NcBreadcrumbs,
		NcButton,
		NcInputField,
		NcSelect,
		NcTextArea,
		Folder,
		MapMarker,
		Plus,
	},
	props: {
		path: {
			type: String,
			default: '',
		},
		collection: {
			type: String,
			default: 'folders',
		},
	},
	data() {
		return {
			activeTab: 'form',
			tabs: [
				{
					id: 'form',
					name: t('inventory', 'Single item'),
				}, {
					id: 'csv',
					name: t('inventory', 'Multiple items (CSV)'),
				},
			],
			saving: false,
			submitted: false,
			item: {
				name: '',
				maker: '',
				description: '',
				itemNumber: '',
				link: '',
				gtin: '',
				details: '',
				comment: '',
				tags: [],
			},
			instance: {
				place: '',
				price: '',
				count: '',
				available: '',
				vendor: '',
				date: '',
				comment: '',
			},
			// CSV tab
			rawInput: '',
			enlisted: false,
			enlisting: false,
			items: [],
			fields: [
				'name',
				'maker',
				'description',
				'item_number',
				'link',
				'GTIN',
				'details',
				'comment',
				'type',
				'place',
				'price',
				'count',
				'available',
				'vendor',
				'date',
				'tags',
				'related',
			],
		}
	},
	computed: {
		...mapGetters({
			tagsAvailable: 'getSortedTags',
		}),

		breadcrumbs() {
			const path = this.path
			const crumbs = (path === '') ? [] : path.split('/')
			return [{ name: t('inventory', 'Items'), path: `/${this.collection}/` }].concat(crumbs.map((crumb, i) => {
				return {
					name: crumb,
					path: `/${this.collection}/${encodePath(crumbs.slice(0, i + 1).join('/'))}`,
				}
			}))
		},

		breadcrumbIcon() {
			if (this.collection === 'places') {
				return 'MapMarker'
			}
			return 'Folder'
		},

		nameError() {
			if (this.submitted && this.item.name.trim() === '') {
				return t('inventory', 'Item name must not be empty.')
			}
			return ''
		},

		gtinError() {
			const gtin = this.item.gtin
			if (gtin === '') {
				return ''
			}
			if (gtin.length !== 13) {
				return t('inventory', 'The GTIN must consist of 13 digits.')
			}
			if (!this.isValidGtin(gtin)) {
				return t('inventory', 'The GTIN provided is invalid.')
			}
			return ''
		},

		hasInstance() {
			return Object.values(this.instance).some(value => value !== '' && value !== null)
		},

		canAdd() {
			return !this.saving && !this.gtinError
		},

		canEnlist() {
			return !this.enlisted && !this.enlisting && this.items.length
		},
	},
	watch: {
		rawInput(val) {
			this.enlisted = false
			const results = Papa.parse(val, { delimiter: ';', newline: '\n' })
			this.items = []
			for (let i = 0; i < results.data.length; i++) {
				const it = results.data[i]
				if (it.length < 15) {
					continue
				}
				let item = {
					id: i,
					name: it[0],
					maker: it[1],
					description: it[2],
					item_number: it[3],
					link: it[4],
					gtin: it[5],
					details: it[6],
					comment: it[7],
					type: it[8],
					instances: [{
						place: it[9],
						price: it[10],
						count: it[11],
						available: it[12],
						vendor: it[13],
						date: it[14],
						comment: '',
					}],
				}
				const c = it[15].split(',')
				const tags = []
				let name
				for (let j = 0; j < c.length; j++) {
					name = String.prototype.trim.apply(c[j])
					if (name.length) {
						tags.push({ name })
					}
				}
				item.syncStatus = {
					type: 'unsynced',
					message: t('inventory', 'The item has not been saved to the server yet.'),
				}
				item.tags = tags
				if (this.collection === 'folders') {
					item.path = this.path
				} else if (this.collection === 'places' && this.path !== '') {
					item.path = ''
					for (let j = 0; j < item.instances.length; j++) {
						item.instances[j].place = this.path + (item.instances[j].place ? '/' + item.instances[j].place : '')
					}
				}
				item = new Item(item)
				this.items.push(item)
			}
		},
	},
	created() {
		this.loadTags()
	},
	methods: {
		t,

		...mapActions([
			'createItem',
			'createItems',
			'getTags',
		]),

		/**
		 * Loads the available tags from the server
		 */
		async loadTags() {
			try {
				await this.getTags({})
			} catch (error) {
				console.error('Could not load tags', error)
			}
		},

		/**
		 * Validates a GTIN (EAN-13) the same way the server does
		 *
		 * @param {string} gtin The GTIN to check
		 * @return {boolean} Whether the GTIN is valid
		 */
		isValidGtin(gtin) {
			if (!/^\d{13}$/.test(gtin)) {
				return false
			}
			let check = 0
			for (let i = 0; i < 6; i++) {
				check += parseInt(gtin[2 * i + 1], 10)
			}
			check = 3 * check
			for (let i = 0; i < 6; i++) {
				check += parseInt(gtin[2 * i], 10)
			}
			check %= 10
			if (check !== 0) {
				check = 10 - check
			}
			return check === parseInt(gtin[12], 10)
		},

		/**
		 * Normalizes the tags selected in the NcSelect component.
		 * Newly created tags are added as plain strings and are
		 * converted to tag objects here.
		 *
		 * @param {Array} tags The tags selected in the NcSelect component
		 */
		setTags(tags) {
			this.item.tags = tags.map(tag => {
				if (typeof tag === 'string') {
					return { name: tag }
				}
				return tag
			})
		},

		/**
		 * Builds the item payload from the form data
		 *
		 * @return {object} The item payload
		 */
		buildItemData() {
			const instance = {
				place: this.instance.place,
				price: this.instance.price,
				count: this.instance.count,
				available: this.instance.available,
				vendor: this.instance.vendor,
				date: this.instance.date,
				comment: this.instance.comment,
			}
			const itemData = {
				name: this.item.name.trim(),
				maker: this.item.maker,
				description: this.item.description,
				item_number: this.item.itemNumber,
				link: this.item.link,
				gtin: this.item.gtin,
				details: this.item.details,
				comment: this.item.comment,
				type: '',
				tags: this.item.tags,
				instances: this.hasInstance ? [instance] : [],
			}
			if (this.collection === 'folders') {
				itemData.path = this.path
			} else if (this.collection === 'places') {
				itemData.path = ''
				if (this.hasInstance) {
					instance.place = this.path + (instance.place ? '/' + instance.place : '')
				}
			}
			return itemData
		},

		/**
		 * Creates a single item from the form data
		 */
		async addItem() {
			this.submitted = true
			if (this.item.name.trim() === '' || this.gtinError !== '') {
				return
			}
			this.saving = true
			try {
				const item = new Item(this.buildItemData())
				await this.createItem(item)
				showSuccess(t('inventory', 'Item "{name}" was created.', { name: item.name }))
				this.resetForm()
			} catch (error) {
				showError(error?.response?.data?.message ?? t('inventory', 'Failed to create the item.'))
			} finally {
				this.saving = false
			}
		},

		/**
		 * Resets the form to its initial state
		 */
		resetForm() {
			this.item = {
				name: '',
				maker: '',
				description: '',
				itemNumber: '',
				link: '',
				gtin: '',
				details: '',
				comment: '',
				tags: [],
			}
			this.instance = {
				place: '',
				price: '',
				count: '',
				available: '',
				vendor: '',
				date: '',
				comment: '',
			}
			this.submitted = false
			this.$nextTick(() => {
				this.$refs.nameField?.focus()
			})
		},

		async enlist() {
			this.enlisting = true
			try {
				await this.createItems(this.items)
			} finally {
				this.enlisting = false
			}
			this.enlisted = true
		},
	},
}
</script>

<style lang="scss" scoped>
.items-creator {
	padding: 16px 34px;

	&__tabs {
		border-bottom: 2px solid var(--color-border-maxcontrast);
		display: flex;
		margin-bottom: 20px;
	}

	&__tab {
		appearance: none;
		background: none;
		border: none;
		border-bottom: 2px solid transparent;
		color: var(--color-main-text);
		cursor: pointer;
		font-size: 14px;
		margin-bottom: -2px;
		opacity: 0.7;
		padding: 10px 16px;

		&:hover,
		&:focus-visible {
			opacity: 1;
		}

		&--active {
			border-bottom-color: var(--color-primary-element);
			font-weight: bold;
			opacity: 1;
		}
	}

	&__pane {
		max-width: 800px;
	}

	&__fieldset {
		border: none;
		margin: 0 0 24px;
		padding: 0;
	}

	&__legend {
		font-weight: bold;
		margin-bottom: 12px;
		padding: 0;
	}

	&__grid {
		display: grid;
		gap: 14px 16px;
		grid-template-columns: 1fr 1fr;

		& > * {
			min-width: 0;
		}

		@media (max-width: 600px) {
			grid-template-columns: 1fr;
		}
	}

	&__field--full {
		grid-column: 1 / -1;
	}

	&__field--stacked {
		display: flex;
		flex-direction: column;
		gap: 4px;
		justify-content: flex-end;
	}

	&__field-label {
		color: var(--color-text-maxcontrast);
		font-size: 13px;
	}

	&__actions {
		display: flex;
		justify-content: flex-end;
	}

	// CSV tab
	&__header {
		margin-bottom: 10px;
	}

	&__csv {
		textarea {
			margin: 0;
			min-height: 200px;
			resize: none;
			user-select: text;
			width: 100%;
		}

		.button-enlist {
			margin: 10px 0 10px auto;
		}
	}
}
</style>
