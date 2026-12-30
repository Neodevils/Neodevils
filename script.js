import * as THREE from './public/vendor/three.module.min.js';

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

let angle = 0;
let tilt = 0;
let dragging = false;
let startX = 0;
let startY = 0;
let startAngle = 0;
let startTilt = 0;
let moved = false;
let zoomed = false;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalize = (value) => ((value % 360) + 360) % 360;

function roundedRectPath(width, height, radius) {
    const x = -width / 2;
    const y = -height / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    return shape;
}

function horizontalRoundedBox(width, depth, height, radius, material) {
    const geometry = new THREE.ExtrudeGeometry(roundedRectPath(width, depth, radius), {
        depth: height,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 3,
    });
    geometry.rotateX(Math.PI / 2);
    geometry.center();
    return new THREE.Mesh(geometry, material);
}

function verticalRoundedPanel(width, height, depth, radius, material) {
    const geometry = new THREE.ExtrudeGeometry(roundedRectPath(width, height, radius), {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 3,
    });
    geometry.center();
    return new THREE.Mesh(geometry, material);
}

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

    roundCanvasRect(ctx, 548, 54, 424, 532, 20);
    ctx.fillStyle = 'rgba(20, 22, 32, 0.94)';
    ctx.fill();
    ctx.fillStyle = '#262a38';
    roundCanvasRect(ctx, 568, 74, 384, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#c8cbd4';
    ctx.font = '600 14px Inter, Arial, sans-serif';
    ctx.fillText('General', 598, 100);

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
        ctx.arc(594, y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2f3f7';
        ctx.font = '600 13px Inter, Arial, sans-serif';
        ctx.fillText(name, 622, y - 2);
        ctx.fillStyle = '#878d9c';
        ctx.font = '400 12px Inter, Arial, sans-serif';
        ctx.fillText(text, 622, y + 17);
    });

    roundCanvasRect(ctx, 568, 414, 384, 44, 13);
    ctx.fillStyle = '#262a38';
    ctx.fill();
    ctx.fillStyle = '#777f90';
    ctx.font = '400 13px Inter, Arial, sans-serif';
    ctx.fillText('Type a message...', 598, 442);

    roundCanvasRect(ctx, 568, 476, 384, 88, 12);
    ctx.fillStyle = '#10131d';
    ctx.fill();
    ctx.font = '500 12px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillStyle = '#ff7bc6';
    ctx.fillText('export function', 592, 503);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(' createNeo', 690, 503);
    ctx.fillStyle = '#dce2f0';
    ctx.fillText('() {', 770, 503);
    ctx.fillStyle = '#8be9fd';
    ctx.fillText('return { games: true, discord: true, design: true }', 612, 526);
    ctx.fillStyle = '#dce2f0';
    ctx.fillText('}', 592, 549);

    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

