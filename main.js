// CSE 478 project: The True Size of a Pokémon


// ---------- 1. Resize chart frames to fit their content ----------

document.querySelectorAll(".auto-frame").forEach(frame => {

    frame.addEventListener("load", () => {

        const doc = frame.contentDocument;
        if (!doc) return;

        function resizeFrame() {
            const height = Math.max(
                doc.body.scrollHeight,
                doc.documentElement.scrollHeight
            );

            if (Math.abs(frame.offsetHeight - height) > 2) {
                frame.style.height = height + "px";
            }
        }

        // resize when the content changes
        const observer = new ResizeObserver(resizeFrame);
        observer.observe(doc.body);
        observer.observe(doc.documentElement);

        // resize after the page loads
        resizeFrame();

        // resize when images finish loading
        doc.querySelectorAll("img").forEach(img => {
            img.addEventListener("load", resizeFrame);
        });
    });
});


// ---------- 2. Chapter 1 scroll story ----------
// Each step on the left tells the scatterplot what to highlight.
// items: Pokémon to highlight and label (dx/dy move a label by hand when two would overlap).
// opts.humanLine: dashed line at 1.7 m. opts.heightBelow: fade every Pokémon at or above that height.

const scatterSteps = {
    intro: { items: [], opts: {} },
    smaller: { items: [{ name: "Pikachu" }], opts: { humanLine: true, heightBelow: 1.7 } },
    air: {
        items: [
            { name: "Haunter", dy: -24 },
            { name: "Gastly", dy: 18 },
            { name: "Onix" },
            { name: "Wailord" }
        ],
        opts: {}
    },
    lead: { items: [{ name: "Cosmoem", dy: -30 }], opts: {} },
    same: { items: [{ name: "Eternatus" }, { name: "Mudsdale" }], opts: {} },
    explore: { items: [], opts: {} }
};

const scatterFrame = document.querySelector(".scatterplot-frame");
const steps = document.querySelectorAll(".step");
let currentStep = "intro";

function applyStep(key) {
    currentStep = key;
    const api = scatterFrame && scatterFrame.contentWindow && scatterFrame.contentWindow.scatter;
    const step = scatterSteps[key];
    if (api && step) api.focus(step.items, step.opts);
}

if (scatterFrame) {
    scatterFrame.addEventListener("load", () => applyStep(currentStep));
    // in case the frame finished loading before this script ran
    if (scatterFrame.contentDocument && scatterFrame.contentDocument.readyState === "complete") {
        applyStep(currentStep);
    }
}

// A step becomes active when it crosses the middle of the screen
const stepObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        steps.forEach(s => s.classList.toggle("active", s === entry.target));
        applyStep(entry.target.dataset.step);
    });
}, { rootMargin: "-50% 0px -50% 0px" });

steps.forEach(step => stepObserver.observe(step));


// ---------- 3. Shared theme for every chart ----------
// Each chart is its own page inside an iframe. Instead of editing every chart's CSS,
// we add theme.css to each one here, so the charts match the page (fonts and colors).
// Opened on their own, the chart pages keep their original look.

const themeURL = new URL("theme.css", document.baseURI).href;

function addTheme(frame) {
    const doc = frame.contentDocument;
    if (!doc || !doc.head || doc.getElementById("story-theme")) return;
    const link = doc.createElement("link");
    link.id = "story-theme";
    link.rel = "stylesheet";
    link.href = themeURL;
    doc.head.appendChild(link);
}

document.querySelectorAll("iframe").forEach(frame => {
    frame.addEventListener("load", () => addTheme(frame));
    if (frame.contentDocument && frame.contentDocument.readyState === "complete") addTheme(frame);
});


// ---------- 4. Reading progress bar and chapter menu ----------

const progressBar = document.querySelector(".progress-bar");
const hero = document.querySelector(".hero");

function onScroll() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const share = scrollable > 0 ? window.scrollY / scrollable : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${share})`;
    // the chapter menu slides in once the title section is mostly scrolled past
    if (hero) document.body.classList.toggle("scrolled", window.scrollY > hero.offsetHeight - 80);
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
onScroll();

// Highlight the menu link of the chapter in the middle of the screen
const navLinks = document.querySelectorAll(".topnav-links a");
const chapterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + id));
    });
}, { rootMargin: "-45% 0px -50% 0px" });

document.querySelectorAll(".chapter[id]").forEach(section => chapterObserver.observe(section));
