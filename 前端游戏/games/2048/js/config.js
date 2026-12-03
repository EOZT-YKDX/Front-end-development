export const GRID_SIZE = 4
export const GRID_COLS = GRID_SIZE
export const GRID_ROWS = GRID_SIZE

export const EMPTY = 0

export const START_TILES = 2
export const SPAWN_VALUES = [2, 4]
export const SPAWN_FOUR_CHANCE = 0.1

export const SCORE_KEY = '2048_best'

export const TILE_COLORS = {
  2: { background: '#1e252d', color: '#b9c4d0' },
  4: { background: '#25303a', color: '#cbd6e2' },
  8: { background: '#2f4457', color: '#d8e6f4' },
  16: { background: '#365364', color: '#e0ecf7' },
  32: { background: '#3c6570', color: '#e6f4f4' },
  64: { background: '#417a6a', color: '#eaf7ee' },
  128: { background: '#4a9060', color: '#f1fbf3' },
  256: { background: '#58a85c', color: '#f4fdf3' },
  512: { background: '#7ee787', color: '#0b1410' },
  1024: { background: '#b6f2a0', color: '#0b1410' },
  2048: { background: '#eaffd8', color: '#0b1410' },
  4096: { background: '#ffd97a', color: '#191203' },
  8192: { background: '#ffb454', color: '#191203' }
}

export const TILE_FALLBACK_COLOR = { background: '#ff8f5c', color: '#191203' }