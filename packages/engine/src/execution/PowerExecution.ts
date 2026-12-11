import { zRef } from "@openfront/engine-lib/snapshot/SnapshotType";
import { z } from "zod";
import { Execution, Game, Unit } from "../game/Game";
import { execSnapshotType } from "../snapshot/ExecutionSnapshot";
import type {
  ExecRecord,
  SnapshotReader,
  SnapshotWriter,
} from "../snapshot/SnapshotContext";

/**
 * Runs a finished Power plant.
 *
 * The owner pays `config.powerUpkeep()` every `powerUpkeepIntervalTicks()`
 * (3M gold every 5 minutes, for every plant). A plant that cannot pay is left
 * with its due tick in the past: it turns itself off, so everything it powered
 * stops working, and it retries every tick until the owner can afford it. The
 * due tick is also what the client's "upkeep due" warning counts down to.
 */
export class PowerExecution implements Execution {
  private active = true;
  private game: Game;
  private plant: Unit;

  constructor(plant: Unit) {
    this.plant = plant;
  }

  init(mg: Game, ticks: number): void {
    this.game = mg;
    this.plant.setNextUpkeepTick(
      ticks + mg.config().powerUpkeepIntervalTicks(),
    );
    this.plant.setPowered(true);
    this.game.refreshPower(this.plant.owner());
  }

  tick(ticks: number): void {
    if (!this.plant.isActive()) {
      this.active = false;
      this.game.refreshPower(this.plant.owner());
      return;
    }
    if (this.plant.isUnderConstruction()) {
      return;
    }

    const config = this.game.config();
    if (this.plant.nextUpkeepTick() === 0) {
      // Placed by the scenario editor or restored from an older snapshot.
      this.plant.setNextUpkeepTick(ticks + config.powerUpkeepIntervalTicks());
      return;
    }
    if (ticks < this.plant.nextUpkeepTick()) {
      return;
    }

    const owner = this.plant.owner();
    const cost = BigInt(config.powerUpkeep());
    if (owner.gold() < cost) {
      // The due tick stays in the past, so this retries every tick.
      if (this.plant.isPowered()) {
        this.plant.setPowered(false);
        this.game.refreshPower(owner);
      }
      return;
    }

    owner.removeGold(cost);
    this.plant.setNextUpkeepTick(ticks + config.powerUpkeepIntervalTicks());
    if (!this.plant.isPowered()) {
      this.plant.setPowered(true);
      this.game.refreshPower(owner);
    }
  }

  isActive(): boolean {
    return this.active;
  }

  activeDuringSpawnPhase(): boolean {
    return false;
  }

  snapshot(w: SnapshotWriter): ExecRecord {
    return PowerExecutionSnapshot.write({
      active: this.active,
      initialized: this.game !== undefined,
      plant: w.unit(this.plant),
    });
  }

  restoreSnapshot(s: PowerState, r: SnapshotReader): void {
    this.active = s.active;
    if (s.initialized) this.game = r.game;
    this.plant = r.unit(s.plant);
  }
}

const PowerStateSchema = z.object({
  active: z.boolean(),
  initialized: z.boolean(),
  plant: zRef(),
});
type PowerState = z.infer<typeof PowerStateSchema>;

export const PowerExecutionSnapshot = execSnapshotType({
  name: "Power",
  version: 1,
  schema: PowerStateSchema,
  cls: () => PowerExecution,
});
