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
let laptopFitCorners = null;
let screenDisplay = null;
let rotationVelocity = 0;
let targetAngle = null;
let lastMoveTime = 0;
let lastMoveAngle = 0;
let lastAudioAngle = 0;
let lastFrameTime = performance.now();

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const normalize = (value) => ((value % 360) + 360) % 360;

const sound = {
    context: null,
    unlocked: false,
    rotationGain: null,
    rotationFilter: null,
    bootChimePlayed: false,
};

function ensureAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!sound.context) sound.context = new AudioContext();
    if (sound.context.state === 'suspended') sound.context.resume();
    sound.unlocked = true;
    ensureRotationNoise();
    return sound.context;
}

function ensureRotationNoise() {
    if (!sound.context || sound.rotationGain) return;
    const length = sound.context.sampleRate;
    const buffer = sound.context.createBuffer(1, length, sound.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = sound.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = sound.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.75;
    const gain = sound.context.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(sound.context.destination);
    source.start();
    sound.rotationFilter = filter;
    sound.rotationGain = gain;
}

function playTone(frequency, duration = 0.07, type = 'sine', volume = 0.018, delay = 0) {
    const context = ensureAudio();
    if (!context) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
}

function playUiClick() {
    playTone(720, 0.045, 'triangle', 0.014);
    playTone(1260, 0.035, 'sine', 0.007, 0.018);
}

function playPanelSound() {
    playTone(420, 0.055, 'triangle', 0.012);
    playTone(660, 0.065, 'sine', 0.011, 0.045);
}

function playBootChime() {
    if (sound.bootChimePlayed || !sound.unlocked) return;
    sound.bootChimePlayed = true;
    [196, 246.94, 293.66, 493.88].forEach((frequency, index) => {
        playTone(frequency, 0.82, 'sine', 0.012 - index * 0.0015, index * 0.025);
    });
}

function updateRotationSound(speed) {
    if (!sound.unlocked || !sound.rotationGain || !sound.context) return;
    const amount = clamp(speed / 430, 0, 1);
    sound.rotationGain.gain.setTargetAtTime(amount * 0.026, sound.context.currentTime, 0.055);
    sound.rotationFilter.frequency.setTargetAtTime(520 + amount * 720, sound.context.currentTime, 0.08);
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

function drawAppleMark(ctx, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(2, -31);
    ctx.bezierCurveTo(-16, -46, -43, -35, -45, -5);
    ctx.bezierCurveTo(-47, 27, -22, 52, -7, 52);
    ctx.bezierCurveTo(-1, 52, 4, 49, 10, 49);
    ctx.bezierCurveTo(16, 49, 21, 52, 27, 52);
    ctx.bezierCurveTo(42, 52, 62, 27, 60, -5);
    ctx.bezierCurveTo(58, -35, 31, -46, 15, -31);
    ctx.bezierCurveTo(11, -27, 6, -27, 2, -31);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(24, -57, 18, 9, -0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function createScreenDisplay() {
    const screen = document.createElement('canvas');
    screen.width = 1024;
    screen.height = 640;
    const ctx = screen.getContext('2d');
    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const startedAt = performance.now();
    const memoji = new Image();
    memoji.src = './public/assets/images/memoji.webp';
    let lastFrame = -1;

    function rounded(widthX, widthY, width, height, radius) {
        roundCanvasRect(ctx, widthX, widthY, width, height, radius);
    }

    function drawBoot(elapsed) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 1024, 640);
        const alpha = clamp(elapsed / 0.45, 0, 1);
        ctx.globalAlpha = alpha;
        drawAppleMark(ctx, 512, 292, 104, '#f4f4f4');
        if (elapsed > 1.05) {
            const progress = clamp((elapsed - 1.05) / 5.0, 0, 1);
            rounded(392, 408, 240, 7, 4);
            ctx.fillStyle = 'rgba(255,255,255,0.24)';
            ctx.fill();
            rounded(392, 408, 240 * progress, 7, 4);
            ctx.fillStyle = '#f4f4f4';
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function drawLock(elapsed) {
        const wallpaper = ctx.createLinearGradient(0, 0, 1024, 640);
        wallpaper.addColorStop(0, '#191a22');
        wallpaper.addColorStop(0.45, '#252a3e');
        wallpaper.addColorStop(1, '#111217');
        ctx.fillStyle = wallpaper;
        ctx.fillRect(0, 0, 1024, 640);

        const glowA = ctx.createRadialGradient(260, 120, 0, 260, 120, 430);
        glowA.addColorStop(0, 'rgba(112,98,255,0.34)');
        glowA.addColorStop(1, 'rgba(112,98,255,0)');
        ctx.fillStyle = glowA;
        ctx.fillRect(0, 0, 1024, 640);
        const glowB = ctx.createRadialGradient(790, 450, 0, 790, 450, 390);
        glowB.addColorStop(0, 'rgba(52,154,255,0.25)');
        glowB.addColorStop(1, 'rgba(52,154,255,0)');
        ctx.fillStyle = glowB;
        ctx.fillRect(0, 0, 1024, 640);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(0, 0, 1024, 640);

        const now = new Date();
        const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: false });
        const date = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.86)';
        ctx.font = '500 27px Inter, Arial, sans-serif';
        ctx.fillText(date, 512, 78);
        ctx.fillStyle = '#f5f5f7';
        ctx.font = '200 112px Inter, Arial, sans-serif';
        ctx.fillText(time, 512, 178);

        ctx.save();
        ctx.beginPath();
        ctx.arc(512, 326, 58, 0, Math.PI * 2);
        ctx.clip();
        if (memoji.complete && memoji.naturalWidth) {
            ctx.drawImage(memoji, 454, 268, 116, 116);
        } else {
            const avatar = ctx.createLinearGradient(454, 268, 570, 384);
            avatar.addColorStop(0, '#f4f4f5');
            avatar.addColorStop(1, '#a7adbb');
            ctx.fillStyle = avatar;
            ctx.fillRect(454, 268, 116, 116);
            ctx.fillStyle = '#252a33';
            ctx.font = '650 52px Inter, Arial, sans-serif';
            ctx.fillText('N', 512, 345);
        }
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '500 22px Inter, Arial, sans-serif';
        ctx.fillText('Neo', 512, 421);

        const pulse = 0.82 + Math.sin(elapsed * 2.2) * 0.05;
        rounded(382, 454, 260, 42, 21);
        ctx.fillStyle = `rgba(238,240,246,${pulse})`;
        ctx.fill();
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(70,72,82,0.72)';
        ctx.font = '400 17px Inter, Arial, sans-serif';
        ctx.fillText('Enter Password', 412, 481);
        ctx.beginPath();
        ctx.arc(616, 475, 14, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(80,83,94,0.2)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(65,67,76,0.76)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(610, 475);
        ctx.lineTo(620, 475);
        ctx.moveTo(617, 470);
        ctx.lineTo(622, 475);
        ctx.lineTo(617, 480);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.font = '400 13px Inter, Arial, sans-serif';
        ctx.fillText('Touch ID or enter password', 512, 574);
        ctx.textAlign = 'left';
    }

    function draw(now) {
        const elapsed = (now - startedAt) / 1000;
        if (elapsed < 7.2) {
            drawBoot(elapsed);
            return;
        }
        if (elapsed < 7.8) {
            drawLock(elapsed);
            ctx.fillStyle = `rgba(0,0,0,${1 - ((elapsed - 7.2) / 0.6)})`;
            ctx.fillRect(0, 0, 1024, 640);
            return;
        }
        drawLock(elapsed);
    }

    return {
        texture,
        startedAt,
        update(now) {
            const frame = Math.floor(now / 66);
            if (frame === lastFrame) return;
            lastFrame = frame;
            draw(now);
            texture.needsUpdate = true;
        },
    };
}

function createStickerTexture(src, aspect = 1, border = 16, solidBacking = false) {
    const canvas = document.createElement('canvas');
    canvas.width = aspect >= 1 ? 512 : Math.round(512 * aspect);
    canvas.height = aspect >= 1 ? Math.round(512 / aspect) : 512;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    const image = new Image();
    image.onload = () => {
        const pad = Math.round(Math.min(canvas.width, canvas.height) * 0.14);
        const scale = Math.min(
            (canvas.width - pad * 2) / image.naturalWidth,
            (canvas.height - pad * 2) / image.naturalHeight
        );
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const x = (canvas.width - width) / 2;
        const y = (canvas.height - height) / 2;

        const silhouette = document.createElement('canvas');
        silhouette.width = canvas.width;
        silhouette.height = canvas.height;
        const silhouetteCtx = silhouette.getContext('2d');
        silhouetteCtx.drawImage(image, x, y, width, height);
        silhouetteCtx.globalCompositeOperation = 'source-in';
        silhouetteCtx.fillStyle = '#f7f4ec';
        silhouetteCtx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (solidBacking) {
            roundCanvasRect(ctx, border * 0.7, border * 0.7, canvas.width - border * 1.4, canvas.height - border * 1.4, Math.min(canvas.width, canvas.height) * 0.16);
            ctx.fillStyle = '#f7f4ec';
            ctx.fill();
        } else {
            for (let step = 0; step < 24; step += 1) {
                const theta = (step / 24) * Math.PI * 2;
                ctx.drawImage(silhouette, Math.cos(theta) * border, Math.sin(theta) * border);
            }
            ctx.drawImage(silhouette, 0, 0);
        }
        ctx.drawImage(image, x, y, width, height);
        texture.needsUpdate = true;
    };
    image.src = src;
    return texture;
}

function createCircularStickerTexture(src) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;

    const image = new Image();
    image.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.shadowColor = 'rgba(34, 32, 28, 0.18)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.beginPath();
        ctx.arc(256, 256, 238, 0, Math.PI * 2);
        ctx.fillStyle = '#f7f4ec';
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(256, 256, 236, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(91, 82, 72, 0.16)';
        ctx.lineWidth = 5;
        ctx.stroke();

        const innerSize = 344;
        const scale = Math.min(innerSize / image.naturalWidth, innerSize / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
        texture.needsUpdate = true;
    };
    image.src = src;
    return texture;
}

function createHorizontalTextureDecal(width, depth, texture) {
    const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            toneMapped: false,
        })
    );
    decal.rotation.x = -Math.PI / 2;
    decal.renderOrder = 5;
    return decal;
}

