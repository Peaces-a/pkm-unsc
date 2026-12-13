<template>
  <div class="h-screen flex flex-col bg-[#faf8ef]" @contextmenu.prevent>
    <header class="shrink-0 flex items-center justify-between px-5 py-3 bg-[#faf8ef] border-b border-[#e6ddc9]">
      <div class="font-serif text-lg font-bold text-[#6b6252]">🔢 2048</div>
      <div class="flex items-center gap-4">
        <div class="rounded-md bg-[#bbada0] px-3 py-1 text-center text-white">
          <div class="text-[10px] tracking-widest opacity-80">得分</div>
          <div class="font-mono text-lg font-bold leading-tight tabular-nums">{{ score }}</div>
        </div>
        <div class="rounded-md bg-[#bbada0] px-3 py-1 text-center text-white">
          <div class="text-[10px] tracking-widest opacity-80">最高</div>
          <div class="font-mono text-lg font-bold leading-tight tabular-nums">{{ best }}</div>
        </div>
        <button class="pkm-btn pkm-btn-sm" @click="closeWindow">
          {{ isPopup ? '✕ 关闭窗口' : '← 返回' }}
        </button>
      </div>
    </header>

    <div class="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 px-4 py-4">
      <div class="relative select-none" style="width: min(78vh, 92vw, 460px)">
        <div class="relative rounded-lg bg-[#bbada0]" :style="{ padding: GAP + 'px' }">
          <!-- 底格 -->
          <div class="grid grid-cols-4" :style="{ gap: GAP + 'px' }">
            <div
              v-for="i in 16"
              :key="i"
              class="aspect-square rounded-md bg-[#cdc1b4]/70"
            ></div>
          </div>

          <!-- 方块 -->
          <div class="absolute pointer-events-none" :style="{ inset: GAP + 'px' }">
            <div
              v-for="t in tiles"
              :key="t.id"
              class="tile"
              :class="[
                tileClass(t.value),
                t.removing ? 'tile-src' : '',
                t.merged ? 'tile-merged' : '',
                t.isNew ? 'tile-new' : '',
              ]"
              :style="tileStyle(t)"
            >
              {{ t.value }}
            </div>
          </div>

          <Transition name="fade">
            <div
              v-if="over || (won && !keepPlaying)"
              class="absolute inset-0 z-30 rounded-lg flex flex-col items-center justify-center bg-[#faf8ef]/90 backdrop-blur-[1px] px-6 text-center"
            >
              <template v-if="won && !keepPlaying">
                <div class="font-serif text-3xl font-bold text-[#776e65]">达成 2048！</div>
                <div class="text-sm text-[#9c9186] mt-1">得分 {{ score }}</div>
                <div class="flex gap-3 mt-4">
                  <button class="pkm-btn pkm-btn-primary" @click="continuePlaying">继续挑战</button>
                  <button class="pkm-btn" @click="reset">重新开始</button>
                </div>
              </template>
              <template v-else>
                <div class="font-serif text-3xl font-bold text-[#776e65]">游戏结束</div>
                <div class="text-sm text-[#9c9186] mt-1">本局得分 {{ score }} · 最高分 {{ best }}</div>
                <div class="flex gap-3 mt-4">
                  <button class="pkm-btn pkm-btn-primary" @click="reset">重新开始</button>
                  <button class="pkm-btn" @click="closeWindow">{{ isPopup ? '关闭窗口' : '返回' }}</button>
                </div>
              </template>
            </div>
          </Transition>
        </div>
      </div>

      <!-- 方向键（便于鼠标 / 触屏操作） -->
      <div class="grid grid-cols-3 gap-2 w-[168px]">
        <span></span>
        <button class="dir-btn" @click="move('up')">↑</button>
        <span></span>
        <button class="dir-btn" @click="move('left')">←</button>
        <button class="dir-btn" @click="move('down')">↓</button>
        <button class="dir-btn" @click="move('right')">→</button>
      </div>

      <p class="text-[12px] text-[#9c9186] text-center leading-relaxed">
        方向键 / WASD 移动合并相同数字 · R 重新开始<br />
        独立窗口运行，不影响会议功能
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const BEST_KEY = 'pkm-2048-best'
const N = 4
const GAP = 10
/** 与 CSS 中的过渡时长保持一致 */
const TRANSITION_MS = 120

