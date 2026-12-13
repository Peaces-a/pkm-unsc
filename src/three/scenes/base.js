import * as THREE from 'three';
import { getStageZoomScale, onStageZoomChange } from '../stageZoom';
/** Three.js 舞台基类：渲染器、相机、循环、Resize、销毁 */
export class Stage {
    container;
    renderer;
    scene;
    camera;
    clock = new THREE.Clock();
    elapsed = 0;
    raf = 0;
    running = false;
    inited = false;
    ro = null;
    /** 主屏 CSS zoom 倍率：画布位图会被拉伸，这里同步提高渲染倍率避免发虚 */
    zoomScale = getStageZoomScale();
    offZoom = null;
    /** WebGL 上下文丢失期间暂停渲染，恢复后自动重建 */
    contextLost = false;
    onContextLost = null;
    onContextRestored = null;
    /** 舞台内部出错时的外部回调（用于整页降级到 CSS 回退层） */
    onError = null;
    constructor(container, cameraZ = 10, fov = 50) {
        this.container = container;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        this.applyPixelRatio();
        this.renderer.setSize(w, h);
        this.renderer.domElement.style.display = 'block';
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        container.appendChild(this.renderer.domElement);
        /*
         * WebGL 上下文丢失的处理（"主屏偶发全白"的根因）。
         *
         * 打开新窗口时 GPU 进程会重新分配资源，桌面版 Chrome/Edge 在显存紧张或
         * 显卡驱动重置时可能主动回收后台窗口的 WebGL 上下文：此时 canvas 内容全部失效，
         * 画布变成空白 —— 而主屏底色偏浅，看起来就是"背景全白"。刷新能恢复正是因为
         * 重新申请到了上下文。
         *
         * 正确做法：监听 contextlost 阻止默认行为（否则浏览器不会尝试恢复），
         * 期间跳过渲染；收到 contextrestored 后重建场景并恢复渲染。
         */
        this.onContextLost = (e) => {
            e.preventDefault();
            this.contextLost = true;
            console.warn('[Stage] WebGL 上下文丢失，等待浏览器恢复…');
        };
        this.onContextRestored = () => {
            this.contextLost = false;
            console.warn('[Stage] WebGL 上下文已恢复，重建场景');
            try {
                this.applyPixelRatio();
                this.resize();
                // 几何/纹理已随上下文失效，整场景重建一次
                this.clearGroup(this.scene);
                this.build();
                this.renderFrame();
            }
            catch (err) {
                this.onError?.(err);
            }
        };
        this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
        this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(fov, w / h, 0.1, 200);
        this.camera.position.set(0, 0, cameraZ);
        if (typeof ResizeObserver !== 'undefined') {
            this.ro = new ResizeObserver(() => this.resize());
            this.ro.observe(container);
        }
        // 主屏缩放变化时，重设渲染倍率与画布尺寸（其余舞台不受影响）
        this.offZoom = onStageZoomChange((scale) => {
            this.zoomScale = scale;
            this.resize();
        });
        // 注意：这里不能调用 this.build()。
        // 子类的字段声明（如 private track!: THREE.Mesh）在 super() 之后初始化，
        // 会把 build() 里赋的值覆盖成 undefined，导致 updateUI/update 读取时崩溃。
        // 因此改由 init() 在子类构造完成后构建场景。
    }
    /**
     * 构建场景。必须由子类构造完成后调用（组件里 new Scene(el) 之后调用 init()/start()）。
     * 幂等。
     */
    init() {
        if (this.inited)
            return;
        this.inited = true;
        this.build();
    }
    update(_dt) {
        /* override */
    }
    start() {
        this.init();
        if (this.running)
            return;
        this.running = true;
        this.clock.start();
        const loop = () => {
            if (!this.running)
                return;
            // 上下文丢失期间不要调用 render，否则每帧抛错会把舞台停掉
            if (!this.contextLost) {
                try {
                    const dt = Math.min(0.05, this.clock.getDelta());
                    this.elapsed += dt;
                    this.update(dt);
                    this.renderer.render(this.scene, this.camera);
                }
                catch (err) {
                    // 单帧异常不能拖垮整页：停掉本舞台并通知外部降级
                    this.stop();
                    console.error('[Stage] 3D 更新 / 渲染异常，已停止该舞台', err);
                    this.onError?.(err);
                    return;
                }
            }
            else {
                // 丢弃这一帧累积的时间，恢复后不会突然跳一大步
                this.clock.getDelta();
            }
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }
    /** 渲染单帧（供上下文恢复后立即出画面） */
    renderFrame() {
        if (this.contextLost)
            return;
        this.renderer.render(this.scene, this.camera);
    }
    stop() {
        this.running = false;
        if (this.raf)
            cancelAnimationFrame(this.raf);
        this.raf = 0;
    }
    /** 设备像素比 × 主屏缩放倍率（上限 2.5，避免高分屏下渲染开销过大） */
    applyPixelRatio() {
        const ratio = (window.devicePixelRatio || 1) * this.zoomScale;
        this.renderer.setPixelRatio(Math.min(ratio, 2.5));
    }
    resize() {
        const w = Math.max(1, this.container.clientWidth);
        const h = Math.max(1, this.container.clientHeight);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.applyPixelRatio();
        this.renderer.setSize(w, h);
    }
    clearGroup(group) {
        for (let i = group.children.length - 1; i >= 0; i--) {
            const child = group.children[i];
            this.clearGroup(child);
            const mesh = child;
            mesh.geometry?.dispose?.();
            const mat = mesh.material;
            if (Array.isArray(mat))
                mat.forEach((m) => m.dispose());
            else
                mat?.dispose?.();
            group.remove(child);
        }
    }
    dispose() {
        this.stop();
        if (this.onContextLost) {
            this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
            this.onContextLost = null;
        }
        if (this.onContextRestored) {
            this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
            this.onContextRestored = null;
        }
        this.offZoom?.();
        this.offZoom = null;
        this.ro?.disconnect();
        this.ro = null;
        this.scene.traverse((o) => {
            const mesh = o;
            mesh.geometry?.dispose?.();
            const mat = mesh.material;
            if (Array.isArray(mat))
                mat.forEach((m) => m.dispose());
            else
                mat?.dispose?.();
        });
        this.renderer.dispose();
        this.renderer.domElement.parentNode?.removeChild(this.renderer.domElement);
    }
}
