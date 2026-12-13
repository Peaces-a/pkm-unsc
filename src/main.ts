import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { startSync } from './core/sync'
import './style.css'

startSync()

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
