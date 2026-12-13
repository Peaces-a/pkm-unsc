<template>
  <div class="thanks-root">
    <PetalBurst ref="petals" />

    <header class="thanks-header">
      <div class="brand">PKMUN</div>
      <button class="pkm-btn pkm-btn-sm" @click="closeWindow">
        {{ isPopup ? '✕ 关闭窗口' : '← 返回' }}
      </button>
    </header>

    <main class="thanks-main">
      <div class="title-wrap">
        <div class="rule"></div>
        <h1 class="title">鸣 谢 名 单</h1>
        <div class="rule"></div>
      </div>

      <p class="intro">
        感谢以下为北京地区模联会场作出贡献的前辈以及参与工作及贡献的人员：
      </p>

      <section v-for="(group, gi) in groups" :key="gi" class="group">
        <div class="names">
          <button
            v-for="name in group.names"
            :key="name"
            class="name"
            :style="{ animationDelay: `${0.15 + gi * 0.12 + group.names.indexOf(name) * 0.035}s` }"
            @click="onName($event)"
          >
            {{ name }}
          </button>
          <span v-if="group.note" class="note">{{ group.note }}</span>
          <a
            v-if="gi === groups.length - 1"
            class="credit-inline"
            href="https://www.ssnur.com/"
            target="_blank"
            rel="noopener noreferrer"
            title="https://www.ssnur.com/"
          >
            系统制作者：<strong>韩天麒</strong>
          </a>
        </div>
      </section>

      <div class="footer">
        <p>
          以及感谢所有<strong>会议保障和行政人员</strong>的支持，<br />
          没有你们的支持，就不会有美好的现在！
        </p>
      </div>

      <p class="hint">🌸 点击任意名字试试</p>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import PetalBurst from '@/components/PetalBurst.vue'

interface ThanksGroup {
  names: string[]
  note?: string
}

const groups: ThanksGroup[] = [
  {
    names: [
      '高晟皓', '宁谷赫', '王堃硕', '段泽昊', '冯芊诺', '孙搏阳',
      '徐恺元', '唐源颢', '杜祖光', '吕悠', '王浩同', '刘昊洋',
    ],
    note: '等其他没提到的前辈',
  },
  { names: ['吴悦彤', '宫皓宸', '史睿祎', '李泽允儿', '夏冰'] },
  { names: ['张煜笙', '张楷风', '谢宇恒', '严相臣', '王语桥', '郑智元', '张琦悦'] },
  { names: ['许宝予', '黄梓萱', '万音希', '王子辰', '刘雨霏', '李雯谕'] },
  { names: ['王怡然', '唐书萱', '武怡然', '马慕涵', '赵俊德', '段云皓', '戴嘉翼', '石音'] },
]

const petals = ref<InstanceType<typeof PetalBurst> | null>(null)
const isPopup = typeof window !== 'undefined' && !!window.opener && window.opener !== window

function onName(e: MouseEvent): void {
  petals.value?.burst(e.clientX, e.clientY, 16 + Math.floor(Math.random() * 8))
}

function closeWindow(): void {
  if (isPopup) window.close()
  else window.history.back()
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') closeWindow()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.thanks-root {
  min-height: 100vh;
  background:
    radial-gradient(circle at 50% 0%, rgba(244, 167, 185, 0.16), rgba(250, 247, 242, 0) 55%),
    #faf7f2;
  color: #3a352f;
}
.thanks-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 22px;
  border-bottom: 1px solid rgba(58, 53, 47, 0.08);
}
.brand {
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: #a98b93;
  font-size: 14px;
}

.thanks-main {
  max-width: 900px;
  margin: 0 auto;
  padding: 44px 28px 96px;
  text-align: center;
}

.title-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
}
.rule {
  width: 64px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(169, 139, 147, 0.7), transparent);
}
.title {
  margin: 0;
  font-family: Georgia, 'Songti SC', 'Times New Roman', serif;
  font-size: clamp(26px, 3.6vw, 40px);
  font-weight: 700;
  letter-spacing: 0.28em;
  text-indent: 0.28em;
  color: #46403a;
}

.intro {
  margin: 26px auto 8px;
  max-width: 720px;
  font-size: 14.5px;
  line-height: 2;
  color: #6f6860;
}

.group {
  padding: 20px 0;
  border-bottom: 1px dashed rgba(58, 53, 47, 0.1);
}
.group:last-of-type {
  border-bottom: none;
}
.names {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px 14px;
}

.name {
  font-family: Georgia, 'Songti SC', 'Times New Roman', serif;
  font-size: clamp(17px, 1.6vw, 22px);
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #46403a;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 8px;
  padding: 6px 14px;
  cursor: pointer;
  opacity: 0;
  transform: translateY(10px);
  animation: name-in 0.7s cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.2s ease;
}
.name:hover {
  color: #b8566f;
  background: rgba(244, 167, 185, 0.16);
  border-color: rgba(244, 167, 185, 0.5);
  transform: translateY(-3px);
  box-shadow: 0 10px 22px -14px rgba(184, 86, 111, 0.8);
}
.name:active {
  transform: translateY(-1px) scale(0.97);
}

.note {
  font-size: 14px;
  color: #a09889;
  letter-spacing: 0.04em;
  padding: 0 4px;
}

.footer {
  margin-top: 34px;
  padding: 24px 26px;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(244, 167, 185, 0.14), rgba(244, 167, 185, 0.06));
  border: 1px solid rgba(244, 167, 185, 0.36);
}
.footer p {
  margin: 0;
  font-family: Georgia, 'Songti SC', serif;
  font-size: clamp(15px, 1.5vw, 19px);
  line-height: 2;
  color: #5c5049;
}
.footer strong {
  color: #b8566f;
  font-weight: 700;
}

.hint {
  margin-top: 26px;
  font-size: 12.5px;
  letter-spacing: 0.18em;
  color: #b3a89c;
}

.credit-inline {
  flex-basis: 100%;
  margin-top: 10px;
  font-family: Georgia, 'Songti SC', 'Times New Roman', serif;
  /* 与上方人名（.name）同号 */
  font-size: clamp(17px, 1.6vw, 22px);
  letter-spacing: 0.14em;
  color: #6f6860;
  text-decoration: none;
  cursor: pointer;
  transition: color 0.2s ease;
}
.credit-inline strong {
  color: #b8566f;
  font-weight: 700;
  letter-spacing: 0.18em;
}
.credit-inline:hover {
  color: #b8566f;
}
.credit-inline:hover strong {
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1px;
}

@keyframes name-in {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .name {
    opacity: 1;
    transform: none;
    animation: none;
  }
}
</style>
