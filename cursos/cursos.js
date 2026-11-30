/* ==========================================================================
   MCME Medical Courses - Controlador del Hub de Cursos, Tareas y Calificaciones
   Archivo: cursos/cursos.js
   Versión: v0.8.0
   ========================================================================== */

(function initCoursesHubModule() {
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

    const ICONS_MAP = {
        cardio: "❤️",
        lab: "🔬",
        neuro: "🧠",
        pharma: "💊",
        er: "🚑"
    };

    const coursesToast = document.getElementById("coursesToast");
    const searchInput = document.getElementById("coursesSearchInput");
    const openCreateCourseBtn = document.getElementById("openCreateCourseBtn");
    const openEnrollRequestsBtn = document.getElementById("openEnrollRequestsBtn");
    const pendingReqCount = document.getElementById("pendingReqCount");

    const catalogHubView = document.getElementById("catalogHubView");
    const activeCoursesGrid = document.getElementById("activeCoursesGrid");
    const otherCoursesGrid = document.getElementById("otherCoursesGrid");

    const courseDetailView = document.getElementById("courseDetailView");
    const backToCatalogBtn = document.getElementById("backToCatalogBtn");
    const openCourseSubmissionsQuickBtn = document.getElementById("openCourseSubmissionsQuickBtn");
    const courseHeroContainer = document.getElementById("courseHeroContainer");
    const openAddModuleBtn = document.getElementById("openAddModuleBtn");
    const modulesListContainer = document.getElementById("modulesListContainer");

    // Modal Crear Curso + Imagen Local + Quiz Inicial
    const createCourseModal = document.getElementById("createCourseModal");
    const closeCreateCourseModalBtn = document.getElementById("closeCreateCourseModalBtn");
    const cancelCreateCourseBtn = document.getElementById("cancelCreateCourseBtn");
    const createCourseForm = document.getElementById("createCourseForm");
    const cTitleInput = document.getElementById("cTitleInput");
    const templateDetectedBanner = document.getElementById("templateDetectedBanner");
    const applyTemplateBtn = document.getElementById("applyTemplateBtn");
    const vectorPickerGroup = document.getElementById("vectorPickerGroup");
    const cLogoFileInput = document.getElementById("cLogoFileInput");
    const courseLogoPreviewImg = document.getElementById("courseLogoPreviewImg");
    const courseLogoFileName = document.getElementById("courseLogoFileName");
    const clearCourseLogoBtn = document.getElementById("clearCourseLogoBtn");

    const cTagSearchInput = document.getElementById("cTagSearchInput");
    const selectedTagsContainer = document.getElementById("selectedTagsContainer");
    const tagSuggestionsBar = document.getElementById("tagSuggestionsBar");
    const cInstructorInput = document.getElementById("cInstructorInput");

    const cIncludeQuizCheck = document.getElementById("cIncludeQuizCheck");
    const courseInitialQuizBox = document.getElementById("courseInitialQuizBox");
    const cInitQuizTitle = document.getElementById("cInitQuizTitle");
    const courseQuizQuestionsList = document.getElementById("courseQuizQuestionsList");
    const addCourseQuizQuestionBtn = document.getElementById("addCourseQuizQuestionBtn");

    // Modal Módulo + Tarea + Quiz
    const moduleEditorModal = document.getElementById("moduleEditorModal");
    const moduleModalHeading = document.getElementById("moduleModalHeading");
    const closeModuleModalBtn = document.getElementById("closeModuleModalBtn");
    const moduleEditorForm = document.getElementById("moduleEditorForm");
    const editModuleIdInput = document.getElementById("editModuleIdInput");
    const mTitleInput = document.getElementById("mTitleInput");
    const mDescInput = document.getElementById("mDescInput");
    const mContentInput = document.getElementById("mContentInput");

    const mHasAssignmentCheck = document.getElementById("mHasAssignmentCheck");
    const mAssignmentFieldsGroup = document.getElementById("mAssignmentFieldsGroup");
    const mAssignmentTitle = document.getElementById("mAssignmentTitle");
    const mAssignmentModeSelect = document.getElementById("mAssignmentModeSelect");
    const mAssignmentInstructions = document.getElementById("mAssignmentInstructions");
    const mUploadFormatsBox = document.getElementById("mUploadFormatsBox");
    const mQuizBuilderBox = document.getElementById("mQuizBuilderBox");
    const moduleQuizQuestionsList = document.getElementById("moduleQuizQuestionsList");
    const addModuleQuizQuestionBtn = document.getElementById("addModuleQuizQuestionBtn");

    const mHasZoomCheck = document.getElementById("mHasZoomCheck");
    const mZoomFieldsGroup = document.getElementById("mZoomFieldsGroup");
    const mZoomUrlInput = document.getElementById("mZoomUrlInput");
    const mZoomDateInput = document.getElementById("mZoomDateInput");
    const mZoomTimeInput = document.getElementById("mZoomTimeInput");
    const mZoomDurationInput = document.getElementById("mZoomDurationInput");

    // Modales Rápidos: Entregas, Solicitudes y Asistencia
    const submissionsQuickModal = document.getElementById("submissionsQuickModal");
    const submissionsQuickTitle = document.getElementById("submissionsQuickTitle");
    const closeSubmissionsQuickBtn = document.getElementById("closeSubmissionsQuickBtn");
    const submissionsQuickBody = document.getElementById("submissionsQuickBody");

    const enrollRequestsModal = document.getElementById("enrollRequestsModal");
    const closeEnrollRequestsBtn = document.getElementById("closeEnrollRequestsBtn");
    const enrollRequestsBody = document.getElementById("enrollRequestsBody");

    const attendanceModal = document.getElementById("attendanceModal");
    const closeAttendanceModalBtn = document.getElementById("closeAttendanceModalBtn");
    const attendanceStudentsChecklist = document.getElementById("attendanceStudentsChecklist");
    const confirmAttendanceCloseBtn = document.getElementById("confirmAttendanceCloseBtn");

    let searchQuery = "";
    let selectedIconKey = "cardio";
    let uploadedCourseLogoDataUrl = "";
    let selectedTags = [];
    let matchedTemplate = null;
    let openedCourseId = null;
    let pendingAttendanceModuleId = null;
    let toastTimer = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function showToast(type, message) {
        if (!coursesToast) return;
        coursesToast.className = `alert-banner is-visible alert-banner--${type}`;
        coursesToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            coursesToast.className = "alert-banner";
        }, 4500);
    }

    window.addEventListener("mcme:notify", (event) => {
        if (event.detail && event.detail.message) {
            showToast(event.detail.type || "info", event.detail.message);
        }
    });

    /**
     * Lector universal de archivos locales desde PC o Celular -> DataURL Base64.
     * Si es imagen grande, la redimensiona suavemente en canvas para cuidar localStorage.
     */
    function readFileFromDevice(file) {
        return new Promise((resolve, reject) => {
            if (!file) return reject(new Error("Sin archivo"));

            if (file.type && file.type.startsWith("image/")) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const img = new Image();
                    img.onload = () => {
                        const maxDim = 520;
                        let w = img.width;
                        let h = img.height;
                        if (w > maxDim || h > maxDim) {
                            if (w > h) {
                                h = Math.round((h * maxDim) / w);
                                w = maxDim;
                            } else {
                                w = Math.round((w * maxDim) / h);
                                h = maxDim;
                            }
                        }
                        const canvas = document.createElement("canvas");
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext("2d");
                        ctx.drawImage(img, 0, 0, w, h);
                        resolve(canvas.toDataURL("image/jpeg", 0.82));
                    };
                    img.onerror = () => resolve(ev.target.result);
                    img.src = ev.target.result;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
                return;
            }

            // Documentos DOC, DOCX, CSV, PPTX, PDF, Audio, Video (límite preventivo 2.4 MB en Fase 1 local)
            if (file.size > 2.4 * 1024 * 1024) {
                return reject(
                    new Error("En modo local sin servidor el archivo debe pesar menos de 2.4 MB.")
                );
            }

            const reader = new FileReader();
            reader.onload = (ev) => resolve(ev.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    if (isTeacher) {
        if (openCreateCourseBtn) openCreateCourseBtn.style.display = "inline-flex";
        if (openEnrollRequestsBtn) openEnrollRequestsBtn.style.display = "inline-flex";
        if (cInstructorInput) cInstructorInput.value = session.names || "";
    }

    function updatePendingCounter() {
        if (!isTeacher || !pendingReqCount) return;
        const pending = store.getPendingEnrollmentRequests(session.email);
        pendingReqCount.textContent = String(pending.length);
    }

    /* ==========================================================================
       CONSTRUCTOR REUTILIZABLE DE PREGUNTAS ESTILO GOOGLE FORMS
       ========================================================================== */
    function appendQuizQuestionCard(containerEl, initialData) {
        if (!containerEl) return;
        const qData = initialData || {
            question: "",
            options: ["", "", "", ""],
            correctIndex: 0
        };

        const wrapper = document.createElement("div");
        wrapper.className = "quiz-question-card";
        wrapper.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <strong style="font-size:0.8rem; color:var(--text-accent);">Pregunta de opción múltiple</strong>
                <button type="button" class="btn--link" data-remove-q style="color:#ef4444; font-size:0.76rem;">Eliminar</button>
            </div>
            <input type="text" class="b-input" data-q-text placeholder="Escribe la pregunta clínica..." value="${escapeHTML(qData.question)}" />
            <div class="quiz-options-grid">
                <input type="text" class="b-input" data-q-opt="0" placeholder="Opción A" value="${escapeHTML(qData.options[0] || "")}" />
                <input type="text" class="b-input" data-q-opt="1" placeholder="Opción B" value="${escapeHTML(qData.options[1] || "")}" />
                <input type="text" class="b-input" data-q-opt="2" placeholder="Opción C" value="${escapeHTML(qData.options[2] || "")}" />
                <input type="text" class="b-input" data-q-opt="3" placeholder="Opción D" value="${escapeHTML(qData.options[3] || "")}" />
            </div>
            <div style="display:flex; align-items:center; gap:8px;">
                <label style="font-size:0.78rem; font-weight:700; color:var(--text-secondary);">Respuesta correcta:</label>
                <select class="b-select" data-q-correct style="max-width:160px; padding:6px 10px;">
                    <option value="0" ${Number(qData.correctIndex) === 0 ? "selected" : ""}>Opción A</option>
                    <option value="1" ${Number(qData.correctIndex) === 1 ? "selected" : ""}>Opción B</option>
                    <option value="2" ${Number(qData.correctIndex) === 2 ? "selected" : ""}>Opción C</option>
                    <option value="3" ${Number(qData.correctIndex) === 3 ? "selected" : ""}>Opción D</option>
                </select>
            </div>
        `;

        wrapper.querySelector("[data-remove-q]").addEventListener("click", () => wrapper.remove());
        containerEl.appendChild(wrapper);
    }

    function collectQuizQuestionsFromContainer(containerEl) {
        if (!containerEl) return [];
        const cards = Array.from(containerEl.querySelectorAll(".quiz-question-card"));
        const result = [];

        cards.forEach((card) => {
            const qText = card.querySelector("[data-q-text]").value.trim();
            const opts = [0, 1, 2, 3].map((i) => card.querySelector(`[data-q-opt="${i}"]`).value.trim());
            const correctIdx = Number(card.querySelector("[data-q-correct]").value) || 0;

            if (qText && opts.filter(Boolean).length >= 2) {
                result.push({
                    question: qText,
                    options: opts.map((o, idx) => o || `Opción ${idx + 1}`),
                    correctIndex: correctIdx
                });
            }
        });
        return result;
    }

    if (cIncludeQuizCheck && courseInitialQuizBox) {
        cIncludeQuizCheck.addEventListener("change", () => {
            courseInitialQuizBox.style.display = cIncludeQuizCheck.checked ? "flex" : "none";
            if (cIncludeQuizCheck.checked && courseQuizQuestionsList.children.length === 0) {
                appendQuizQuestionCard(courseQuizQuestionsList);
            }
        });
    }
    if (addCourseQuizQuestionBtn) {
        addCourseQuizQuestionBtn.addEventListener("click", () => appendQuizQuestionCard(courseQuizQuestionsList));
    }

    if (addModuleQuizQuestionBtn) {
        addModuleQuizQuestionBtn.addEventListener("click", () => appendQuizQuestionCard(moduleQuizQuestionsList));
    }

    /* ==========================================================================
       1. RENDERIZADO DEL CATÁLOGO
       ========================================================================== */
    function renderEmblemHTML(course) {
        if (course.customImageUrl) {
            return `<div class="course-emblem"><img src="${course.customImageUrl}" alt="" /></div>`;
        }
        return `<div class="course-emblem" style="font-size: 1.5rem;">${ICONS_MAP[course.iconKey] || "🩺"}</div>`;
    }

    function buildCourseCardElement(course) {
        const card = document.createElement("article");
        card.className = "hub-course-card";

        const approvedCount = store.getApprovedCountForCourse(course.id);
        const enrollStatus = !isTeacher
            ? store.getStudentEnrollmentStatus(course.id, session.email)
            : "teacher";

        const studentAvg = !isTeacher
            ? store.getStudentCourseAverage(course.id, session.email)
            : null;

        let actionHTML = "";
        if (isTeacher || enrollStatus === "approved") {
            actionHTML = `<button type="button" class="btn btn--primary btn--sm" data-enter-course="${course.id}">Entrar al aula</button>`;
        } else if (enrollStatus === "pending") {
            actionHTML = `<span class="c-pill">Solicitud pendiente</span>`;
        } else {
            actionHTML = `<button type="button" class="btn btn--secondary btn--sm" data-request-enroll="${course.id}">Solicitar inscripción</button>`;
        }

        card.innerHTML = `
            <div>
                <div class="hub-course-card__top">
                    ${renderEmblemHTML(course)}
                    <div style="min-width:0;">
                        <div class="course-pills-row">
                            <span class="c-pill ${course.kind === "laboratorio" ? "c-pill--lab" : ""}">
                                ${course.kind === "laboratorio" ? "Laboratorio" : "Curso"}
                            </span>
                            <span class="c-pill ${course.modality === "Presencial" ? "c-pill--presencial" : ""}">
                                ${escapeHTML(course.modality)}
                            </span>
                            ${studentAvg !== null ? `<span class="c-pill c-pill--presencial">Tu promedio: ${studentAvg}</span>` : ""}
                        </div>
                        <h3 class="hub-course-card__title">${escapeHTML(course.title)}</h3>
                    </div>
                </div>

                <p class="hub-course-card__meta" style="margin-top: 12px;">
                    <strong>Imparte:</strong> ${escapeHTML(course.instructor)} · <strong>Horas:</strong> ${course.totalHours}h · <strong>Mín. aprobatoria:</strong> ${course.minPassingGrade}
                </p>
                <p class="hub-course-card__meta">
                    📅 ${course.startDate} al ${course.endDate} · Cupo: ${approvedCount}/${course.maxEnrollments}
                </p>
                <div class="course-pills-row" style="margin-top: 8px;">
                    ${(course.tags || []).map((t) => `<span class="c-pill">#${escapeHTML(t)}</span>`).join("")}
                </div>
            </div>

            <div class="hub-course-card__footer">
                <span style="font-size: 0.78rem; color: var(--text-muted);">
                    ${(course.modules || []).length} de ${course.plannedModulesCount} módulos
                </span>
                ${actionHTML}
            </div>
        `;

        const enterBtn = card.querySelector("[data-enter-course]");
        if (enterBtn) enterBtn.addEventListener("click", () => openCourseDetail(course.id));

        const reqBtn = card.querySelector("[data-request-enroll]");
        if (reqBtn) {
            reqBtn.addEventListener("click", () => {
                const res = store.requestCourseEnrollment(course.id, session);
                showToast(res.ok ? "success" : "error", res.message);
                renderCatalog();
            });
        }

        return card;
    }

    function renderCatalog() {
        updatePendingCounter();
        const allCourses = store.getCourses();

        const filtered = allCourses.filter((c) => {
            const text = `${c.title} ${c.instructor} ${(c.tags || []).join(" ")} ${c.modality}`.toLowerCase();
            return !searchQuery || text.includes(searchQuery.toLowerCase());
        });

        let activeList = [];
        let otherList = [];

        if (isTeacher) {
            const myEmail = String(session.email || "").toLowerCase();
            activeList = filtered.filter(
                (c) => String(c.teacherEmail || "").toLowerCase() === myEmail && c.status === "active"
            );
            otherList = filtered.filter((c) => !activeList.includes(c));
        } else {
            activeList = filtered.filter(
                (c) => store.getStudentEnrollmentStatus(c.id, session.email) === "approved"
            );
            otherList = filtered.filter((c) => !activeList.includes(c));
        }

        if (activeCoursesGrid) {
            activeCoursesGrid.innerHTML = "";
            if (activeList.length === 0) {
                activeCoursesGrid.innerHTML = `
                    <div class="soft-pending-box" style="grid-column: 1 / -1;">
                        <span class="soft-pending-box__title">Sin cursos activos todavía</span>
                        <p class="soft-pending-box__note">
                            ${
                                isTeacher
                                    ? "Pulsa '+ Crear curso' arriba a la derecha para publicar tu primer curso o laboratorio."
                                    : "Explora abajo las recomendaciones y solicita inscripción."
                            }
                        </p>
                    </div>
                `;
            } else {
                activeList.forEach((c) => activeCoursesGrid.appendChild(buildCourseCardElement(c)));
            }
        }

        if (otherCoursesGrid) {
            otherCoursesGrid.innerHTML = "";
            if (otherList.length === 0) {
                otherCoursesGrid.innerHTML = `
                    <div class="soft-pending-box" style="grid-column: 1 / -1;">
                        <span class="soft-pending-box__title">No hay otros cursos recomendados por mostrar</span>
                        <p class="soft-pending-box__note">Los cursos adicionales aparecerán en esta sección.</p>
                    </div>
                `;
            } else {
                otherList.forEach((c) => otherCoursesGrid.appendChild(buildCourseCardElement(c)));
            }
        }
    }

    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            searchQuery = e.target.value.trim();
            renderCatalog();
        });
    }

    /* ==========================================================================
       2. SUBIDA DE IMAGEN DE LOGO DESDE PC/CELULAR + CREACIÓN DE CURSO
       ========================================================================== */
    if (cLogoFileInput) {
        cLogoFileInput.addEventListener("change", async (event) => {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            try {
                const dataUrl = await readFileFromDevice(file);
                uploadedCourseLogoDataUrl = dataUrl;
                if (courseLogoPreviewImg) {
                    courseLogoPreviewImg.src = dataUrl;
                    courseLogoPreviewImg.classList.add("is-visible");
                }
                if (courseLogoFileName) courseLogoFileName.textContent = file.name;
                if (clearCourseLogoBtn) clearCourseLogoBtn.style.display = "inline-block";
            } catch (err) {
                showToast("error", err.message || "No se pudo leer la imagen.");
            }
        });
    }

    if (clearCourseLogoBtn) {
        clearCourseLogoBtn.addEventListener("click", () => {
            uploadedCourseLogoDataUrl = "";
            if (cLogoFileInput) cLogoFileInput.value = "";
            if (courseLogoPreviewImg) {
                courseLogoPreviewImg.src = "";
                courseLogoPreviewImg.classList.remove("is-visible");
            }
            if (courseLogoFileName) {
                courseLogoFileName.textContent = "Ningún archivo seleccionado (se usará el vector elegido)";
            }
            clearCourseLogoBtn.style.display = "none";
        });
    }

    function renderSelectedTags() {
        if (!selectedTagsContainer) return;
        selectedTagsContainer.innerHTML = selectedTags
            .map(
                (tag) => `
                <span class="tag-chip-removable">
                    #${escapeHTML(tag)}
                    <button type="button" data-remove-tag="${escapeHTML(tag)}" style="font-weight:800;">✕</button>
                </span>
            `
            )
            .join("");

        selectedTagsContainer.querySelectorAll("[data-remove-tag]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const t = btn.getAttribute("data-remove-tag");
                selectedTags = selectedTags.filter((x) => x !== t);
                renderSelectedTags();
                renderTagSuggestions(cTagSearchInput ? cTagSearchInput.value : "");
            });
        });
    }

    function renderTagSuggestions(query) {
        if (!tagSuggestionsBar) return;
        const suggestions = store.getMedicalTagSuggestions(query, selectedTags);
        tagSuggestionsBar.innerHTML = suggestions
            .map(
                (sug) => `<button type="button" class="tag-suggestion-btn" data-add-tag="${escapeHTML(sug)}">+ ${escapeHTML(sug)}</button>`
            )
            .join("");

        tagSuggestionsBar.querySelectorAll("[data-add-tag]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const tag = btn.getAttribute("data-add-tag");
                if (!selectedTags.includes(tag)) {
                    selectedTags.push(tag);
                    if (cTagSearchInput) cTagSearchInput.value = "";
                    renderSelectedTags();
                    renderTagSuggestions("");
                }
            });
        });
    }

    if (cTagSearchInput) {
        cTagSearchInput.addEventListener("input", (e) => renderTagSuggestions(e.target.value));
        cTagSearchInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                const val = cTagSearchInput.value.trim();
                if (val && !selectedTags.includes(val)) {
                    selectedTags.push(val);
                    cTagSearchInput.value = "";
                    renderSelectedTags();
                    renderTagSuggestions("");
                }
            }
        });
    }

    if (vectorPickerGroup) {
        vectorPickerGroup.querySelectorAll(".vector-option").forEach((btn) => {
            btn.addEventListener("click", () => {
                vectorPickerGroup.querySelectorAll(".vector-option").forEach((b) => b.classList.remove("is-selected"));
                btn.classList.add("is-selected");
                selectedIconKey = btn.getAttribute("data-icon") || "cardio";
            });
        });
    }

    if (cTitleInput) {
        cTitleInput.addEventListener("input", () => {
            matchedTemplate = store.findCourseTemplateByTitle(cTitleInput.value);
            if (templateDetectedBanner) {
                templateDetectedBanner.classList.toggle("is-visible", Boolean(matchedTemplate));
            }
        });
    }

    if (applyTemplateBtn) {
        applyTemplateBtn.addEventListener("click", () => {
            if (!matchedTemplate) return;
            document.getElementById("cKindSelect").value = matchedTemplate.kind;
            document.getElementById("cModalitySelect").value = matchedTemplate.modality;
            document.getElementById("cTotalHours").value = matchedTemplate.totalHours;
            document.getElementById("cPlannedModules").value = matchedTemplate.plannedModulesCount;
            document.getElementById("cCertificateSelect").value = matchedTemplate.hasCertificate ? "yes" : "no";
            document.getElementById("cMaxEnrollments").value = matchedTemplate.maxEnrollments;
            document.getElementById("cInstructorInput").value = matchedTemplate.instructor;
            document.getElementById("cMinGradeInput").value = matchedTemplate.minPassingGrade;
            document.getElementById("cSyllabusInput").value = matchedTemplate.syllabus;
            document.getElementById("cOutcomesInput").value = matchedTemplate.learningOutcomes;
            document.getElementById("cSupportLinksInput").value = (matchedTemplate.supportLinks || []).join("\n");
            document.getElementById("cLibraryLinksInput").value = (matchedTemplate.libraryLinks || []).join("\n");

            if (matchedTemplate.customImageUrl) {
                uploadedCourseLogoDataUrl = matchedTemplate.customImageUrl;
                if (courseLogoPreviewImg) {
                    courseLogoPreviewImg.src = uploadedCourseLogoDataUrl;
                    courseLogoPreviewImg.classList.add("is-visible");
                }
            }
            selectedTags = [...(matchedTemplate.tags || [])];
            selectedIconKey = matchedTemplate.iconKey || "cardio";
            renderSelectedTags();
            templateDetectedBanner.classList.remove("is-visible");
            showToast("info", "Plantilla cargada. Define las nuevas fechas y edita el temario si lo deseas.");
        });
    }

    function openCreateModal() {
        if (!createCourseModal) return;
        selectedTags = [];
        uploadedCourseLogoDataUrl = "";
        if (courseQuizQuestionsList) courseQuizQuestionsList.innerHTML = "";
        if (courseInitialQuizBox) courseInitialQuizBox.style.display = "none";
        if (cIncludeQuizCheck) cIncludeQuizCheck.checked = false;
        renderSelectedTags();
        renderTagSuggestions("");
        createCourseModal.classList.add("is-open");
    }

    function closeCreateModal() {
        if (createCourseModal) createCourseModal.classList.remove("is-open");
    }

    if (openCreateCourseBtn) openCreateCourseBtn.addEventListener("click", openCreateModal);
    if (closeCreateCourseModalBtn) closeCreateCourseModalBtn.addEventListener("click", closeCreateModal);
    if (cancelCreateCourseBtn) cancelCreateCourseBtn.addEventListener("click", closeCreateModal);

    if (createCourseForm) {
        createCourseForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const supportRaw = document.getElementById("cSupportLinksInput").value;
            const libraryRaw = document.getElementById("cLibraryLinksInput").value;

            let initialQuiz = null;
            if (cIncludeQuizCheck && cIncludeQuizCheck.checked) {
                const qList = collectQuizQuestionsFromContainer(courseQuizQuestionsList);
                if (qList.length === 0) {
                    showToast("error", "Completa al menos 1 pregunta válida para el formulario inicial.");
                    return;
                }
                initialQuiz = {
                    title: cInitQuizTitle.value.trim() || "Evaluación Formulario del Curso",
                    questions: qList
                };
            }

            const payload = {
                title: cTitleInput.value,
                kind: document.getElementById("cKindSelect").value,
                modality: document.getElementById("cModalitySelect").value,
                iconKey: selectedIconKey,
                customImageUrl: uploadedCourseLogoDataUrl,
                tags: selectedTags,
                startDate: document.getElementById("cStartDate").value,
                endDate: document.getElementById("cEndDate").value,
                totalHours: document.getElementById("cTotalHours").value,
                plannedModulesCount: document.getElementById("cPlannedModules").value,
                hasCertificate: document.getElementById("cCertificateSelect").value === "yes",
                maxEnrollments: document.getElementById("cMaxEnrollments").value,
                instructor: document.getElementById("cInstructorInput").value,
                teacherEmail: session.email,
                minPassingGrade: document.getElementById("cMinGradeInput").value,
                syllabus: document.getElementById("cSyllabusInput").value,
                learningOutcomes: document.getElementById("cOutcomesInput").value,
                supportLinks: supportRaw.split("\n").map((s) => s.trim()).filter(Boolean),
                libraryLinks: libraryRaw.split("\n").map((s) => s.trim()).filter(Boolean),
                initialQuiz
            };

            const saveTemplate = document.getElementById("cSaveTemplateCheck").checked;
            const res = store.createCourse(payload, saveTemplate);
            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            createCourseForm.reset();
            closeCreateModal();
            renderCatalog();
            openCourseDetail(res.course.id);
            showToast("success", res.message);
        });
    }

    /* ==========================================================================
       3. SOLICITUDES DE ACCESO
       ========================================================================== */
    function renderEnrollmentRequestsModal() {
        if (!enrollRequestsBody) return;
        const pending = store.getPendingEnrollmentRequests(session.email);
        updatePendingCounter();

        if (pending.length === 0) {
            enrollRequestsBody.innerHTML = `<p style="font-size:0.86rem; color:var(--text-secondary);">No hay solicitudes pendientes en este momento.</p>`;
            return;
        }

        enrollRequestsBody.innerHTML = pending
            .map(
                (req) => `
                <div class="module-zoom-banner">
                    <div>
                        <strong style="font-size:0.9rem;">${escapeHTML(req.studentName)}</strong>
                        <p style="font-size:0.78rem; color:var(--text-secondary);">${escapeHTML(req.studentEmail)} · Curso: <strong>${escapeHTML(req.courseTitle)}</strong></p>
                    </div>
                    <div style="display:flex; gap:8px;">
                        <button type="button" class="btn btn--primary btn--sm" data-approve-req="${req.id}">Aceptar</button>
                        <button type="button" class="btn btn--secondary btn--sm" data-reject-req="${req.id}">Rechazar</button>
                    </div>
                </div>
            `
            )
            .join("");

        enrollRequestsBody.querySelectorAll("[data-approve-req]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const res = store.resolveEnrollmentRequest(btn.getAttribute("data-approve-req"), "approved");
                showToast(res.ok ? "success" : "error", res.ok ? "Alumno inscrito." : res.message);
                renderEnrollmentRequestsModal();
                renderCatalog();
            });
        });

        enrollRequestsBody.querySelectorAll("[data-reject-req]").forEach((btn) => {
            btn.addEventListener("click", () => {
                store.resolveEnrollmentRequest(btn.getAttribute("data-reject-req"), "rejected");
                renderEnrollmentRequestsModal();
            });
        });
    }

    if (openEnrollRequestsBtn) {
        openEnrollRequestsBtn.addEventListener("click", () => {
            renderEnrollmentRequestsModal();
            enrollRequestsModal.classList.add("is-open");
        });
    }
    if (closeEnrollRequestsBtn) {
        closeEnrollRequestsBtn.addEventListener("click", () => enrollRequestsModal.classList.remove("is-open"));
    }

    /* ==========================================================================
       4. VISOR RÁPIDO DE TAREAS ENTREGADAS (Por Curso o por Módulo)
       ========================================================================== */
    function buildAcceptAttrFromFormats(formats) {
        const list = [];
        if (formats.includes("docs")) {
            list.push(".doc,.docx,.pdf,.csv,.pptx,.ppt,.xlsx,.xls,.txt");
        }
        if (formats.includes("images")) list.push("image/*");
        if (formats.includes("video")) list.push("video/*");
        if (formats.includes("audio")) list.push("audio/*");
        return list.join(",");
    }

    function openQuickSubmissionsModal(courseId, moduleIdOptional, customTitle) {
        if (!submissionsQuickModal || !submissionsQuickBody) return;
        submissionsQuickTitle.textContent = customTitle || "Tareas entregadas";

        let subs = store.getSubmissionsForCourse(courseId, moduleIdOptional);
        if (!isTeacher) {
            subs = subs.filter(
                (s) => String(s.studentEmail).toLowerCase() === String(session.email).toLowerCase()
            );
        }

        if (subs.length === 0) {
            submissionsQuickBody.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Sin tareas entregadas aquí todavía</span>
                    <p class="soft-pending-box__note">
                        ${isTeacher ? "Cuando los alumnos suban documentos o respondan formularios aparecerán aquí." : "Aún no has realizado entregas en esta sección."}
                    </p>
                </div>
            `;
            submissionsQuickModal.classList.add("is-open");
            return;
        }

        submissionsQuickBody.innerHTML = subs
            .map((sub) => {
                const isGraded = sub.status === "graded";
                return `
                    <div class="submission-box">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div>
                                <strong>${escapeHTML(sub.assignmentTitle)}</strong>
                                <span style="font-size:0.76rem; color:var(--text-muted); display:block;">
                                    ${escapeHTML(sub.moduleTitle)} · Alumno: <strong>${escapeHTML(sub.studentName)}</strong> (${escapeHTML(sub.studentEmail)}) · ${sub.submittedAtLabel}
                                </span>
                            </div>
                            <span class="c-pill ${isGraded ? "c-pill--presencial" : "c-pill--warning"}">
                                ${isGraded ? `✓ Calificada: ${sub.grade} / 10` : "⏳ Por calificar"}
                            </span>
                        </div>

                        ${sub.textResponse ? `<p style="font-size:0.84rem; background:var(--bg-input); padding:10px; border-radius:10px;">${escapeHTML(sub.textResponse)}</p>` : ""}

                        ${
                            sub.fileDataUrl
                                ? `<div><a href="${sub.fileDataUrl}" download="${escapeHTML(sub.fileName || "entrega")}" class="btn btn--secondary btn--sm">📎 Revisar / Descargar archivo (${escapeHTML(sub.fileName)})</a></div>`
                                : ""
                        }

                        ${
                            sub.teacherFeedback
                                ? `<p style="font-size:0.82rem; color:var(--text-secondary);"><strong>Comentario del profesor:</strong> ${escapeHTML(sub.teacherFeedback)}</p>`
                                : ""
                        }

                        ${
                            isTeacher
                                ? `
                                <form data-modal-grade-form="${sub.id}" class="teacher-quick-grader" style="grid-template-columns: 110px 1fr auto;">
                                    <input type="number" class="b-input" min="1" max="10" step="0.1" placeholder="1 - 10" value="${sub.grade !== null ? sub.grade : ""}" required />
                                    <input type="text" class="b-input" placeholder="Comentario de retroalimentación..." value="${escapeHTML(sub.teacherFeedback || "")}" />
                                    <button type="submit" class="btn btn--primary btn--sm">Guardar nota</button>
                                </form>
                            `
                                : ""
                        }
                    </div>
                `;
            })
            .join("");

        submissionsQuickBody.querySelectorAll("[data-modal-grade-form]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const subId = form.getAttribute("data-modal-grade-form");
                const inputs = form.querySelectorAll("input");
                const res = store.gradeStudentSubmission(subId, inputs[0].value, inputs[1].value);
                showToast(res.ok ? "success" : "error", res.message);
                if (res.ok) {
                    openQuickSubmissionsModal(courseId, moduleIdOptional, customTitle);
                    renderCourseDetail();
                }
            });
        });

        submissionsQuickModal.classList.add("is-open");
    }

    if (openCourseSubmissionsQuickBtn) {
        openCourseSubmissionsQuickBtn.addEventListener("click", () => {
            if (openedCourseId) {
                openQuickSubmissionsModal(openedCourseId, null, "Tareas entregadas del curso");
            }
        });
    }
    if (closeSubmissionsQuickBtn) {
        closeSubmissionsQuickBtn.addEventListener("click", () => submissionsQuickModal.classList.remove("is-open"));
    }

    /* ==========================================================================
       5. DETALLE DEL CURSO Y RENDERIZADO INTERACTIVO DE MÓDULOS Y TAREAS
       ========================================================================== */
    function openCourseDetail(courseId) {
        const course = store.getCourseById(courseId);
        if (!course) return;

        if (!isTeacher && store.getStudentEnrollmentStatus(courseId, session.email) !== "approved") {
            showToast("error", "Necesitas inscripción aprobada para acceder al aula del curso.");
            return;
        }

        openedCourseId = courseId;
        catalogHubView.style.display = "none";
        courseDetailView.classList.add("is-active");
        if (openAddModuleBtn) openAddModuleBtn.style.display = isTeacher ? "inline-flex" : "none";

        renderCourseDetail();
    }

    if (backToCatalogBtn) {
        backToCatalogBtn.addEventListener("click", () => {
            openedCourseId = null;
            courseDetailView.classList.remove("is-active");
            catalogHubView.style.display = "flex";
            renderCatalog();
        });
    }

    function buildAssignmentZoneHTML(course, mod) {
        if (!mod.assignment || !mod.assignment.enabled) return "";

        const a = mod.assignment;
        const moduleSubs = store.getSubmissionsForCourse(course.id, mod.id);

        // VISTA PROFESOR DENTRO DEL MÓDULO: Ver entregas, cargar documento, seleccionar alumno y calificar 1 a 10 + comentario
        if (isTeacher) {
            const pendingCount = moduleSubs.filter((s) => s.status !== "graded").length;
            const gradedCount = moduleSubs.filter((s) => s.status === "graded").length;

            const selectorGradingHTML =
                moduleSubs.length > 0
                    ? `
                    <div class="submission-box">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <strong style="font-size:0.86rem;">Calificar entrega directamente en este módulo</strong>
                            <span style="font-size:0.76rem; color:var(--text-muted);">${pendingCount} por calificar · ${gradedCount} calificadas</span>
                        </div>

                        <div id="previewSelectedSub_${mod.id}" style="font-size:0.82rem; color:var(--text-secondary);"></div>

                        <form class="teacher-quick-grader" data-inline-grade-mod="${mod.id}">
                            <select class="b-select" data-student-sub-select="${mod.id}" required>
                                ${moduleSubs
                                    .map(
                                        (s) => `
                                    <option value="${s.id}">
                                        ${escapeHTML(s.studentName)} (${s.status === "graded" ? `Calif: ${s.grade}` : "Por calificar"})
                                    </option>
                                `
                                    )
                                    .join("")}
                            </select>
                            <input type="number" class="b-input" data-inline-score min="1" max="10" step="0.1" placeholder="Nota 1-10" required />
                            <input type="text" class="b-input" data-inline-comment placeholder="Comentario para el alumno..." />
                            <button type="submit" class="btn btn--primary btn--sm">Calificar</button>
                        </form>
                    </div>
                `
                    : `<p style="font-size:0.82rem; color:var(--text-secondary);">Aún ningún alumno ha enviado esta tarea.</p>`;

            return `
                <div class="assignment-zone">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div>
                            <span class="c-pill">${a.mode === "quiz" ? "⚡ Formulario Autocalificable" : "📎 Entrega de Tarea / Documento"}</span>
                            <h4 style="font-size:1rem; font-weight:800; margin-top:4px;">${escapeHTML(a.title)}</h4>
                            ${a.instructions ? `<p style="font-size:0.82rem; color:var(--text-secondary);">${escapeHTML(a.instructions)}</p>` : ""}
                        </div>
                        <button type="button" class="btn btn--secondary btn--sm" data-open-mod-subs="${mod.id}">
                            📂 Ver entregas (${moduleSubs.length})
                        </button>
                    </div>
                    ${selectorGradingHTML}
                </div>
            `;
        }

        // VISTA ALUMNO DENTRO DEL MÓDULO
        const mySub = store.getStudentSubmissionForModule(course.id, mod.id, session.email);

        if (mySub) {
            return `
                <div class="assignment-zone">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div>
                            <span class="c-pill">Tu Tarea Entregada</span>
                            <h4 style="font-size:1rem; font-weight:800; margin-top:4px;">${escapeHTML(a.title)}</h4>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            ${
                                mySub.status === "graded"
                                    ? `<span class="grade-badge-large">⭐ Calificación: ${mySub.grade} / 10</span>`
                                    : `<span class="c-pill c-pill--warning">⏳ Entregada · Pendiente por calificar</span>`
                            }
                            <button type="button" class="btn btn--secondary btn--sm" data-open-mod-subs="${mod.id}">
                                Ver mi tarea entregada
                            </button>
                        </div>
                    </div>
                    ${
                        mySub.teacherFeedback
                            ? `<div class="submission-box"><strong>Comentario del profesor:</strong> <p style="font-size:0.85rem;">${escapeHTML(mySub.teacherFeedback)}</p></div>`
                            : ""
                    }
                </div>
            `;
        }

        // Formulario para que el alumno responda o suba su archivo desde PC/Celular
        if (a.mode === "quiz") {
            const questionsHTML = (a.questions || [])
                .map(
                    (q, qIdx) => `
                    <div class="submission-box">
                        <strong style="font-size:0.88rem;">${qIdx + 1}. ${escapeHTML(q.question)}</strong>
                        <div style="display:flex; flex-direction:column; gap:6px; margin-top:4px;">
                            ${q.options
                                .map(
                                    (opt, oIdx) => `
                                <label style="display:flex; align-items:center; gap:8px; font-size:0.84rem; cursor:pointer;">
                                    <input type="radio" name="quiz_${mod.id}_q_${qIdx}" value="${oIdx}" required />
                                    <span>${escapeHTML(opt)}</span>
                                </label>
                            `
                                )
                                .join("")}
                        </div>
                    </div>
                `
                )
                .join("");

            return `
                <div class="assignment-zone">
                    <div>
                        <span class="c-pill">⚡ Formulario Autocalificable</span>
                        <h4 style="font-size:1rem; font-weight:800; margin-top:4px;">${escapeHTML(a.title)}</h4>
                        ${a.instructions ? `<p style="font-size:0.82rem; color:var(--text-secondary);">${escapeHTML(a.instructions)}</p>` : ""}
                    </div>
                    <form data-student-quiz-form="${mod.id}" style="display:flex; flex-direction:column; gap:10px;">
                        ${questionsHTML}
                        <button type="submit" class="btn btn--primary btn--sm" style="width:fit-content;">
                            Enviar respuestas y obtener calificación
                        </button>
                    </form>
                </div>
            `;
        }

        const formats = a.allowedFormats || ["docs", "images", "text"];
        const acceptAttr = buildAcceptAttrFromFormats(formats);
        const allowFile = formats.some((f) => f !== "text");
        const allowText = formats.includes("text");

        return `
            <div class="assignment-zone">
                <div>
                    <span class="c-pill">📝 Tarea Solicitada</span>
                    <h4 style="font-size:1rem; font-weight:800; margin-top:4px;">${escapeHTML(a.title)}</h4>
                    ${a.instructions ? `<p style="font-size:0.82rem; color:var(--text-secondary);">${escapeHTML(a.instructions)}</p>` : ""}
                </div>

                <form data-student-upload-form="${mod.id}" style="display:flex; flex-direction:column; gap:10px;">
                    ${
                        allowText
                            ? `<textarea class="b-textarea" data-upload-text placeholder="Escribe aquí el desarrollo o notas de tu tarea..."></textarea>`
                            : ""
                    }
                    ${
                        allowFile
                            ? `
                            <div class="local-file-drop" style="background:var(--bg-surface);">
                                <div>
                                    <strong style="font-size:0.82rem; display:block;">Adjuntar desde tu PC o Celular</strong>
                                    <span style="font-size:0.74rem; color:var(--text-muted);" data-file-label="${mod.id}">
                                        Soporta DOC, DOCX, CSV, PPTX, PDF, Imágenes, Audio o Video
                                    </span>
                                </div>
                                <label class="btn btn--secondary btn--sm" style="cursor:pointer; margin:0;">
                                    📎 Seleccionar archivo
                                    <input type="file" data-upload-file="${mod.id}" accept="${acceptAttr}" style="display:none;" />
                                </label>
                            </div>
                        `
                            : ""
                    }
                    <button type="submit" class="btn btn--primary btn--sm" style="width:fit-content;">
                        Entregar tarea al profesor
                    </button>
                </form>
            </div>
        `;
    }

    function renderCourseDetail() {
        const course = store.getCourseById(openedCourseId);
        if (!course || !courseHeroContainer || !modulesListContainer) return;

        const enrolledStudents = store.getEnrolledStudentsForCourse(course.id);
        const isPresencial = course.modality === "Presencial";
        const studentAvg = !isTeacher ? store.getStudentCourseAverage(course.id, session.email) : null;

        courseHeroContainer.innerHTML = `
            <div class="hub-course-card__top">
                ${renderEmblemHTML(course)}
                <div style="min-width:0; flex:1;">
                    <div class="course-pills-row">
                        <span class="c-pill">${course.kind.toUpperCase()}</span>
                        <span class="c-pill c-pill--presencial">Modalidad: ${escapeHTML(course.modality)}</span>
                        <span class="c-pill">Mínima aprobatoria: ${course.minPassingGrade}</span>
                        ${studentAvg !== null ? `<span class="grade-badge-large">Promedio actual en este curso: ${studentAvg} / 10</span>` : ""}
                    </div>
                    <h1 style="font-size: 1.55rem; font-weight: 800;">${escapeHTML(course.title)}</h1>
                    <p class="hub-course-card__meta">
                        Imparte: <strong>${escapeHTML(course.instructor)}</strong> · ${course.totalHours}h · ${course.startDate} a ${course.endDate} · Inscritos: ${enrolledStudents.length}/${course.maxEnrollments}
                    </p>
                </div>
            </div>

            ${course.syllabus ? `<p style="font-size:0.86rem; color:var(--text-secondary);"><strong>Temario:</strong> ${escapeHTML(course.syllabus)}</p>` : ""}
            ${course.learningOutcomes ? `<p style="font-size:0.86rem; color:var(--text-secondary);"><strong>Qué aprenderás:</strong> ${escapeHTML(course.learningOutcomes)}</p>` : ""}

            ${
                (course.supportLinks || []).length > 0 || (course.libraryLinks || []).length > 0
                    ? `
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${(course.supportLinks || []).map((l) => `<a href="${escapeHTML(l)}" target="_blank" rel="noopener" class="btn-see-more">🔗 Material de apoyo</a>`).join("")}
                    ${(course.libraryLinks || []).map((b) => `<a href="../libreria/libreria.html" class="btn-see-more">📖 Librería: ${escapeHTML(b)}</a>`).join("")}
                </div>
            `
                    : ""
            }
        `;

        const modules = course.modules || [];
        if (modules.length === 0) {
            modulesListContainer.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Aún no se han creado módulos</span>
                    <p class="soft-pending-box__note">
                        ${isTeacher ? "Haz clic en '+ Crear módulo' para agregar contenido y tareas." : "El profesor publicará los módulos próximamente."}
                    </p>
                </div>
            `;
            return;
        }

        const studentEmail = String(session.email || "").toLowerCase();
        modulesListContainer.innerHTML = "";

        modules.forEach((mod) => {
            const modEl = document.createElement("article");
            modEl.className = `module-card ${mod.isClosed ? "is-closed" : ""}`;

            const isCompletedByStudent =
                Array.isArray(mod.completedByEmails) && mod.completedByEmails.includes(studentEmail);

            let studentCompletionHTML = "";
            if (!isTeacher) {
                if (isPresencial) {
                    studentCompletionHTML = isCompletedByStudent
                        ? `<span class="c-pill c-pill--presencial">✓ Asistencia presencial calificada</span>`
                        : `
                            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                                <input type="text" class="b-input" style="max-width:190px; padding:7px 11px;" placeholder="Código ASIS-..." data-attendance-input="${mod.id}" />
                                <button type="button" class="btn btn--primary btn--sm" data-verify-attendance="${mod.id}">
                                    Registrar asistencia
                                </button>
                            </div>
                        `;
                } else if (!mod.assignment || !mod.assignment.enabled) {
                    studentCompletionHTML = `
                        <button type="button" class="btn ${isCompletedByStudent ? "btn--secondary" : "btn--primary"} btn--sm" data-toggle-online-mod="${mod.id}">
                            ${isCompletedByStudent ? "✓ Módulo completado" : "Marcar módulo completado"}
                        </button>
                    `;
                }
            }

            let teacherActionsHTML = "";
            if (isTeacher) {
                teacherActionsHTML = `
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn--secondary btn--sm" data-edit-mod="${mod.id}">Editar módulo</button>
                        ${
                            mod.isClosed
                                ? `<span class="c-pill">Tiempo finalizado</span>`
                                : `<button type="button" class="btn btn--primary btn--sm" data-close-mod="${mod.id}">
                                    ${isPresencial ? "Finalizar y pasar Asistencia" : "Finalizar tiempo del módulo"}
                                   </button>`
                        }
                    </div>
                `;
            }

            const zoomHTML = mod.zoomSession
                ? `
                <div class="module-zoom-banner">
                    <div>
                        <strong style="font-size:0.88rem;">🎥 Sesión Zoom programada</strong>
                        <p style="font-size:0.78rem; color:var(--text-secondary);">
                            Fecha: ${mod.zoomSession.date} · Hora: ${mod.zoomSession.time} · Duración: ${escapeHTML(mod.zoomSession.duration)}
                        </p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <a href="${escapeHTML(mod.zoomSession.url)}" target="_blank" rel="noopener" class="btn btn--primary btn--sm">Abrir Zoom</a>
                        <button type="button" class="btn btn--secondary btn--sm" data-schedule-zoom="${mod.id}">
                            📅 Agendar Zoom en mi calendario
                        </button>
                    </div>
                </div>
            `
                : "";

            modEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                    <div style="min-width:0; flex:1;">
                        <span class="c-pill">${isPresencial ? "Material de apoyo presencial" : "Módulo obligatorio"}</span>
                        <h3 style="font-size:1.18rem; font-weight:800; margin-top:6px;">${escapeHTML(mod.title)}</h3>
                        <p style="font-size:0.86rem; color:var(--text-secondary); margin-top:3px;">${escapeHTML(mod.description)}</p>
                    </div>
                    ${teacherActionsHTML}
                </div>

                ${mod.content ? `<div class="module-content-body">${escapeHTML(mod.content)}</div>` : ""}

                ${buildAssignmentZoneHTML(course, mod)}

                ${zoomHTML}

                ${studentCompletionHTML ? `<div>${studentCompletionHTML}</div>` : ""}

                <div class="module-comments-box">
                    <strong style="font-size:0.82rem; color:var(--text-secondary);">Mensajes del módulo (${(mod.comments || []).length})</strong>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${(mod.comments || [])
                            .map(
                                (cm) => `
                            <div class="comment-bubble">
                                <strong>${escapeHTML(cm.authorName)}</strong> <span style="font-size:0.72rem; color:var(--text-muted);">(${cm.authorRole === "teacher" ? "Profesor" : "Alumno"} · ${cm.dateLabel})</span>
                                <p style="margin-top:2px;">${escapeHTML(cm.text)}</p>
                            </div>
                        `
                            )
                            .join("")}
                    </div>
                    <form data-comment-form="${mod.id}" style="display:flex; gap:8px;">
                        <input type="text" class="b-input" placeholder="Escribe una duda o aporte sobre este módulo..." required />
                        <button type="submit" class="btn btn--secondary btn--sm">Enviar</button>
                    </form>
                </div>
            `;

            modulesListContainer.appendChild(modEl);
        });

        bindModuleInteractiveEvents(course);
    }

    function bindModuleInteractiveEvents(course) {
        // Editar y cerrar módulo
        modulesListContainer.querySelectorAll("[data-edit-mod]").forEach((btn) => {
            btn.addEventListener("click", () => openModuleEditor(btn.getAttribute("data-edit-mod")));
        });

        modulesListContainer.querySelectorAll("[data-close-mod]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const modId = btn.getAttribute("data-close-mod");
                if (course.modality === "Presencial") {
                    openAttendanceChecklistModal(course, modId);
                } else {
                    store.finalizeCourseModule(course.id, modId, []);
                    renderCourseDetail();
                    showToast("info", "Tiempo del módulo finalizado.");
                }
            });
        });

        // Botón rápido para ver entregas de ese módulo
        modulesListContainer.querySelectorAll("[data-open-mod-subs]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const modId = btn.getAttribute("data-open-mod-subs");
                const mod = course.modules.find((m) => m.id === modId);
                openQuickSubmissionsModal(course.id, modId, `Entregas · ${mod ? mod.title : ""}`);
            });
        });

        // Selector en línea del Profesor para cargar documento del alumno y calificar 1 a 10
        modulesListContainer.querySelectorAll("[data-student-sub-select]").forEach((selectEl) => {
            const modId = selectEl.getAttribute("data-student-sub-select");
            const previewEl = document.getElementById(`previewSelectedSub_${modId}`);
            const form = selectEl.closest("form");

            const syncSelectedStudentPreview = () => {
                const subs = store.getSubmissionsForCourse(course.id, modId);
                const chosen = subs.find((s) => s.id === selectEl.value);
                if (!chosen || !previewEl) return;

                const scoreInput = form.querySelector("[data-inline-score]");
                const commentInput = form.querySelector("[data-inline-comment]");
                if (scoreInput) scoreInput.value = chosen.grade !== null ? chosen.grade : "";
                if (commentInput) commentInput.value = chosen.teacherFeedback || "";

                previewEl.innerHTML = `
                    <div style="display:flex; flex-wrap:wrap; align-items:center; gap:10px; padding:8px 10px; border-radius:10px; background:var(--bg-input);">
                        <span>Entrega de <strong>${escapeHTML(chosen.studentName)}</strong> (${chosen.submittedAtLabel})</span>
                        ${
                            chosen.fileDataUrl
                                ? `<a href="${chosen.fileDataUrl}" download="${escapeHTML(chosen.fileName || "tarea")}" class="btn-see-more">📎 Cargar / Descargar: ${escapeHTML(chosen.fileName)}</a>`
                                : ""
                        }
                        ${chosen.textResponse ? `<span style="width:100%;"><strong>Texto:</strong> ${escapeHTML(chosen.textResponse)}</span>` : ""}
                    </div>
                `;
            };

            selectEl.addEventListener("change", syncSelectedStudentPreview);
            syncSelectedStudentPreview();
        });

        modulesListContainer.querySelectorAll("[data-inline-grade-mod]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const subId = form.querySelector("select").value;
                const scoreVal = form.querySelector("[data-inline-score]").value;
                const commentVal = form.querySelector("[data-inline-comment]").value;

                const res = store.gradeStudentSubmission(subId, scoreVal, commentVal);
                showToast(res.ok ? "success" : "error", res.message);
                if (res.ok) renderCourseDetail();
            });
        });

        // Subida de archivos del Alumno desde PC o Celular
        modulesListContainer.querySelectorAll("[data-upload-file]").forEach((fileInput) => {
            fileInput.addEventListener("change", () => {
                const modId = fileInput.getAttribute("data-upload-file");
                const lbl = modulesListContainer.querySelector(`[data-file-label="${modId}"]`);
                const file = fileInput.files && fileInput.files[0];
                if (lbl && file) {
                    lbl.textContent = `Seleccionado: ${file.name} (${Math.round(file.size / 1024)} KB)`;
                }
            });
        });

        modulesListContainer.querySelectorAll("[data-student-upload-form]").forEach((form) => {
            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const modId = form.getAttribute("data-student-upload-form");
                const textEl = form.querySelector("[data-upload-text]");
                const fileEl = form.querySelector(`[data-upload-file="${modId}"]`);
                const file = fileEl && fileEl.files ? fileEl.files[0] : null;

                let fileDataUrl = "";
                let fileName = "";
                let fileMime = "";
                let fileSizeLabel = "";

                if (file) {
                    try {
                        fileDataUrl = await readFileFromDevice(file);
                        fileName = file.name;
                        fileMime = file.type;
                        fileSizeLabel = `${Math.round(file.size / 1024)} KB`;
                    } catch (err) {
                        showToast("error", err.message || "Error al adjuntar archivo.");
                        return;
                    }
                }

                const res = store.submitModuleUploadTask({
                    courseId: course.id,
                    moduleId: modId,
                    studentEmail: session.email,
                    studentName: session.names,
                    textResponse: textEl ? textEl.value : "",
                    fileDataUrl,
                    fileName,
                    fileMime,
                    fileSizeLabel
                });

                showToast(res.ok ? "success" : "error", res.message);
                if (res.ok) renderCourseDetail();
            });
        });

        // Envío de Formulario Autocalificable (Alumno)
        modulesListContainer.querySelectorAll("[data-student-quiz-form]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const modId = form.getAttribute("data-student-quiz-form");
                const mod = course.modules.find((m) => m.id === modId);
                if (!mod || !mod.assignment) return;

                const answers = (mod.assignment.questions || []).map((_, qIdx) => {
                    const checked = form.querySelector(`input[name="quiz_${modId}_q_${qIdx}"]:checked`);
                    return checked ? Number(checked.value) : -1;
                });

                const res = store.submitModuleQuizTask({
                    courseId: course.id,
                    moduleId: modId,
                    studentEmail: session.email,
                    studentName: session.names,
                    answers
                });

                showToast(res.ok ? "success" : "error", res.message);
                if (res.ok) renderCourseDetail();
            });
        });

        // Completar módulo online simple / Asistencia presencial / Zoom / Comentarios
        modulesListContainer.querySelectorAll("[data-toggle-online-mod]").forEach((btn) => {
            btn.addEventListener("click", () => {
                store.toggleOnlineModuleComplete(course.id, btn.getAttribute("data-toggle-online-mod"), session.email);
                renderCourseDetail();
            });
        });

        modulesListContainer.querySelectorAll("[data-verify-attendance]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const modId = btn.getAttribute("data-verify-attendance");
                const input = modulesListContainer.querySelector(`[data-attendance-input="${modId}"]`);
                const res = store.verifyPresencialAttendanceCode(
                    course.id,
                    modId,
                    session.email,
                    input ? input.value : ""
                );
                showToast(res.ok ? "success" : "error", res.message);
                if (res.ok) renderCourseDetail();
            });
        });

        modulesListContainer.querySelectorAll("[data-schedule-zoom]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const modId = btn.getAttribute("data-schedule-zoom");
                const mod = course.modules.find((m) => m.id === modId);
                if (!mod || !mod.zoomSession) return;
                const res = store.scheduleZoomInUserCalendar(session.email, {
                    courseId: course.id,
                    courseTitle: course.title,
                    moduleId: mod.id,
                    moduleTitle: mod.title,
                    ...mod.zoomSession
                });
                showToast("success", res.message);
            });
        });

        modulesListContainer.querySelectorAll("[data-comment-form]").forEach((form) => {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const modId = form.getAttribute("data-comment-form");
                const input = form.querySelector("input");
                store.addModuleComment(course.id, modId, session.names, session.role, input.value);
                renderCourseDetail();
            });
        });
    }

    /* ==========================================================================
       6. EDITOR DE MÓDULO (CON CONFIGURADOR DE TAREA / FORMULARIO Y ZOOM)
       ========================================================================== */
    if (mHasAssignmentCheck && mAssignmentFieldsGroup) {
        mHasAssignmentCheck.addEventListener("change", () => {
            mAssignmentFieldsGroup.style.display = mHasAssignmentCheck.checked ? "grid" : "none";
        });
    }

    if (mAssignmentModeSelect) {
        mAssignmentModeSelect.addEventListener("change", () => {
            const isQuiz = mAssignmentModeSelect.value === "quiz";
            if (mUploadFormatsBox) mUploadFormatsBox.style.display = isQuiz ? "none" : "flex";
            if (mQuizBuilderBox) mQuizBuilderBox.style.display = isQuiz ? "flex" : "none";
            if (isQuiz && moduleQuizQuestionsList && moduleQuizQuestionsList.children.length === 0) {
                appendQuizQuestionCard(moduleQuizQuestionsList);
            }
        });
    }

    if (mHasZoomCheck && mZoomFieldsGroup) {
        mHasZoomCheck.addEventListener("change", () => {
            mZoomFieldsGroup.style.display = mHasZoomCheck.checked ? "grid" : "none";
        });
    }

    function openModuleEditor(moduleId) {
        const course = store.getCourseById(openedCourseId);
        if (!course || !moduleEditorModal) return;

        moduleEditorForm.reset();
        editModuleIdInput.value = moduleId || "";
        if (moduleQuizQuestionsList) moduleQuizQuestionsList.innerHTML = "";

        if (moduleId) {
            const mod = (course.modules || []).find((m) => m.id === moduleId);
            if (mod) {
                moduleModalHeading.textContent = "Editar módulo";
                mTitleInput.value = mod.title;
                mDescInput.value = mod.description;
                mContentInput.value = mod.content || "";

                if (mod.assignment && mod.assignment.enabled) {
                    mHasAssignmentCheck.checked = true;
                    mAssignmentFieldsGroup.style.display = "grid";
                    mAssignmentTitle.value = mod.assignment.title || "";
                    mAssignmentModeSelect.value = mod.assignment.mode || "upload";
                    mAssignmentInstructions.value = mod.assignment.instructions || "";

                    const isQuiz = mod.assignment.mode === "quiz";
                    mUploadFormatsBox.style.display = isQuiz ? "none" : "flex";
                    mQuizBuilderBox.style.display = isQuiz ? "flex" : "none";

                    if (isQuiz) {
                        (mod.assignment.questions || []).forEach((q) =>
                            appendQuizQuestionCard(moduleQuizQuestionsList, q)
                        );
                    }
                } else {
                    mHasAssignmentCheck.checked = false;
                    mAssignmentFieldsGroup.style.display = "none";
                }

                if (mod.zoomSession) {
                    mHasZoomCheck.checked = true;
                    mZoomFieldsGroup.style.display = "grid";
                    mZoomUrlInput.value = mod.zoomSession.url;
                    mZoomDateInput.value = mod.zoomSession.date;
                    mZoomTimeInput.value = mod.zoomSession.time;
                    mZoomDurationInput.value = mod.zoomSession.duration;
                } else {
                    mHasZoomCheck.checked = false;
                    mZoomFieldsGroup.style.display = "none";
                }
            }
        } else {
            moduleModalHeading.textContent = "Crear nuevo módulo";
            mHasAssignmentCheck.checked = false;
            mAssignmentFieldsGroup.style.display = "none";
            mUploadFormatsBox.style.display = "flex";
            mQuizBuilderBox.style.display = "none";
            mHasZoomCheck.checked = false;
            mZoomFieldsGroup.style.display = "none";
        }

        moduleEditorModal.classList.add("is-open");
    }

    if (openAddModuleBtn) openAddModuleBtn.addEventListener("click", () => openModuleEditor(""));
    if (closeModuleModalBtn) {
        closeModuleModalBtn.addEventListener("click", () => moduleEditorModal.classList.remove("is-open"));
    }

    if (moduleEditorForm) {
        moduleEditorForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const checkedFormats = Array.from(
                moduleEditorForm.querySelectorAll("input[name='mFormatOpt']:checked")
            ).map((cb) => cb.value);

            const res = store.saveOrUpdateModule(openedCourseId, {
                id: editModuleIdInput.value || null,
                title: mTitleInput.value,
                description: mDescInput.value,
                content: mContentInput.value,
                hasAssignment: mHasAssignmentCheck.checked,
                assignmentTitle: mAssignmentTitle.value,
                assignmentMode: mAssignmentModeSelect.value,
                assignmentInstructions: mAssignmentInstructions.value,
                allowedFormats: checkedFormats,
                quizQuestions: collectQuizQuestionsFromContainer(moduleQuizQuestionsList),
                hasZoom: mHasZoomCheck.checked,
                zoomUrl: mZoomUrlInput.value,
                zoomDate: mZoomDateInput.value,
                zoomTime: mZoomTimeInput.value,
                zoomDuration: mZoomDurationInput.value
            });

            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            moduleEditorModal.classList.remove("is-open");
            renderCourseDetail();
            showToast("success", "Módulo guardado correctamente.");
        });
    }

    /* ==========================================================================
       7. ASISTENCIA PRESENCIAL
       ========================================================================== */
    function openAttendanceChecklistModal(course, modId) {
        pendingAttendanceModuleId = modId;
        const enrolled = store.getEnrolledStudentsForCourse(course.id);

        if (enrolled.length === 0) {
            attendanceStudentsChecklist.innerHTML = `<p style="font-size:0.84rem; color:var(--text-muted);">No hay alumnos inscritos aún.</p>`;
        } else {
            attendanceStudentsChecklist.innerHTML = enrolled
                .map(
                    (stu) => `
                    <label style="display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:12px; background:var(--bg-input); cursor:pointer;">
                        <input type="checkbox" value="${escapeHTML(stu.studentEmail)}" checked />
                        <span><strong>${escapeHTML(stu.studentName)}</strong> (${escapeHTML(stu.studentEmail)})</span>
                    </label>
                `
                )
                .join("");
        }
        attendanceModal.classList.add("is-open");
    }

    if (closeAttendanceModalBtn) {
        closeAttendanceModalBtn.addEventListener("click", () => attendanceModal.classList.remove("is-open"));
    }

    if (confirmAttendanceCloseBtn) {
        confirmAttendanceCloseBtn.addEventListener("click", () => {
            const checkedEmails = Array.from(
                attendanceStudentsChecklist.querySelectorAll("input[type='checkbox']:checked")
            ).map((cb) => cb.value);

            store.finalizeCourseModule(openedCourseId, pendingAttendanceModuleId, checkedEmails);
            attendanceModal.classList.remove("is-open");
            renderCourseDetail();
            showToast("success", `Módulo finalizado y ${checkedEmails.length} código(s) enviados.`);
        });
    }

    const params = new URLSearchParams(window.location.search);
    renderCatalog();

    if (params.get("action") === "create" && isTeacher) {
        openCreateModal();
    } else if (params.get("course")) {
        openCourseDetail(params.get("course"));
    }
})();