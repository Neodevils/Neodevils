const stage = document.querySelector('.bag-stage');
const bag = document.querySelector('#bagObject');
const frames = {
    front: bag.querySelector('.front'),
    side: bag.querySelector('.side'),
    back: bag.querySelector('.back'),
};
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

function rotationFrame(value) {
    const n = normalize(value);
    if (n < 45 || n >= 315) return { name: 'front', mirrored: false, center: n < 45 ? 0 : 360 };
    if (n < 135) return { name: 'side', mirrored: false, center: 90 };
    if (n < 225) return { name: 'back', mirrored: false, center: 180 };
    return { name: 'side', mirrored: true, center: 270 };
}

function renderRotation() {
    const state = rotationFrame(angle);
    Object.entries(frames).forEach(([name, frame]) => {
        frame.classList.toggle('active', name === state.name);
        frame.classList.toggle('mirrored', name === state.name && state.mirrored);
    });

    const offset = clamp((angle - state.center) * 0.16, -7, 7);
    bag.style.setProperty('--ry', `${offset}deg`);
    bag.style.setProperty('--rx', `${clamp(tilt, -8, 8)}deg`);
    bag.classList.toggle('turned', state.name !== 'front');
}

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
    if (event.target.closest('button')) return;
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    startAngle = angle;
    startTilt = tilt;
    bag.setPointerCapture(event.pointerId);
    stage.classList.add('dragging');
});

bag.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    angle = startAngle + dx * 0.48;
    tilt = clamp(startTilt + dy * 0.035, -8, 8);
    renderRotation();
});

function endDrag(event) {
    if (!dragging) return;
    dragging = false;
    stage.classList.remove('dragging');
    if (bag.hasPointerCapture(event.pointerId)) bag.releasePointerCapture(event.pointerId);
}

bag.addEventListener('pointerup', endDrag);
bag.addEventListener('pointercancel', endDrag);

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
        angle = 180;
        renderRotation();
    }
    if (action === 'zoom') {
        closePanels();
        zoomed = !zoomed;
        stage.classList.toggle('zoomed', zoomed);
        button.setAttribute('aria-label', zoomed ? 'Zoom out' : 'Zoom in');
    }
    if (action === 'reset') resetView();
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        closePanels();
        return;
    }
    if (event.key === 'ArrowLeft') {
        angle -= 45;
        renderRotation();
    }
    if (event.key === 'ArrowRight') {
        angle += 45;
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

renderRotation();
