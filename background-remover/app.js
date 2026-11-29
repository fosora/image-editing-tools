import { removeBackground } from "https://esm.sh/@imgly/background-removal@1.7.0";

const fileInput = document.querySelector("#fileInput");
const uploadButton = document.querySelector("#uploadButton");
const previewArea = document.querySelector("#previewArea");
const previewImage = document.querySelector("#previewImage");
const editCanvas = document.querySelector("#editCanvas");
const brushToolbar = document.querySelector("#brushToolbar");
const brushSize = document.querySelector("#brushSize");
const brushSizeValue = document.querySelector("#brushSizeValue");
const removeBrush = document.querySelector("#removeBrush");
const restoreBrush = document.querySelector("#restoreBrush");
const undoBrush = document.querySelector("#undoBrush");
const redoBrush = document.querySelector("#redoBrush");
const emptyState = document.querySelector("#emptyState");
const processing = document.querySelector("#processing");
const processingMessage = document.querySelector("#processingMessage");
const fileInfo = document.querySelector("#fileInfo");
const imageState = document.querySelector("#imageState");
const statusText = document.querySelector("#statusText");
const downloadButton = document.querySelector("#downloadButton");
const compareButton = document.querySelector("#compareButton");
const resetButton = document.querySelector("#resetButton");
const customColor = document.querySelector("#customColor");

let sourceFile = null;
let sourceUrl = null;
let resultUrl = null;
let resultBlob = null;
let showingOriginal = false;
let busy = false;
let sourceImage = null;
let editContext = editCanvas.getContext("2d", { willReadFrequently: true });
let brushMode = "remove";
let isPainting = false;
let lastPoint = null;
let strokeSnapshot = null;
let undoStack = [];
let redoStack = [];
const historyLimit = 20;

function setStatus(message) {
  statusText.textContent = message;
}

function revoke(url) {
  if (url) URL.revokeObjectURL(url);
}

function setPreviewBackground(value) {
  previewArea.classList.remove("checker");
  previewArea.style.backgroundColor = value === "checker" ? "" : value;
  if (value === "checker") previewArea.classList.add("checker");
  document.querySelectorAll(".swatch").forEach((button) => {
    button.classList.toggle("active", button.dataset.bg === value);
  });
}

function showImage() {
  const hasResult = Boolean(resultUrl);
  const showCanvas = hasResult && !showingOriginal;
  previewImage.hidden = showCanvas || !sourceUrl;
  editCanvas.hidden = !showCanvas;
  if (showingOriginal && sourceUrl) previewImage.src = sourceUrl;
  else if (!hasResult && sourceUrl) previewImage.src = sourceUrl;
  emptyState.hidden = Boolean(sourceUrl);
  brushToolbar.hidden = !hasResult || showingOriginal;
  compareButton.textContent = showingOriginal ? "Show result" : "Show original";
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function updateHistoryButtons() {
  undoBrush.disabled = undoStack.length === 0;
  redoBrush.disabled = redoStack.length === 0;
}

function saveHistory() {
  if (!editCanvas.width || !editCanvas.height) return;
  undoStack.push(editContext.getImageData(0, 0, editCanvas.width, editCanvas.height));
  if (undoStack.length > historyLimit) undoStack.shift();
  redoStack = [];
  updateHistoryButtons();
}

function restoreSnapshot(snapshot) {
  if (!snapshot) return;
  editContext.putImageData(snapshot, 0, 0);
}

function canvasPoint(event) {
  const rect = editCanvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * editCanvas.width / rect.width,
    y: (event.clientY - rect.top) * editCanvas.height / rect.height
  };
}

