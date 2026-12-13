import * as THREE from 'three';
import { Stage } from './base';
/** 背景粒子 + 低多边形联合国徽章（极简、低开销） */
export class BackgroundScene extends Stage {
    points;
    emblem = new THREE.Group();
    constructor(container) {
        super(container, 9, 55);
    }
    build() {
        const count = 700;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const r = 5 + Math.random() * 12;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = r * Math.cos(phi);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.points = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0x8a8a8a,
            size: 0.045,
            transparent: true,
            opacity: 0.55,
            sizeAttenuation: true,
        }));
        this.scene.add(this.points);
        const emblemMat = new THREE.MeshBasicMaterial({
            color: 0x3a3a3a,
            wireframe: true,
            transparent: true,
            opacity: 0.32,
        });
        const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), emblemMat);
        this.emblem.add(globe);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.02, 6, 64), new THREE.MeshBasicMaterial({ color: 0x4a4a4a, transparent: true, opacity: 0.35 }));
        this.emblem.add(ring);
        this.emblem.position.set(3.5, -1.5, -6);
        this.emblem.rotation.x = 0.5;
        this.scene.add(this.emblem);
    }
    update(dt) {
        this.points.rotation.y += dt * 0.02;
        this.points.rotation.x += dt * 0.006;
        this.emblem.rotation.y += dt * 0.12;
        this.emblem.rotation.z += dt * 0.04;
    }
}
