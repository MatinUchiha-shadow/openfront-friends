import { effectTypeForSlot } from "@openfront/shared/CosmeticSchemas";
import type { PlayerCosmetics } from "@openfront/shared/WireSchemas";
import type { GraphicsOverrides } from "../render/gl/GraphicsOverrides";

export type CosmeticVisibility = NonNullable<GraphicsOverrides["cosmetics"]>;

/** How a cosmetic's owner relates to the local player. */
export type CosmeticOwner = "self" | "teammate" | "other";

/**
 * The part of a player's equipped cosmetics this client draws. None hides
 * everyone's cosmetics; otherwise your own are always drawn and other
 * players' cosmetics are limited by the owner and per-category toggles.
 *
 * `hideTrophies` is Hide Trophy mode: another player's trophy marks — the
 * crown cosmetic AND the verified check drawn beside their name on the map
 * — are dropped too. Your own marks stay. The first-place crown is not a
 * cosmetic; it is the crown slot's status icon, which `hideTrophies` also
 * drops for other players, in the name pass.
 */
export function visibleCosmetics(
  cosmetics: PlayerCosmetics,
  visibility: CosmeticVisibility,
  owner: CosmeticOwner,
  hideTrophies = false,
): PlayerCosmetics {
  const showFrom = visibility.showFrom ?? "everyone";
  const hideMarks = hideTrophies && owner !== "self";
  if (showFrom === "none")
    return { verified: hideMarks ? undefined : cosmetics.verified };
  if (owner === "self") return cosmetics;
  if (
    showFrom === "self" ||
    (showFrom === "teammates" && owner !== "teammate")
  ) {
    // The verified badge marks the account, it isn't a cosmetic — unless
    // Hide Trophy hides every other player's mark.
    return { verified: hideMarks ? undefined : cosmetics.verified };
  }

  const visible: PlayerCosmetics = { ...cosmetics };
  if (hideMarks) {
    delete visible.crown;
    delete visible.verified;
  }
  if (visibility.territorySkins === false) {
    delete visible.pattern;
    delete visible.skin;
  }
  if (visibility.flags === false) delete visible.flag;
  if (visibility.crowns === false) delete visible.crown;
  if (cosmetics.effects !== undefined) {
    visible.effects = Object.fromEntries(
      Object.entries(cosmetics.effects).filter(([slot]) => {
        const effectType = effectTypeForSlot(slot);
        return effectType === undefined || visibility[effectType] !== false;
      }),
    );
  }
  return visible;
}
