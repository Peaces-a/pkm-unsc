import * as THREE from 'three';
import { Stage } from './base';
/** 文件表决结果 3D 大动画：通过 / 否决 / 未通过 */
export class ResultScene extends Stage {
    group = new THREE.Group();
    particles = [];
    waves = [];
    halo = null;
    finished = false;
    /** 收尾阶段补水波用的主色与计时 */
    accent = 0x8b949e;
    waveTimer = 0;
    /** 爆发粒子材质（收尾后淡出，避免定格成一屏碎片）与淡出进度 */
    burstMats = [];
    burstFade = 0;
    build() {
        this.scene.add(new THREE.AmbientLight(0xffffff, 1.3));
        const dir = new THREE.DirectionalLight(0xffffff, 1.7);
        dir.position.set(2, 4, 6);
        this.scene.add(dir);
        this.scene.add(this.group);
    }
    play(status) {
        this.clearGroup(this.group);
        this.particles = [];
        this.waves = [];
        this.elapsed = 0;
        this.finished = false;
        this.waveTimer = 0;
        this.burstMats = [];
        this.burstFade = 0;
        // 与主屏调色板一致：通过=柔和绿，否决=黄铜，未通过=石墨灰
        const color = status === 'pass' ? 0x5cbb87 : status === 'veto' ? 0xc9a469 : 0x8b949e;
        this.accent = color;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.05, 16, 120), new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.9,
            metalness: 0.4,
            roughness: 0.35,
        }));
        this.group.add(halo);
        this.halo = halo;
        if (status === 'pass') {
            const mat = new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.9,
            });
            const short = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.24), mat);
            short.rotation.z = -Math.PI / 4;
            short.position.set(-0.55, -0.3, 0);
            const long = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.24), mat);
            long.rotation.z = Math.PI / 4;
            long.position.set(0.6, 0.15, 0);
            this.group.add(short, long);
            this.spawnParticles(150, color, 1.1);
            this.spawnWave(color);
        }
        else if (status === 'veto') {
            const mat = new THREE.MeshStandardMaterial({
                color: 0xd9696b,
                emissive: 0xd9696b,
                emissiveIntensity: 0.9,
            });
            const a = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 0.3), mat);
            a.rotation.z = Math.PI / 4;
            const b = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 0.3), mat);
            b.rotation.z = -Math.PI / 4;
            this.group.add(a, b);
            for (let i = 0; i < 5; i++) {
                const stamp = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 10, 24), new THREE.MeshStandardMaterial({
                    color: 0xc9a469,
                    emissive: 0xc9a469,
                    emissiveIntensity: 0.7,
                }));
                const ang = (i / 5) * Math.PI * 2;
                stamp.position.set(Math.cos(ang) * 3.4, Math.sin(ang) * 3.4, 0);
                this.group.add(stamp);
            }
            this.spawnParticles(90, 0xd9696b, 0.9);
            this.spawnWave(0xd9696b);
        }
        else {
            const mat = new THREE.MeshStandardMaterial({
                color: 0x8b949e,
                emissive: 0x4a5158,
                emissiveIntensity: 0.35,
                flatShading: true,
                transparent: true,
            });
            this.burstMats.push(mat);
            for (let i = 0; i < 16; i++) {
                const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.35 + Math.random() * 0.32), mat);
                shard.position.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6);
                const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.2).normalize();
                this.group.add(shard);
                this.particles.push({
                    mesh: shard,
                    dir,
                    speed: 1.2 + Math.random() * 1.8,
                    spin: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3),
                });
            }
            this.spawnWave(0x8b949e);
        }
        this.start();
    }
    spawnParticles(count, color, scale) {
        const geo = new THREE.TetrahedronGeometry(0.09 * scale);
        const mat = new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.8,
            flatShading: true,
            transparent: true,
        });
        this.burstMats.push(mat);
        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(geo, mat);
            const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
            mesh.position.copy(dir).multiplyScalar(0.5 + Math.random() * 0.4);
            this.group.add(mesh);
            this.particles.push({
                mesh,
                dir,
                speed: 1.6 + Math.random() * 3.2,
                spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
            });
        }
    }
    spawnWave(color) {
        const mat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 64), mat);
        this.group.add(mesh);
        this.waves.push({ mesh, mat, life: 0 });
    }
    update(dt) {
        // 主光环始终缓慢旋转 + 呼吸：展示期间画面不会"定格"
        if (this.halo) {
            this.halo.rotation.z += dt * 0.6;
            const s = 1 + Math.sin(this.elapsed * 3) * 0.03;
            this.halo.scale.setScalar(s);
        }
        // 整体自转：全程同一个角速度（0.35 rad/s）。
        // 之前收尾阶段把它换成 0.1 rad/s，于是正好在"转过约 90°"处突然变速，观感很突兀。
        this.group.rotation.y += dt * 0.35;
        if (!this.finished) {
            // 入场约 4.5s（此时正好转过约 90°）
            if (this.elapsed > 4.5)
                this.finished = true;
        }
        else {
            // 收尾阶段：原来这里直接 this.stop()，画面会停在一帧上（看起来就是"卡住"）。
            // 现在不停止渲染，只做两件事，且都不改变已有元素的速度：
            //   1) 飞散的碎片匀速淡出（不刹车）
            //   2) 每 1.8s 补一圈水波，让画面保持呼吸感
            if (this.burstFade < 1.8) {
                this.burstFade += dt;
                const o = Math.max(0, 1 - this.burstFade / 1.8);
                for (const m of this.burstMats)
                    m.opacity = o;
            }
            this.waveTimer += dt;
            if (this.waveTimer >= 1.8) {
                this.waveTimer = 0;
                this.spawnWave(this.accent);
            }
        }
        // 粒子：入场与淡出期间都保持同一速度飞散，避免淡出时"突然停住"
        if (!this.finished || this.burstFade < 1.8) {
            for (const p of this.particles) {
                p.mesh.position.addScaledVector(p.dir, p.speed * dt);
                p.mesh.rotation.x += p.spin.x * dt;
                p.mesh.rotation.y += p.spin.y * dt;
                p.mesh.rotation.z += p.spin.z * dt;
            }
        }
        for (let i = this.waves.length - 1; i >= 0; i--) {
            const w = this.waves[i];
            w.life += dt;
            w.mesh.scale.setScalar(1 + w.life * 3.5);
            w.mat.opacity = Math.max(0, 0.85 - w.life * 0.7);
            if (w.mat.opacity <= 0) {
                this.group.remove(w.mesh);
                w.mesh.geometry.dispose();
                w.mat.dispose();
                this.waves.splice(i, 1);
            }
        }
    }
}
