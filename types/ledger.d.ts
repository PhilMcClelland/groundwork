// The Ledger's controller (src/ledger.js). Written by hand: the Ledger is CSS parts plus a plain factory, not a gw-
// element, so scripts/typings.mjs (which reads element metadata) doesn't generate it. Docs: docs/components/ledger.md.

export interface LedgerOptions {
  /** The body rows are one Tab stop: ArrowUp and ArrowDown move between rows, Enter and Space click the row with the
   *  key's modifiers, keys on a control inside a row stay that control's. For rows that select or open on click. */
  rowKeyboard?: boolean;
  /** The attribute that holds a row's key. Default `data-gw-key`. */
  keyAttr?: string;
  /** Whether a key is still in the data (not only rendered). With it, or with keys(), a focused row that scrolls out of
   *  a virtualised window keeps focus where it was, and one that was deleted hands focus to its neighbour. */
  hasKey?: (key: string) => boolean;
}

export interface LedgerController {
  /** Measure again now: the frozen offsets, the head's height, and the row Tab stop. Observers call it on their own. */
  update(): void;
  /** Every key in the data, in the same commit as the render (useLayoutEffect, or Svelte's $effect.pre). */
  keys(keys: Iterable<string>): void;
  /** Observers and listeners off; the row tabindex and the root properties the controller wrote are removed. */
  destroy(): void;
}

/** Attach the controller to a ledger root (`[data-gw-part=ledger]`). It writes only the body rows' `tabindex` (with
 *  rowKeyboard), `--gw-ledger-freeze-1…8`, `--gw-ledger-freeze-end`, and `--gw-ledger-freeze-top` on the root, and
 *  `data-gw-scrolled` on the root where scroll-driven animations are missing. It never adds, removes, or reorders rows. */
export function ledger(root: HTMLElement, opts?: LedgerOptions): LedgerController;

/** The tracks of a grid-template-columns value that have no single definite size (template mode warns about these). */
export function indefiniteTracks(value: string): string[];
