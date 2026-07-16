const sectionsEl = document.getElementById("sections")
const pathEl = document.getElementById("configPath")
const saveBtn = document.getElementById("saveBtn")
const searchEl = document.getElementById("search")
const statusEl = document.getElementById("status")
const expandAllBtn = document.getElementById("expandAll")
const collapseAllBtn = document.getElementById("collapseAll")

const LABELS = window.SOFTCORE_LABELS || { sections: {}, subsections: {}, fields: {} }

/** @type {Map<string, {type: 'boolean'|'number', original: boolean|number, current: boolean|number}>} */
const fields = new Map()

/** @type {Record<string, string>} */
let descriptions = {}

function setStatus(message, kind = "ok") {
	statusEl.hidden = !message
	statusEl.textContent = message || ""
	statusEl.className = `status ${kind}`
}

function humanizeKey(key) {
	return key
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/_/g, " ")
		.replace(/\b\w/g, (c) => c.toUpperCase())
}

function sectionTitle(key) {
	return LABELS.sections[key] || humanizeKey(key)
}

function subsectionTitle(path) {
	return LABELS.subsections[path] || humanizeKey(path.split(".").pop())
}

function fieldTitle(key, fullPath) {
	return LABELS.fields[fullPath] || LABELS.fields[key] || humanizeKey(key)
}

function getDescription(path) {
	return descriptions[path] || ""
}

const SECTION_THEME_BY_KEY = {
	secureContainersOptions: "secure-containers",
	hideoutOptions: "hideout",
	economyOptions: "economy",
	traderChanges: "traders",
	craftingChanges: "crafting",
	insuranceChanges: "insurance",
	otherTweaks: "other-tweaks",
}

function resolveSectionTheme(path, inheritedTheme = null) {
	if (inheritedTheme) return inheritedTheme
	const rootKey = path.split(".")[0]
	return SECTION_THEME_BY_KEY[rootKey] || null
}

/** Child key order by parent path — most important sections first. */
const SECTION_CHILD_ORDER = {
	general: [
		"economyOptions",
		"hideoutOptions",
		"traderChanges",
		"secureContainersOptions",
		"craftingChanges",
		"insuranceChanges",
		"otherTweaks",
	],
	economyOptions: ["priceRebalance", "pacifistFleaMarket", "barterEconomy", "otherFleaMarketChanges"],
	"economyOptions.pacifistFleaMarket": ["whitelist", "questKeys", "markedKeys"],
	"economyOptions.barterEconomy": ["offerItemCount", "nonStackableCount"],
	hideoutOptions: [
		"stashOptions",
		"scavCaseOptions",
		"fasterCraftingTime",
		"fasterBitcoinFarming",
		"fasterHideoutConstruction",
		"hideoutContainers",
		"fuelConsumption",
	],
	"hideoutOptions.scavCaseOptions": ["fasterScavcase"],
	"hideoutOptions.fasterCraftingTime": [
		"hideoutSkillExpFix",
		"fasterMoonshineProduction",
		"fasterPurifiedWaterProduction",
		"fasterCultistCircle",
	],
	traderChanges: ["pacifistFence", "biggerLimits"],
	secureContainersOptions: ["progressiveContainers"],
	insuranceChanges: ["praporInsuranceChanges", "therapistInsuranceChanges"],
	"insuranceChanges.praporInsuranceChanges": ["returnTime"],
	"insuranceChanges.therapistInsuranceChanges": ["returnTime"],
	otherTweaks: ["skillExpBuffs", "biggerAmmoStacks"],
}

function sortChildEntries(parentPath, childrenMap) {
	const order = SECTION_CHILD_ORDER[parentPath]
	const entries = [...childrenMap.values()]
	if (!order) return entries
	const rank = new Map(order.map((key, index) => [key, index]))
	return entries.sort((a, b) => {
		const rankA = rank.has(a.key) ? rank.get(a.key) : Number.MAX_SAFE_INTEGER
		const rankB = rank.has(b.key) ? rank.get(b.key) : Number.MAX_SAFE_INTEGER
		if (rankA !== rankB) return rankA - rankB
		return a.key.localeCompare(b.key)
	})
}

