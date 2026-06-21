import * as THREE from 'three';
import { SceneManager } from './SceneManager.js';
import { CameraManager } from './CameraManager.js';
import { LightManager } from './LightManager.js';
import { ModelLoader } from './ModelLoader.js';

/**
 * 3D-просмотрщик товара с OrbitControls (вращение, зум, панорамирование).
 */
export class ProductViewer {
    constructor(container) {
        this.container = container;
        this.sceneManager = null;
        this.cameraManager = null;
        this.lightManager = null;
        this.modelLoader = null;
        this.renderer = null;
        this.clock = new THREE.Clock();
        this.animationId = null;
        this.isRunning = false;
    }

    async init() {
        const width = this.container.clientWidth || 600;
        const height = this.container.clientHeight || 480;

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.container.appendChild(this.renderer.domElement);

        this.sceneManager = new SceneManager();
        const scene = this.sceneManager.create();

        this.lightManager = new LightManager(scene);
        this.lightManager.createAll();

        const grid = new THREE.GridHelper(10, 20, 0x2e3348, 0x1a1d27);
        grid.position.y = -0.01;
        scene.add(grid);

        this.modelLoader = new ModelLoader(scene);

        this.cameraManager = new CameraManager(this.renderer.domElement);
        this.cameraManager.create();
        this.cameraManager.createOrbitControls();

        this._onResize = () => {
            const w = this.container.clientWidth;
            const h = this.container.clientHeight;
            this.renderer.setSize(w, h);
            this.cameraManager.onWindowResize(w, h);
        };
        window.addEventListener('resize', this._onResize);

        this.isRunning = true;
        this._animate();
    }

    /**
     * Загружает и отображает 3D модель товара.
     */
    async loadModel(url, scale = 1) {
        if (this.modelLoader?.model) {
            this.modelLoader.dispose();
        }

        const model = await this.modelLoader.load(url, scale);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const distance = maxDim * 2.2;

        const camera = this.cameraManager.getCamera();
        camera.position.set(distance * 0.6, distance * 0.4, distance);
        this.cameraManager.getControls().target.set(0, size.y / 2, 0);
        this.cameraManager.getControls().update();

        return model;
    }

    _animate() {
        if (!this.isRunning) return;
        this.animationId = requestAnimationFrame(() => this._animate());

        const delta = this.clock.getDelta();
        this.cameraManager.update(delta);

        if (this.renderer && this.cameraManager.getCamera()) {
            this.renderer.render(
                this.sceneManager.getScene(),
                this.cameraManager.getCamera()
            );
        }
    }

    destroy() {
        this.isRunning = false;
        if (this.animationId) cancelAnimationFrame(this.animationId);
        window.removeEventListener('resize', this._onResize);
        this.modelLoader?.dispose();

        if (this.renderer) {
            this.container.removeChild(this.renderer.domElement);
            this.renderer.dispose();
        }
    }
}
