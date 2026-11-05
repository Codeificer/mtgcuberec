import { z } from "zod";
import type {
  ModifierStrategyMeta,
  ReplacementModifierStrategy,
} from "../../types";
import {
  abilitySynergyModifierV1ConfigSchema,
  abilitySynergyModifierV1Strategy,
  type AbilitySynergyModifierV1Config,
} from "../synergy-v1/index";

export const abilitySynergyModifierV2ConfigSchema =
  abilitySynergyModifierV1ConfigSchema;

export type AbilitySynergyModifierV2Config = AbilitySynergyModifierV1Config;

export const abilitySynergyModifierV2Meta: ModifierStrategyMeta = {
  ...abilitySynergyModifierV1Strategy.meta,
  key: "modifier-synergy-v2",
  version: "v2",
  label: "Synergy Modifier v2 (Rules Text)",
  description:
    "Adds deck-card rules-text support to keyword synergy scoring, including Fluctuator reducing Cycling costs.",
  createdAt: "2026-10-09T00:00:00.000Z",
  updatedAt: "2026-10-09T00:00:00.000Z",
};

export const abilitySynergyModifierV2DefaultConfig: Readonly<AbilitySynergyModifierV2Config> =
  abilitySynergyModifierV1Strategy.defaultConfig;

/**
 * The registry key separates this rules-text implementation from v1. The
 * config also carries a cache revision so behavior-only changes cannot reuse
 * output produced by an earlier implementation.
 */
export const abilitySynergyModifierV2Strategy: ReplacementModifierStrategy<
  AbilitySynergyModifierV2Config,
  z.input<typeof abilitySynergyModifierV2ConfigSchema>
> = {
  ...abilitySynergyModifierV1Strategy,
  meta: abilitySynergyModifierV2Meta,
};