function getTagsForPath(path) {
	const ids = (window.SOFTCORE_TAGS && window.SOFTCORE_TAGS[path]) || []
	const meta = window.SOFTCORE_TAG_META || {}
	return ids
		.map((id) => {
			const info = meta[id]
			if (!info) return null
			return { id, label: info.label, className: info.className }
		})
		.filter(Boolean)
}

function createTagRow(tags) {
	if (!tags.length) return null
	const row = document.createElement("span")
	row.className = "tag-row"
	for (const tag of tags) {
		const el = document.createElement("span")
		el.className = `tag ${tag.className}`
		el.textContent = tag.label
		el.title = tag.label
		row.appendChild(el)
	}
	return row
}

function formatTooltipHtml(path, tags = []) {
	const description = getDescription(path)
	const parts = []
	if (tags.length) {
		const tagHtml = tags.map((tag) => `<span class="tag ${tag.className}">${escapeHtml(tag.label)}</span>`).join("")
		parts.push(`<span class="tooltip-tags">${tagHtml}</span>`)
	}
	parts.push(
		description
			? `<span class="tooltip-desc">${escapeHtml(description)}</span>`
			: `<span class="tooltip-desc">No documentation available.</span>`,
	)
	parts.push(`<code class="tooltip-path">${escapeHtml(path)}</code>`)
	return parts.join("")
}

/**
 * Build a nested tree of sections / subsections / fields from the config object.
 */
function buildTree(obj, prefix = "") {
	const node = { fields: [], children: new Map() }
	if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
		return node
	}

	for (const [key, value] of Object.entries(obj)) {
		const path = prefix ? `${prefix}.${key}` : key

		if (typeof value === "boolean" || typeof value === "number") {
			node.fields.push({
				key,
				path,
				type: typeof value,
				value,
				label: fieldTitle(key, path),
			})
			continue
		}

		if (value && typeof value === "object" && !Array.isArray(value)) {
			node.children.set(key, {
				key,
				path,
				title: prefix ? subsectionTitle(path) : sectionTitle(key),
				tree: buildTree(value, path),
			})
		}
	}

	return node
}

function isMasterEnabledField(field) {
	return field.key === "enabled" && field.type === "boolean"
}

function countFields(tree) {
	let n = tree.fields.filter((field) => !isMasterEnabledField(field)).length
	for (const child of tree.children.values()) {
		n += countFields(child.tree)
	}
	return n
}

function setGroupEnabledState(details, enabled) {
	details.classList.toggle("group-disabled", !enabled)
}

function updateSaveState() {
	let dirty = 0
	for (const field of fields.values()) {
		if (field.current !== field.original) dirty++
	}
	saveBtn.disabled = dirty === 0
	saveBtn.textContent = dirty === 0 ? "Save changes" : `Save changes (${dirty})`
}

function escapeHtml(text) {
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
}

function getFloatingTooltip() {
	let tip = document.getElementById("floatingTooltip")
	if (!tip) {
		tip = document.createElement("div")
		tip.id = "floatingTooltip"
		tip.className = "floating-tooltip"
		tip.hidden = true
		document.body.appendChild(tip)
	}
	return tip
}

function hideFloatingTooltip() {
	const tip = document.getElementById("floatingTooltip")
	if (tip) tip.hidden = true
}

function showFloatingTooltip(anchor, path, tags = []) {
	const tip = getFloatingTooltip()
	tip.innerHTML = formatTooltipHtml(path, tags)
	tip.hidden = false

	const rect = anchor.getBoundingClientRect()
	const margin = 10
	const tipRect = tip.getBoundingClientRect()
	let left = rect.left
	let top = rect.bottom + 8

	if (left + tipRect.width > window.innerWidth - margin) {
		left = Math.max(margin, window.innerWidth - tipRect.width - margin)
	}
	if (top + tipRect.height > window.innerHeight - margin) {
		top = Math.max(margin, rect.top - tipRect.height - 8)
	}
	if (left < margin) left = margin

	tip.style.left = `${Math.round(left)}px`
	tip.style.top = `${Math.round(top)}px`
}

