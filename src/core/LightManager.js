import * as THREE from 'three';
import { LIGHT_CONFIG } from '../config/light.js';

export class LightManager {
    constructor(scene) {
        this.scene = scene;
    }

    createAll() {
        const ambient = new THREE.AmbientLight(
            LIGHT_CONFIG.ambient.color,
            LIGHT_CONFIG.ambient.intensity
        );
        this.scene.add(ambient);

        const directional = new THREE.DirectionalLight(
            LIGHT_CONFIG.directional.color,
            LIGHT_CONFIG.directional.intensity
        );
        directional.position.set(
            LIGHT_CONFIG.directional.position.x,
            LIGHT_CONFIG.directional.position.y,
            LIGHT_CONFIG.directional.position.z
        );
        directional.castShadow = true;
        this.scene.add(directional);

        const hemisphere = new THREE.HemisphereLight(
            LIGHT_CONFIG.hemisphere.skyColor,
            LIGHT_CONFIG.hemisphere.groundColor,
            LIGHT_CONFIG.hemisphere.intensity
        );
        this.scene.add(hemisphere);

        return { ambient, directional, hemisphere };
    }
}
