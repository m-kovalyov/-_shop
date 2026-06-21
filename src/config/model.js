/**
 * Конфигурация 3D моделей товаров.
 * Текстуры в стиле Poliigon (PBR-материалы).
 * @see https://www.poliigon.com
 */
export const MODELS_CONFIG = {
    products: [
        {
            id: 'wooden-chair',
            name: 'Деревянный стул',
            url: '/models/wooden-chair.glb',
            textureSet: 'poliigon-wood-oak',
            scale: 1.2
        },
        {
            id: 'modern-lamp',
            name: 'Современная лампа',
            url: '/models/modern-lamp.glb',
            textureSet: 'poliigon-metal-brushed',
            scale: 1.0
        },
        {
            id: 'ceramic-vase',
            name: 'Керамическая ваза',
            url: '/models/ceramic-vase.glb',
            textureSet: 'poliigon-ceramic-white',
            scale: 1.5
        },
        {
            id: 'leather-sofa',
            name: 'Кожаный диван',
            url: '/models/leather-sofa.glb',
            textureSet: 'poliigon-leather-brown',
            scale: 0.8
        }
    ]
};

export function getModelConfig(modelId) {
    return MODELS_CONFIG.products.find(p => p.id === modelId) ?? null;
}