function createLaptop() {
    const group = new THREE.Group();
    const aluminum = new THREE.MeshStandardMaterial({ color: 0x34373e, metalness: 0.72, roughness: 0.31 });
    const darkAluminum = new THREE.MeshStandardMaterial({ color: 0x20232a, metalness: 0.68, roughness: 0.38 });
    const black = new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.2, roughness: 0.48 });
    const keyMaterial = new THREE.MeshStandardMaterial({ color: 0x171a21, metalness: 0.1, roughness: 0.56 });
    const trackpadMaterial = new THREE.MeshStandardMaterial({ color: 0x30333a, metalness: 0.5, roughness: 0.34 });

    const base = horizontalRoundedBox(4.9, 3.35, 0.18, 0.16, aluminum);
    base.position.set(0, 0, 0.24);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const keyboardWell = horizontalRoundedBox(4.34, 1.55, 0.026, 0.09, darkAluminum);
    keyboardWell.position.set(0, 0.105, -0.18);
    keyboardWell.receiveShadow = true;
    group.add(keyboardWell);

    const keyGeometry = new THREE.BoxGeometry(0.235, 0.035, 0.19);
    const keys = new THREE.InstancedMesh(keyGeometry, keyMaterial, 70);
    const matrix = new THREE.Matrix4();
    let keyIndex = 0;
    for (let row = 0; row < 5; row += 1) {
        for (let col = 0; col < 14; col += 1) {
            const widthOffset = row === 4 && col > 9 ? 0.04 : 0;
            matrix.makeTranslation((col - 6.5) * 0.29, 0.145, -0.76 + row * 0.27 + widthOffset);
            keys.setMatrixAt(keyIndex, matrix);
            keyIndex += 1;
        }
    }
    keys.castShadow = true;
    keys.receiveShadow = true;
    group.add(keys);

    const trackpad = horizontalRoundedBox(1.55, 1.02, 0.022, 0.08, trackpadMaterial);
    trackpad.position.set(0, 0.112, 1.08);
    trackpad.receiveShadow = true;
    group.add(trackpad);

    const hingeMaterial = new THREE.MeshStandardMaterial({ color: 0x0d0e11, metalness: 0.7, roughness: 0.28 });
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 4.35, 32), hingeMaterial);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.11, -1.42);
    hinge.castShadow = true;
    group.add(hinge);

    const screenGroup = new THREE.Group();
    screenGroup.position.set(0, 0.08, -1.43);
    screenGroup.rotation.x = -0.2;
    group.add(screenGroup);

    const lid = verticalRoundedPanel(4.9, 3.08, 0.12, 0.15, aluminum);
    lid.position.set(0, 1.58, 0);
    lid.castShadow = true;
    lid.receiveShadow = true;
    screenGroup.add(lid);

    const bezel = verticalRoundedPanel(4.68, 2.86, 0.035, 0.11, black);
    bezel.position.set(0, 1.58, 0.078);
    screenGroup.add(bezel);

    const display = new THREE.Mesh(
        new THREE.PlaneGeometry(4.19, 2.62),
        new THREE.MeshBasicMaterial({ map: createScreenTexture(), toneMapped: false })
    );
    display.position.set(0, 1.56, 0.132);
    screenGroup.add(display);

    const cameraDot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24), new THREE.MeshBasicMaterial({ color: 0x111827 }));
    cameraDot.position.set(0, 2.91, 0.134);
    screenGroup.add(cameraDot);

    const screenGlow = new THREE.PointLight(0x6577ff, 1.2, 5.2);
    screenGlow.position.set(0, 1.6, 0.7);
    screenGroup.add(screenGlow);

    const portMaterial = new THREE.MeshBasicMaterial({ color: 0x050505 });
    [-0.65, -0.25].forEach((z) => {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 0.22), portMaterial);
        port.position.set(-2.46, 0.01, z);
        group.add(port);
    });

    group.scale.setScalar(0.78);
    group.position.y = -1.24;
    return group;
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
const laptop = createLaptop();
laptop.rotation.y = -0.32;
laptop.rotation.z = -0.035;
spin.add(laptop);
scene.add(spin);

const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 4.8),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.18 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.55;
shadowPlane.position.z = 0.25;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

camera.position.set(0, 2.0, 9.2);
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
    spin.rotation.y = THREE.MathUtils.degToRad(angle);
    spin.rotation.x = THREE.MathUtils.degToRad(clamp(tilt, -10, 10));
    const frontAmount = Math.min(normalize(angle), 360 - normalize(angle));
    bag.classList.toggle('turned', frontAmount > 48 && normalize(angle) > 48 && normalize(angle) < 312);
}

function render() {
    renderer.render(scene, camera);
}

function animate() {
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
    angle = 0;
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
    stage.classList.add('dragging');
});

window.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    angle = startAngle + dx * 0.48;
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
        angle = 198;
        renderRotation();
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
        angle -= 24;
        renderRotation();
    }
    if (event.key === 'ArrowRight') {
        angle += 24;
        renderRotation();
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
