export const SYNC_CHANNEL = 'pkm-unsc-sync';
export const CLIENT_ID = Math.random().toString(36).slice(2, 10);
function createBroadcastTransport(name = SYNC_CHANNEL) {
    if (typeof BroadcastChannel === 'undefined')
        return null;
    const bc = new BroadcastChannel(name);
    const cbs = new Set();
    bc.onmessage = (e) => {
        const msg = e.data;
        if (!msg || msg.sender === CLIENT_ID)
            return;
        cbs.forEach((cb) => cb(msg));
    };
    return {
        post(msg) {
            try {
                bc.postMessage(msg);
            }
            catch {
                /* payload not cloneable — ignore */
            }
        },
        subscribe(cb) {
            cbs.add(cb);
        },
        close() {
            try {
                bc.close();
            }
            catch {
                /* ignore */
            }
            cbs.clear();
        },
    };
}
/**
 * 跨设备传输：由开发服务器中转（SSE 下行 + fetch 上行）。
 * 同一局域网内的多台电脑可共享状态；生产静态部署无此接口时自动回退 BroadcastChannel。
 */
function createHttpTransport() {
    const cbs = new Set();
    const es = new EventSource('/api/sync');
    es.onmessage = (e) => {
        try {
            const msg = JSON.parse(e.data);
            if (!msg || msg.sender === CLIENT_ID)
                return;
            cbs.forEach((cb) => cb(msg));
        }
        catch {
            /* ignore malformed frame */
        }
    };
    return {
        post(msg) {
            void fetch('/api/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(msg),
            }).catch(() => { });
        },
        subscribe(cb) {
            cbs.add(cb);
        },
        close() {
            try {
                es.close();
            }
            catch {
                /* ignore */
            }
            cbs.clear();
        },
    };
}
async function pickTransport() {
    try {
        const res = await fetch('/api/sync', { method: 'HEAD' });
        if (res.ok)
            return createHttpTransport();
    }
    catch {
        /* server not reachable — fall back */
    }
    return createBroadcastTransport();
}
let transport = null;
let started = false;
const pendingPosts = [];
const handlers = {};
/** 消息类型白名单：只放行确实定义过的 6 种 */
const MESSAGE_TYPES = new Set([
    'state:full',
    'state:patch',
    'timer:update',
    'announce:result',
    'command',
    'view:change',
]);
const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/**
 * 同步消息的运行时校验。
 *
 * 通道收到的是外部数据：同一源下的任意页面、或局域网内任何能 POST /api/sync 的设备
 * 都能往这里塞消息。原先 dispatch 直接把 payload 当 SyncMessage 用，
 * 一条 {"type":"state:full","payload":{}} 就能让所有窗口的白屏
 * （state.value 变成 {} 后 drafts/countries 读取即抛错）。
 * 本地存档路径有 isRecognizableSave + migrate 双重防护，网络路径不该没有。
 */
export function isValidSyncMessage(msg) {
    if (!isPlainObject(msg))
        return false;
    if (typeof msg.type !== 'string' || !MESSAGE_TYPES.has(msg.type))
        return false;
    if (typeof msg.sender !== 'string')
        return false;
    if (typeof msg.ts !== 'number' || !Number.isFinite(msg.ts))
        return false;
    const p = msg.payload;
    switch (msg.type) {
        case 'state:full':
        case 'state:patch':
            return isPlainObject(p);
        case 'timer:update':
            return (isPlainObject(p) &&
                typeof p.key === 'string' &&
                Number.isFinite(p.total) &&
                Number.isFinite(p.rem));
        case 'announce:result':
            return (isPlainObject(p) &&
                typeof p.name === 'string' &&
                (p.status === 'pass' || p.status === 'fail' || p.status === 'veto'));
        case 'command':
            return isPlainObject(p) && typeof p.action === 'string';
        case 'view:change':
            return isPlainObject(p) && typeof p.view === 'string';
        default:
            return false;
    }
}
function dispatch(msg) {
    if (!isValidSyncMessage(msg))
        return;
    handlers.onMessage?.(msg);
    switch (msg.type) {
        case 'state:full':
            handlers.onState?.(msg.payload);
            break;
        case 'state:patch':
            handlers.onPatch?.(msg.payload);
            break;
        case 'timer:update':
            handlers.onTimer?.(msg.payload);
            break;
        case 'announce:result':
            handlers.onAnnounce?.(msg.payload);
            break;
        case 'command':
            handlers.onCommand?.(msg.payload);
            break;
        case 'view:change':
            handlers.onView?.(msg.payload.view);
            break;
    }
}
function attach(t) {
    transport = t;
    t.subscribe(dispatch);
    const queued = pendingPosts.splice(0);
    queued.forEach((m) => t.post(m));
}
export function startSync() {
    if (started)
        return;
    started = true;
    void pickTransport().then((t) => {
        if (t)
            attach(t);
    });
}
export function stopSync() {
    transport?.close();
    transport = null;
    started = false;
}
function post(msg) {
    if (!transport) {
        if (pendingPosts.length < 100)
            pendingPosts.push(msg);
        return;
    }
    transport.post(msg);
}
/** 去除 Vue Proxy，保证可结构化克隆；广播 payload 用 */
export function snapshot(value) {
    return JSON.parse(JSON.stringify(value));
}
/* ---------- 状态广播（节流，保证 <100ms 感知） ----------
 * 只保存状态引用，序列化延迟到节流窗口结束，避免每次按键/点击都全量克隆。 */
let pendingState = null;
let stateTimer = null;
export function sendState(state) {
    pendingState = state;
    if (stateTimer)
        return;
    stateTimer = setTimeout(() => {
        stateTimer = null;
        if (!pendingState)
            return;
        const payload = snapshot(pendingState);
        pendingState = null;
        post({ type: 'state:full', payload, sender: CLIENT_ID, ts: Date.now() });
    }, 60);
}
export function sendStateNow(state) {
    pendingState = null;
    if (stateTimer) {
        clearTimeout(stateTimer);
        stateTimer = null;
    }
    post({ type: 'state:full', payload: snapshot(state), sender: CLIENT_ID, ts: Date.now() });
}
export function sendPatch(patch) {
    post({ type: 'state:patch', payload: snapshot(patch), sender: CLIENT_ID, ts: Date.now() });
}
export function sendTimer(timer) {
    post({ type: 'timer:update', payload: snapshot(timer), sender: CLIENT_ID, ts: Date.now() });
}
export function sendAnnounce(status, name) {
    post({ type: 'announce:result', payload: { status, name }, sender: CLIENT_ID, ts: Date.now() });
}
export function sendCommand(action, args) {
    post({ type: 'command', payload: { action, args }, sender: CLIENT_ID, ts: Date.now() });
}
export function sendView(view) {
    post({ type: 'view:change', payload: { view }, sender: CLIENT_ID, ts: Date.now() });
}
export { handlers as syncHandlers };
