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
