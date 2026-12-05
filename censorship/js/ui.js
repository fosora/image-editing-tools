/* =========================================================
   UI CONTROLS, CLEAR AND BATCH EXPORT
========================================================= */
clearButton.addEventListener("click", () => {
    if (!image || !maskCtx) return;
    maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
    render();
});

function downloadCanvasAsPng(name) {
    return new Promise(resolve => {
        canvas.toBlob(blob => {
            if (!blob) {
                resolve();
                return;
            }
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = name;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            resolve();
        }, "image/png");
    });
}

downloadButton.addEventListener("click", async () => {
    if (!imageItems.length) {
        alert("Add at least one image first.");
        return;
    }

    downloadButton.disabled = true;
    downloadButton.textContent = "Preparing PNG files...";
    const previousIndex = activeImageIndex;

    for (let index = 0; index < imageItems.length; index++) {
        activateImage(index);
        render();
        const item = imageItems[index];
        const safeName = item.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9-_]/gi, "-");
        await downloadCanvasAsPng(`${safeName || "image"}-edited.png`);
    }

    if (previousIndex >= 0) activateImage(previousIndex);
    downloadButton.disabled = false;
    downloadButton.textContent = "Save all as PNG";
});