function roundedRectanglePath(target, width, depth, radius) {
    const x = -width / 2;
    const y = -depth / 2;
    target.moveTo(x + radius, y);
    target.lineTo(x + width - radius, y);
    target.quadraticCurveTo(x + width, y, x + width, y + radius);
    target.lineTo(x + width, y + depth - radius);
    target.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
    target.lineTo(x + radius, y + depth);
    target.quadraticCurveTo(x, y + depth, x, y + depth - radius);
    target.lineTo(x, y + radius);
    target.quadraticCurveTo(x, y, x + radius, y);
    return target;
}

function createRoundedHorizontalPlane(width, depth, radius, material) {
    const shape = roundedRectanglePath(new THREE.Shape(), width, depth, radius);
    const geometry = new THREE.ShapeGeometry(shape, 12);
    geometry.rotateX(-Math.PI / 2);
    return new THREE.Mesh(geometry, material);
}

function addDeckPanel(group, width, depth, x, z, material) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, 0.0012, depth), material);
    panel.position.set(x, 0.0155, z);
    panel.userData.skipReceiveShadow = true;
    group.add(panel);
    return panel;
}

function addMacbookAirFinish(laptop) {
    const aluminum = new THREE.MeshStandardMaterial({ color: 0xdde0e4, roughness: 0.46, metalness: 0.12 });
    const trackpadMaterial = new THREE.MeshStandardMaterial({ color: 0xb8bdc4, roughness: 0.42, metalness: 0.32 });
    const finish = new THREE.Group();

    addDeckPanel(finish, 0.302, 0.07, 0, 0.073, aluminum);
    addDeckPanel(finish, 0.04, 0.12, -0.136, -0.035, aluminum);
    addDeckPanel(finish, 0.04, 0.12, 0.136, -0.035, aluminum);
    addDeckPanel(finish, 0.302, 0.022, 0, -0.102, aluminum);

    const leftEdge = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.216), aluminum);
    leftEdge.position.set(-0.156, 0.0055, -0.001);
    finish.add(leftEdge);
    const rightEdge = leftEdge.clone();
    rightEdge.position.x = 0.156;
    finish.add(rightEdge);
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(0.306, 0.006, 0.006), aluminum);
    frontEdge.position.set(0, 0.008, 0.110);
    finish.add(frontEdge);

    const trackpad = createRoundedHorizontalPlane(0.095, 0.055, 0.007, trackpadMaterial);
    trackpad.position.set(0, 0.01625, 0.072);
    trackpad.userData.skipReceiveShadow = true;
    trackpad.renderOrder = 3;
    finish.add(trackpad);

    laptop.add(finish);
}

function createDecalTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    roundCanvasRect(ctx, 18, 38, 476, 180, 28);
    ctx.fillStyle = '#111216';
    ctx.fill();
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(396, 66);
    ctx.lineTo(348, 136);
    ctx.lineTo(387, 136);
    ctx.lineTo(358, 194);
    ctx.lineTo(424, 112);
    ctx.lineTo(384, 112);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4f4ef';
    ctx.font = '800 72px Inter, Arial, sans-serif';
    ctx.fillText('PROJECTS', 42, 154);
    ctx.fillStyle = '#92969f';
    ctx.font = '600 18px Inter, Arial, sans-serif';
    ctx.fillText('GAMES · CODE · DESIGN', 46, 194);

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

function createHorizontalDecal(width, depth) {
    const texture = createDecalTexture();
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

function addLaptopAccessories(laptop) {
    const metal = new THREE.MeshStandardMaterial({ color: 0xaeb4bc, roughness: 0.28, metalness: 0.82 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x101116, roughness: 0.52, metalness: 0.08 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xff6b2d, roughness: 0.38, metalness: 0.05 });

    const usb = new THREE.Group();
    const connector = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.0048, 0.012), metal);
    connector.position.set(0.119, 0.005, 0.018);
    usb.add(connector);
    const usbBody = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.008, 0.018), rubber);
    usbBody.position.set(0.16, 0.006, 0.018);
    usb.add(usbBody);
    const usbStripe = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0084, 0.0184), orange);
    usbStripe.position.set(0.147, 0.0061, 0.018);
    usb.add(usbStripe);
    laptop.add(usb);

    const chain = new THREE.Group();
    chain.position.set(0.173, 0.002, 0.03);
    const linkMaterial = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.24, metalness: 0.9 });
    for (let index = 0; index < 5; index += 1) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.00072, 8, 20), linkMaterial);
        link.position.set(index % 2 ? 0.0012 : -0.0012, -index * 0.0062, index * 0.0006);
        link.rotation.set(Math.PI / 2, index % 2 ? Math.PI / 2 : 0, 0.2 * index);
        chain.add(link);
    }

    const kaeruTexture = createStickerTexture('./public/assets/stickers/kaeru.png', 0.745, 13);
    const charm = new THREE.Mesh(
        new THREE.PlaneGeometry(0.035, 0.047),
        new THREE.MeshBasicMaterial({ map: kaeruTexture, transparent: true, toneMapped: false, side: THREE.DoubleSide })
    );
    charm.position.set(0, -0.045, 0.004);
    charm.rotation.y = -0.18;
    charm.renderOrder = 7;
    chain.add(charm);
    laptop.add(chain);

    return { usb, chain, charm };
}

