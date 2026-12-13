<template>
  <button class="btn btn-sm" type="button" title="在新窗口打开主席话术库" @click="go">
    <Icon name="sparkles" :size="14" />
    <span>话术库</span>
  </button>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { useMessage } from 'naive-ui'
import Icon from '@/components/Icon.vue'
import type { ScriptCategory } from '@/core/types'
import { SCRIPTS_WINDOW_TARGET, openAppWindow } from '@/core/utils'

const props = defineProps<{ cat: ScriptCategory }>()
const route = useRoute()
const message = useMessage()

function go(): void {
  const from = encodeURIComponent(route.fullPath)
  const w = openAppWindow(
    `/scripts?cat=${props.cat}&from=${from}`,
    'popup=yes,width=1180,height=840',
    SCRIPTS_WINDOW_TARGET
  )
  if (!w) message.warning('浏览器拦截了弹出窗口，请允许本站点弹出窗口后重试')
}
</script>
