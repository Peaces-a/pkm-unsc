<template>
  <div class="relative">
    <input
      v-model="text"
      class="pkm-input w-full"
      type="text"
      autocomplete="off"
      spellcheck="false"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="open && rows.length > 0"
      :disabled="disabled"
      :placeholder="placeholder"
      @focus="onFocus"
      @blur="onBlur"
      @compositionstart="composing = true"
      @compositionend="composing = false"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="confirm"
      @keydown.esc="close"
    />
    <ul
      v-if="open && rows.length"
      class="absolute left-0 top-full z-50 mt-1 max-h-[264px] w-max min-w-full max-w-[420px] overflow-y-auto rounded-md border border-neutral-300 bg-white p-1 shadow-lg"
      role="listbox"
    >
      <li
        v-for="(row, i) in rows"
        :key="row.kind + row.name"
        class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] leading-tight transition-colors"
        :class="[i === active ? 'bg-neutral-100' : '', row.taken ? 'opacity-55' : '']"
        role="option"
        :aria-selected="i === active"
        @mousedown.prevent="pick(i)"
        @mouseenter="active = i"
      >
        <FlagIcon
          v-if="row.kind !== 'raw'"
          :code="row.code"
          :name="row.name"
          :custom="row.custom"
          :official="row.official"
        />
        <span v-else class="w-[26px] shrink-0 text-center text-[13px] text-neutral-400">＋</span>
        <span class="flex-1 truncate font-semibold text-neutral-800">{{ row.label }}</span>
        <span v-if="row.hint" class="shrink-0 font-mono text-[10.5px] text-neutral-400">{{ row.hint }}</span>
        <span class="shrink-0 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-500">
          {{ row.taken ? '已在名单' : row.tag }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/* ============================================================
 * 席位 / 国家联想输入框
 * ------------------------------------------------------------
 * 输入汉字（日）、全拼（riben）或首字母（rb）即时给出候选，
 * ↑↓ 选择、Enter 采用、Esc 关闭、鼠标点击直接采用。
 * 无候选时 Enter = 原来的「手动添加」行为，自定义名称不受影响。
 * ============================================================ */
import { computed, ref, watch } from 'vue'
import FlagIcon from './FlagIcon.vue'
import { buildPool, suggest } from '@/core/seatSuggest'
import { useSeatsStore } from '@/stores/useSeatsStore'

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    disabled?: boolean
    /** 已在当前名单中的名称，会下沉并标记 */
    taken?: readonly string[]
    limit?: number
  }>(),
  { placeholder: '或手动输入', disabled: false, taken: () => [], limit: 8 }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  select: [name: string]
}>()

const seats = useSeatsStore()
const pool = computed(() => buildPool(seats.all))
const takenSet = computed(() => new Set(props.taken ?? []))

const text = ref(props.modelValue)
const composing = ref(false)
const open = ref(false)
const active = ref(0)

watch(
  () => props.modelValue,
  (value) => {
    if (value !== text.value) text.value = value
  }
)

watch(text, (value) => {
  emit('update:modelValue', value)
  active.value = 0
  open.value = !!value.trim() && !composing.value
})

const rows = computed(() =>
  text.value.trim()
    ? suggest(pool.value, text.value, { limit: props.limit, taken: takenSet.value })
    : []
)

function move(delta: number): void {
  const total = rows.value.length
  if (!total) return
  open.value = true
  active.value = (active.value + delta + total) % total
}

function confirm(): void {
  if (composing.value) return
  const row = open.value ? rows.value[active.value] : undefined
  if (row) pick(active.value)
  else emit('select', text.value.trim())
}

/** 采用某一行：先同步输入框（父组件 @select 里读到的是新值），再交给父组件入名单 */
function pick(index: number): void {
  const row = rows.value[index]
  if (!row) return
  text.value = row.name
  emit('update:modelValue', row.name)
  open.value = false
  emit('select', row.name)
}

function onFocus(): void {
  if (text.value.trim() && rows.value.length) open.value = true
}

function onBlur(): void {
  // 让同一次交互里的点击先生效
  window.setTimeout(() => (open.value = false), 0)
}

function close(): void {
  open.value = false
}
</script>