type Dir = 'left' | 'right' | 'up' | 'down'

interface Tile {
  id: number
  r: number
  c: number
  value: number
  /** 被合并掉、正在滑向目标格的方块 */
  removing?: boolean
  /** 本次合并生成的新方块 */
  merged?: boolean
  /** 本次新生成 */
  isNew?: boolean
}

const tiles = ref<Tile[]>([])
const score = ref(0)
const best = ref(0)
const over = ref(false)
const won = ref(false)
const keepPlaying = ref(false)

const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window

let nextId = 1
let animating = false
let cleanupTimer: ReturnType<typeof setTimeout> | null = null

function emptyCells(): [number, number][] {
  const occupied = new Set(tiles.value.filter((t) => !t.removing).map((t) => `${t.r},${t.c}`))
  const list: [number, number][] = []
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!occupied.has(`${r},${c}`)) list.push([r, c])
    }
  }
  return list
}

function addRandom(isNew = true): void {
  const empties = emptyCells()
  if (!empties.length) return
  const [r, c] = empties[Math.floor(Math.random() * empties.length)]
  tiles.value.push({ id: nextId++, r, c, value: Math.random() < 0.9 ? 2 : 4, isNew })
}

function reset(): void {
  tiles.value = []
  score.value = 0
  over.value = false
  won.value = false
  keepPlaying.value = false
  animating = false
  addRandom()
  addRandom()
}

function continuePlaying(): void {
  keepPlaying.value = true
  won.value = false
}

/** 某方向下按「先到达目标位置」顺序排列的坐标序列 */
function linesFor(dir: Dir): [number, number][][] {
  const lines: [number, number][][] = []
  for (let i = 0; i < N; i++) {
    const line: [number, number][] = []
    for (let j = 0; j < N; j++) {
      if (dir === 'left') line.push([i, j])
      else if (dir === 'right') line.push([i, N - 1 - j])
      else if (dir === 'up') line.push([j, i])
      else line.push([N - 1 - j, i])
    }
    lines.push(line)
  }
  return lines
}

function canMove(): boolean {
  const grid: number[][] = Array.from({ length: N }, () => Array<number>(N).fill(0))
  for (const t of tiles.value) {
    if (!t.removing) grid[t.r][t.c] = t.value
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!grid[r][c]) return true
      if (c + 1 < N && grid[r][c] === grid[r][c + 1]) return true
      if (r + 1 < N && grid[r][c] === grid[r + 1][c]) return true
    }
  }
  return false
}

function move(dir: Dir): void {
  if (over.value || (won.value && !keepPlaying.value) || animating) return

  const grid: (Tile | null)[][] = Array.from({ length: N }, () => Array<Tile | null>(N).fill(null))
  for (const t of tiles.value) {
    if (!t.removing) grid[t.r][t.c] = t
  }

  let moved = false
  let gained = 0
  const created: Tile[] = []

  for (const line of linesFor(dir)) {
    const seq = line.map(([r, c]) => grid[r][c]).filter((t): t is Tile => !!t)
    const placed: { tile: Tile; absorbed?: Tile }[] = []
    for (const tile of seq) {
      const last = placed[placed.length - 1]
      if (last && !last.absorbed && last.tile.value === tile.value) {
        last.absorbed = tile
      } else {
        placed.push({ tile })
      }
    }

    placed.forEach((entry, idx) => {
      const [r, c] = line[idx]
      if (entry.absorbed) {
        const value = entry.tile.value * 2
        moved = true
        gained += value
        // 两个来源方块一同滑向目标格，随后移除
        entry.tile.r = r
        entry.tile.c = c
        entry.tile.removing = true
        entry.absorbed.r = r
        entry.absorbed.c = c
        entry.absorbed.removing = true
        created.push({ id: nextId++, r, c, value, merged: true })
      } else if (entry.tile.r !== r || entry.tile.c !== c) {
        moved = true
        entry.tile.r = r
        entry.tile.c = c
      }
    })
  }

  if (!moved) return

  score.value += gained
  if (score.value > best.value) {
    best.value = score.value
    try {
      localStorage.setItem(BEST_KEY, String(best.value))
    } catch {
      /* ignore */
    }
  }

  tiles.value.push(...created)
  addRandom()

  animating = true
  if (cleanupTimer) clearTimeout(cleanupTimer)
  cleanupTimer = setTimeout(() => {
    tiles.value = tiles.value.filter((t) => !t.removing)
    for (const t of tiles.value) {
      t.merged = false
      t.isNew = false
    }
    animating = false

    if (!keepPlaying.value && tiles.value.some((t) => t.value >= 2048)) won.value = true
    if (!canMove()) over.value = true
  }, TRANSITION_MS)
}

