import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export class ModelLoader {
    constructor(scene) {
        this.scene = scene;
        this.model = null;
        this.loader = new GLTFLoader();

        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
        this.loader.setDRACOLoader(dracoLoader);
    }

    /**
     * Загружает GLB/GLTF модель и добавляет на сцену.
     * @param {string} url - путь к модели
     * @param {number} scale - масштаб модели
     * @returns {Promise<THREE.Object3D>}
     */
    load(url, scale = 1) {
        return new Promise((resolve, reject) => {
            this.loader.load(
                url,
                (gltf) => {
                    this.model = gltf.scene;
                    this.model.scale.setScalar(scale);
                    this._centerModel(this.model);
                    this.scene.add(this.model);
                    resolve(this.model);
                },
                undefined,
                (error) => reject(error)
            );
        });
    }

    /**
     * Центрирует модель и ставит на «пол».
     */
    _centerModel(model) {
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        return size;
    }

    dispose() {
        if (this.model) {
            this.scene.remove(this.model);
            this.model.traverse((child) => {
                if (child.isMesh) {
                    child.geometry?.dispose();
                    if (Array.isArray(child.material)) {
                        child.material.forEach(m => m.dispose());
                    } else {
                        child.material?.dispose();
                    }
                }
            });
            this.model = null;
        }
    }
}