function placeLidSticker(shell, width, depth, texture, x, z, rotation = 0, renderOrder = 5) {
    const sticker = createHorizontalTextureDecal(width, depth, texture);
    sticker.position.set(x, 0.032 + renderOrder * 0.00008, z);
    sticker.rotation.z = rotation + Math.PI;
    sticker.renderOrder = renderOrder;
    shell.add(sticker);
    return sticker;
}

function addLaptopDecals(laptop) {
    addMacbookAirFinish(laptop);

    const shell = laptop.getObjectByName('lid_shell');
    let kit = null;
    let social = null;
    if (shell) {
        shell.material = new THREE.MeshBasicMaterial({ color: 0xd8dbe0, toneMapped: false });
        const lid = laptop.getObjectByName('lid');
        if (lid) {
            const bezelMaterial = new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.DoubleSide, toneMapped: false });
            const bezel = createRoundedHorizontalPlane(0.31, 0.208, 0.018, bezelMaterial);
            bezel.position.set(0, -0.0002, 0.1195);
            lid.add(bezel);
        }

        const tmsTexture = createStickerTexture('./public/assets/stickers/tms-logo.svg', 0.9, 24, true);
        placeLidSticker(shell, 0.49, 0.54, tmsTexture, 0.01, 0.02, -0.06, 5);

        const minesTexture = createCircularStickerTexture('./public/assets/stickers/minesa-logo.svg');
        placeLidSticker(shell, 0.3, 0.33, minesTexture, -0.58, 0.31, -0.15, 6);

        const kaeruTexture = createStickerTexture('./public/assets/stickers/kaeru.png', 0.745, 16);
        placeLidSticker(shell, 0.25, 0.335, kaeruTexture, 0.66, 0.38, 0.13, 6);

        const yinTexture = createStickerTexture('./public/assets/stickers/yin.svg', 1.1, 16);
        placeLidSticker(shell, 0.35, 0.32, yinTexture, -0.66, -0.4, 0.1, 6);

        const miniTexture = createStickerTexture('./public/assets/stickers/mini-interactions.svg', 2, 14);
        placeLidSticker(shell, 0.44, 0.22, miniTexture, 0.6, -0.42, -0.1, 7);

        kit = createHorizontalDecal(0.43, 0.2);
        kit.position.set(0.01, 0.035, -0.49);
        kit.rotation.z = 0.035 + Math.PI;
        kit.renderOrder = 8;
        shell.add(kit);

        const socialTexture = createStickerTexture('./public/assets/stickers/discord.svg', 1, 14);
        social = createHorizontalTextureDecal(0.22, 0.22, socialTexture);
        social.position.set(0.24, 0.036, 0.49);
        social.rotation.z = -0.09;
        social.renderOrder = 8;
        shell.add(social);
    }

    const accessories = addLaptopAccessories(laptop);
    return { kit, social, charm: accessories.charm };
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 2 / 3, 1, 50);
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
        screenDisplay = createScreenDisplay();
        screenDisplay.texture.flipY = false;
        screenDisplay.update(performance.now());
        screen.material = new THREE.MeshBasicMaterial({ map: screenDisplay.texture, toneMapped: false });
        screen.position.y -= 0.0006;
    }

    const decalAnchors = addLaptopDecals(laptop);
    laptop.userData.decalAnchors = decalAnchors;

    laptop.traverse((part) => {
        if (part.isMesh) {
            part.castShadow = true;
            part.receiveShadow = !part.userData.skipReceiveShadow;
        }
    });

    const bounds = new THREE.Box3().setFromObject(laptop);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 3.55 / size.x;
    laptop.scale.setScalar(scale);
    laptop.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    laptop.rotation.y = -0.18;
    laptop.rotation.z = -0.035;
    spin.add(laptop);
    spin.updateMatrixWorld(true);
    const fitBounds = new THREE.Box3().setFromObject(laptop);
    const spinInverse = spin.matrixWorld.clone().invert();
    laptopFitCorners = [];
    [fitBounds.min.x, fitBounds.max.x].forEach((x) => {
        [fitBounds.min.y, fitBounds.max.y].forEach((y) => {
            [fitBounds.min.z, fitBounds.max.z].forEach((z) => {
                laptopFitCorners.push(new THREE.Vector3(x, y, z).applyMatrix4(spinInverse));
            });
        });
    });
    bag.classList.add('model-ready');
    renderRotation();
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

