// CSE 478 project: The True Size of a Pokémon


// resize visualization frames to fit their content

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
