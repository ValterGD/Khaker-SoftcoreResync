/**
 * Explicit Softcore config tags by path.
 * Independent from description text — only critical options are tagged.
 *
 * Supported ids: core | recommended | not-recommended | experimental | caution | hardcore
 */
window.SOFTCORE_TAGS = {
	// Economy pillars — Softcore's intended flea design
	"economyOptions.priceRebalance.enabled": ["core"],
	"economyOptions.pacifistFleaMarket.enabled": ["core"],
	"economyOptions.barterEconomy.enabled": ["core"],

	// Safe/high-value QoL
	"hideoutOptions.scavCaseOptions.enabled": ["recommended"],
	"hideoutOptions.scavCaseOptions.betterRewards": ["recommended"],

	// Dangerous / special-case toggles
	"economyOptions.disableFleaMarketCompletely": ["hardcore"],
	"economyOptions.otherFleaMarketChanges.sellingOnFlea": ["not-recommended"],
	"economyOptions.otherFleaMarketChanges.onlyFoundInRaidItemsAllowedForBarters": ["caution"],

	// Unstable / profile-sensitive
	"traderChanges.skierUsesEuros": ["experimental"],
	"hideoutOptions.fasterCraftingTime.hideoutSkillExpFix.enabled": ["experimental"],
}

window.SOFTCORE_TAG_META = {
	core: { label: "CORE", className: "tag-core" },
	recommended: { label: "RECOMMENDED", className: "tag-recommended" },
	"not-recommended": { label: "NOT RECOMMENDED", className: "tag-not-recommended" },
	experimental: { label: "EXPERIMENTAL", className: "tag-experimental" },
	caution: { label: "CAUTION", className: "tag-caution" },
	hardcore: { label: "HARDCORE", className: "tag-hardcore" },
}
