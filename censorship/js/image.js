/* =========================================================
   MULTI-IMAGE LOADING, CLIPBOARD AND DRAG & DROP
========================================================= */
function updateImageList() {
    imageList.replaceChildren();
    imageCount.textContent = `${imageItems.length} ${imageItems.length === 1 ? "image" : "images"} loaded`;

    imageItems.forEach((item, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "image-item" + (index === activeImageIndex ? " active" : "");
        button.setAttribute("aria-pressed", String(index === activeImageIndex));

        const thumbnail = document.createElement("img");
        thumbnail.src = item.thumbnailUrl;
        thumbnail.alt = "";
        const details = document.createElement("span");
        details.className = "image-item-name";
        details.textContent = item.name;
        button.append(thumbnail, details);
        button.addEventListener("click", () => activateImage(index));
        imageList.appendChild(button);
    });
}

function activateImage(index) {
    if (index < 0 || index >= imageItems.length) return;

    activeImageIndex = index;
    const item = imageItems[index];
    image = item.image;
    originalCanvas = item.originalCanvas;
    originalCtx = originalCanvas.getContext("2d");
    maskCanvas = item.maskCanvas;
    maskCtx = maskCanvas.getContext("2d");

    canvas.width = item.width;
    canvas.height = item.height;
    canvas.style.display = "block";
    empty.style.display = "none";
    render();
    status.textContent = `${item.name} — ${item.width} × ${item.height}px (${index + 1} of ${imageItems.length})`;
    updateImageList();
    fitCanvas();
}

function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) {
        alert("Please select a valid image.");
        return;
    }

    const reader = new FileReader();
    reader.onload = event => {
        const img = new Image();
        img.onload = () => {
            const source = document.createElement("canvas");
            source.width = img.naturalWidth;
            source.height = img.naturalHeight;
            source.getContext("2d").drawImage(img, 0, 0);

            const mask = document.createElement("canvas");
            mask.width = img.naturalWidth;
            mask.height = img.naturalHeight;

            imageItems.push({
                name: file.name || `image-${imageItems.length + 1}`,
                image: img,
                thumbnailUrl: URL.createObjectURL(file),
                originalCanvas: source,
                maskCanvas: mask,
                width: img.naturalWidth,
                height: img.naturalHeight
            });
            activateImage(imageItems.length - 1);
        };
        img.onerror = () => alert(`Could not load ${file.name}.`);
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

function loadFiles(files) {
    Array.from(files || []).forEach(loadFile);
}

function handleClipboardImage(blob) {
    if (blob) loadFile(new File([blob], "pasted-image.png", { type: blob.type || "image/png" }));
}

openButton.addEventListener("click", () => fileInput.click());

fileInput.addEventListener("change", event => {
    loadFiles(event.target.files);
    fileInput.value = "";
});

pasteButton.addEventListener("click", async () => {
    try {
        const items = await navigator.clipboard.read();
        for (const item of items) {
            const type = item.types.find(value => value.startsWith("image/"));
            if (!type) continue;
            handleClipboardImage(await item.getType(type));
            return;
        }
        alert("There is no image in the clipboard.");
    } catch {
        alert("Use Ctrl + V to paste an image.");
    }
});

document.addEventListener("paste", event => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
        if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) loadFile(file);
        }
    }
});

workspace.addEventListener("dragover", event => {
    event.preventDefault();
    workspace.classList.add("dragging");
});
workspace.addEventListener("dragleave", () => workspace.classList.remove("dragging"));
workspace.addEventListener("drop", event => {
    event.preventDefault();
    workspace.classList.remove("dragging");
    loadFiles(Array.from(event.dataTransfer.files).filter(file => file.type.startsWith("image/")));
});