const fitProjection = new THREE.Vector3();
function measureLaptopProjection() {
    if (!laptopFitCorners) return null;
    spin.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    laptopFitCorners.forEach((corner) => {
        fitProjection.copy(corner).applyMatrix4(spin.matrixWorld).project(camera);
        minX = Math.min(minX, fitProjection.x);
        maxX = Math.max(maxX, fitProjection.x);
        minY = Math.min(minY, fitProjection.y);
        maxY = Math.max(maxY, fitProjection.y);
    });
    return { minX, maxX, minY, maxY };
}

let laptopScaleKey = '';
function updateRotationInvariantScale() {
    if (!laptopFitCorners) {
        spin.scale.setScalar(1);
        return;
    }

    const key = `${camera.aspect.toFixed(4)}:${camera.zoom.toFixed(4)}`;
    if (key === laptopScaleKey) return;
    laptopScaleKey = key;

    const currentRotationX = spin.rotation.x;
    const currentRotationY = spin.rotation.y;
    const currentPosition = spin.position.clone();
    const zoomAmount = clamp((camera.zoom - 1) / 0.32, 0, 1);
    const widthLimit = 1.72 + (zoomAmount * 0.18);
    const heightLimit = 1.2 + (zoomAmount * 0.14);
    let scale = Math.max(spin.scale.x, 0.12);

    spin.position.set(0, 0, 0);
    for (let iteration = 0; iteration < 4; iteration += 1) {
        let maxWidth = 0;
        let maxHeight = 0;
        spin.scale.setScalar(scale);
        for (let degrees = 0; degrees < 360; degrees += 15) {
            [-10, 0, 10].forEach((tiltDegrees) => {
                spin.rotation.y = THREE.MathUtils.degToRad(degrees);
                spin.rotation.x = THREE.MathUtils.degToRad(tiltDegrees);
                const projected = measureLaptopProjection();
                maxWidth = Math.max(maxWidth, projected.maxX - projected.minX);
                maxHeight = Math.max(maxHeight, projected.maxY - projected.minY);
            });
        }
        const fit = Math.min(widthLimit / maxWidth, heightLimit / maxHeight);
        if (fit > 0.985 && fit < 1.015) break;
        scale *= fit * 0.985;
    }

    spin.scale.setScalar(scale);
    spin.rotation.x = currentRotationX;
    spin.rotation.y = currentRotationY;
    spin.position.copy(currentPosition);
}

