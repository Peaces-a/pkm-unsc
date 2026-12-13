import * as THREE from 'three'
import { Stage } from './base'

/**
 * 3D 计时圆环：轨道 + 进度弧 + 最后 10 秒脉冲。
 *
 * 为什么进度弧不重建几何（"蹦着走"的根因）：
 * 旧实现每帧 dispose 旧弧、new TorusGeometry，一是频繁分配带来 GC 抖动，
 * 二是每段弧的分段数随长度跳变，端点位置会出现台阶。
 * 现在一次性建好「满圆 + 足够密的分段」，进度只改 geometry.setDrawRange 的
 * 索引数量 —— 每帧仅改一个整数，零分配，肉眼完全连续。
 */
export class TimerScene extends Stage {
  private track!: THREE.Mesh
  private arc!: THREE.Mesh
  private arcGeo!: THREE.TorusGeometry
  /** 满圆索引总数，用于按比例换算 drawRange */
  private totalIndices = 0
  private renderedP = -1
  private state: 'normal' | 'warn' | 'done' = 'normal'
  private pulsing = false

  private readonly R = 2
  private readonly TUBE = 0.07
  /** 圆环管道方向分段（横截面），弧方向分段（决定平滑度） */
  private readonly RADIAL = 8
  private readonly TUBULAR = 256

  constructor(container: HTMLElement) {
    // 相机拉远：圆环直径约占画布 62%，中间留给数字
    super(container, 7.4, 45)
  }

  protected build(): void {
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4))
    const dir = new THREE.DirectionalLight(0xffffff, 1.2)
    dir.position.set(2, 3, 5)
    this.scene.add(dir)

    // 轨道：极淡细线
    this.track = new THREE.Mesh(
      new THREE.TorusGeometry(this.R, this.TUBE, this.RADIAL, this.TUBULAR),
      new THREE.MeshStandardMaterial({
        color: 0x8b949e,
        emissive: 0x000000,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      })
    )
    this.scene.add(this.track)

    // 进度弧：满圆几何只建一次，用 drawRange 控制可见长度
    this.arcGeo = new THREE.TorusGeometry(this.R, this.TUBE * 1.2, this.RADIAL, this.TUBULAR)
    this.totalIndices = this.arcGeo.index ? this.arcGeo.index.count : 0
    this.arc = new THREE.Mesh(
      this.arcGeo,
      new THREE.MeshStandardMaterial({
        color: 0xd5dbe2,
        emissive: 0xb9c2cb,
        emissiveIntensity: 0.4,
        metalness: 0.15,
        roughness: 0.5,
        transparent: true,
        opacity: 1,
        depthWrite: false,
      })
    )
    // 从 12 点方向顺时针
    this.arc.rotation.z = Math.PI / 2
    this.arc.scale.y = -1
    this.scene.add(this.arc)

    this.setProgress(1)
  }

  /** 进度只改 drawRange：torus 的索引按弧方向连续排列，按比例截断即为该弧长 */
  setProgress(progress: number): void {
    const p = Math.max(0, Math.min(1, progress))
    // 变化小于 0.0005 不更新（约 0.03°），比一帧的位移还小，视觉无感
    if (Math.abs(p - this.renderedP) < 0.0005) return
    this.renderedP = p
    if (!this.totalIndices) return
    const count = Math.floor(this.totalIndices * p)
    this.arcGeo.setDrawRange(0, Math.max(0, count))
  }

  setState(state: 'normal' | 'warn' | 'done'): void {
    if (state === this.state) return
    this.state = state
    const color = state === 'done' ? 0xd9696b : state === 'warn' ? 0xc9a469 : 0xd5dbe2
    const emissive = state === 'done' ? 0xd9696b : state === 'warn' ? 0xc9a469 : 0xb9c2cb
    const mat = this.arc.material as THREE.MeshStandardMaterial
    mat.color.setHex(color)
    mat.emissive.setHex(emissive)
    this.pulsing = state === 'warn'
  }

  updateUI(progress: number, warn: boolean, done: boolean): void {
    this.setProgress(progress)
    this.setState(done ? 'done' : warn ? 'warn' : 'normal')
  }

  /** 只读调试探针：当前渲染出的进度（0–1），用于自动化核对环与数字是否一致 */
  get debugProgress(): number {
    return this.renderedP
  }

  protected update(): void {
    // 轨道静止；只有最后 10 秒轻微呼吸
    if (this.pulsing) {
      const s = 1 + Math.sin(this.elapsed * 6) * 0.018
      this.arc.scale.set(1, -s, s)
    }
  }
}
