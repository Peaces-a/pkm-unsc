<template>
  <section>
    <div class="page-head">
      <div>
        <h1 class="page-title">
          <span class="seat-rule">05</span>
          动议与表决
        </h1>
        <p class="page-note">
          动议需至少一国附议方可进入表决。休会与改变会议形式需 9 个理事国；结束讨论需理事国简单多数；其余动议需参会代表简单多数。
        </p>
      </div>
      <ScriptHintButton cat="motion" />
    </div>

    <div class="toolbar">
      <button class="btn btn-primary" type="button" @click="onAdd">新增动议</button>
      <span class="grow" />
      <button class="btn btn-sm" type="button" @click="onClear">清空全部动议</button>
    </div>

    <datalist id="seatDatalist">
      <option v-for="s in seats.selectedNames" :key="s.name" :value="s.name" />
    </datalist>

    <div v-if="motions.length === 0" class="empty">暂无动议</div>
    <MotionCard
      v-for="m in motions"
      :key="m.id"
      :motion="m"
      @remove="onRemove"
      @execute="onExecute"
    />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import { useRouter } from 'vue-router'
import ScriptHintButton from '@/components/ScriptHintButton.vue'
import MotionCard from '@/components/MotionCard.vue'
import { useMotionStore } from '@/stores/useMotionStore'
import { useSeatsStore } from '@/stores/useSeatsStore'

const motionStore = useMotionStore()
const seats = useSeatsStore()
const message = useMessage()
const dialog = useDialog()
const router = useRouter()

const motions = computed(() => motionStore.motions)

function onAdd(): void {
  motionStore.addMotion()
  message.success('已新增动议')
}

function onRemove(id: string): void {
  motionStore.removeMotion(id)
}

function onClear(): void {
  if (!motions.value.length) return
  dialog.warning({
    title: '清空动议',
    content: '确定要清空全部动议吗？',
    positiveText: '清空',
    negativeText: '取消',
    onPositiveClick: () => {
      motionStore.clearMotions()
      message.success('已清空')
    },
  })
}

function onExecute(id: string): void {
  const m = motions.value.find((x) => x.id === id)
  if (!m) return
  const route = motionStore.executeMotion(m)
  if (!route) {
    message.warning('该动议类型不支持跳转')
    return
  }
  router.push(route)
  message.success(`已执行 ${m.type}`)
}
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.grow {
  flex: 1;
}
.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-card);
}
</style>

