/* ==========================================================================
   MCME Medical Courses - Motor Automático de Extracción PDF y Word (.docx)
   Archivo: js/pdf-engine.js
   Versión: v1.1.0
   Propósito: Leer archivos .pdf y .docx reales seleccionados por el profesor
              directamente en el navegador (vía PDF.js y Mammoth bajo demanda),
              generar miniaturas visuales de páginas PDF cuando aplica y extraer
              párrafos paginados 100% compatibles con subrayado, notas y Foro,
              sin requerir que el docente escriba texto manualmente.
   ========================================================================== */

(function initMcmeDocumentEngine() {
    const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
    const PDFJS_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const MAMMOTH_CDN = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js";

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
            script.onerror = () => reject(new Error(`Error de red cargando motor ${globalCheckName}. Verifica tu conexión a internet.`));
            document.head.appendChild(script);
        });
    }

    function readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = () => reject(new Error("No se pudo leer el archivo desde el dispositivo."));
            reader.readAsArrayBuffer(file);
        });
    }

    function readFileAsOptionalDataURL(file) {
        return new Promise((resolve) => {
            // Solo guarda el binario original para descarga docente si pesa <= 2.1 MB (protege cuota localStorage en Fase 1)
            if (!file || file.size > 2.1 * 1024 * 1024) {
                return resolve("");
            }
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result || "");
            reader.onerror = () => resolve("");
            reader.readAsDataURL(file);
        });
    }

    /**
     * Agrupa los fragmentos de texto extraídos de una página PDF en párrafos legibles
     * respetando saltos de coordenada Y para que el subrayado funcione natural.
     */
    function reconstructParagraphsFromPdfItems(items) {
        if (!Array.isArray(items) || items.length === 0) return [];

        const lines = [];
        let currentLine = "";
        let lastY = null;

        items.forEach((item) => {
            const str = String(item.str || "");
            if (!str.trim() && !currentLine) return;

            const y = item.transform ? Math.round(item.transform[5]) : null;
            if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
                if (currentLine.trim()) lines.push(currentLine.trim());
                currentLine = str;
            } else {
                const needsSpace =
                    currentLine &&
                    !currentLine.endsWith(" ") &&
                    !currentLine.endsWith("-") &&
                    !str.startsWith(" ");
                currentLine += (needsSpace ? " " : "") + str;
            }
            if (y !== null) lastY = y;
        });

        if (currentLine.trim()) lines.push(currentLine.trim());

        // Une líneas continuas en párrafos clínicos cómodos de leer y subrayar
        const paragraphs = [];
        let buffer = "";

        lines.forEach((line) => {
            if (!buffer) {
                buffer = line;
            } else if (buffer.length < 240 && !/[.:;?!]$/.test(buffer)) {
                buffer += " " + line;
            } else {
                paragraphs.push(buffer);
                buffer = line;
            }
        });
        if (buffer) paragraphs.push(buffer);

        return paragraphs;
    }

    /**
     * Renderiza una instantánea ligera JPEG de la página PDF cuando el PDF es escaneado
     * o contiene esquemas/tablas visuales (limitado a las primeras 12 páginas en localStorage).
     */
    async function renderPageVisualSnapshot(pdfPage, maxWidth) {
        try {
            const baseViewport = pdfPage.getViewport({ scale: 1 });
            const scale = Math.min(1.15, (maxWidth || 680) / baseViewport.width);
            const viewport = pdfPage.getViewport({ scale });

            const canvas = document.createElement("canvas");
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            const ctx = canvas.getContext("2d");

            await pdfPage.render({ canvasContext: ctx, viewport }).promise;
            return canvas.toDataURL("image/jpeg", 0.62);
        } catch (err) {
            return "";
        }
    }

    /**
     * Extrae todas las páginas reales de un archivo PDF.
     */
    async function parsePdfFile(file, onProgress) {
        const pdfjsLib = await loadExternalScriptOnce(PDFJS_CDN, "pdfjsLib");
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;

        const arrayBuffer = await readFileAsArrayBuffer(file);
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdfDoc = await loadingTask.promise;

        const totalPages = pdfDoc.numPages;
        const extractedPages = [];

        // En Fase 1 sin servidor limitamos a 60 páginas por libro para cuidar la memoria del navegador
        const safePageLimit = Math.min(totalPages, 60);

        for (let pageNum = 1; pageNum <= safePageLimit; pageNum++) {
            if (typeof onProgress === "function") {
                onProgress({
                    current: pageNum,
                    total: safePageLimit,
                    percent: Math.round((pageNum / safePageLimit) * 100),
                    label: `Procesando página ${pageNum} de ${safePageLimit}...`
                });
            }

            const page = await pdfDoc.getPage(pageNum);
            const textContent = await page.getTextContent();
            const paragraphs = reconstructParagraphsFromPdfItems(textContent.items);

            const blocks = [];

            // Si la página casi no tiene texto (ej. diagrama anatómico o PDF escaneado) o es de las primeras 6 páginas,
            // guarda también captura visual de respaldo para no perder figuras médicas.
            if (paragraphs.length === 0 || pageNum <= 4) {
                const snap = await renderPageVisualSnapshot(page, 640);
                if (snap && paragraphs.length === 0) {
                    blocks.push({
                        type: "image",
                        src: snap,
                        caption: `Vista visual de la Página ${pageNum} (Documento PDF)`
                    });
                } else if (snap && pageNum === 1) {
                    blocks.push({
                        type: "image",
                        src: snap,
                        caption: `Portada / Vista original — Página 1`
                    });
                }
            }

            if (paragraphs.length > 0) {
                paragraphs.forEach((pText) => {
                    // Detecta URLs dentro del párrafo para añadir botón de hipervínculo clicable
                    blocks.push({ type: "p", text: pText });
                    const urlMatch = pText.match(/https?:\/\/[^\s)]+/);
                    if (urlMatch) {
                        blocks.push({
                            type: "link",
                            label: `Abrir enlace referenciado (${urlMatch[0].slice(0, 42)}...)`,
                            href: urlMatch[0]
                        });
                    }
                });
            } else {
                blocks.push({
                    type: "p",
                    text: `[Página ${pageNum} visual — Puedes crear notas libres sobre esta página o vincular casos clínicos en tus Apps].`
                });
            }

            extractedPages.push({
                pageNumber: pageNum,
                heading: `Página ${pageNum}`,
                blocks
            });
        }

        const fileDataUrl = await readFileAsOptionalDataURL(file);

        return {
            ok: true,
            format: "PDF",
            totalOriginalPages: totalPages,
            pages: extractedPages,
            fileDataUrl,
            fileName: file.name
        };
    }

    /**
     * Extrae párrafos, imágenes e hipervínculos de un documento Word (.docx).
     */
    async function parseDocxFile(file, onProgress) {
        if (typeof onProgress === "function") {
            onProgress({ current: 1, total: 2, percent: 45, label: "Leyendo documento Word (.docx)..." });
        }

        const mammoth = await loadExternalScriptOnce(MAMMOTH_CDN, "mammoth");
        const arrayBuffer = await readFileAsArrayBuffer(file);
        const result = await mammoth.convertToHtml({ arrayBuffer });

        const tempDiv = document.createElement("div");
        tempDiv.innerHTML = result.value || "";

        const allBlocks = [];
        Array.from(tempDiv.children).forEach((el) => {
            const tag = el.tagName.toLowerCase();
            if (tag === "img" && el.src) {
                allBlocks.push({ type: "image", src: el.src, caption: el.alt || "Ilustración del documento" });
                return;
            }
            const innerImg = el.querySelector && el.querySelector("img");
            if (innerImg && innerImg.src) {
                allBlocks.push({ type: "image", src: innerImg.src, caption: innerImg.alt || "Ilustración del documento" });
            }
            const innerLink = el.querySelector && el.querySelector("a[href]");
            const txt = (el.textContent || "").trim();
            if (txt) {
                allBlocks.push({ type: "p", text: txt });
            }
            if (innerLink && innerLink.href) {
                allBlocks.push({
                    type: "link",
                    label: innerLink.textContent.trim() || innerLink.href,
                    href: innerLink.href
                });
            }
        });

        const pages = [];
        const blocksPerPage = 5;
        for (let i = 0; i < allBlocks.length; i += blocksPerPage) {
            const slice = allBlocks.slice(i, i + blocksPerPage);
            pages.push({
                pageNumber: pages.length + 1,
                heading: `Página ${pages.length + 1}`,
                blocks: slice
            });
        }

        if (pages.length === 0) {
            pages.push({
                pageNumber: 1,
                heading: "Página 1",
                blocks: [{ type: "p", text: "Documento Word importado correctamente." }]
            });
        }

        if (typeof onProgress === "function") {
            onProgress({ current: 2, total: 2, percent: 100, label: "¡Documento Word listo!" });
        }

        const fileDataUrl = await readFileAsOptionalDataURL(file);

        return {
            ok: true,
            format: "DOCX",
            totalOriginalPages: pages.length,
            pages,
            fileDataUrl,
            fileName: file.name
        };
    }

    async function extractBookFromFile(file, onProgress) {
        if (!file) {
            return { ok: false, message: "Selecciona un archivo PDF o Word (.docx) primero." };
        }
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".pdf")) {
            return parsePdfFile(file, onProgress);
        }
        if (lower.endsWith(".docx")) {
            return parseDocxFile(file, onProgress);
        }
        return {
            ok: false,
            message: "Formato no compatible para extracción automática. Sube un archivo .pdf o .docx."
        };
    }

    window.MCME_PDF_ENGINE = {
        extractBookFromFile
    };
})();