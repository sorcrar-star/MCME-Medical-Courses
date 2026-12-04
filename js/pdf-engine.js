/* ==========================================================================
   MCME Medical Courses - Motor Nativo PDF (Imágenes Reales + TextLayer) y Word
   Archivo: js/pdf-engine.js
   Versión: v1.1.1
   Propósito:
   1) Importar archivos PDF conservando el 100% de sus imágenes, gráficas,
      tablas y maquetación original mediante PDF.js Canvas + TextLayer encima.
   2) Almacenar el binario en IndexedDB (js/pdf-storage.js) sin saturar localStorage.
   3) Permitir seleccionar texto directamente sobre la hoja real del PDF para
      subrayar, crear notas y citar en el Foro sin descargar el archivo.
   ========================================================================== */

(function initMcmeDocumentEngine() {
    const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    const PDFJS_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const MAMMOTH_CDN = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js";

    const loadedPdfDocsCache = new Map();

    function loadExternalScriptOnce(src, globalCheckName) {
        return new Promise((resolve, reject) => {
            if (window[globalCheckName]) {
                return resolve(window[globalCheckName]);
            }
            const existing = document.querySelector(`script[data-mcme-lib="${globalCheckName}"]`);
            if (existing) {
                existing.addEventListener("load", () => resolve(window[globalCheckName]));
                existing.addEventListener("error", () => reject(new Error(`No se pudo cargar ${globalCheckName}`)));
                return;
            }
            const script = document.createElement("script");
            script.src = src;
            script.async = true;
            script.setAttribute("data-mcme-lib", globalCheckName);
            script.onload = () => resolve(window[globalCheckName]);
            script.onerror = () => reject(new Error(`Error de red cargando ${globalCheckName}.`));
            document.head.appendChild(script);
        });
    }

    async function ensurePdfJsReady() {
        const pdfjsLib = await loadExternalScriptOnce(PDFJS_CDN, "pdfjsLib");
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
        return pdfjsLib;
    }

    function readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
            reader.readAsArrayBuffer(file);
        });
    }

    function reconstructSearchableText(items) {
        if (!Array.isArray(items) || items.length === 0) return "";
        return items.map((i) => i.str || "").join(" ").replace(/\s+/g, " ").trim();
    }

    /**
     * Procesa un archivo PDF real:
     * - Genera miniatura real de la portada (con sus imágenes).
     * - Indexa el texto de cada página para el buscador de Librería.
     * - Devuelve el ArrayBuffer intacto para guardarlo en IndexedDB y renderizar
     *   cada página con sus imágenes reales en el visor unificado.
     */
    async function parsePdfFile(file, onProgress) {
        const pdfjsLib = await ensurePdfJsReady();
        const originalBuffer = await readFileAsArrayBuffer(file);

        // Clonamos el buffer porque PDF.js transfiere el ArrayBuffer al WebWorker
        const workerBufferCopy = originalBuffer.slice(0);
        const pdfDoc = await pdfjsLib.getDocument({ data: workerBufferCopy }).promise;

        const totalPages = pdfDoc.numPages;
        const pagesMeta = [];
        let coverThumbDataUrl = "";

        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
            if (typeof onProgress === "function") {
                onProgress({
                    current: pageNum,
                    total: totalPages,
                    percent: Math.round((pageNum / totalPages) * 100),
                    label: `Indexando página ${pageNum} de ${totalPages} (conservando imágenes originales)...`
                });
            }

            const page = await pdfDoc.getPage(pageNum);
            const textContent = await page.getTextContent();
            const plainText = reconstructSearchableText(textContent.items);

            // Miniatura visual real de la Página 1 para la tarjeta de la estantería
            if (pageNum === 1) {
                try {
                    const baseVp = page.getViewport({ scale: 1 });
                    const thumbScale = Math.min(0.6, 320 / baseVp.width);
                    const vp = page.getViewport({ scale: thumbScale });
                    const canvas = document.createElement("canvas");
                    canvas.width = Math.floor(vp.width);
                    canvas.height = Math.floor(vp.height);
                    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
                    coverThumbDataUrl = canvas.toDataURL("image/jpeg", 0.72);
                } catch (e) {
                    coverThumbDataUrl = "";
                }
            }

            pagesMeta.push({
                pageNumber: pageNum,
                heading: `Página ${pageNum}`,
                nativePdfPage: true,
                blocks: plainText ? [{ type: "p", text: plainText }] : []
            });
        }

        return {
            ok: true,
            format: "PDF",
            hasNativeBinary: true,
            binaryBuffer: originalBuffer,
            mimeType: "application/pdf",
            coverThumbDataUrl,
            totalOriginalPages: totalPages,
            pages: pagesMeta,
            fileName: file.name
        };
    }

    /**
     * Renderiza una página real de un PDF almacenado en IndexedDB directamente en el visor:
     * 1) Dibuja el PDF exacto con TODAS sus imágenes, esquemas, colores y fuentes en <canvas>.
     * 2) Superpone la capa oficial TextLayer alineada milimétricamente para seleccionar texto.
     * 3) Pinta los subrayados guardados del usuario y las citas del Foro sobre la capa de texto.
     */
    async function renderNativePdfPage(options) {
        const { bookId, pageNumber, containerEl, zoomFactor, highlights, forumQuote, forumAuthor } = options;
        const storage = window.MCME_PDF_STORAGE;
        if (!storage || !containerEl) return { ok: false };

        const pdfjsLib = await ensurePdfJsReady();

        let pdfDoc = loadedPdfDocsCache.get(bookId);
        if (!pdfDoc) {
            const record = await storage.getBookBinary(bookId);
            if (!record || !record.buffer) {
                return { ok: false, reason: "NO_BINARY" };
            }
            const bufferCopy = record.buffer.slice(0);
            pdfDoc = await pdfjsLib.getDocument({ data: bufferCopy }).promise;
            loadedPdfDocsCache.set(bookId, pdfDoc);
        }

        const safePage = Math.min(Math.max(1, Number(pageNumber) || 1), pdfDoc.numPages);
        const page = await pdfDoc.getPage(safePage);

        // Escala adaptable al ancho disponible del visor multiplicada por el zoom del usuario
        const hostWidth = Math.max(300, (containerEl.clientWidth || 720) - 36);
        const unscaledVp = page.getViewport({ scale: 1 });
        const fitScale = hostWidth / unscaledVp.width;
        const finalScale = fitScale * (Number(zoomFactor) || 1);
        const viewport = page.getViewport({ scale: finalScale });

        // Nitidez Retina / HiDPI para pantallas Apple, iPad y móviles
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

        containerEl.innerHTML = `
            <div class="native-pdf-sheet" style="width:${Math.floor(viewport.width)}px; height:${Math.floor(viewport.height)}px;">
                <canvas class="native-pdf-canvas"></canvas>
                <div class="native-pdf-textlayer"></div>
            </div>
        `;

        const sheetEl = containerEl.querySelector(".native-pdf-sheet");
        const canvas = containerEl.querySelector(".native-pdf-canvas");
        const textLayerDiv = containerEl.querySelector(".native-pdf-textlayer");

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

        await page.render({
            canvasContext: ctx,
            transform,
            viewport
        }).promise;

        // Capa de texto seleccionable oficial de PDF.js sincronizada con --scale-factor
        textLayerDiv.style.setProperty("--scale-factor", String(viewport.scale));
        const textContent = await page.getTextContent();

        if (typeof pdfjsLib.renderTextLayer === "function") {
            await pdfjsLib.renderTextLayer({
                textContentSource: textContent,
                container: textLayerDiv,
                viewport,
                textDivs: []
            }).promise;
        }

        // Resalta en la capa de texto los subrayados guardados y citas del Foro
        applyHighlightsOnNativeLayer(textLayerDiv, highlights || [], forumQuote, forumAuthor, sheetEl);

        return { ok: true, totalPages: pdfDoc.numPages };
    }

    function applyHighlightsOnNativeLayer(textLayerDiv, highlights, forumQuote, forumAuthor, sheetEl) {
        const spans = Array.from(textLayerDiv.querySelectorAll("span"));
        if (spans.length === 0) return;

        const cleanTargets = highlights
            .map((h) => String(h.text || "").trim().toLowerCase())
            .filter(Boolean);
        const fQuoteLower = String(forumQuote || "").trim().toLowerCase();

        let forumBadgePlaced = false;

        spans.forEach((sp) => {
            const spText = (sp.textContent || "").trim().toLowerCase();
            if (!spText || spText.length < 2) return;

            const matchesUserHl = cleanTargets.some(
                (target) =>
                    (spText.length >= 3 && target.includes(spText)) ||
                    spText.includes(target)
            );

            if (matchesUserHl) {
                sp.classList.add("pdf-span-highlighted");
            }

            if (
                fQuoteLower &&
                ((spText.length >= 3 && fQuoteLower.includes(spText)) || spText.includes(fQuoteLower))
            ) {
                sp.classList.add("pdf-span-forum-quote");
                if (!forumBadgePlaced && forumAuthor && sheetEl) {
                    forumBadgePlaced = true;
                    const badge = document.createElement("div");
                    badge.className = "pdf-floating-author-tag";
                    badge.textContent = `💬 Citado en Foro por ${forumAuthor}`;
                    sheetEl.appendChild(badge);
                }
            }
        });
    }

    /**
     * Extrae párrafos e imágenes reales embebidas de documentos Word (.docx).
     */
    async function parseDocxFile(file, onProgress) {
        if (typeof onProgress === "function") {
            onProgress({ current: 1, total: 2, percent: 45, label: "Extrayendo texto e imágenes del Word (.docx)..." });
        }

        const mammoth = await loadExternalScriptOnce(MAMMOTH_CDN, "mammoth");
        const arrayBuffer = await readFileAsArrayBuffer(file);
        const result = await mammoth.convertToHtml({ arrayBuffer });

        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = result.value || "";

        const allBlocks = [];
        Array.from(tempDiv.querySelectorAll("p, h1, h2, h3, h4, li, img, a")).forEach((el) => {
            const tag = el.tagName.toLowerCase();
            if (tag === "img" && el.src) {
                allBlocks.push({ type: "image", src: el.src, caption: el.alt || "Figura del documento" });
                return;
            }
            if (tag === "a" && el.href) {
                allBlocks.push({ type: "link", label: el.textContent.trim() || el.href, href: el.href });
                return;
            }
            if (el.closest("li") && tag !== "li") return;
            const txt = (el.textContent || "").trim();
            if (txt) {
                allBlocks.push({ type: "p", text: txt });
            }
        });

        const pages = [];
        const perPage = 6;
        for (let i = 0; i < allBlocks.length; i += perPage) {
            pages.push({
                pageNumber: pages.length + 1,
                heading: `Página ${pages.length + 1}`,
                blocks: allBlocks.slice(i, i + perPage)
            });
        }

        if (pages.length === 0) {
            pages.push({
                pageNumber: 1,
                heading: "Página 1",
                blocks: [{ type: "p", text: "Documento Word cargado." }]
            });
        }

        if (typeof onProgress === "function") {
            onProgress({ current: 2, total: 2, percent: 100, label: "¡Documento Word e imágenes listos!" });
        }

        return {
            ok: true,
            format: "DOCX",
            hasNativeBinary: true,
            binaryBuffer: arrayBuffer,
            mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            coverThumbDataUrl: "",
            totalOriginalPages: pages.length,
            pages,
            fileName: file.name
        };
    }

    async function extractBookFromFile(file, onProgress) {
        if (!file) {
            return { ok: false, message: "Selecciona un archivo PDF o Word (.docx)." };
        }
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".pdf")) return parsePdfFile(file, onProgress);
        if (lower.endsWith(".docx")) return parseDocxFile(file, onProgress);
        return { ok: false, message: "Sube un archivo en formato .pdf o .docx." };
    }

    window.MCME_PDF_ENGINE = {
        extractBookFromFile,
        renderNativePdfPage
    };
})();