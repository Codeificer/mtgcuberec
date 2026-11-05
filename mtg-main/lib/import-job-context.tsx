'use client';

/**
 * ImportJobContext
 *
 * Provides a global background import pipeline that survives route changes.
 * When a user pastes a decklist on the "Add Cards" page, the job is registered
 * here and runs to completion even if they navigate away.
 *
 * Flow:
 *   1. startImport(cubeId, cubeDbId, names) → assigns a job id, begins fetching
 *      each card name against the API one-by-one.
 *   2. As each lookup resolves, `progress` is updated.
 *   3. When all lookups finish, bulkAddCards is called automatically.
 *   4. The job stays visible in the floating toast until the user dismisses it.
 */

import { createContext, useContext, useRef, useState, useCallback } from 'react';
import { trpc } from '@/lib/trpc/client';

export type ImportJobPhase = 'fetching' | 'adding' | 'done' | 'error';

export interface ImportJob {
  id: string;
  cubeSlug: string; // for display (cube name or id slug)
  cubeName: string;
  total: number;
  fetched: number; // cards successfully looked up
  notFound: string[]; // names that came back empty
  phase: ImportJobPhase;
  /** Populated once the import finishes – how many cards were actually inserted */
  addedCount?: number;
  warning?: string;
  error?: string;
}

interface ImportJobContextValue {
  jobs: ImportJob[];
  /** Begin a background import. cubeDbId is the UUID used for bulkAddCards. */
  startImport: (params: {
    cubeDbId: string;
    cubeName: string;
    cubeSlug: string;
    names: string[];
  }) => void;
  dismissJob: (id: string) => void;
}

const ImportJobContext = createContext<ImportJobContextValue | null>(null);

export function useImportJobs() {
  const ctx = useContext(ImportJobContext);
  if (!ctx) throw new Error('useImportJobs must be used inside ImportJobProvider');
  return ctx;
}

function uid() {
  return Math.random().toString(36).slice(2);
}

export function ImportJobProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<ImportJob[]>([]);

  // Keep a stable ref to utils so the async closure doesn't go stale
  const utils = trpc.useUtils();
  const bulkAddCards = trpc.cubes.bulkAddCards.useMutation();
  const bulkAddRef = useRef(bulkAddCards);
  bulkAddRef.current = bulkAddCards;

  const updateJob = useCallback((id: string, patch: Partial<ImportJob>) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }, []);

  const startImport = useCallback(
    ({
      cubeDbId,
      cubeName,
      cubeSlug,
      names,
    }: {
      cubeDbId: string;
      cubeName: string;
      cubeSlug: string;
      names: string[];
    }) => {
      const id = uid();
      const job: ImportJob = {
        id,
        cubeSlug,
        cubeName,
        total: names.length,
        fetched: 0,
        notFound: [],
        phase: 'fetching',
      };
      setJobs((prev) => [...prev, job]);

      // Run asynchronously so it continues if the component unmounts (route change)
      (async () => {
        const foundCards: any[] = [];
        const notFound: string[] = [];
        let fetched = 0;

        for (const name of names) {
          try {
            const card = await utils.cards.getByName.fetch({ name, exact: false });
            if (card) {
              foundCards.push(card);
              fetched++;
            } else {
              notFound.push(name);
            }
          } catch {
            notFound.push(name);
          }
          // Batch state updates: update every 5 cards or on the last card
          const next = fetched + notFound.length;
          if (next % 5 === 0 || next === names.length) {
            setJobs((prev) =>
              prev.map((j) =>
                j.id === id
                  ? { ...j, fetched: fetched, notFound, phase: 'fetching' }
                  : j
              )
            );
          }
        }

        if (foundCards.length === 0) {
          setJobs((prev) =>
            prev.map((j) =>
              j.id === id
                ? { ...j, fetched: 0, notFound, phase: 'done', addedCount: 0 }
                : j
            )
          );
          return;
        }

        // Phase 2: bulk add to the cube
        setJobs((prev) =>
          prev.map((j) => (j.id === id ? { ...j, phase: 'adding', fetched, notFound } : j))
        );

        try {
          const result = await bulkAddRef.current.mutateAsync({
            cubeId: cubeDbId,
            cards: foundCards.map((card) => ({
              scryfallId: card.scryfallId,
              name: card.name,
              manaCost: card.manaCost ?? null,
              cmc: card.cmc,
              colors: card.colors,
              colorIdentity: card.colorIdentity,
              type: card.type,
              rarity: card.rarity,
              set: card.set,
              collectorNumber: card.collectorNumber,
              imageUrl: card.imageUrl ?? null,
              categoryIds: [],
            })),
          });
          // Invalidate both the slug-keyed query (used by the cube page) and
          // the CUID-keyed query (used by the add-cards page) so both refresh.
          utils.cubes.getCards.invalidate({ id: cubeSlug });
          utils.cubes.getCards.invalidate({ id: cubeDbId });
          utils.cubes.getById.invalidate({ id: cubeSlug });
          utils.cubes.getById.invalidate({ id: cubeDbId });

          setJobs((prev) =>
            prev.map((j) =>
              j.id === id
                ? {
                    ...j,
                    phase: 'done',
                    addedCount: result.count,
                    warning: result.warning ?? undefined,
                    notFound,
                  }
                : j
            )
          );
        } catch (err: any) {
          setJobs((prev) =>
            prev.map((j) =>
              j.id === id
                ? { ...j, phase: 'error', error: err?.message ?? 'Unknown error' }
                : j
            )
          );
        }
      })();
    },
    [utils, updateJob]
  );

  const dismissJob = useCallback((id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  }, []);

  return (
    <ImportJobContext.Provider value={{ jobs, startImport, dismissJob }}>
      {children}
    </ImportJobContext.Provider>
  );
}
