/**
 * Video Strategy Registry
 *
 * Strategies self-register through registerVideoStrategy().
 * Core rendering code never references strategies by name; it queries the
 * registry instead, keeping strategy-specific logic inside each strategy module.
 */

import type { VideoStrategy, VideoStrategyMetadata, BaseStrategyConfig } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _strategyRegistry = new Map<string, VideoStrategy<any, any>>();

/**
 * Register a strategy.
 * Throws if the same id is registered twice (prevents silent overwrites).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerVideoStrategy(strategy: VideoStrategy<any, any>): void {
  const id = strategy.metadata.id;
  if (_strategyRegistry.has(id)) {
    throw new Error(
      `[VideoStrategyRegistry] Strategy "${id}" is already registered. Each strategy id must be unique.`
    );
  }
  _strategyRegistry.set(id, strategy);
}

/**
 * Retrieve a registered strategy by id.
 * Returns undefined if not found (callers should handle gracefully).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getVideoStrategy(id: string): VideoStrategy<any, any> | undefined {
  return _strategyRegistry.get(id);
}

/**
 * List all registered strategy metadata.
 * Useful for admin UIs and API endpoints that need to enumerate capabilities.
 */
export function listVideoStrategies(): VideoStrategyMetadata[] {
  return Array.from(_strategyRegistry.values()).map((s) => s.metadata);
}

/**
 * List all registered strategy instances.
 * Used by the batch runner.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getAllVideoStrategies(): VideoStrategy<any, any>[] {
  return Array.from(_strategyRegistry.values());
}

/**
 * Check whether a strategy id is registered.
 */
export function hasVideoStrategy(id: string): boolean {
  return _strategyRegistry.has(id);
}

/**
 * Return the list of registered strategy ids.
 * Useful for validation.
 */
export function listVideoStrategyIds(): string[] {
  return Array.from(_strategyRegistry.keys());
}

// Export the type so consumers can type-annotate the registry entries
export type { VideoStrategy, BaseStrategyConfig };
