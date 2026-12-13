<template>
  <Transition name="seat-flash">
    <div
      v-if="open && name"
      class="fixed inset-0 z-[9996] flex flex-col items-center justify-center pointer-events-none select-none"
      style="background: radial-gradient(circle at 50% 45%, rgba(18, 26, 22, 0.86), rgba(8, 10, 9, 0.92))"
    >
      <div class="flex items-center justify-center" style="height: 30vh">
        <img
          :src="src"
          alt=""
          class="object-contain rounded-md shadow-2xl"
          style="width: 24vw; max-width: 340px"
          @error="onFlagError"
        />
      </div>
      <div
        class="font-serif font-bold text-white tracking-wide text-center px-6 mt-6"
        style="font-size: clamp(40px, 6.5vw, 100px); line-height: 1.1"
      >
        {{ name }}
      </div>
      <div
        v-if="statusLabel"
        class="mt-3 font-serif font-bold tracking-[0.3em]"
        :class="statusClass"
        style="font-size: clamp(20px, 2.6vw, 40px)"
      >
        {{ statusLabel }}
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useFlagImage } from '@/composables/useFlagImage'

const props = withDefaults(
  defineProps<{
    open: boolean
    name: string
    code?: string
    custom?: boolean
    official?: boolean
    status?: 'present' | 'voting' | 'absent' | null
    statusLabel?: string
  }>(),
  { code: '', custom: false, official: false, status: null, statusLabel: '' }
)

const { src, onFlagError } = useFlagImage(() => props.code, 320)

const statusClass = computed(() => {
  switch (props.status) {
    case 'present':
      return 'text-emerald-400'
    case 'voting':
      return 'text-sky-400'
    case 'absent':
      return 'text-red-500'
    default:
      return 'text-white/70'
  }
})
</script>

<style scoped>
.seat-flash-enter-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.seat-flash-leave-active {
  transition: opacity 0.28s ease;
}
.seat-flash-enter-from {
  opacity: 0;
  transform: scale(0.96);
}
.seat-flash-leave-to {
  opacity: 0;
}
</style>