function paintSegment(from, to) {
  const width = Number(brushSize.value) * editCanvas.width / editCanvas.getBoundingClientRect().width;
  editContext.save();
  editContext.lineCap = "round";
  editContext.lineJoin = "round";
  editContext.lineWidth = width;
  editContext.beginPath();
  editContext.moveTo(from.x, from.y);
  editContext.lineTo(to.x, to.y);
  if (brushMode === "remove") {
    editContext.globalCompositeOperation = "destination-out";
    editContext.strokeStyle = "rgba(0,0,0,1)";
    editContext.stroke();
  } else if (sourceImage) {
    editContext.globalCompositeOperation = "source-over";
    editContext.beginPath();
    editContext.moveTo(from.x, from.y);
    editContext.lineTo(to.x, to.y);
    editContext.lineWidth = width;
    editContext.lineCap = "round";
    editContext.lineJoin = "round";
    editContext.clip();
    editContext.drawImage(sourceImage, 0, 0, editCanvas.width, editCanvas.height);
  }
  editContext.restore();
}

function setBrushMode(mode) {
  brushMode = mode;
  removeBrush.classList.toggle("active", mode === "remove");
  restoreBrush.classList.toggle("active", mode === "restore");
}

function resetEditor() {
  revoke(sourceUrl);
  revoke(resultUrl);
  sourceFile = sourceUrl = resultUrl = resultBlob = null;
  showingOriginal = false;
  sourceImage = null;
  editCanvas.width = 0;
  editCanvas.height = 0;
  editCanvas.hidden = true;
  brushToolbar.hidden = true;
  undoStack = [];
  redoStack = [];
  updateHistoryButtons();
  previewImage.removeAttribute("src");
  previewImage.hidden = true;
  emptyState.hidden = false;
  processing.hidden = true;
  fileInfo.hidden = true;
  fileInfo.textContent = "";
  imageState.textContent = "No image selected";
  downloadButton.disabled = true;
  compareButton.disabled = true;
  resetButton.disabled = true;
  setStatus("Ready when you are");
  fileInput.value = "";
}

async function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) {
    setStatus("Please choose a valid image file.");
    return;
  }
  if (busy) return;
  resetEditor();
  sourceFile = file;
  sourceUrl = URL.createObjectURL(file);
  previewImage.src = sourceUrl;
  previewImage.hidden = false;
  emptyState.hidden = true;
  fileInfo.hidden = false;
  fileInfo.textContent = file.name + " · " + (file.size / 1024 / 1024).toFixed(2) + " MB";
  imageState.textContent = "Image ready";
  resetButton.disabled = false;
  setStatus("Image loaded. Ready to remove the background.");
  await processImage();
}

async function processImage() {
  if (!sourceFile || busy) return;
  busy = true;
  processing.hidden = false;
  processingMessage.textContent = "Loading the AI model and preparing the image. The first run may take a little longer.";
  imageState.textContent = "Processing";
  downloadButton.disabled = true;
  compareButton.disabled = true;
  setStatus("Removing background…");

  try {
    const blob = await removeBackground(sourceFile, {
      model: "medium",
      output: { format: "image/png", quality: 1 }
    });
    resultBlob = blob;
    resultUrl = URL.createObjectURL(blob);
    sourceImage = await loadImage(sourceUrl);
    const resultImage = await loadImage(resultUrl);
    editCanvas.width = resultImage.naturalWidth;
    editCanvas.height = resultImage.naturalHeight;
    editContext = editCanvas.getContext("2d", { willReadFrequently: true });
    editContext.clearRect(0, 0, editCanvas.width, editCanvas.height);
    editContext.drawImage(resultImage, 0, 0);
    undoStack = [];
    redoStack = [];
    updateHistoryButtons();
    showingOriginal = false;
    showImage();
    downloadButton.disabled = false;
    compareButton.disabled = false;
    imageState.textContent = "Background removed";
    setStatus("Done. Your transparent PNG is ready to download.");
  } catch (error) {
    console.error("Background removal failed:", error);
    imageState.textContent = "Could not process image";
    setStatus("Could not remove the background. Try another image or reload the page.");
    processingMessage.textContent = "The AI model could not process this image. Check your connection and try again.";
  } finally {
    processing.hidden = true;
    busy = false;
  }
}

