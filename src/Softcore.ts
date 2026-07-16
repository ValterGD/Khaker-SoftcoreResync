import { IPostDBLoadMod } from "@spt/models/external/IPostDBLoadMod";
import { IPreSptLoadMod } from "@spt/models/external/IPreSptLoadMod";
import { ILogger } from "@spt/models/spt/utils/ILogger";
import { DependencyContainer } from "tsyringe";
import { CraftingChangesChanger } from "./changers/CraftingChangesChanger";
import { EconomyOptionsChanger } from "./changers/EconomyOptionsChanger";
import { HideoutOptionsChanger } from "./changers/HideoutOptionsChanger";
import { InsuranceChangesChanger } from "./changers/InsuranceChangesChanger";
import { OtherTweaksChanger } from "./changers/OtherTweaksChanger";
import { SecureContainerOptionsChanger } from "./changers/SecureContainerOptionsChanger";
import { TraderChangesChanger } from "./changers/TraderChangesChanger";
import { ConfigServer } from "./servers/ConfigServer";
import { Configuration } from "./types";
import { PrefixLogger } from "./util/PrefixLogger";
class Softcore implements IPostDBLoadMod, IPreSptLoadMod {
	private logger: PrefixLogger | null = null;
	private config: Configuration | null = null;

	public preSptLoad(container: DependencyContainer): void {
		try {
			this.logger = PrefixLogger.getInstance(container);
		} catch (error) {
			const logger = container.resolve<ILogger>("WinstonLogger");
			logger.error(`[Softcore]: ${error instanceof Error ? error.message : String(error)}, stopping mod`);
			return;
		}

		try {
			this.config = new ConfigServer().loadConfig().getConfig();
		} catch (error) {
			this.config = null;
			this.logger.error(`ConfigServer: ${error instanceof Error ? error.message : String(error)}`);
		}

		// Can stop if config is either null or not initialized
		if (this.config == null) {
			return;
		}
		// Can stop if mod not enabled
		if (!this.config.general.enabled) {
			this.logger.info("Config: Mod disabled in the config file");
			this.config = null;
			return;
		}
	}

	public postDBLoad(container: DependencyContainer): void {
		// Only enters if config is invalid / not found or mod disabled. Logging for this happened in preSptLoad
		if (this.config === null || this.logger === null) {
			return;
		}
		this.logger.setDebug(this.config.general.debug);
		// Initialize all the changes and apply them according to the config
		new SecureContainerOptionsChanger(container).apply(this.config.secureContainersOptions);
		new HideoutOptionsChanger(container).apply(this.config.hideoutOptions);
		new EconomyOptionsChanger(container).apply(this.config.economyOptions);
		new TraderChangesChanger(container).apply(this.config.traderChanges);
		new CraftingChangesChanger(container).apply(this.config.craftingChanges);
		new InsuranceChangesChanger(container).apply(this.config.insuranceChanges);
		new OtherTweaksChanger(container).apply(this.config.otherTweaks);
		this.logger.info("Loaded Changes successfully");
	}
}

export const mod = new Softcore();
