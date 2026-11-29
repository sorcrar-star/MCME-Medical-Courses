/* ==========================================================================
   MCME Medical Courses - Controlador de Nube Multimedia (Estilo Netflix)
   Archivo: nube/nube.js
   Propósito: Búsqueda instantánea por nombre de clase o tema, agrupación en
              carruseles por materia, reproducción en modal y subida con
              etiquetas obligatorias exclusiva para el rol Maestro.
   ========================================================================== */

(function initCloudModule() {
    const SESSION_STORAGE_KEY = "mcme_active_session_v1";
    const store = window.MCME_ACADEMIC_STORE;

    function getSession() {
        try {
            const raw = localStorage.getItem(SESSION_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (error) {
            return null;
        }
    }

    const session = getSession();
    if (!session) {
        window.location.replace("../login/login.html");
        return;
    }

    const isTeacher = session.role === "teacher";

    const cloudToast = document.getElementById("cloudToast");
    const cloudSearchInput = document.getElementById("cloudSearchInput");
    const levelPills = document.querySelectorAll(".level-pill");
    const cloudRowsContainer = document.getElementById("cloudRowsContainer");

    const billboardTags = document.getElementById("billboardTags");
    const billboardTitle = document.getElementById("billboardTitle");
    const billboardMeta = document.getElementById("billboardMeta");
    const billboardPlayBtn = document.getElementById("billboardPlayBtn");

    const openUploadStudioBtn = document.getElementById("openUploadStudioBtn");
    const teacherUploadStudio = document.getElementById("teacherUploadStudio");
    const uploadVideoForm = document.getElementById("uploadVideoForm");
    const cancelUploadBtn = document.getElementById("cancelUploadBtn");

    const playerModal = document.getElementById("playerModal");
    const playerTitle = document.getElementById("playerTitle");
    const playerMetaTags = document.getElementById("playerMetaTags");
    const cloudVideoElement = document.getElementById("cloudVideoElement");
    const closePlayerBtn = document.getElementById("closePlayerBtn");

    let searchQuery = "";
    let activeLevel = "all";
    let toastTimer = null;

    function showToast(type, message) {
        if (!cloudToast) return;
        cloudToast.className = `alert-banner is-visible alert-banner--${type}`;
        cloudToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            cloudToast.className = "alert-banner";
        }, 4200);
    }

    window.addEventListener("mcme:notify", (event) => {
        if (event.detail && event.detail.message) {
            showToast(event.detail.type || "info", event.detail.message);
        }
    });

    // Habilita estudio de carga solo si inició sesión como Maestro
    if (isTeacher && openUploadStudioBtn && teacherUploadStudio) {
        openUploadStudioBtn.style.display = "inline-flex";

        openUploadStudioBtn.addEventListener("click", () => {
            const open = teacherUploadStudio.classList.toggle("is-open");
            openUploadStudioBtn.textContent = open ? "Cerrar estudio" : "+ Subir video";
        });

        if (cancelUploadBtn) {
            cancelUploadBtn.addEventListener("click", () => {
                teacherUploadStudio.classList.remove("is-open");
                openUploadStudioBtn.textContent = "+ Subir video";
            });
        }
    }

    // Reproductor Modal
    function openVideoPlayer(video) {
        if (!playerModal || !cloudVideoElement) return;
        if (playerTitle) playerTitle.textContent = video.title;
        if (playerMetaTags) {
            playerMetaTags.textContent = `${video.subject} · ${video.moduleTag} · Nivel ${video.level} · Tema: ${video.topic}`;
        }
        cloudVideoElement.src = video.videoUrl;
        playerModal.classList.add("is-open");
        playerModal.setAttribute("aria-hidden", "false");
        cloudVideoElement.play().catch(() => {});
    }

    function closeVideoPlayer() {
        if (!playerModal || !cloudVideoElement) return;
        cloudVideoElement.pause();
        cloudVideoElement.src = "";
        playerModal.classList.remove("is-open");
        playerModal.setAttribute("aria-hidden", "true");
    }

    if (closePlayerBtn) closePlayerBtn.addEventListener("click", closeVideoPlayer);
    if (playerModal) {
        playerModal.addEventListener("click", (e) => {
            if (e.target === playerModal) closeVideoPlayer();
        });
    }

    // Renderizado del Banner Principal (Billboard)
    function renderBillboard(videos) {
    const billboardEl = document.getElementById("cloudBillboard");
    const featured = videos.find((v) => v.featured) || videos[0];
    if (!featured) {
        if (billboardEl) billboardEl.style.display = "none";
        return;
    }
    if (billboardEl) billboardEl.style.display = "flex";
    if (billboardTags) {
        billboardTags.innerHTML = `
            <span class="billboard-pill">${featured.subject}</span>
            <span class="billboard-pill">${featured.moduleTag}</span>
            <span class="billboard-pill">Nivel ${featured.level}</span>
        `;
    }
    if (billboardTitle) billboardTitle.textContent = featured.title;
    if (billboardMeta) {
        billboardMeta.textContent = `Tema: ${featured.topic} · ${featured.instructor} · ${featured.duration}`;
    }
    if (billboardPlayBtn) {
        billboardPlayBtn.onclick = () => openVideoPlayer(featured);
    }
}

    // Renderizado estilo Netflix agrupado en filas por Materia
    function renderCatalogRows() {
        const allVideos = store.getCloudVideos();
        renderBillboard(allVideos);

        const filtered = allVideos.filter((v) => {
            const matchesLevel = activeLevel === "all" || v.level === activeLevel;
            const searchable = `${v.title} ${v.topic} ${v.subject} ${v.moduleTag}`.toLowerCase();
            const matchesQuery = !searchQuery || searchable.includes(searchQuery.toLowerCase());
            return matchesLevel && matchesQuery;
        });

        if (!cloudRowsContainer) return;
        cloudRowsContainer.innerHTML = "";

     if (filtered.length === 0) {
    cloudRowsContainer.innerHTML = `
        <div class="dev-empty-state">
            <span class="dev-empty-state__badge">Catálogo real vacío</span>
            <p class="dev-empty-state__msg">
                Para que se muestren <strong>Videoclases reales</strong> aquí, se tiene que subir un video desde la cuenta de Maestro (<span class="dev-empty-state__code">+ Subir video</span> en esta página) o conectar el almacenamiento en <span class="dev-empty-state__code">js/academic-store.js</span>.
            </p>
        </div>
    `;
    return;
}

        // Agrupar dinámicamente por etiqueta de Materia
        const subjectsMap = {};
        filtered.forEach((video) => {
            if (!subjectsMap[video.subject]) subjectsMap[video.subject] = [];
            subjectsMap[video.subject].push(video);
        });

        Object.keys(subjectsMap).forEach((subjectName) => {
            const rowSection = document.createElement("section");
            rowSection.className = "cloud-row mcme-carousel";

            rowSection.innerHTML = `
                <div class="cloud-row__header">
                    <h2 class="cloud-row__title">${subjectName}</h2>
                    <div class="mcme-carousel__controls" style="margin-top: 0;">
                        <button type="button" class="mcme-carousel__btn" data-prev aria-label="Anterior">←</button>
                        <button type="button" class="mcme-carousel__btn" data-next aria-label="Siguiente">→</button>
                    </div>
                </div>
                <div class="mcme-carousel__track"></div>
            `;

            const track = rowSection.querySelector(".mcme-carousel__track");
            subjectsMap[subjectName].forEach((vid) => {
                const card = document.createElement("article");
                card.className = "mcme-carousel__slide video-tile";
                card.innerHTML = `
                    <div class="video-tile__thumb">
                        <span class="v-tag" style="background: rgba(255,255,255,0.88); color: #0369a1; width: fit-content;">
                            ${vid.moduleTag}
                        </span>
                        <div class="video-tile__play-icon">▶</div>
                        <span class="video-tile__duration">${vid.duration}</span>
                    </div>
                    <div class="video-tile__body">
                        <div class="video-tile__tags">
                            <span class="v-tag">${vid.level}</span>
                            <span class="v-tag">${vid.subject}</span>
                        </div>
                        <h3 class="video-tile__title">${vid.title}</h3>
                        <p class="video-tile__topic">Tema: ${vid.topic}</p>
                    </div>
                `;
                card.addEventListener("click", () => openVideoPlayer(vid));
                track.appendChild(card);
            });

            const prevBtn = rowSection.querySelector("[data-prev]");
            const nextBtn = rowSection.querySelector("[data-next]");
            if (prevBtn) prevBtn.addEventListener("click", () => track.scrollBy({ left: -340, behavior: "smooth" }));
            if (nextBtn) nextBtn.addEventListener("click", () => track.scrollBy({ left: 340, behavior: "smooth" }));

            cloudRowsContainer.appendChild(rowSection);
        });
    }

    // Buscador por título de clase o nombre del tema
    if (cloudSearchInput) {
        cloudSearchInput.addEventListener("input", (event) => {
            searchQuery = event.target.value.trim();
            renderCatalogRows();
        });
    }

    // Filtro por etiqueta de nivel
    levelPills.forEach((pill) => {
        pill.addEventListener("click", () => {
            levelPills.forEach((p) => p.classList.remove("is-active"));
            pill.classList.add("is-active");
            activeLevel = pill.getAttribute("data-level") || "all";
            renderCatalogRows();
        });
    });

    // Subida de nuevo video por parte del Maestro (validación obligatoria de etiquetas)
    if (uploadVideoForm) {
        uploadVideoForm.addEventListener("submit", (event) => {
            event.preventDefault();

            const payload = {
                title: document.getElementById("vidTitle").value,
                topic: document.getElementById("vidTopic").value,
                subject: document.getElementById("vidSubject").value,
                moduleTag: document.getElementById("vidModule").value,
                level: document.getElementById("vidLevel").value,
                videoUrl: document.getElementById("vidUrl").value,
                duration: document.getElementById("vidDuration").value,
                instructor: session.names
            };

            const result = store.addCloudVideo(payload);
            if (!result.ok) {
                showToast("error", result.message);
                return;
            }

            uploadVideoForm.reset();
            teacherUploadStudio.classList.remove("is-open");
            if (openUploadStudioBtn) openUploadStudioBtn.textContent = "+ Subir video";
            renderCatalogRows();
            showToast("success", result.message);
        });
    }

    renderCatalogRows();
})();