uploadButton.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (event) => loadFile(event.target.files?.[0]));

["dragenter", "dragover"].forEach((name) => {
  uploadButton.addEventListener(name, (event) => {
    event.preventDefault();
    uploadButton.classList.add("dragover");
  });
});
["dragleave", "drop"].forEach((name) => {
  uploadButton.addEventListener(name, (event) => {
    event.preventDefault();
    uploadButton.classList.remove("dragover");
  });
});
uploadButton.addEventListener("drop", (event) => loadFile(event.dataTransfer.files?.[0]));
previewArea.addEventListener("dragover", (event) => event.preventDefault());
previewArea.addEventListener("drop", (event) => {
  event.preventDefault();
  loadFile(event.dataTransfer.files?.[0]);
});

compareButton.addEventListener("click", () => {
  if (!resultUrl || busy) return;
  showingOriginal = !showingOriginal;
  showImage();
});
resetButton.addEventListener("click", resetEditor);

downloadButton.addEventListener("click", () => {
  if (!resultBlob || !editCanvas.width) return;
  editCanvas.toBlob((blob) => {
    if (!blob) return;
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const baseName = (sourceFile?.name || "image").replace(/\\.[^.]+$/, "");
    link.href = downloadUrl;
    link.download = baseName + "-no-background.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }, "image/png");
});

document.querySelectorAll(".swatch").forEach((button) => {
  button.addEventListener("click", () => setPreviewBackground(button.dataset.bg));
});
customColor.addEventListener("input", (event) => {
  document.querySelectorAll(".swatch").forEach((button) => button.classList.remove("active"));
  previewArea.classList.remove("checker");
  previewArea.style.backgroundColor = event.target.value;
});

brushSize.addEventListener("input", () => {
  brushSizeValue.value = brushSize.value + " px";
  brushSizeValue.textContent = brushSize.value + " px";
});
removeBrush.addEventListener("click", () => setBrushMode("remove"));
restoreBrush.addEventListener("click", () => setBrushMode("restore"));

editCanvas.addEventListener("pointerdown", (event) => {
  if (editCanvas.hidden || showingOriginal || busy) return;
  event.preventDefault();
  editCanvas.setPointerCapture(event.pointerId);
  isPainting = true;
  lastPoint = canvasPoint(event);
  strokeSnapshot = editContext.getImageData(0, 0, editCanvas.width, editCanvas.height);
  paintSegment(lastPoint, lastPoint);
});
editCanvas.addEventListener("pointermove", (event) => {
  if (!isPainting) return;
  event.preventDefault();
  const point = canvasPoint(event);
  paintSegment(lastPoint, point);
  lastPoint = point;
});
function finishStroke() {
  if (!isPainting) return;
  isPainting = false;
  lastPoint = null;
  if (strokeSnapshot) {
    undoStack.push(strokeSnapshot);
    if (undoStack.length > historyLimit) undoStack.shift();
    redoStack = [];
  }
  strokeSnapshot = null;
  updateHistoryButtons();
}
editCanvas.addEventListener("pointerup", finishStroke);
editCanvas.addEventListener("pointercancel", finishStroke);
editCanvas.addEventListener("lostpointercapture", finishStroke);

undoBrush.addEventListener("click", () => {
  if (!undoStack.length) return;
  redoStack.push(editContext.getImageData(0, 0, editCanvas.width, editCanvas.height));
  restoreSnapshot(undoStack.pop());
  updateHistoryButtons();
});
redoBrush.addEventListener("click", () => {
  if (!redoStack.length) return;
  undoStack.push(editContext.getImageData(0, 0, editCanvas.width, editCanvas.height));
  restoreSnapshot(redoStack.pop());
  updateHistoryButtons();
});

setPreviewBackground("checker");
