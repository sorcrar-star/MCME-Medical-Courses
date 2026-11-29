/* ==========================================================================
   MCME Medical Courses - Controlador del Hub de Cursos y Módulos
   Archivo: cursos/cursos.js
   Versión: v0.7.0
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
    const courseHeroContainer = document.getElementById("courseHeroContainer");
    const openAddModuleBtn = document.getElementById("openAddModuleBtn");
    const modulesListContainer = document.getElementById("modulesListContainer");

    // Modal Crear Curso
    const createCourseModal = document.getElementById("createCourseModal");
    const closeCreateCourseModalBtn = document.getElementById("closeCreateCourseModalBtn");
    const cancelCreateCourseBtn = document.getElementById("cancelCreateCourseBtn");
    const createCourseForm = document.getElementById("createCourseForm");
    const cTitleInput = document.getElementById("cTitleInput");
    const templateDetectedBanner = document.getElementById("templateDetectedBanner");
    const applyTemplateBtn = document.getElementById("applyTemplateBtn");
    const vectorPickerGroup = document.getElementById("vectorPickerGroup");
    const cTagSearchInput = document.getElementById("cTagSearchInput");
    const selectedTagsContainer = document.getElementById("selectedTagsContainer");
    const tagSuggestionsBar = document.getElementById("tagSuggestionsBar");
    const cInstructorInput = document.getElementById("cInstructorInput");

    // Modal Módulo
    const moduleEditorModal = document.getElementById("moduleEditorModal");
    const moduleModalHeading = document.getElementById("moduleModalHeading");
    const closeModuleModalBtn = document.getElementById("closeModuleModalBtn");
    const moduleEditorForm = document.getElementById("moduleEditorForm");
    const editModuleIdInput = document.getElementById("editModuleIdInput");
    const mTitleInput = document.getElementById("mTitleInput");
    const mDescInput = document.getElementById("mDescInput");
    const mContentInput = document.getElementById("mContentInput");
    const mHasZoomCheck = document.getElementById("mHasZoomCheck");
    const mZoomFieldsGroup = document.getElementById("mZoomFieldsGroup");
    const mZoomUrlInput = document.getElementById("mZoomUrlInput");
    const mZoomDateInput = document.getElementById("mZoomDateInput");
    const mZoomTimeInput = document.getElementById("mZoomTimeInput");
    const mZoomDurationInput = document.getElementById("mZoomDurationInput");

    // Modal Solicitudes y Asistencia
    const enrollRequestsModal = document.getElementById("enrollRequestsModal");
    const closeEnrollRequestsBtn = document.getElementById("closeEnrollRequestsBtn");
    const enrollRequestsBody = document.getElementById("enrollRequestsBody");

    const attendanceModal = document.getElementById("attendanceModal");
    const closeAttendanceModalBtn = document.getElementById("closeAttendanceModalBtn");
    const attendanceStudentsChecklist = document.getElementById("attendanceStudentsChecklist");
    const confirmAttendanceCloseBtn = document.getElementById("confirmAttendanceCloseBtn");

    let searchQuery = "";
    let selectedIconKey = "cardio";
    let selectedTags = [];
    let matchedTemplate = null;
    let openedCourseId = null;
    let pendingAttendanceModuleId = null;
    let toastTimer = null;

    function showToast(type, message) {
        if (!coursesToast) return;
        coursesToast.className = `alert-banner is-visible alert-banner--${type}`;
        coursesToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            coursesToast.className = "alert-banner";
        }, 4200);
    }

    window.addEventListener("mcme:notify", (event) => {
        if (event.detail && event.detail.message) {
            showToast(event.detail.type || "info", event.detail.message);
        }
    });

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
       1. RENDERIZADO DEL CATÁLOGO (ACTIVOS ARRIBA + OTROS ABAJO)
       ========================================================================== */
    function renderEmblemHTML(course) {
        if (course.customImageUrl) {
            return `<div class="course-emblem"><img src="${course.customImageUrl}" alt="" /></div>`;
        }
        return `<div class="course-emblem" style="font-size: 1.5rem;">${ICONS_MAP[course.iconKey] || "🩺"}</div>`;
    }

    function buildCourseCardElement(course, isUserActive) {
        const card = document.createElement("article");
        card.className = "hub-course-card";

        const approvedCount = store.getApprovedCountForCourse(course.id);
        const enrollStatus = !isTeacher
            ? store.getStudentEnrollmentStatus(course.id, session.email)
            : "teacher";

        let actionHTML = "";
        if (isTeacher || enrollStatus === "approved") {
            actionHTML = `<button type="button" class="btn btn--primary btn--sm" data-enter-course="${course.id}">Entrar al aula</button>`;
        } else if (enrollStatus === "pending") {
            actionHTML = `<span class="c-pill">Solicitud enviada (Pendiente)</span>`;
        } else {
            actionHTML = `<button type="button" class="btn btn--secondary btn--sm" data-request-enroll="${course.id}">Solicitar inscripción</button>`;
        }

        card.innerHTML = `
            <div>
                <div class="hub-course-card__top">
                    ${renderEmblemHTML(course)}
                    <div>
                        <div class="course-pills-row">
                            <span class="c-pill ${course.kind === "laboratorio" ? "c-pill--lab" : ""}">
                                ${course.kind === "laboratorio" ? "Laboratorio" : "Curso"}
                            </span>
                            <span class="c-pill ${course.modality === "Presencial" ? "c-pill--presencial" : ""}">
                                ${course.modality}
                            </span>
                            ${course.hasCertificate ? `<span class="c-pill">🎓 Certificado</span>` : ""}
                        </div>
                        <h3 class="hub-course-card__title">${course.title}</h3>
                    </div>
                </div>

                <p class="hub-course-card__meta" style="margin-top: 12px;">
                    <strong>Imparte:</strong> ${course.instructor} · <strong>Horas:</strong> ${course.totalHours}h · <strong>Mín. aprobatoria:</strong> ${course.minPassingGrade}
                </p>
                <p class="hub-course-card__meta">
                    📅 ${course.startDate} al ${course.endDate} · Cupo: ${approvedCount}/${course.maxEnrollments}
                </p>
                <div class="course-pills-row" style="margin-top: 8px;">
                    ${(course.tags || []).map((t) => `<span class="c-pill">#${t}</span>`).join("")}
                </div>
            </div>

            <div class="hub-course-card__footer">
                <span style="font-size: 0.78rem; color: var(--text-muted);">
                    ${(course.modules || []).length} de ${course.plannedModulesCount} módulos creados
                </span>
                ${actionHTML}
            </div>
        `;

        const enterBtn = card.querySelector("[data-enter-course]");
        if (enterBtn) {
            enterBtn.addEventListener("click", () => openCourseDetail(course.id));
        }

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
                                    : "Revisa abajo las recomendaciones y solicita acceso a un curso para que el profesor apruebe tu entrada."
                            }
                        </p>
                    </div>
                `;
            } else {
                activeList.forEach((c) => activeCoursesGrid.appendChild(buildCourseCardElement(c, true)));
            }
        }

        if (otherCoursesGrid) {
            otherCoursesGrid.innerHTML = "";
            if (otherList.length === 0) {
                otherCoursesGrid.innerHTML = `
                    <div class="soft-pending-box" style="grid-column: 1 / -1;">
                        <span class="soft-pending-box__title">No hay otros cursos recomendados por mostrar</span>
                        <p class="soft-pending-box__note">Conforme se publiquen más cursos y laboratorios aparecerán aquí.</p>
                    </div>
                `;
            } else {
                otherList.forEach((c) => otherCoursesGrid.appendChild(buildCourseCardElement(c, false)));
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
       2. CREADOR DE CURSOS CON ETIQUETAS MÉDICAS Y PLANTILLAS REUTILIZABLES
       ========================================================================== */
    function renderSelectedTags() {
        if (!selectedTagsContainer) return;
        selectedTagsContainer.innerHTML = selectedTags
            .map(
                (tag) => `
                <span class="tag-chip-removable">
                    #${tag}
                    <button type="button" data-remove-tag="${tag}" style="font-weight:800;">✕</button>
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
                (sug) => `<button type="button" class="tag-suggestion-btn" data-add-tag="${sug}">+ ${sug}</button>`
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

    // Detección inteligente si el título coincide con un curso guardado previamente
    if (cTitleInput) {
        cTitleInput.addEventListener("input", () => {
            const tpl = store.findCourseTemplateByTitle(cTitleInput.value);
            matchedTemplate = tpl;
            if (templateDetectedBanner) {
                templateDetectedBanner.classList.toggle("is-visible", Boolean(tpl));
            }
        });
    }

    if (applyTemplateBtn) {
        applyTemplateBtn.addEventListener("click", () => {
            if (!matchedTemplate) return;
            document.getElementById("cKindSelect").value = matchedTemplate.kind;
            document.getElementById("cModalitySelect").value = matchedTemplate.modality;
            document.getElementById("cCustomImageInput").value = matchedTemplate.customImageUrl || "";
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

            selectedTags = [...(matchedTemplate.tags || [])];
            selectedIconKey = matchedTemplate.iconKey || "cardio";
            renderSelectedTags();
            templateDetectedBanner.classList.remove("is-visible");
            showToast("info", "Plantilla cargada. Ahora solo define fecha de inicio, fecha final y ajusta el temario.");
        });
    }

    function openCreateModal() {
        if (!createCourseModal) return;
        selectedTags = [];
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

            const payload = {
                title: cTitleInput.value,
                kind: document.getElementById("cKindSelect").value,
                modality: document.getElementById("cModalitySelect").value,
                iconKey: selectedIconKey,
                customImageUrl: document.getElementById("cCustomImageInput").value,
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
                libraryLinks: libraryRaw.split("\n").map((s) => s.trim()).filter(Boolean)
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
       3. SOLICITUDES DE ACCESO (PROFESOR)
       ========================================================================== */
    function renderEnrollmentRequestsModal() {
        if (!enrollRequestsBody) return;
        const pending = store.getPendingEnrollmentRequests(session.email);
        updatePendingCounter();

        if (pending.length === 0) {
            enrollRequestsBody.innerHTML = `<p style="font-size:0.86rem; color:var(--text-secondary);">No hay solicitudes pendientes de alumnos en este momento.</p>`;
            return;
        }

        enrollRequestsBody.innerHTML = pending
            .map(
                (req) => `
                <div class="module-zoom-banner">
                    <div>
                        <strong style="font-size:0.9rem;">${req.studentName}</strong>
                        <p style="font-size:0.78rem; color:var(--text-secondary);">${req.studentEmail} · Curso: <strong>${req.courseTitle}</strong></p>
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
       4. AULA DEL CURSO, MÓDULOS, ZOOM, COMENTARIOS Y ASISTENCIA PRESENCIAL
       ========================================================================== */
    function openCourseDetail(courseId) {
        const course = store.getCourseById(courseId);
        if (!course) return;

        if (!isTeacher && store.getStudentEnrollmentStatus(courseId, session.email) !== "approved") {
            showToast("error", "Debes contar con inscripción aprobada para entrar a los módulos.");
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

    function renderCourseDetail() {
        const course = store.getCourseById(openedCourseId);
        if (!course || !courseHeroContainer || !modulesListContainer) return;

        const enrolledStudents = store.getEnrolledStudentsForCourse(course.id);
        const isPresencial = course.modality === "Presencial";

        courseHeroContainer.innerHTML = `
            <div class="hub-course-card__top">
                ${renderEmblemHTML(course)}
                <div>
                    <div class="course-pills-row">
                        <span class="c-pill">${course.kind.toUpperCase()}</span>
                        <span class="c-pill c-pill--presencial">Modalidad: ${course.modality}</span>
                        <span class="c-pill">${course.hasCertificate ? "🎓 Con Certificado" : "Sin Certificado"}</span>
                        <span class="c-pill">Mínima aprobatoria: ${course.minPassingGrade}</span>
                    </div>
                    <h1 style="font-size: 1.6rem; font-weight: 800;">${course.title}</h1>
                    <p class="hub-course-card__meta">
                        Imparte: <strong>${course.instructor}</strong> · ${course.totalHours} horas · Vigencia: ${course.startDate} a ${course.endDate} · Inscritos: ${enrolledStudents.length}/${course.maxEnrollments}
                    </p>
                </div>
            </div>

            ${
                isPresencial
                    ? `<div class="soft-pending-box"><span class="soft-pending-box__title">Modalidad Presencial Activa</span><p class="soft-pending-box__note">En esta modalidad cada módulo funciona como material de apoyo. El profesor pasa lista presencial y envía un código único para calificar tu asistencia.</p></div>`
                    : ""
            }

            ${course.syllabus ? `<p style="font-size:0.86rem; color:var(--text-secondary);"><strong>Temario:</strong> ${course.syllabus}</p>` : ""}
            ${course.learningOutcomes ? `<p style="font-size:0.86rem; color:var(--text-secondary);"><strong>Qué aprenderás:</strong> ${course.learningOutcomes}</p>` : ""}

            ${
                (course.supportLinks || []).length > 0 || (course.libraryLinks || []).length > 0
                    ? `
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${(course.supportLinks || []).map((l) => `<a href="${l}" target="_blank" rel="noopener" class="btn-see-more">🔗 Material de apoyo</a>`).join("")}
                    ${(course.libraryLinks || []).map((b) => `<a href="../libreria/libreria.html" class="btn-see-more">📖 Librería: ${b}</a>`).join("")}
                </div>
            `
                    : ""
            }
        `;

        const modules = course.modules || [];
        if (modules.length === 0) {
            modulesListContainer.innerHTML = `
                <div class="soft-pending-box">
                    <span class="soft-pending-box__title">Aún no se han agregado módulos</span>
                    <p class="soft-pending-box__note">
                        ${isTeacher ? "Haz clic en '+ Crear módulo' para estructurar la primera clase." : "El profesor publicará los módulos próximamente."}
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

            let studentActionHTML = "";
            if (!isTeacher) {
                if (isPresencial) {
                    studentActionHTML = isCompletedByStudent
                        ? `<span class="c-pill c-pill--presencial">✓ Asistencia presencial calificada</span>`
                        : `
                            <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
                                <input type="text" class="b-input" style="max-width:190px; padding:7px 11px;" placeholder="Código ASIS-..." data-attendance-input="${mod.id}" />
                                <button type="button" class="btn btn--primary btn--sm" data-verify-attendance="${mod.id}">
                                    Registrar asistencia
                                </button>
                            </div>
                        `;
                } else {
                    studentActionHTML = `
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
                            Fecha: ${mod.zoomSession.date} · Hora: ${mod.zoomSession.time} · Duración: ${mod.zoomSession.duration}
                        </p>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <a href="${mod.zoomSession.url}" target="_blank" rel="noopener" class="btn btn--primary btn--sm">Abrir Zoom</a>
                        <button type="button" class="btn btn--secondary btn--sm" data-schedule-zoom="${mod.id}">
                            📅 Agendar Zoom en mi calendario
                        </button>
                    </div>
                </div>
            `
                : "";

            modEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px;">
                    <div>
                        <span class="c-pill">${isPresencial ? "Material de apoyo presencial" : "Módulo obligatorio"}</span>
                        <h3 style="font-size:1.18rem; font-weight:800; margin-top:6px;">${mod.title}</h3>
                        <p style="font-size:0.86rem; color:var(--text-secondary); margin-top:3px;">${mod.description}</p>
                    </div>
                    ${teacherActionsHTML}
                </div>

                ${mod.content ? `<div style="font-size:0.88rem; line-height:1.55; white-space:pre-line;">${mod.content}</div>` : ""}

                ${zoomHTML}

                <div>${studentActionHTML}</div>

                <!-- Mensajes / Comentarios al final del módulo -->
                <div class="module-comments-box">
                    <strong style="font-size:0.82rem; color:var(--text-secondary);">Mensajes del módulo (${(mod.comments || []).length})</strong>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${(mod.comments || [])
                            .map(
                                (cm) => `
                            <div class="comment-bubble">
                                <strong>${cm.authorName}</strong> <span style="font-size:0.72rem; color:var(--text-muted);">(${cm.authorRole === "teacher" ? "Profesor" : "Alumno"} · ${cm.dateLabel})</span>
                                <p style="margin-top:2px;">${cm.text}</p>
                            </div>
                        `
                            )
                            .join("")}
                    </div>
                    <form class="quick-note-box" data-comment-form="${mod.id}" style="display:flex; gap:8px;">
                        <input type="text" class="b-input" placeholder="Escribe una duda o aporte sobre este módulo..." required />
                        <button type="submit" class="btn btn--secondary btn--sm">Enviar</button>
                    </form>
                </div>
            `;

            modulesListContainer.appendChild(modEl);
        });

        // Eventos dinámicos de módulos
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
                    showToast("info", "Tiempo del módulo finalizado oficialmente.");
                }
            });
        });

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

    // Editor de Módulo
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

        if (moduleId) {
            const mod = (course.modules || []).find((m) => m.id === moduleId);
            if (mod) {
                moduleModalHeading.textContent = "Editar módulo";
                mTitleInput.value = mod.title;
                mDescInput.value = mod.description;
                mContentInput.value = mod.content || "";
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
            const res = store.saveOrUpdateModule(openedCourseId, {
                id: editModuleIdInput.value || null,
                title: mTitleInput.value,
                description: mDescInput.value,
                content: mContentInput.value,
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

    // Modal de Pase de Lista Presencial
    function openAttendanceChecklistModal(course, modId) {
        pendingAttendanceModuleId = modId;
        const enrolled = store.getEnrolledStudentsForCourse(course.id);

        if (enrolled.length === 0) {
            attendanceStudentsChecklist.innerHTML = `<p style="font-size:0.84rem; color:var(--text-muted);">Aún no hay alumnos con inscripción aprobada en este curso presencial.</p>`;
        } else {
            attendanceStudentsChecklist.innerHTML = enrolled
                .map(
                    (stu) => `
                    <label style="display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:12px; background:var(--bg-input); cursor:pointer;">
                        <input type="checkbox" value="${stu.studentEmail}" checked />
                        <span><strong>${stu.studentName}</strong> (${stu.studentEmail})</span>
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
            showToast("success", `Módulo cerrado y ${checkedEmails.length} código(s) de asistencia enviados.`);
        });
    }

    // Parámetros directos por URL (?course=... o ?action=create)
    const params = new URLSearchParams(window.location.search);
    renderCatalog();

    if (params.get("action") === "create" && isTeacher) {
        openCreateModal();
    } else if (params.get("course")) {
        openCourseDetail(params.get("course"));
    }
})();