function createHelpIcon(path, extraSearchText = "", tags = []) {
	const description = getDescription(path)
	const help = document.createElement("span")
	help.className = "help"
	help.tabIndex = 0
	help.setAttribute("aria-label", `About ${path}`)
	help.textContent = "?"
	help.dataset.path = path
	const tagSearch = tags.map((tag) => tag.label).join(" ")
	help.dataset.search = `${description} ${path} ${extraSearchText} ${tagSearch}`.toLowerCase()

	const show = (event) => {
		event.stopPropagation()
		showFloatingTooltip(help, path, tags)
	}
	const hide = () => hideFloatingTooltip()

	help.addEventListener("mouseenter", show)
	help.addEventListener("focus", show)
	help.addEventListener("mouseleave", hide)
	help.addEventListener("blur", hide)
	help.addEventListener("click", (event) => event.stopPropagation())
	help.addEventListener("mousedown", (event) => event.stopPropagation())

	return help
}

function createFieldRow(item) {
	fields.set(item.path, {
		type: item.type,
		original: item.value,
		current: item.value,
	})

	const row = document.createElement("div")
	row.className = item.type === "number" ? "row row-stacked" : "row"
	row.dataset.path = item.path

	const description = getDescription(item.path)
	const fieldTags = getTagsForPath(item.path)
	const tagSearch = fieldTags.map((tag) => tag.label).join(" ")
	row.dataset.search = `${item.label} ${item.path} ${item.key} ${description} ${tagSearch}`.toLowerCase()

	const meta = document.createElement("div")
	meta.className = "meta"

	const labelRow = document.createElement("div")
	labelRow.className = "label-row"

	const label = document.createElement("div")
	label.className = "label"
	label.textContent = item.label

	if (item.type === "boolean") {
		const input = document.createElement("input")
		input.type = "checkbox"
		input.className = "toggle"
		input.checked = item.value
		input.title = item.value ? "Enabled" : "Disabled"
		input.setAttribute("aria-label", item.label)
		input.addEventListener("change", () => {
			const field = fields.get(item.path)
			field.current = input.checked
			input.title = input.checked ? "Enabled" : "Disabled"
			row.classList.toggle("dirty", field.current !== field.original)
			updateSaveState()
		})
		labelRow.appendChild(input)
		labelRow.appendChild(label)
		const tagRow = createTagRow(fieldTags)
		if (tagRow) labelRow.appendChild(tagRow)
		labelRow.appendChild(createHelpIcon(item.path, item.label, fieldTags))
		meta.appendChild(labelRow)
		row.appendChild(meta)
		return row
	}

	labelRow.appendChild(label)
	const tagRow = createTagRow(fieldTags)
	if (tagRow) labelRow.appendChild(tagRow)
	labelRow.appendChild(createHelpIcon(item.path, item.label, fieldTags))
	meta.appendChild(labelRow)

	const control = document.createElement("div")
	control.className = "control"
	const input = document.createElement("input")
	input.type = "number"
	input.className = "number"
	input.step = "any"
	input.value = String(item.value)
	input.addEventListener("input", () => {
		const field = fields.get(item.path)
		const next = Number(input.value)
		if (Number.isNaN(next)) return
		field.current = next
		row.classList.toggle("dirty", field.current !== field.original)
		updateSaveState()
	})
	control.appendChild(input)

	row.appendChild(meta)
	row.appendChild(control)
	return row
}

function createHeaderToggle(enabledField, details) {
	fields.set(enabledField.path, {
		type: "boolean",
		original: enabledField.value,
		current: enabledField.value,
	})

	const wrap = document.createElement("label")
	wrap.className = "header-toggle"
	wrap.title = enabledField.value ? "Section enabled" : "Section disabled"
	wrap.dataset.path = enabledField.path
	const enabledTags = getTagsForPath(enabledField.path)
	const enabledTagSearch = enabledTags.map((tag) => tag.label).join(" ")
	wrap.dataset.search =
		`enabled ${enabledField.path} on off ${getDescription(enabledField.path)} ${enabledTagSearch}`.toLowerCase()

	const input = document.createElement("input")
	input.type = "checkbox"
	input.className = "toggle"
	input.checked = enabledField.value
	input.setAttribute("aria-label", `Toggle ${enabledField.path}`)

	const stopFold = (event) => {
		event.stopPropagation()
	}
	wrap.addEventListener("click", stopFold)
	wrap.addEventListener("mousedown", stopFold)
	wrap.addEventListener("mouseup", stopFold)
	wrap.addEventListener("pointerdown", stopFold)
	input.addEventListener("click", stopFold)

	input.addEventListener("change", (event) => {
		event.stopPropagation()
		const field = fields.get(enabledField.path)
		field.current = input.checked
		wrap.title = input.checked ? "Section enabled" : "Section disabled"
		wrap.classList.toggle("dirty", field.current !== field.original)
		setGroupEnabledState(details, input.checked)
		updateSaveState()
	})

	wrap.appendChild(input)
	return wrap
}

