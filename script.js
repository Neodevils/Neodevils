import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const stage = document.querySelector('.bag-stage');
const bag = document.querySelector('#bagObject');
const canvas = document.querySelector('#laptopCanvas');
const panels = {
    social: document.querySelector('#socialPanel'),
    kit: document.querySelector('#kitPanel'),
    charm: document.querySelector('#charmPanel'),
};
const backToBag = document.querySelector('.back-to-bag');
const languageButton = document.querySelector('.language');
const zoomButton = document.querySelector('[data-action="zoom"]');
const hotspotButtons = {
    social: document.querySelector('.hotspot-social'),
    kit: document.querySelector('.hotspot-kit'),
    charm: document.querySelector('.hotspot-charm'),
};

let angle = 0;
let tilt = 0;
let dragging = false;
let startX = 0;
let startY = 0;
let startAngle = 0;
let startTilt = 0;
let moved = false;
let zoomed = false;
let laptopModel = null;
let rotationVelocity = 0;
let targetAngle = null;
let lastMoveTime = 0;
let lastMoveAngle = 0;
let lastFrameTime = performance.now();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalize = (value) => ((value % 360) + 360) % 360;

function roundCanvasRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
}

function createScreenTexture() {
    const screen = document.createElement('canvas');
    screen.width = 1024;
    screen.height = 640;
    const ctx = screen.getContext('2d');

    ctx.fillStyle = '#07080d';
    ctx.fillRect(0, 0, 1024, 640);

    const glow = ctx.createRadialGradient(260, 80, 0, 260, 80, 520);
    glow.addColorStop(0, 'rgba(95, 72, 255, 0.24)');
    glow.addColorStop(0.45, 'rgba(36, 120, 255, 0.08)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1024, 640);

    ctx.fillStyle = '#ff5f57';
    ctx.beginPath();
    ctx.arc(34, 28, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#febc2e';
    ctx.beginPath();
    ctx.arc(54, 28, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#28c840';
    ctx.beginPath();
    ctx.arc(74, 28, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f7f7f8';
    ctx.font = '700 112px Inter, Arial, sans-serif';
    ctx.fillText('neo', 58, 158);
    ctx.fillStyle = '#8f929d';
    ctx.font = '500 19px Inter, Arial, sans-serif';
    ctx.fillText('Design. Build. Iterate.', 62, 194);

    ctx.fillStyle = '#a5a8b2';
    ctx.font = '500 14px Inter, Arial, sans-serif';
    ctx.fillText('Projects', 285, 48);
    ctx.fillStyle = '#777b86';
    ctx.fillText('About', 357, 48);
    ctx.fillText('Contact', 424, 48);
    ctx.fillStyle = '#7c5cff';
    ctx.fillRect(285, 56, 48, 3);

    const cards = [
        ['#312e81', '#a78bfa', 'Dungeon Blitz R', 'game system'],
        ['#7c2d12', '#fb923c', 'neo-ui', 'component registry'],
        ['#064e3b', '#34d399', 'mini-interactions', 'edge demos'],
        ['#1e3a8a', '#60a5fa', 'Kaeru', 'Discord operations'],
    ];
    cards.forEach(([dark, light, title, subtitle], index) => {
        const col = index % 2;
        const row = Math.floor(index / 2);
        const x = 58 + col * 236;
        const y = 226 + row * 142;
        const w = 214;
        const h = 122;
        roundCanvasRect(ctx, x, y, w, h, 15);
        const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
        gradient.addColorStop(0, dark);
        gradient.addColorStop(1, '#090a10');
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.fillStyle = light;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(x + 78 + col * 28, y + 42, 32 + row * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(5,6,10,0.72)';
        ctx.fillRect(x, y + 76, w, 46);
        ctx.fillStyle = '#f5f6f8';
        ctx.font = '600 15px Inter, Arial, sans-serif';
        ctx.fillText(title, x + 14, y + 96);
        ctx.fillStyle = '#898e99';
        ctx.font = '400 11px Inter, Arial, sans-serif';
        ctx.fillText(subtitle, x + 14, y + 112);
        ctx.strokeStyle = '#b8bbc4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 184, y + 95);
        ctx.lineTo(x + 196, y + 95);
        ctx.moveTo(x + 191, y + 89);
        ctx.lineTo(x + 197, y + 95);
        ctx.lineTo(x + 191, y + 101);
        ctx.stroke();
    });

    roundCanvasRect(ctx, 560, 54, 360, 532, 20);
    ctx.fillStyle = 'rgba(20, 22, 32, 0.94)';
    ctx.fill();
    ctx.fillStyle = '#262a38';
    roundCanvasRect(ctx, 580, 74, 320, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#c8cbd4';
    ctx.font = '600 14px Inter, Arial, sans-serif';
    ctx.fillText('General', 610, 100);

    const messages = [
        ['#7c5cff', 'Nova', 'This looks great!'],
        ['#31c96d', 'Rex', 'Love the direction.'],
        ['#4f8cff', 'Orbit', 'Any thoughts on the palette?'],
        ['#ff4f9a', 'Nova', 'Ship the interactive version.'],
    ];
    messages.forEach(([color, name, text], index) => {
        const y = 142 + index * 69;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(606, y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2f3f7';
        ctx.font = '600 13px Inter, Arial, sans-serif';
        ctx.fillText(name, 634, y - 2);
        ctx.fillStyle = '#878d9c';
        ctx.font = '400 12px Inter, Arial, sans-serif';
        ctx.fillText(text, 634, y + 17);
    });

    roundCanvasRect(ctx, 580, 414, 320, 44, 13);
    ctx.fillStyle = '#262a38';
    ctx.fill();
    ctx.fillStyle = '#777f90';
    ctx.font = '400 13px Inter, Arial, sans-serif';
    ctx.fillText('Type a message...', 610, 442);

    roundCanvasRect(ctx, 580, 476, 320, 88, 12);
    ctx.fillStyle = '#10131d';
    ctx.fill();
    ctx.font = '500 12px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillStyle = '#ff7bc6';
    ctx.fillText('export function', 604, 503);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(' createNeo', 702, 503);
    ctx.fillStyle = '#dce2f0';
    ctx.fillText('() {', 782, 503);
    ctx.fillStyle = '#8be9fd';
    ctx.fillText('return { games, discord, design }', 604, 526);
    ctx.fillStyle = '#dce2f0';
    ctx.fillText('}', 604, 549);

    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function createDecalTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = type === 'social' ? 256 : 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (type === 'kit') {
        roundCanvasRect(ctx, 18, 38, 476, 180, 28);
        ctx.fillStyle = '#111216';
        ctx.fill();
        ctx.strokeStyle = '#ff7a1a';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.moveTo(276, 66);
        ctx.lineTo(228, 136);
        ctx.lineTo(267, 136);
        ctx.lineTo(238, 194);
        ctx.lineTo(304, 112);
        ctx.lineTo(264, 112);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f4f4ef';
        ctx.font = '800 54px Inter, Arial, sans-serif';
        ctx.fillText('PROJECT', 48, 122);
        ctx.fillText('KIT', 48, 180);
        ctx.fillStyle = '#92969f';
        ctx.font = '600 18px Inter, Arial, sans-serif';
        ctx.fillText('GAMES · CODE · DESIGN', 164, 194);
    } else if (type === 'social') {
        roundCanvasRect(ctx, 28, 42, 200, 172, 46);
        ctx.fillStyle = '#101114';
        ctx.fill();
        ctx.fillStyle = '#f4f1e8';
        ctx.font = '800 54px Inter, Arial, sans-serif';
        ctx.fillText('social', 48, 145);
        ctx.fillStyle = '#ff6b2d';
        ctx.beginPath();
        ctx.arc(188, 91, 10, 0, Math.PI * 2);
        ctx.fill();
    } else if (type === 'lid') {
        roundCanvasRect(ctx, 44, 48, 424, 160, 34);
        ctx.fillStyle = '#f2efe5';
        ctx.fill();
        ctx.fillStyle = '#111216';
        ctx.font = '850 96px Inter, Arial, sans-serif';
        ctx.fillText('neo', 92, 164);
        ctx.fillStyle = '#ff6b2d';
        ctx.beginPath();
        ctx.arc(356, 104, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(17,18,22,0.58)';
        ctx.font = '700 22px Inter, Arial, sans-serif';
        ctx.fillText('MINESA', 306, 174);
    } else {
        roundCanvasRect(ctx, 32, 58, 448, 140, 24);
        ctx.fillStyle = '#f4c620';
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = '850 52px Inter, Arial, sans-serif';
        ctx.fillText('BUILD', 66, 128);
        ctx.fillText('NOTES', 238, 128);
        ctx.fillStyle = 'rgba(0,0,0,0.58)';
        ctx.font = '700 20px Inter, Arial, sans-serif';
        ctx.fillText('process / decisions', 68, 170);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function createGroundShadowTexture() {
    const shadow = document.createElement('canvas');
    shadow.width = 512;
    shadow.height = 256;
    const ctx = shadow.getContext('2d');
    ctx.scale(2, 1);
    const gradient = ctx.createRadialGradient(128, 128, 4, 128, 128, 78);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
    gradient.addColorStop(0.42, 'rgba(0, 0, 0, 0.13)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const texture = new THREE.CanvasTexture(shadow);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function createHorizontalDecal(width, depth, type) {
    const texture = createDecalTexture(type);
    if (type === 'lid') {
        texture.center.set(0.5, 0.5);
        texture.rotation = Math.PI;
    }
    const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            toneMapped: false,
        })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.renderOrder = 4;
    return decal;
}

function addLaptopDecals(laptop) {
    const kit = createHorizontalDecal(0.071, 0.035, 'kit');
    kit.position.set(-0.079, 0.01335, 0.071);
    laptop.add(kit);

    const social = createHorizontalDecal(0.041, 0.041, 'social');
    social.position.set(0.098, 0.0134, 0.047);
    laptop.add(social);

    const notes = createHorizontalDecal(0.044, 0.022, 'notes');
    notes.position.set(0.121, 0.017, -0.061);
    laptop.add(notes);

    const shell = laptop.getObjectByName('lid_shell');
    if (shell) {
        const lidMark = createHorizontalDecal(0.62, 0.28, 'lid');
        lidMark.position.set(0, 0.027, 0);
        shell.add(lidMark);
    }

    return { kit, social, charm: notes };
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 2 / 3, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const ambient = new THREE.HemisphereLight(0xffffff, 0x1b1d24, 1.7);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
keyLight.position.set(4.5, 7, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 18;
keyLight.shadow.camera.left = -6;
keyLight.shadow.camera.right = 6;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -6;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xb9c7ff, 1.1);
rimLight.position.set(-5, 4, -4);
scene.add(rimLight);

const fillLight = new THREE.PointLight(0xffffff, 0.55, 12);
fillLight.position.set(-2, 2.4, 5);
scene.add(fillLight);

const spin = new THREE.Group();
scene.add(spin);

const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 2.9),
    new THREE.MeshBasicMaterial({
        map: createGroundShadowTexture(),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
    })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.55;
shadowPlane.position.z = 0.25;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

const loader = new GLTFLoader();
const ktx2Loader = new KTX2Loader()
    .setTranscoderPath('./public/vendor/addons/libs/basis/')
    .detectSupport(renderer);
loader.setKTX2Loader(ktx2Loader);
loader.setMeshoptDecoder(MeshoptDecoder);
loader.load('./public/assets/models/laptop.glb', (gltf) => {
    const laptop = gltf.scene;
    laptopModel = laptop;
    const screen = laptop.getObjectByName('screen');
    if (screen) {
        const position = screen.geometry.attributes.position;
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (let index = 0; index < position.count; index += 1) {
            minX = Math.min(minX, position.getX(index));
            maxX = Math.max(maxX, position.getX(index));
            minZ = Math.min(minZ, position.getZ(index));
            maxZ = Math.max(maxZ, position.getZ(index));
        }
        const uvs = [];
        for (let index = 0; index < position.count; index += 1) {
            const horizontal = (position.getX(index) - minX) / (maxX - minX);
            const vertical = (position.getZ(index) - minZ) / (maxZ - minZ);
            uvs.push(
                (horizontal - 0.04) / 0.92,
                1 - ((vertical - 0.04) / 0.92)
            );
        }
        screen.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        const texture = createScreenTexture();
        texture.flipY = false;
        screen.material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    }

    const decalAnchors = addLaptopDecals(laptop);
    laptop.userData.decalAnchors = decalAnchors;

    laptop.traverse((part) => {
        if (part.isMesh) {
            part.castShadow = true;
            part.receiveShadow = true;
        }
    });

    const bounds = new THREE.Box3().setFromObject(laptop);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 4.2 / size.x;
    laptop.scale.setScalar(scale);
    laptop.position.set((-center.x * scale) + 0.45, (-center.y * scale) + 0.12, -center.z * scale);
    laptop.rotation.y = -0.18;
    laptop.rotation.z = -0.035;
    spin.add(laptop);
    bag.classList.add('model-ready');
    render();
}, undefined, (error) => {
    console.error('Unable to load the laptop model', error);
});

camera.position.set(0, 2.0, 10.5);
camera.lookAt(0, -0.05, 0);

function resizeRenderer() {
    const rect = bag.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}

function renderRotation() {
    const radians = THREE.MathUtils.degToRad(angle);
    spin.rotation.y = radians;
    spin.rotation.x = THREE.MathUtils.degToRad(clamp(tilt, -10, 10));
    spin.scale.setScalar(1 - Math.abs(Math.sin(radians)) * 0.2);
    const frontAmount = Math.min(normalize(angle), 360 - normalize(angle));
    bag.classList.toggle('turned', frontAmount > 48 && normalize(angle) > 48 && normalize(angle) < 312);
}

const hotspotProjection = new THREE.Vector3();
function updateHotspotPositions() {
    const anchors = laptopModel?.userData.decalAnchors;
    if (!anchors) return;
    Object.entries(anchors).forEach(([name, anchor]) => {
        const button = hotspotButtons[name];
        if (!button) return;
        anchor.getWorldPosition(hotspotProjection);
        hotspotProjection.project(camera);
        button.style.left = `${(hotspotProjection.x * 0.5 + 0.5) * 100}%`;
        button.style.top = `${(-hotspotProjection.y * 0.5 + 0.5) * 100}%`;
    });
}

function render() {
    updateHotspotPositions();
    renderer.render(scene, camera);
}

function animate(now = performance.now()) {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;

    if (!dragging) {
        if (targetAngle !== null) {
            const delta = ((targetAngle - angle + 540) % 360) - 180;
            angle += delta * Math.min(1, dt * 7.5);
            if (Math.abs(delta) < 0.08) {
                angle = targetAngle;
                targetAngle = null;
            }
            renderRotation();
        } else if (Math.abs(rotationVelocity) > 1) {
            angle += rotationVelocity * dt;
            rotationVelocity *= Math.pow(0.035, dt);
            tilt += (0 - tilt) * Math.min(1, dt * 4);
            renderRotation();
        }
    }

    render();
    requestAnimationFrame(animate);
}

new ResizeObserver(() => {
    resizeRenderer();
    render();
}).observe(bag);
resizeRenderer();
renderRotation();
animate();

function closePanels() {
    Object.values(panels).forEach((panel) => {
        panel.hidden = true;
    });
    backToBag.hidden = true;
    stage.classList.remove('panel-open');
}

function openPanel(name) {
    Object.entries(panels).forEach(([key, panel]) => {
        panel.hidden = key !== name;
    });
    backToBag.hidden = false;
    stage.classList.add('panel-open');
}

function resetView() {
    targetAngle = 0;
    rotationVelocity = 0;
    tilt = 0;
    zoomed = false;
    stage.classList.remove('zoomed');
    zoomButton.setAttribute('aria-label', 'Zoom in');
    closePanels();
    renderRotation();
}

bag.addEventListener('pointerdown', (event) => {
    moved = false;
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    startAngle = angle;
    startTilt = tilt;
    targetAngle = null;
    rotationVelocity = 0;
    lastMoveTime = performance.now();
    lastMoveAngle = angle;
    stage.classList.add('dragging');
});

window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    const nextAngle = startAngle + dx * 0.48;
    const now = performance.now();
    const elapsed = (now - lastMoveTime) / 1000;
    if (elapsed > 0.008) {
        const instantaneousVelocity = (nextAngle - lastMoveAngle) / elapsed;
        rotationVelocity = rotationVelocity * 0.62 + instantaneousVelocity * 0.38;
        lastMoveTime = now;
        lastMoveAngle = nextAngle;
    }
    angle = nextAngle;
    tilt = clamp(startTilt + dy * 0.04, -10, 10);
    renderRotation();
});

function endDrag() {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
}

window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

bag.addEventListener('click', (event) => {
    if (moved) {
        event.preventDefault();
        event.stopPropagation();
    }
}, true);

document.querySelectorAll('[data-panel]').forEach((button) => {
    button.addEventListener('click', () => openPanel(button.dataset.panel));
});

document.querySelectorAll('.close-panel').forEach((button) => {
    button.addEventListener('click', closePanels);
});

backToBag.addEventListener('click', closePanels);

document.querySelector('.stage-controls').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    const action = button.dataset.action;
    if (action === 'kit') openPanel('kit');
    if (action === 'social') openPanel('social');
    if (action === 'back') {
        closePanels();
        rotationVelocity = 0;
        targetAngle = 198;
    }
    if (action === 'zoom') {
        closePanels();
        zoomed = !zoomed;
        stage.classList.toggle('zoomed', zoomed);
        button.setAttribute('aria-label', zoomed ? 'Zoom out' : 'Zoom in');
        requestAnimationFrame(() => {
            resizeRenderer();
            render();
        });
    }
    if (action === 'reset') resetView();
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closePanels();
        return;
    }
    if (event.key === 'ArrowLeft') {
        rotationVelocity = 0;
        targetAngle = (targetAngle ?? angle) - 24;
    }
    if (event.key === 'ArrowRight') {
        rotationVelocity = 0;
        targetAngle = (targetAngle ?? angle) + 24;
    }
});

document.querySelector('.replay').addEventListener('click', () => {
    resetView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    bag.style.animation = 'none';
    bag.offsetHeight;
    bag.style.animation = '';
});

const translatable = [...document.querySelectorAll('[data-tr]')].map((element) => ({
    element,
    english: element.innerHTML,
    turkish: element.dataset.tr,
}));
let language = 'en';

languageButton.addEventListener('click', () => {
    language = language === 'en' ? 'tr' : 'en';
    document.documentElement.lang = language;
    translatable.forEach(({ element, english, turkish }) => {
        element.innerHTML = language === 'tr' ? turkish : english;
    });
    languageButton.querySelector('span').style.opacity = language === 'tr' ? '1' : '0.58';
    languageButton.querySelector('strong').style.opacity = language === 'en' ? '1' : '0.58';
});
