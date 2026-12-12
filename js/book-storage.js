// The imported book is stored separately from lightweight checkpoints.
export function localMedia(key, value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('kim-story-media', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('files', value === undefined ? 'readonly' : 'readwrite'),
        s = tx.objectStore('files');
      const op = value === undefined ? s.get(key) : value === null ? s.delete(key) : s.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
