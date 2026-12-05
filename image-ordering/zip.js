(() => {
  const encoder = new TextEncoder();
  const CRC_TABLE = new Uint32Array(256);

  for (let i = 0; i < 256; i++) {
    let value = i;
    for (let bit = 0; bit < 8; bit++) {
      value = (value & 1) ? (0xEDB88320 ^ (value >>> 1)) : (value >>> 1);
    }
    CRC_TABLE[i] = value >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function createHeader(size) {
    return new Uint8Array(size);
  }

  function write16(view, offset, value) {
    view.setUint16(offset, value, true);
  }

  function write32(view, offset, value) {
    view.setUint32(offset, value >>> 0, true);
  }

  function getDosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
      date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
    };
  }

  async function createZipBlob(files) {
    if (!Array.isArray(files) || files.length > 0xFFFF) {
      throw new Error('The ZIP archive supports up to 65,535 files.');
    }

    const localParts = [];
    const centralParts = [];
    const dateTime = getDosDateTime();
    let localOffset = 0;
    let centralSize = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      if (!nameBytes.length || nameBytes.length > 0xFFFF) {
        throw new Error('Invalid ZIP entry name.');
      }

      const data = file.data instanceof Blob
        ? new Uint8Array(await file.data.arrayBuffer())
        : new Uint8Array(file.data);
      const size = data.length;
      if (size > 0xFFFFFFFF || localOffset > 0xFFFFFFFF) {
        throw new Error('ZIP64 is not supported. An archive entry is too large.');
      }

      const checksum = crc32(data);
      const localHeader = createHeader(30 + nameBytes.length);
      const localView = new DataView(localHeader.buffer);
      write32(localView, 0, 0x04034B50);
      write16(localView, 4, 20);
      write16(localView, 6, 0x0800);
      write16(localView, 8, 0);
      write16(localView, 10, dateTime.time);
      write16(localView, 12, dateTime.date);
      write32(localView, 14, checksum);
      write32(localView, 18, size);
      write32(localView, 22, size);
      write16(localView, 26, nameBytes.length);
      write16(localView, 28, 0);
      localHeader.set(nameBytes, 30);
      localParts.push(localHeader, data);

      const centralHeader = createHeader(46 + nameBytes.length);
      const centralView = new DataView(centralHeader.buffer);
      write32(centralView, 0, 0x02014B50);
      write16(centralView, 4, 20);
      write16(centralView, 6, 20);
      write16(centralView, 8, 0x0800);
      write16(centralView, 10, 0);
      write16(centralView, 12, dateTime.time);
      write16(centralView, 14, dateTime.date);
      write32(centralView, 16, checksum);
      write32(centralView, 20, size);
      write32(centralView, 24, size);
      write16(centralView, 28, nameBytes.length);
      write16(centralView, 30, 0);
      write16(centralView, 32, 0);
      write16(centralView, 34, 0);
      write16(centralView, 36, 0);
      write32(centralView, 38, 0);
      write32(centralView, 42, localOffset);
      centralHeader.set(nameBytes, 46);
      centralParts.push(centralHeader);

      localOffset += localHeader.length + size;
      centralSize += centralHeader.length;
      if (localOffset > 0xFFFFFFFF || centralSize > 0xFFFFFFFF) {
        throw new Error('ZIP64 is not supported. The archive is too large.');
      }
    }

    const endRecord = createHeader(22);
    const endView = new DataView(endRecord.buffer);
    write32(endView, 0, 0x06054B50);
    write16(endView, 4, 0);
    write16(endView, 6, 0);
    write16(endView, 8, files.length);
    write16(endView, 10, files.length);
    write32(endView, 12, centralSize);
    write32(endView, 16, localOffset);
    write16(endView, 20, 0);

    return new Blob([...localParts, ...centralParts, endRecord], { type: 'application/zip' });
  }

  window.createZipBlob = createZipBlob;
})();
