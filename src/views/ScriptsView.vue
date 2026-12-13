<template>
  <div class="min-h-screen bg-neutral-100">
    <header class="bg-gradient-to-b from-[#242424] to-[#383838] text-white px-8 py-4 flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <span class="font-serif text-xl font-bold tracking-widest">PKMUN</span>
        <span class="text-white/40 text-sm">主席话术库</span>
      </div>
      <div class="flex items-center gap-3">
        <span v-if="fromRoute" class="text-[12px] text-white/50">来源：{{ fromRoute }}</span>
        <button class="px-3 py-1.5 rounded border border-white/20 text-white/80 text-xs hover:bg-white/10" @click="goBack">
          {{ isPopup ? '✕ 关闭窗口' : '← 返回' }}
        </button>
      </div>
    </header>

    <div class="max-w-[1220px] mx-auto px-8 py-6 flex gap-6 items-start">
      <aside class="w-[200px] shrink-0 flex flex-col gap-1 sticky top-6">
        <button class="cat-btn" :class="{ active: script.category === 'all' }" @click="script.category = 'all'">
          <span>全部话术</span><span class="cat-count">{{ script.items.length }}</span>
        </button>
        <button class="cat-btn" :class="{ active: script.category === 'favorites' }" @click="script.category = 'favorites'">
          <span>⭐ 收藏</span><span class="cat-count">{{ script.favorites.length }}</span>
        </button>
        <button class="cat-btn" :class="{ active: script.category === 'recent' }" @click="script.category = 'recent'">
          <span>🕘 最近使用</span><span class="cat-count">{{ script.recent.length }}</span>
        </button>
        <div class="my-1.5 border-t border-neutral-200"></div>
        <button
          v-for="c in SCRIPT_CATEGORIES"
          :key="c.key"
          class="cat-btn"
          :class="{ active: script.category === c.key }"
          @click="script.category = c.key"
        >
          <span>{{ c.icon }} {{ c.label }}</span>
          <span class="cat-count">{{ script.countByCategory(c.key) }}</span>
        </button>
      </aside>

      <main class="flex-1 min-w-0 flex flex-col gap-4">
        <div class="pkm-card">
          <div class="flex flex-wrap gap-2 items-center mb-3">
            <input v-model="script.search" class="pkm-input flex-1 min-w-[200px]" placeholder="搜索话术标题 / 内容 / 标签..." />
            <span class="text-[12px] text-neutral-400">共 {{ script.filtered.length }} 条</span>
          </div>
          <div class="flex flex-wrap gap-1.5 items-center">
            <span class="text-[11px] text-neutral-400 font-bold uppercase tracking-wider mr-1">标签</span>
            <button
              v-for="t in script.allTags"
              :key="t"
              class="tag-chip"
              :class="{ active: script.activeTags.includes(t) }"
              @click="script.toggleTag(t)"
            >
              {{ t }}
            </button>
            <button v-if="script.activeTags.length" class="text-[11px] text-amber-600 ml-1" @click="script.activeTags = []">清除</button>
          </div>
        </div>

        <div class="pkm-card">
          <div class="pkm-card-title">变量替换</div>
          <div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
            <div v-for="name in script.variableNames" :key="name">
              <label class="pkm-label">{{ name }}</label>
              <input v-model="script.variables[name]" class="pkm-input" :placeholder="`{${name}}`" />
            </div>
          </div>
          <p class="text-[11.5px] text-neutral-400 mt-2">在话术中点击复制时会自动替换为上方填写值；未填写则保留 {占位符}。</p>
        </div>

        <div v-if="script.filtered.length === 0" class="text-center italic text-neutral-400 py-10 bg-white border border-dashed border-neutral-300 rounded-lg font-serif">
          没有匹配的话术
        </div>
        <div v-for="item in script.filtered" :key="item.id" class="pkm-card">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-[15px] font-bold text-neutral-800">{{ item.title }}</span>
            <span class="text-[10px] font-bold text-neutral-400 border border-neutral-200 rounded px-1.5 py-0.5">
              {{ CATEGORY_LABEL[item.category] }}
            </span>
            <span class="flex-1"></span>
            <button
              class="text-[16px] leading-none px-1"
              :class="script.isFavorite(item.id) ? 'text-amber-500' : 'text-neutral-300 hover:text-amber-400'"
              :title="script.isFavorite(item.id) ? '取消收藏' : '收藏'"
              @click="script.toggleFavorite(item.id)"
            >
              ★
            </button>
            <button class="pkm-btn pkm-btn-sm pkm-btn-primary" @click="copy(item)">复制</button>
          </div>
          <div class="flex flex-wrap gap-1 mb-2">
            <span v-for="t in item.tags" :key="t" class="text-[10px] text-flag-info bg-sky-50 border border-sky-200 rounded px-1.5 py-0.5">{{ t }}</span>
          </div>
          <div class="flex flex-col gap-1">
            <div v-for="(line, i) in item.lines" :key="i" class="text-[13px] text-neutral-600 leading-relaxed pl-3.5 relative before:content-['›'] before:absolute before:left-0 before:text-flag-info before:font-bold">
              {{ script.resolve(line) }}
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useMessage } from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import { CATEGORY_LABEL, SCRIPT_CATEGORIES } from '@/data/scripts'
import { useScriptStore } from '@/stores/useScriptStore'
import type { ScriptCategory, ScriptItem } from '@/core/types'

const script = useScriptStore()
const message = useMessage()
const route = useRoute()
const router = useRouter()

const fromRoute = computed(() => (typeof route.query.from === 'string' ? route.query.from : ''))
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window

function applyQuery(): void {
  const cat = route.query.cat
  if (typeof cat === 'string' && isCategory(cat)) script.category = cat
}

function isCategory(v: string): v is ScriptCategory {
  return SCRIPT_CATEGORIES.some((c) => c.key === v)
}

onMounted(() => {
  script.setDefaultVariables()
  applyQuery()
})

watch(() => route.query.cat, applyQuery)

async function copy(item: ScriptItem): Promise<void> {
  const text = script.resolveItem(item)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  script.markUsed(item.id)
  message.success('✓ 已复制话术')
}

function goBack(): void {
  // 新窗口打开时直接关闭，不影响来源会议控制页面
  if (isPopup) {
    window.close()
    return
  }
  if (fromRoute.value) router.push(fromRoute.value)
  else router.back()
}
</script>

<style scoped>
.cat-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 5px;
  font-size: 13px;
  font-weight: 600;
  color: #555;
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  text-align: left;
  transition: all 0.18s;
}
.cat-btn:hover {
  background: #fff;
  color: #262626;
}
.cat-btn.active {
  background: #fff;
  border-color: #d4d4d4;
  color: #262626;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
.cat-count {
  font-size: 11px;
  color: #aaa;
  font-weight: 700;
}
.tag-chip {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid #e6e6e6;
  background: #fff;
  color: #777;
  cursor: pointer;
  transition: all 0.15s;
}
.tag-chip:hover {
  border-color: #bbb;
  color: #333;
}
.tag-chip.active {
  background: #3a3a3a;
  border-color: #3a3a3a;
  color: #fff;
}
</style>
