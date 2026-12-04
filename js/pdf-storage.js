/* ==========================================================================
   MCME Medical Courses - Almacén Binario Local de Alta Capacidad (IndexedDB)
   Archivo: js/pdf-storage.js
   Versión: v1.1.1
   Propósito: Guardar archivos PDF y Word completos con todas sus imágenes
              internas sin chocar con el límite de 5 MB de localStorage.
              En Fase 2 (Backend) se conectará directo a S3 / Cloud Storage.
   ========================================================================== */

(function initMcmeBinaryStorage() {
    const DB_NAME = "mcme_binary_library_db_v1";
    const STORE_NAME = "book_binaries";
    const DB_VERSION = 1;

    function openDatabase() {
        return new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                return reject(new Error("IndexedDB no disponible en este navegador."));
            }
            const req = window.indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: "bookId" });
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async function saveBookBinary(bookId, arrayBuffer, mimeType, fileName) {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);
            store.put({
                bookId,
                buffer: arrayBuffer,
                mimeType: mimeType || "application/pdf",
                fileName: fileName || "documento.pdf",
                savedAt: new Date().toISOString()
            });
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => reject(tx.error);
        });
    }

    async function getBookBinary(bookId) {
        try {
            const db = await openDatabase();
            return await new Promise((resolve) => {
                const tx = db.transaction(STORE_NAME, "readonly");
                const store = tx.objectStore(STORE_NAME);
                const req = store.get(bookId);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            });
        } catch (err) {
            return null;
        }
    }

    window.MCME_PDF_STORAGE = {
        saveBookBinary,
        getBookBinary
    };
})();