function renderGroup(child, depth, sectionTheme = null) {
	const { title, path, tree } = child
	const theme = resolveSectionTheme(path, sectionTheme)
	const enabledField = tree.fields.find(isMasterEnabledField) || null
	const bodyFields = tree.fields.filter((field) => !isMasterEnabledField(field))
	const total = countFields(tree)
	if (total === 0 && !enabledField) return null

	const details = document.createElement("details")
	details.className = depth === 0 ? "section" : "subsection"
	details.open = depth === 0
	details.dataset.path = path
	if (depth > 0 && theme) {
		details.classList.add(`theme-${theme}`)
		details.dataset.depth = String(depth)
	}
	if (enabledField) {
		details.dataset.enabledPath = enabledField.path
	}

	const summary = document.createElement("summary")
	const titleEl = document.createElement("span")
	titleEl.className = "summary-title"

	if (enabledField) {
		titleEl.appendChild(createHeaderToggle(enabledField, details))
	}

	const titleText = document.createElement("span")
	titleText.textContent = title
	titleEl.appendChild(titleText)

	const groupHelpPath = getDescription(path) ? path : enabledField ? enabledField.path : path
	// Tags come only from this section's own enabled path (or the section path) — never from children.
	const tags = getTagsForPath(enabledField ? enabledField.path : path)
	const tagRow = createTagRow(tags)
	if (tagRow) titleEl.appendChild(tagRow)
	titleEl.appendChild(createHelpIcon(groupHelpPath, title, tags))
	if (tags.length) {
		details.dataset.tags = tags.map((tag) => tag.label).join(" ").toLowerCase()
	}

	const meta = document.createElement("span")
	meta.className = "summary-meta"

	const badge = document.createElement("span")
	badge.className = "badge"
	badge.textContent = `${total} option${total === 1 ? "" : "s"}`
	meta.appendChild(badge)

	summary.appendChild(titleEl)
	summary.appendChild(meta)
	details.appendChild(summary)

	const body = document.createElement("div")
	body.className = depth === 0 ? "section-body" : "subsection-body"

	if (bodyFields.length > 0) {
		const list = document.createElement("div")
		list.className = "items"
		for (const field of bodyFields) {
			list.appendChild(createFieldRow(field))
		}
		body.appendChild(list)
	}

	if (depth === 0 && tree.children.size > 0) {
		const columns = document.createElement("div")
		columns.className = "subsection-columns"

		const leftColumn = document.createElement("div")
		leftColumn.className = "subsection-column"
		const rightColumn = document.createElement("div")
		rightColumn.className = "subsection-column"
		columns.append(leftColumn, rightColumn)

		let visibleIndex = 0
		for (const nested of sortChildEntries(path, tree.children)) {
			const nestedEl = renderGroup(nested, depth + 1, theme || sectionTheme)
			if (!nestedEl) continue
			const column = visibleIndex % 2 === 0 ? leftColumn : rightColumn
			column.appendChild(nestedEl)
			visibleIndex++
		}
		body.appendChild(columns)
	} else {
		for (const nested of sortChildEntries(path, tree.children)) {
			const nestedEl = renderGroup(nested, depth + 1, theme || sectionTheme)
			if (nestedEl) body.appendChild(nestedEl)
		}
	}

	details.appendChild(body)

	if (enabledField) {
		setGroupEnabledState(details, enabledField.value)
	}

	return details
}

