import { ConfigTypes } from "@spt/models/enums/ConfigTypes";
import { ItemTpl } from "@spt/models/enums/ItemTpl";
import { IHideoutConfig } from "@spt/models/spt/config/IHideoutConfig";
import { IDatabaseTables } from "@spt/models/spt/server/IDatabaseTables";
import { ConfigServer } from "@spt/servers/ConfigServer";
import { DatabaseServer } from "@spt/servers/DatabaseServer";
import { DependencyContainer } from "tsyringe";
import { FasterCraftingTime } from "../types";
import { PrefixLogger } from "../util/PrefixLogger";

export class FasterCraftingTimeChanger {
	private logger: PrefixLogger;
	private tables: IDatabaseTables;
	private hideoutConfig: IHideoutConfig;

	constructor(container: DependencyContainer) {
		this.logger = PrefixLogger.getInstance();
		const databaseServer = container.resolve<DatabaseServer>("DatabaseServer");
		const configServer = container.resolve<ConfigServer>("ConfigServer");
		this.tables = databaseServer.getTables();
		this.hideoutConfig = configServer.getConfig<IHideoutConfig>(ConfigTypes.HIDEOUT);
	}

	public apply(config: FasterCraftingTime) {
		if (!config.enabled) {
			return;
		}

		try {
			this.doFasterProductionForAll(config.baseCraftingTimeMultiplier);
		} catch (error) {
			this.logger.warning("FasterCraftingTime: doFasterProductionForAll failed gracefully. Send bug report. Continue safely.");
			console.warn(error);
		}

		try {
			if (config.hideoutSkillExpFix.enabled) {
				this.doHideoutSkillExpFix(config.hideoutSkillExpFix.hideoutSkillExpMultiplier);
			}
		} catch (error) {
			this.logger.warning("FasterCraftingTime: doHideoutSkillExpFix failed gracefully. Send bug report. Continue safely.");
			console.warn(error);
		}

		try {
			if (config.fasterMoonshineProduction.enabled) {
				this.doFasterProductionFor(ItemTpl.DRINK_BOTTLE_OF_FIERCE_HATCHLING_MOONSHINE, config.fasterMoonshineProduction.baseCraftingTimeMultiplier);
			}
		} catch (error) {
			this.logger.warning(
				"FasterCraftingTime: doFasterProductionFor DRINK_BOTTLE_OF_FIERCE_HATCHLING_MOONSHINE failed gracefully. Send bug report. Continue safely.",
			);
			console.warn(error);
		}

		try {
			if (config.fasterPurifiedWaterProduction.enabled) {
				this.doFasterProductionFor(ItemTpl.DRINK_CANISTER_WITH_PURIFIED_WATER, config.fasterPurifiedWaterProduction.baseCraftingTimeMultiplier);
			}
		} catch (error) {
			this.logger.warning(
				"FasterCraftingTime: doFasterProductionFor DRINK_CANISTER_WITH_PURIFIED_WATER failed gracefully. Send bug report. Continue safely.",
			);
			console.warn(error);
		}

		try {
			if (config.fasterCultistCircle.enabled) {
				this.doFasterCultistCircle(config.fasterCultistCircle.baseCraftingTimeMultiplier);
			}
		} catch (error) {
			this.logger.warning(
				"FasterCraftingTime: doFasterCultistCircle DRINK_CANISTER_WITH_PURIFIED_WATER failed gracefully. Send bug report. Continue safely.",
			);
			console.warn(error);
		}
	}

	private doFasterProductionFor(itemTpl: ItemTpl, multiplier: number) {
		const hideout = this.tables.hideout;

		const productionsForItem = hideout!.production.recipes.filter((prod) => prod.endProduct === itemTpl);
		if (!productionsForItem) {
			this.logger.warning(`FasterCraftingTime: doFasterProduction: productions for item ${itemTpl} not found, skipping`);
			return;
		}
		for (const production of productionsForItem) {
			production.productionTime = Math.ceil(production.productionTime / multiplier);
		}
	}

	private doFasterProductionForAll(multiplier: number) {
		const exclude = [
			ItemTpl.BARTER_PHYSICAL_BITCOIN,
			ItemTpl.DRINK_BOTTLE_OF_FIERCE_HATCHLING_MOONSHINE,
			ItemTpl.DRINK_CANISTER_WITH_PURIFIED_WATER,
		] as string[];
		const hideout = this.tables.hideout;

		for (const production of hideout!.production.recipes) {
			if (!exclude.includes(production.endProduct)) {
				production.productionTime = Math.ceil(production.productionTime / multiplier);
			}
		}
	}

	private doHideoutSkillExpFix(multiplier: number) {
		this.hideoutConfig.hoursForSkillCrafting /= multiplier;
	}

	private doFasterCultistCircle(multiplier: number) {
		this.hideoutConfig.cultistCircle.hideoutTaskRewardTimeSeconds = Math.ceil(this.hideoutConfig.cultistCircle.hideoutTaskRewardTimeSeconds / multiplier);

		for (const craft of this.hideoutConfig.cultistCircle.craftTimeThreshholds) {
			craft.craftTimeSeconds = Math.ceil(craft.craftTimeSeconds / multiplier);
		}

		for (const craft of this.hideoutConfig.cultistCircle.directRewards) {
			craft.craftTimeSeconds = Math.ceil(craft.craftTimeSeconds / multiplier);
		}
	}
}
