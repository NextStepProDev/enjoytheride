/**
 * The layers of `CrossfadeImage` — pure, tested under `node --test`.
 *
 * A layer is one picture: `loaded` once its file is in (then it is shown).
 * The newest layer is last, drawn on top.
 */
export interface Layer {
  src: string
  loaded: boolean
}

/**
 * The layers after `src` is asked for: the newest picture already showing
 * stays under the new one until that one loads — never an empty frame.
 */
export function nextLayers(all: Layer[], src: string): Layer[] {
  const showing = all.filter((layer) => layer.loaded).slice(-1)
  // Back to the picture still on screen: it stays — a second layer of the
  // same file would share its React key.
  if (showing[0]?.src === src) return showing
  return [...showing, { src, loaded: false }]
}