function fitLaptopToStage() {
    spin.position.set(0, 0, 0);
    updateRotationInvariantScale();

    const halfFov = THREE.MathUtils.degToRad(camera.fov * 0.5);
    const ndcYToWorld = Math.tan(halfFov) * 9.5 / camera.zoom;
    const ndcXToWorld = ndcYToWorld * camera.aspect;
    for (let iteration = 0; iteration < 4; iteration += 1) {
        const projected = measureLaptopProjection();
        if (!projected) return;
        const centerX = (projected.minX + projected.maxX) * 0.5;
        const centerY = (projected.minY + projected.maxY) * 0.5;
        if (Math.abs(centerX) < 0.01 && Math.abs(centerY) < 0.01) break;
        spin.position.x -= centerX * ndcXToWorld * 0.72;
        spin.position.y -= centerY * ndcYToWorld * 0.72;
    }
}

function renderRotation() {
    const radians = THREE.MathUtils.degToRad(angle);
    spin.rotation.y = radians;
    spin.rotation.x = THREE.MathUtils.degToRad(clamp(tilt, -10, 10));
    fitLaptopToStage();
    const frontAmount = Math.min(normalize(angle), 360 - normalize(angle));
    bag.classList.toggle('turned', frontAmount > 48 && normalize(angle) > 48 && normalize(angle) < 312);
}

