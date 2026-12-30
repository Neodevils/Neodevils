const projects = {
    dbr: {
        index: "01",
        type: "GAME SYSTEM",
        title: "Dungeon Blitz R",
        copy: "A fan revival rebuilt into a modern multiplayer HTML5 game with custom tooling, patches, live operations and a browser client.",
        link: "https://dungeonblitzr.theminesa.studio/web",
    },
    "neo-ui": {
        index: "02",
        type: "INTERFACE SYSTEM",
        title: "neo-ui",
        copy: "A production-measured React and TypeScript component registry: primitives, session blocks, timelines and a public showcase.",
        link: "https://neo-ui.theminesa.studio",
    },
    mini: {
        index: "03",
        type: "EDGE PLATFORM",
        title: "mini-interactions",
        copy: "Type-safe Discord interactions for serverless bots: command routing, signature verification, OAuth, components and REST helpers.",
        link: "https://mini-interactions.theminesa.studio",
    },
    kaeru: {
        index: "04",
        type: "COMMUNITY BOT",
        title: "Kaeru",
        copy: "Tickets, translation, slang normalization, AI summaries and key-point extraction packed into a focused Discord operations bot.",
        link: "https://kaeru.theminesa.studio",
    },
    wiki: {
        index: "05",
        type: "GAME ARCHIVE",
        title: "Dungeon Blitz R Wiki",
        copy: "A static, crawlable game wiki using extracted SWF artwork, prerendered interactive tables and a same-origin asset cache.",
        link: "https://wiki.dungeonblitzr.theminesa.studio",
    },
};

const cartridges = [...document.querySelectorAll(".cartridge")];
const screenContent = document.querySelector("#screen-content");
const screenKicker = document.querySelector("#screen-kicker");
const screenTitle = document.querySelector("#screen-title");
const screenCopy = document.querySelector("#screen-copy");
const screenLink = document.querySelector("#screen-link");
const playToggle = document.querySelector("#play-toggle");
const scene = document.querySelector("#scene");
const timer = document.querySelector("#page-timer");

let activeProject = "dbr";
let autoplay = true;
let autoplayId;
let startedAt = performance.now();

function setProject(key, userInitiated = false) {
    const project = projects[key];
    if (!project) return;

    activeProject = key;

    cartridges.forEach((cartridge) => {
        cartridge.classList.toggle("active", cartridge.dataset.project === key);
    });

    screenKicker.textContent = `${project.index} / ${project.type}`;
    screenTitle.textContent = project.title;
    screenCopy.textContent = project.copy;
    screenLink.href = project.link;
    screenLink.textContent = `open ${project.title.toLowerCase()} ↗`;

    screenContent.classList.remove("switching");
    void screenContent.offsetWidth;
    screenContent.classList.add("switching");

    if (userInitiated) restartAutoplay();
}

function cycleProject() {
    const keys = Object.keys(projects);
    const next = keys[(keys.indexOf(activeProject) + 1) % keys.length];
    setProject(next);
}

function restartAutoplay() {
    clearInterval(autoplayId);
    if (autoplay) autoplayId = setInterval(cycleProject, 4600);
}

cartridges.forEach((cartridge) => {
    cartridge.addEventListener("click", () => setProject(cartridge.dataset.project, true));
});

playToggle?.addEventListener("click", () => {
    autoplay = !autoplay;
    playToggle.setAttribute("aria-pressed", String(autoplay));
    restartAutoplay();
});

restartAutoplay();

if (scene && matchMedia("(pointer: fine)").matches) {
    const visual = scene.closest(".hero-visual");
    visual.addEventListener("pointermove", (event) => {
        const rect = visual.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        scene.style.setProperty("--ry", `${x * 7}deg`);
        scene.style.setProperty("--rx", `${y * -5}deg`);
    });

    visual.addEventListener("pointerleave", () => {
        scene.style.setProperty("--ry", "0deg");
        scene.style.setProperty("--rx", "0deg");
    });
}

function updateTimer() {
    if (!timer) return;
    const seconds = (performance.now() - startedAt) / 1000;
    timer.textContent = `you've been here for ${seconds.toFixed(2)} seconds`;
}

setInterval(updateTimer, 47);
updateTimer();

const revealTargets = document.querySelectorAll(
    ".section-heading, .work-card, .timeline article, .archive-list a, .contact-section"
);

revealTargets.forEach((target) => target.classList.add("reveal"));

const observer = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
            }
        });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px" }
);

revealTargets.forEach((target) => observer.observe(target));

window.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const keys = Object.keys(projects);
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const next = keys[(keys.indexOf(activeProject) + direction + keys.length) % keys.length];
    setProject(next, true);
});
