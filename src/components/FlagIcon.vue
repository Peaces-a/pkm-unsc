<template>
  <!-- 没有国旗（联合国官员 / 自定义席位 / 已消失的国家）时自动用联合国旗，不留空白 -->
  <img
    :src="src"
    alt=""
    class="w-[26px] h-[18px] rounded-sm object-cover shrink-0 border border-black/5 bg-neutral-100"
    @error="onFlagError"
  />
</template>

<script setup lang="ts">
import { useFlagImage } from '@/composables/useFlagImage'

const props = withDefaults(
  defineProps<{
    code?: string
    name?: string
    custom?: boolean
    official?: boolean
  }>(),
  { code: '', name: '', custom: false, official: false }
)

const { src, onFlagError } = useFlagImage(() => props.code)
</script>