const hotspotProjection = new THREE.Vector3();
const hotspotWorld = new THREE.Vector3();
const hotspotNormal = new THREE.Vector3();
const hotspotCameraDirection = new THREE.Vector3();
function updateHotspotPositions() {
    const anchors = laptopModel?.userData.decalAnchors;
    if (!anchors) return;
    Object.entries(anchors).forEach(([name, anchor]) => {
        const button = hotspotButtons[name];
        if (!button) return;
        anchor.getWorldPosition(hotspotWorld);
        hotspotProjection.copy(hotspotWorld).project(camera);
        anchor.getWorldDirection(hotspotNormal);
        hotspotCameraDirection.copy(camera.position).sub(hotspotWorld).normalize();
        const facing = hotspotNormal.dot(hotspotCameraDirection);
        const visible = anchor.material?.side === THREE.DoubleSide ? Math.abs(facing) > 0.04 : facing > 0.04;
        button.style.left = `${(hotspotProjection.x * 0.5 + 0.5) * 100}%`;
        button.style.top = `${(-hotspotProjection.y * 0.5 + 0.5) * 100}%`;
        button.style.visibility = visible ? 'visible' : 'hidden';
        button.style.pointerEvents = visible ? 'auto' : 'none';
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

    if (dt > 0) {
        const angularSpeed = Math.abs(angle - lastAudioAngle) / dt;
        updateRotationSound(angularSpeed);
        lastAudioAngle = angle;
    }
    if (screenDisplay && (now - screenDisplay.startedAt) / 1000 > 7.2) playBootChime();
    if (screenDisplay) screenDisplay.update(now);
    render();
    requestAnimationFrame(animate);
}

new ResizeObserver(() => {
    resizeRenderer();
    renderRotation();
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
    playPanelSound();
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
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    zoomButton.setAttribute('aria-label', 'Zoom in');
    closePanels();
    renderRotation();
}

bag.addEventListener('pointerdown', (event) => {
    ensureAudio();
    playTone(250, 0.035, 'triangle', 0.009);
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
    button.addEventListener('click', () => {
        playUiClick();
        closePanels();
    });
});

backToBag.addEventListener('click', () => {
    playUiClick();
    closePanels();
});

document.querySelector('.stage-controls').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    ensureAudio();

    const action = button.dataset.action;
    if (action === 'kit') openPanel('kit');
    if (action === 'social') openPanel('social');
    if (action === 'back') {
        playUiClick();
        closePanels();
        rotationVelocity = 0;
        targetAngle = 198;
    }
    if (action === 'zoom') {
        closePanels();
        zoomed = !zoomed;
        stage.classList.toggle('zoomed', zoomed);
        button.setAttribute('aria-label', zoomed ? 'Zoom out' : 'Zoom in');
        playTone(zoomed ? 620 : 430, 0.07, 'triangle', 0.014);
        playTone(zoomed ? 930 : 610, 0.05, 'sine', 0.008, 0.035);
        camera.zoom = zoomed ? 1.32 : 1;
        camera.updateProjectionMatrix();
        renderRotation();
        render();
    }
    if (action === 'reset') {
        playUiClick();
        resetView();
    }
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closePanels();
        return;
    }
    if (event.key === 'ArrowLeft') {
        playTone(360, 0.04, 'triangle', 0.009);
        rotationVelocity = 0;
        targetAngle = (targetAngle ?? angle) - 24;
    }
    if (event.key === 'ArrowRight') {
        playTone(430, 0.04, 'triangle', 0.009);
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