function render(config) {
	const root = buildTree(config)
	sectionsEl.innerHTML = ""
	fields.clear()

	const general = root.children.get("general")
	if (general) {
		for (const [key, child] of [...root.children.entries()]) {
			if (key === "general") continue
			general.tree.children.set(key, child)
			root.children.delete(key)
		}
		general.title = LABELS.sections.general || "General"
		const el = renderGroup(general, 0)
		if (el) sectionsEl.appendChild(el)
	} else {
		for (const child of root.children.values()) {
			const el = renderGroup(child, 0)
			if (el) sectionsEl.appendChild(el)
		}
	}

	updateSaveState()
}

function applyFilter(query) {
	const q = query.trim().toLowerCase()

	for (const row of sectionsEl.querySelectorAll(".row")) {
		const match = !q || row.dataset.search.includes(q)
		row.classList.toggle("hidden", !match)
	}

	for (const toggle of sectionsEl.querySelectorAll(".header-toggle")) {
		const match = !q || (toggle.dataset.search || "").includes(q)
		toggle.classList.toggle("search-hit", Boolean(q && match))
	}

	const groups = [...sectionsEl.querySelectorAll(".subsection, .section")].reverse()
	for (const group of groups) {
		const hasVisibleRow = [...group.querySelectorAll(":scope .row")].some((row) => !row.classList.contains("hidden"))
		const childSelector =
			":scope > .section-body > .subsection-columns > .subsection-column > .subsection, :scope > .subsection-body > .subsection"
		const hasVisibleChild = [...group.querySelectorAll(childSelector)].some((child) => !child.classList.contains("hidden"))
		const headerHit =
			Boolean(q) &&
			((group.dataset.enabledPath || "").toLowerCase().includes(q) ||
				(group.dataset.path || "").toLowerCase().includes(q) ||
				(group.dataset.tags || "").includes(q) ||
				(getDescription(group.dataset.path || "") || "").toLowerCase().includes(q))
		const visible = !q || hasVisibleRow || hasVisibleChild || headerHit
		group.classList.toggle("hidden", !visible)
		if (q && visible) group.open = true
	}
}

function setAllOpen(open) {
	for (const details of sectionsEl.querySelectorAll("details")) {
		details.open = open
	}
}

async function loadConfig() {
	setStatus("Loading config…", "warn")
	const res = await fetch("/api/config")
	const data = await res.json()
	if (!res.ok) throw new Error(data.error || "Failed to load config")
	pathEl.textContent = data.path
	descriptions = data.descriptions || {}
	render(data.config)
	setStatus("Config loaded. Toggle options and save when ready.", "ok")
}

async function saveConfig() {
	const changes = []
	for (const [path, field] of fields) {
		if (field.current !== field.original) {
			changes.push({ path, value: field.current })
		}
	}
	if (changes.length === 0) return

	saveBtn.disabled = true
	setStatus("Saving…", "warn")
	const res = await fetch("/api/save", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ changes }),
	})
	const data = await res.json()
	if (!res.ok) {
		setStatus(data.error || "Failed to save", "err")
		updateSaveState()
		return
	}

	for (const change of changes) {
		const field = fields.get(change.path)
		field.original = field.current
		const row = sectionsEl.querySelector(`.row[data-path="${CSS.escape(change.path)}"]`)
		if (row) row.classList.remove("dirty")
		const headerToggle = sectionsEl.querySelector(`.header-toggle[data-path="${CSS.escape(change.path)}"]`)
		if (headerToggle) headerToggle.classList.remove("dirty")
	}
	updateSaveState()
	setStatus(`Saved ${data.changeCount} change(s). Backup: ${data.backup}`, "ok")
}

saveBtn.addEventListener("click", () => {
	saveConfig().catch((err) => setStatus(err.message, "err"))
})

searchEl.addEventListener("input", () => applyFilter(searchEl.value))
expandAllBtn.addEventListener("click", () => setAllOpen(true))
collapseAllBtn.addEventListener("click", () => setAllOpen(false))
window.addEventListener("scroll", hideFloatingTooltip, true)
window.addEventListener("resize", hideFloatingTooltip)

loadConfig().catch((err) => setStatus(err.message, "err"))
