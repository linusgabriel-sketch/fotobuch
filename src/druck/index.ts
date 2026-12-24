import type { Druckanbieter } from './anbieter'
import { dm } from './dm'

/** Der benutzte Anbieter. Ein weiterer kommt als eigene Datei neben dm.ts. */
export const ANBIETER: Druckanbieter = dm
