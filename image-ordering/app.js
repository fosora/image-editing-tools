(() => {
  const input = document.getElementById('fileInput');
  const addButton = document.getElementById('addButton');
  const dropzone = document.getElementById('dropzone');
  const list = document.getElementById('imageList');
  const empty = document.getElementById('emptyState');
  const count = document.getElementById('imageCount');
  const status = document.getElementById('status');
  const download = document.getElementById('downloadButton');
  const clear = document.getElementById('clearButton');
  const previewDialog = document.getElementById('previewDialog');
  const previewImage = document.getElementById('previewImage');
  const previewName = document.getElementById('previewName');
  const closePreview = document.getElementById('closePreview');
  let images = [];
  let draggedId = null;
  let nextId = 0;

  function update() {
    count.textContent = images.length;
    empty.hidden = images.length > 0;
    download.disabled = images.length === 0;
    clear.disabled = images.length === 0;
    status.textContent = images.length ? images.length + ' image(s) ready. Drag cards to reorder.' : 'Add images to get started.';
    list.replaceChildren();
    images.forEach((item, index) => {
      const card = document.createElement('li');
      card.className = 'image-item';
      card.draggable = true;
      card.dataset.id = item.id;
      card.addEventListener('dragstart', event => {
        draggedId = item.id;
        card.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(item.id));
      });
      card.addEventListener('dragend', () => {
        draggedId = null;
        list.querySelectorAll('.image-item').forEach(el => el.classList.remove('dragging','drag-over'));
      });
      card.addEventListener('dragover', event => {
        event.preventDefault();
        if (draggedId !== null && draggedId !== item.id) card.classList.add('drag-over');
      });
      card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
      card.addEventListener('drop', event => {
        event.preventDefault();
        card.classList.remove('drag-over');
        const fromId = draggedId ?? Number(event.dataTransfer.getData('text/plain'));
        const from = images.findIndex(x => x.id === fromId);
        const to = images.findIndex(x => x.id === item.id);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = images.splice(from, 1);
        images.splice(to, 0, moved);
        update();
      });

      const imageCard = document.createElement('div');
      imageCard.className = 'image-card';
      const thumb = document.createElement('div');
      thumb.className = 'thumb';
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.file.name;
      img.addEventListener('click', () => openPreview(item));
      img.title = 'Click to preview';
      thumb.append(img);
      const meta = document.createElement('div');
      meta.className = 'card-meta';
      const order = document.createElement('span');
      order.className = 'order';
      order.textContent = String(index + 1);
      const name = document.createElement('span');
      name.className = 'filename';
      name.title = item.file.name;
      name.textContent = item.file.name;
      const remove = document.createElement('button');
      remove.className = 'remove';
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Remove ' + item.file.name);
      remove.addEventListener('click', event => {
        event.stopPropagation();
        URL.revokeObjectURL(item.url);
        images = images.filter(x => x.id !== item.id);
        update();
      });
      meta.append(order, remove);
      const caption = document.createElement('div');
      caption.className = 'image-caption';
      caption.textContent = item.file.name;
      caption.title = item.file.name;
      imageCard.append(thumb);
      card.append(imageCard, meta, caption);
      list.append(card);
    });
  }

  function openPreview(item) {
    previewImage.src = item.url;
    previewImage.alt = item.file.name;
    previewName.textContent = item.file.name;
    previewDialog.showModal();
  }

  closePreview.addEventListener('click', () => previewDialog.close());
  previewDialog.addEventListener('click', event => {
    if (event.target === previewDialog) previewDialog.close();
  });

  function addFiles(fileList) {
    const files = Array.from(fileList).filter(file => file.type.startsWith('image/'));
    if (!files.length) {
      status.textContent = 'Please select valid image files.';
      return;
    }
    files.forEach(file => images.push({ id: ++nextId, file, url: URL.createObjectURL(file) }));
    update();
    status.textContent = files.length + ' image(s) added.';
  }

  addButton.addEventListener('click', () => input.click());
  dropzone.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    addFiles(input.files);
    input.value = '';
  });
  ['dragenter','dragover'].forEach(type => dropzone.addEventListener(type, event => {
    event.preventDefault();
    dropzone.classList.add('dragover');
  }));
  ['dragleave','drop'].forEach(type => dropzone.addEventListener(type, event => {
    event.preventDefault();
    dropzone.classList.remove('dragover');
  }));
  dropzone.addEventListener('drop', event => addFiles(event.dataTransfer.files));
  clear.addEventListener('click', () => {
    images.forEach(item => URL.revokeObjectURL(item.url));
    images = [];
    update();
  });

  async function toPng(file) {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not convert image')), 'image/png'));
  }

  download.addEventListener('click', async () => {
    if (!images.length || typeof window.createZipBlob !== 'function') {
      status.textContent = 'The ZIP generator is unavailable. Reload the page and try again.';
      return;
    }
    download.disabled = true;
    status.textContent = 'Preparing numbered PNG files…';
    try {
      const zipFiles = [];
      for (let i = 0; i < images.length; i++) {
        const png = await toPng(images[i].file);
        zipFiles.push({ name: (i + 1) + '.png', data: png });
        status.textContent = 'Preparing image ' + (i + 1) + ' of ' + images.length + '…';
      }
      const blob = await window.createZipBlob(zipFiles);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ordered-images.zip';
      link.click();
      URL.revokeObjectURL(url);
      status.textContent = images.length + ' numbered PNG file(s) downloaded in ordered-images.zip.';
    } catch (error) {
      console.error(error);
      status.textContent = 'An image could not be converted. Try another file.';
    } finally {
      download.disabled = images.length === 0;
    }
  });

  update();
})();