import { removeBackground } from "https://esm.sh/@imgly/background-removal@1.7.0";

const fileInput = document.querySelector("#fileInput");
const uploadButton = document.querySelector("#uploadButton");
const previewArea = document.querySelector("#previewArea");
const previewImage = document.querySelector("#previewImage");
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
  const url = showingOriginal ? sourceUrl : resultUrl || sourceUrl;
  previewImage.src = url;
  previewImage.hidden = !url;
  emptyState.hidden = Boolean(url);
  compareButton.textContent = showingOriginal ? "Show result" : "Show original";
}

function resetEditor() {
  revoke(sourceUrl);
  revoke(resultUrl);
  sourceFile = sourceUrl = resultUrl = resultBlob = null;
  showingOriginal = false;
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
  if (!resultBlob) return;
  const link = document.createElement("a");
  const baseName = (sourceFile?.name || "image").replace(/\.[^.]+$/, "");
  link.href = resultUrl;
  link.download = baseName + "-no-background.png";
  document.body.appendChild(link);
  link.click();
  link.remove();
});

document.querySelectorAll(".swatch").forEach((button) => {
  button.addEventListener("click", () => setPreviewBackground(button.dataset.bg));
});
customColor.addEventListener("input", (event) => {
  document.querySelectorAll(".swatch").forEach((button) => button.classList.remove("active"));
  previewArea.classList.remove("checker");
  previewArea.style.backgroundColor = event.target.value;
});

setPreviewBackground("checker");
