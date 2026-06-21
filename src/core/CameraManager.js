import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_CONFIG } from '../config/camera.js';

export class CameraManager {
    constructor(renderDomElement) {
        this.camera = null;
        this.controls = null;
        this.renderDomElement = renderDomElement;
    }

    create(target = new THREE.Vector3(0, 0, 0)) {
        this.camera = new THREE.PerspectiveCamera(
            CAMERA_CONFIG.fov,
            window.innerWidth / window.innerHeight,
            CAMERA_CONFIG.near,
            CAMERA_CONFIG.far
        );

        this.camera.position.set(
            CAMERA_CONFIG.position.x,
            CAMERA_CONFIG.position.y,
            CAMERA_CONFIG.position.z
        );

        this.camera.lookAt(target);
        return this.camera;
    }

    createOrbitControls(target = new THREE.Vector3(0, 0, 0)) {
        this.controls = new OrbitControls(this.camera, this.renderDomElement);

        this.controls.enablePan = CAMERA_CONFIG.controls.enablePan;
        this.controls.enableDamping = CAMERA_CONFIG.controls.enableDamping;
        this.controls.enableZoom = CAMERA_CONFIG.controls.enableZoom;
        this.controls.dampingFactor = CAMERA_CONFIG.controls.dampingFactor;
        this.controls.autoRotate = CAMERA_CONFIG.controls.autoRotate;
        this.controls.rotateSpeed = CAMERA_CONFIG.controls.rotateSpeed;
        this.controls.zoomSpeed = CAMERA_CONFIG.controls.zoomSpeed;
        this.controls.target.copy(target);

        return this.controls;
    }

    onWindowResize(width, height) {
        if (!this.camera) return;
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
    }

    update(delta = 0) {
        if (this.controls) {
            this.controls.update(delta);
        }
    }

    getCamera() {
        return this.camera;
    }

    getControls() {
        return this.controls;
    }
}