function tileStyle(t: Tile): Record<string, string> {
  const size = `calc((100% - ${3 * GAP}px) / 4)`
  const step = `((100% - ${3 * GAP}px) / 4 + ${GAP}px)`
  return {
    width: size,
    height: size,
    left: `calc(${t.c} * ${step})`,
    top: `calc(${t.r} * ${step})`,
    zIndex: t.removing ? '1' : t.merged ? '3' : '2',
  }
}

function tileClass(v: number): string {
  switch (v) {
    case 2:
      return 'bg-[#eee4da] text-[#776e65]'
    case 4:
      return 'bg-[#ede0c8] text-[#776e65]'
    case 8:
      return 'bg-[#f2b179] text-white'
    case 16:
      return 'bg-[#f59563] text-white'
    case 32:
      return 'bg-[#f67c5f] text-white'
    case 64:
      return 'bg-[#f65e3b] text-white'
    case 128:
      return 'bg-[#edcf72] text-white'
    case 256:
      return 'bg-[#edcc61] text-white'
    case 512:
      return 'bg-[#edc850] text-white'
    case 1024:
      return 'bg-[#edc53f] text-white'
    case 2048:
      return 'bg-[#edc22e] text-white'
    default:
      return v > 2048 ? 'bg-[#3c3a32] text-white' : 'bg-[#cdc1b4] text-transparent'
  }
}

function onKeydown(e: KeyboardEvent): void {
  const k = e.key.toLowerCase()
  const map: Record<string, Dir> = {
    arrowleft: 'left',
    arrowright: 'right',
    arrowup: 'up',
    arrowdown: 'down',
    a: 'left',
    d: 'right',
    w: 'up',
    s: 'down',
  }
  if (map[k]) {
    e.preventDefault()
    move(map[k])
    return
  }
  if (k === 'r') {
    e.preventDefault()
    reset()
    return
  }
  if (e.key === 'Escape') closeWindow()
}

function closeWindow(): void {
  if (isPopup) window.close()
  else window.history.back()
}

onMounted(() => {
  try {
    best.value = Number(localStorage.getItem(BEST_KEY)) || 0
  } catch {
    best.value = 0
  }
  reset()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  if (cleanupTimer) clearTimeout(cleanupTimer)
})
</script>

<style scoped>
.tile {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-weight: 700;
  font-size: 36px;
  line-height: 1;
  transition:
    left 120ms cubic-bezier(0.4, 0, 0.2, 1),
    top 120ms cubic-bezier(0.4, 0, 0.2, 1),
    background-color 120ms linear,
    color 120ms linear;
}
.tile-src {
  /* 被合并的来源方块：滑到目标后淡出，位于合并方块之下 */
  animation: fade-out 120ms ease-out forwards;
}
.tile-merged {
  animation: pop 180ms cubic-bezier(0.34, 1.56, 0.64, 1) 120ms both;
}
.tile-new {
  animation: appear 170ms ease-out 120ms both;
}

@keyframes fade-out {
  0%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes pop {
  0% {
    transform: scale(0.25);
    opacity: 0;
  }
  55% {
    transform: scale(1.14);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
@keyframes appear {
  0% {
    transform: scale(0.25);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

.dir-btn {
  height: 46px;
  border-radius: 6px;
  border: 1px solid #d8cec1;
  background: #efe6da;
  color: #776e65;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
}
.dir-btn:hover {
  background: #e6dac9;
}
.dir-btn:active {
  transform: scale(0.95);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .tile,
  .tile-src,
  .tile-merged,
  .tile-new {
    transition: none;
    animation: none;
  }
}
</style>
