/* ==========================================================================
   MCME Medical Courses - Controlador del Módulo de Tareas (Alumno y Profesor)
   Archivo: tareas/tareas.js
   Versión: v1.4.0
   Propósito:
   - Alumno: Ver todas las tareas de sus cursos activos, filtrar trabajos
     entregados cargando las observaciones del profesor, solicitar apoyo al
     profesor con 1 botón y consultar "Tareas de cursos cerrados".
   - Profesor: Acceso rápido a sus cursos activos (los cerrados no se listan
     aquí), mostrando directamente el nombre de usuario + su tarea por curso
     para calificar/observar al instante y atendiendo solicitudes de apoyo con
     prioridad alta arriba de todo.
   ========================================================================== */

(function initTasksModule() {
  const SESSION_KEY = "mcme_active_session_v1";
  const store = window.MCME_ACADEMIC_STORE;

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  const session = getSession();
  if (!session) {
    window.location.replace("../login/login.html");
    return;
  }
  if (!store) return;

  const isTeacher = session.role === "teacher";
  const toastEl = document.getElementById("tasksToast");
  const studentRoot = document.getElementById("studentTasksRoot");
  const teacherRoot = document.getElementById("teacherTasksRoot");

  const modalBackdrop = document.getElementById("taskActionModalBackdrop");
  const modalTitle = document.getElementById("taskModalTitle");
  const modalBody = document.getElementById("taskModalBody");
  const closeModalBtn = document.getElementById("closeTaskModalBtn");

  let toastTimer = null;

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(type, message) {
    if (!toastEl) return;
    toastEl.className = `alert-banner is-visible alert-banner--${type}`;
    toastEl.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.className = "alert-banner";
    }, 4300);
  }

  function openModal(titleText, innerHTML) {
    if (!modalBackdrop || !modalTitle || !modalBody) return;
    modalTitle.textContent = titleText;
    modalBody.innerHTML = innerHTML;
    modalBackdrop.classList.add("is-open");
    modalBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove("is-open");
    modalBackdrop.setAttribute("aria-hidden", "true");
    modalBody.innerHTML = "";
  }

  if (closeModalBtn) closeModalBtn.addEventListener("click", closeModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
  }

  /* ==========================================================================
     MODO 1: ESTUDIANTE
     ========================================================================== */
  function initStudentExperience() {
    studentRoot.style.display = "flex";

    const stuCourseFilterSelect = document.getElementById("stuCourseFilterSelect");
    const stuSearchInput = document.getElementById("stuSearchInput");
    const stuAssignedCount = document.getElementById("stuAssignedCount");
    const stuSubmittedCount = document.getElementById("stuSubmittedCount");
    const stuClosedCount = document.getElementById("stuClosedCount");

    const stuAssignedList = document.getElementById("stuAssignedList");
    const stuSubmittedList = document.getElementById("stuSubmittedList");
    const stuClosedList = document.getElementById("stuClosedList");

    const tabBtns = studentRoot.querySelectorAll("[data-stu-tab]");
    const panels = {
      assigned: document.getElementById("stuPanelAssigned"),
      submitted: document.getElementById("stuPanelSubmitted"),
      closed: document.getElementById("stuPanelClosed")
    };

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-stu-tab");
        tabBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        Object.entries(panels).forEach(([k, el]) => {
          if (el) el.classList.toggle("is-active", k === target);
        });
      });
    });

    function collectStudentTasksData() {
      const activeCourses = store.getActiveCoursesForUser(session);
      const closedCourses = store.getClosedCoursesForUser(session);
      const allEnrolledCourses = [...activeCourses, ...closedCourses];
      const helpRequests = store.getTaskHelpRequestsForStudent(session.email);

      const prevCourseVal = stuCourseFilterSelect.value || "all";
      stuCourseFilterSelect.innerHTML =
        `<option value="all">Todos mis cursos (${allEnrolledCourses.length})</option>` +
        allEnrolledCourses
          .map(
            (c) =>
              `<option value="${escapeHTML(c.id)}" ${c.id === prevCourseVal ? "selected" : ""}>${escapeHTML(c.title)} ${store.isCourseClosed(c) ? "(Cerrado)" : "(Activo)"}</option>`
          )
          .join("");

      const assignedActive = [];
      const submittedWorks = [];
      const closedCourseTasks = [];

      activeCourses.forEach((course) => {
        (course.modules || []).forEach((mod) => {
          if (!mod.assignment || !mod.assignment.enabled) return;
          const sub = store.getStudentSubmissionForModule(course.id, mod.id, session.email);
          const helpReq = helpRequests.find((r) => r.courseId === course.id && r.moduleId === mod.id);
          const item = { course, mod, assignment: mod.assignment, submission: sub, helpReq, isClosedCourse: false };
          assignedActive.push(item);
          if (sub) submittedWorks.push(item);
        });
      });

      closedCourses.forEach((course) => {
        (course.modules || []).forEach((mod) => {
          if (!mod.assignment || !mod.assignment.enabled) return;
          const sub = store.getStudentSubmissionForModule(course.id, mod.id, session.email);
          const helpReq = helpRequests.find((r) => r.courseId === course.id && r.moduleId === mod.id);
          const item = { course, mod, assignment: mod.assignment, submission: sub, helpReq, isClosedCourse: true };
          closedCourseTasks.push(item);
          if (sub) submittedWorks.push(item);
        });
      });

      return { assignedActive, submittedWorks, closedCourseTasks };
    }

    function matchesFilters(item) {
      const cFilter = stuCourseFilterSelect.value || "all";
      const q = String(stuSearchInput.value || "").trim().toLowerCase();
      if (cFilter !== "all" && item.course.id !== cFilter) return false;
      if (!q) return true;
      const hay = `${item.course.title} ${item.mod.title} ${item.assignment.title} ${item.assignment.instructions || ""}`.toLowerCase();
      return hay.includes(q);
    }

    function buildObservationsHTML(sub, idxKey) {
      if (!sub) return "";
      const hasObs = Boolean(sub.teacherFeedback) || (Array.isArray(sub.observationsHistory) && sub.observationsHistory.length > 0);
      if (!hasObs) {
        return `<p style="font-size:0.8rem; color:var(--text-muted);">El profesor aún no ha dejado observaciones escritas en esta entrega.</p>`;
      }

      const historyItems = Array.isArray(sub.observationsHistory) && sub.observationsHistory.length > 0
        ? sub.observationsHistory
        : [{ text: sub.teacherFeedback, author: "Catedrático", dateLabel: sub.gradedAtLabel || sub.submittedAtLabel || "" }];

      const listMarkup = historyItems
        .map(
          (h) => `
            <div class="task-observation-box">
              <strong>👨‍⚕️ ${escapeHTML(h.author || "Observación del Profesor")}${h.dateLabel ? ` · ${escapeHTML(h.dateLabel)}` : ""}:</strong>
              <p style="margin-top:4px;">${escapeHTML(h.text)}</p>
            </div>
          `
        )
        .join("");

      return `
        <div>
          <button type="button" class="btn-see-more" data-toggle-obs="${escapeHTML(idxKey)}">
            💬 Cargar observaciones del profesor (${historyItems.length}) ▾
          </button>
          <div id="obsDrawer-${escapeHTML(idxKey)}" class="card-more-panel">
            ${listMarkup}
          </div>
        </div>
      `;
    }

    function renderStudentPanels() {
      const data = collectStudentTasksData();
      stuAssignedCount.textContent = String(data.assignedActive.length);
      stuSubmittedCount.textContent = String(data.submittedWorks.length);
      stuClosedCount.textContent = String(data.closedCourseTasks.length);

      // 1. Pestaña Tareas de Cursos Activos
      const filteredAssigned = data.assignedActive.filter(matchesFilters);
      stuAssignedList.innerHTML = filteredAssigned.length
        ? filteredAssigned
            .map((item, i) => {
              const sub = item.submission;
              const statusBadge = sub
                ? sub.status === "graded"
                  ? `<span class="task-pill task-pill--graded">✓ Calificada: ${sub.grade}/10</span>`
                  : `<span class="task-pill task-pill--pending">⏳ Entregada · En revisión</span>`
                : `<span class="task-pill">Pendiente de entrega</span>`;

              const helpBanner = item.helpReq
                ? item.helpReq.status === "open"
                  ? `<div class="task-observation-box" style="border-left-color:#ef4444;"><strong>🚨 Solicitud de apoyo enviada con prioridad:</strong> "${escapeHTML(item.helpReq.message)}" (En espera del profesor)</div>`
                  : `<div class="task-observation-box" style="border-left-color:#10b981;"><strong>✓ Orientación de tu profesor (${escapeHTML(item.helpReq.repliedBy || "Docente")}):</strong> "${escapeHTML(item.helpReq.teacherReply)}"</div>`
                : "";

              return `
                <article class="task-card">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                    <span class="task-pill">📚 ${escapeHTML(item.course.title)}</span>
                    ${statusBadge}
                  </div>
                  <div>
                    <span style="font-size:0.75rem; color:var(--text-muted); font-weight:700;">Módulo: ${escapeHTML(item.mod.title)}</span>
                    <h3 style="font-size:1.06rem; font-weight:800; margin-top:2px;">${escapeHTML(item.assignment.title)}</h3>
                    <p style="font-size:0.84rem; color:var(--text-secondary); margin-top:5px;">
                      ${escapeHTML(item.assignment.instructions || "Revisa las indicaciones clínicas del módulo y sube tu desarrollo.")}
                    </p>
                  </div>

                  ${helpBanner}
                  ${sub ? buildObservationsHTML(sub, `asg-${i}`) : ""}

                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:auto; padding-top:10px; border-top:1px solid var(--border-subtle);">
                    <button
                      type="button"
                      class="btn btn--secondary btn--sm"
                      data-ask-help-course="${escapeHTML(item.course.id)}"
                      data-ask-help-mod="${escapeHTML(item.mod.id)}"
                    >
                      🙋 Solicitar apoyo al profesor
                    </button>

                    ${
                      item.assignment.mode === "quiz"
                        ? `<a href="../cursos/cursos.html?course=${encodeURIComponent(item.course.id)}" class="btn btn--primary btn--sm" style="text-decoration:none;">${sub ? "Ver formulario →" : "Responder formulario →"}</a>`
                        : `<button type="button" class="btn btn--primary btn--sm" data-quick-submit-course="${escapeHTML(item.course.id)}" data-quick-submit-mod="${escapeHTML(item.mod.id)}">${sub ? "Actualizar entrega" : "Entregar tarea aquí"}</button>`
                    }
                  </div>
                </article>
              `;
            })
            .join("")
        : `<div class="soft-pending-box" style="grid-column:1/-1;"><span class="soft-pending-box__title">No hay tareas activas con este filtro</span><p class="soft-pending-box__note">Cuando tus catedráticos publiquen tareas en tus cursos activos aparecerán aquí automáticamente.</p></div>`;

      // 2. Pestaña Trabajos Entregados y Observaciones
      const filteredSubmitted = data.submittedWorks.filter(matchesFilters);
      stuSubmittedList.innerHTML = filteredSubmitted.length
        ? filteredSubmitted
            .map((item, i) => {
              const sub = item.submission;
              return `
                <article class="task-card">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <span class="task-pill">${escapeHTML(item.course.title)} ${item.isClosedCourse ? "(Cerrado)" : ""}</span>
                    ${
                      sub.status === "graded"
                        ? `<span class="task-pill task-pill--graded">Calificación: ${sub.grade} / 10</span>`
                        : `<span class="task-pill task-pill--pending">Pendiente de calificar</span>`
                    }
                  </div>
                  <div>
                    <h3 style="font-size:1.05rem; font-weight:800;">${escapeHTML(item.assignment.title)}</h3>
                    <p style="font-size:0.78rem; color:var(--text-muted);">Módulo: ${escapeHTML(item.mod.title)} · Entregado: ${escapeHTML(sub.submittedAtLabel || "")}</p>
                  </div>
                  <div style="padding:10px 12px; border-radius:12px; background:var(--bg-input); font-size:0.82rem;">
                    <strong>Tu trabajo enviado:</strong>
                    <p style="margin-top:3px; color:var(--text-secondary);">
                      ${sub.fileName ? `📎 Archivo: <strong>${escapeHTML(sub.fileName)}</strong> (${escapeHTML(sub.fileSizeLabel || "adjunto")})<br/>` : ""}
                      ${sub.textResponse ? escapeHTML(sub.textResponse) : sub.mode === "quiz" ? "Formulario autocalificable respondido." : ""}
                    </p>
                  </div>
                  ${buildObservationsHTML(sub, `sub-${i}`)}
                </article>
              `;
            })
            .join("")
        : `<div class="soft-pending-box" style="grid-column:1/-1;"><span class="soft-pending-box__title">Aún no tienes trabajos entregados</span><p class="soft-pending-box__note">Tus tareas enviadas y las observaciones que deje tu profesor se concentrarán en esta pestaña.</p></div>`;

      // 3. Pestaña Tareas de Cursos Cerrados
      const filteredClosed = data.closedCourseTasks.filter(matchesFilters);
      stuClosedList.innerHTML = filteredClosed.length
        ? filteredClosed
            .map((item, i) => {
              const sub = item.submission;
              return `
                <article class="task-card">
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <span class="task-pill">🗄️ Curso Cerrado · ${escapeHTML(item.course.title)}</span>
                    ${
                      sub && sub.grade !== null
                        ? `<span class="task-pill task-pill--graded">Nota final: ${sub.grade}/10</span>`
                        : `<span class="task-pill">Sin entrega registrada</span>`
                    }
                  </div>
                  <div>
                    <h3 style="font-size:1.04rem; font-weight:800;">${escapeHTML(item.assignment.title)}</h3>
                    <p style="font-size:0.82rem; color:var(--text-secondary); margin-top:4px;">Módulo: ${escapeHTML(item.mod.title)}</p>
                  </div>
                  ${sub ? buildObservationsHTML(sub, `cls-${i}`) : ""}
                </article>
              `;
            })
            .join("")
        : `<div class="soft-pending-box" style="grid-column:1/-1;"><span class="soft-pending-box__title">Sin tareas en cursos cerrados</span><p class="soft-pending-box__note">Cuando un curso concluya su ciclo académico, su historial de tareas y observaciones se archivará aquí para tu consulta permanente.</p></div>`;

      // Bindings de botones de observaciones, ayuda y entrega rápida
      studentRoot.querySelectorAll("[data-toggle-obs]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.getAttribute("data-toggle-obs");
          const drawer = document.getElementById(`obsDrawer-${key}`);
          if (drawer) drawer.classList.toggle("is-expanded");
        });
      });

      studentRoot.querySelectorAll("[data-ask-help-course]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const courseId = btn.getAttribute("data-ask-help-course");
          const moduleId = btn.getAttribute("data-ask-help-mod");
          const course = store.getCourseById(courseId);
          const mod = course && (course.modules || []).find((m) => m.id === moduleId);
          if (!course || !mod) return;

          openModal(
            `🙋 Solicitar Apoyo Prioritario · ${mod.assignment.title}`,
            `
              <p style="font-size:0.84rem; color:var(--text-secondary);">
                Tu solicitud aparecerá <strong>con prioridad alta</strong> en el panel de Tareas del profesor <strong>${escapeHTML(course.instructor)}</strong>.
              </p>
              <div class="t-field">
                <label for="helpMsgTextarea">¿En qué punto de la tarea necesitas orientación?</label>
                <textarea id="helpMsgTextarea" class="t-textarea" rows="3" placeholder="Ej. Tengo duda sobre los criterios diagnósticos que debo incluir en la tabla comparativa..."></textarea>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" id="sendHelpReqConfirmBtn" class="btn btn--primary btn--sm">Enviar con prioridad al profesor</button>
              </div>
            `
          );

          document.getElementById("sendHelpReqConfirmBtn").addEventListener("click", () => {
            const msg = document.getElementById("helpMsgTextarea").value;
            const res = store.requestTeacherHelpOnTask(session, { courseId, moduleId, message: msg });
            if (!res.ok) {
              showToast("error", res.message);
              return;
            }
            closeModal();
            renderStudentPanels();
            showToast("success", res.message);
          });
        });
      });

      studentRoot.querySelectorAll("[data-quick-submit-course]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const courseId = btn.getAttribute("data-quick-submit-course");
          const moduleId = btn.getAttribute("data-quick-submit-mod");
          const course = store.getCourseById(courseId);
          const mod = course && (course.modules || []).find((m) => m.id === moduleId);
          if (!course || !mod) return;
          const prevSub = store.getStudentSubmissionForModule(courseId, moduleId, session.email);

          openModal(
            `📤 Entregar Tarea · ${mod.assignment.title}`,
            `
              <p style="font-size:0.83rem; color:var(--text-secondary);">${escapeHTML(mod.assignment.instructions || "")}</p>
              <div class="t-field">
                <label for="quickSubText">Desarrollo escrito / notas clínicas</label>
                <textarea id="quickSubText" class="t-textarea" rows="4" placeholder="Escribe tu respuesta o comentario de entrega...">${escapeHTML((prevSub && prevSub.textResponse) || "")}</textarea>
              </div>
              <div class="t-field">
                <label for="quickSubFile">Adjuntar documento, PDF o imagen (opcional)</label>
                <input type="file" id="quickSubFile" class="t-input" />
              </div>
              <div style="display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" id="confirmQuickSubmitBtn" class="btn btn--primary btn--sm">Enviar tarea ahora</button>
              </div>
            `
          );

          document.getElementById("confirmQuickSubmitBtn").addEventListener("click", () => {
            const txt = document.getElementById("quickSubText").value;
            const fileInput = document.getElementById("quickSubFile");
            const file = fileInput.files && fileInput.files[0];

            const finalizeSend = (dataUrl, fName, fMime, fSize) => {
              const res = store.submitModuleUploadTask({
                courseId,
                moduleId,
                studentEmail: session.email,
                studentName: session.names,
                textResponse: txt,
                fileDataUrl: dataUrl || (prevSub && prevSub.fileDataUrl) || "",
                fileName: fName || (prevSub && prevSub.fileName) || "",
                fileMime: fMime || (prevSub && prevSub.fileMime) || "",
                fileSizeLabel: fSize || (prevSub && prevSub.fileSizeLabel) || ""
              });
              if (!res.ok) {
                showToast("error", res.message);
                return;
              }
              closeModal();
              renderStudentPanels();
              showToast("success", res.message);
            };

            if (file) {
              const reader = new FileReader();
              reader.onload = (ev) => {
                const kb = Math.max(1, Math.round(file.size / 1024));
                finalizeSend(ev.target.result, file.name, file.type, `${kb} KB`);
              };
              reader.readAsDataURL(file);
            } else {
              finalizeSend("", "", "", "");
            }
          });
        });
      });
    }

    stuCourseFilterSelect.addEventListener("change", renderStudentPanels);
    stuSearchInput.addEventListener("input", renderStudentPanels);
    renderStudentPanels();
  }

  /* ==========================================================================
     MODO 2: CATEDRÁTICO / PROFESOR (ALUMNOS Y TAREA POR CURSO ACTIVO)
     ========================================================================== */
  function initTeacherExperience() {
    teacherRoot.style.display = "flex";

    const teaActiveCourseSelect = document.getElementById("teaActiveCourseSelect");
    const teaStatusFilterSelect = document.getElementById("teaStatusFilterSelect");
    const teaStudentSearchInput = document.getElementById("teaStudentSearchInput");
    const closeActiveCourseBtn = document.getElementById("closeActiveCourseBtn");

    const teaRowsCount = document.getElementById("teaRowsCount");
    const teaPriorityCount = document.getElementById("teaPriorityCount");
    const teaPriorityAlertStrip = document.getElementById("teaPriorityAlertStrip");
    const teaStudentTaskRows = document.getElementById("teaStudentTaskRows");
    const teaPriorityFullList = document.getElementById("teaPriorityFullList");

    const tabBtns = teacherRoot.querySelectorAll("[data-tea-tab]");
    const panels = {
      grading: document.getElementById("teaPanelGrading"),
      priority: document.getElementById("teaPanelPriority")
    };

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-tea-tab");
        tabBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        Object.entries(panels).forEach(([k, el]) => {
          if (el) el.classList.toggle("is-active", k === target);
        });
      });
    });

    function renderTeacherWorkspace() {
      // Regla estricta: si el curso ya se cerró, desaparece de Tareas para el profesor
      const activeCourses = store.getActiveCoursesForUser(session);
      const priorityHelpList = store.getPriorityHelpRequestsForTeacher(session.email);

      teaPriorityCount.textContent = String(priorityHelpList.length);

      const prevSelectedCourse = teaActiveCourseSelect.value || "all";
      teaActiveCourseSelect.innerHTML =
        `<option value="all">Todos mis cursos activos (${activeCourses.length})</option>` +
        activeCourses
          .map(
            (c) =>
              `<option value="${escapeHTML(c.id)}" ${c.id === prevSelectedCourse ? "selected" : ""}>${escapeHTML(c.title)} (${escapeHTML(c.modality)})</option>`
          )
          .join("");

      if (closeActiveCourseBtn) {
        closeActiveCourseBtn.disabled = !teaActiveCourseSelect.value || teaActiveCourseSelect.value === "all";
      }

      // Franja de prioridad si hay alumnos solicitando apoyo
      if (priorityHelpList.length > 0) {
        teaPriorityAlertStrip.style.display = "flex";
        teaPriorityAlertStrip.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <strong style="color:#ef4444; font-size:0.95rem;">🚨 Prioridad Docente: Tienes ${priorityHelpList.length} solicitud(es) de apoyo en tareas sin responder</strong>
              <p style="font-size:0.82rem; color:var(--text-secondary);">Los alumnos con dudas activas aparecen fijados primero en tu lista o en la pestaña de Apoyo Prioritario.</p>
            </div>
            <button type="button" id="jumpPriorityTabBtn" class="btn btn--primary btn--sm">Atender solicitudes ahora →</button>
          </div>
        `;
        const jumpBtn = document.getElementById("jumpPriorityTabBtn");
        if (jumpBtn) {
          jumpBtn.addEventListener("click", () => {
            tabBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-tea-tab") === "priority"));
            panels.grading.classList.remove("is-active");
            panels.priority.classList.add("is-active");
          });
        }
      } else {
        teaPriorityAlertStrip.style.display = "none";
      }

      // Construir filas Alumno + Tarea por cada curso activo (en lugar de mostrar solo tarjetas de cursos)
      const selectedCourseId = teaActiveCourseSelect.value || "all";
      const statusFilter = teaStatusFilterSelect.value || "all";
      const query = String(teaStudentSearchInput.value || "").trim().toLowerCase();

      const targetCourses =
        selectedCourseId === "all"
          ? activeCourses
          : activeCourses.filter((c) => c.id === selectedCourseId);

      const studentTaskRows = [];

      targetCourses.forEach((course) => {
        const enrolledStudents = store.getEnrolledStudentsForCourse(course.id);
        const courseSubs = store.getSubmissionsForCourse(course.id);
        const taskModules = (course.modules || []).filter((m) => m.assignment && m.assignment.enabled);

        taskModules.forEach((mod) => {
          // Unimos alumnos inscritos + cualquier alumno que ya haya entregado
          const emailsSet = new Map();
          enrolledStudents.forEach((e) => {
            emailsSet.set(e.studentEmail.toLowerCase(), e.studentName || e.studentEmail);
          });
          courseSubs
            .filter((s) => s.moduleId === mod.id)
            .forEach((s) => {
              emailsSet.set(s.studentEmail.toLowerCase(), s.studentName || s.studentEmail);
            });

          emailsSet.forEach((studentName, studentEmail) => {
            const sub = courseSubs.find(
              (s) => s.moduleId === mod.id && s.studentEmail.toLowerCase() === studentEmail
            );
            const openHelp = priorityHelpList.find(
              (r) =>
                r.courseId === course.id &&
                r.moduleId === mod.id &&
                r.studentEmail.toLowerCase() === studentEmail
            );

            studentTaskRows.push({
              rowKey: `${course.id}__${mod.id}__${studentEmail}`,
              course,
              mod,
              assignment: mod.assignment,
              studentEmail,
              studentName,
              submission: sub || null,
              openHelp: openHelp || null
            });
          });
        });
      });

      // Ordenar poniendo SIEMPRE PRIMERO las solicitudes de apoyo prioritario, luego pendientes por calificar
      studentTaskRows.sort((a, b) => {
        if (a.openHelp && !b.openHelp) return -1;
        if (!a.openHelp && b.openHelp) return 1;
        const aPending = a.submission && a.submission.status === "pending_grade" ? 1 : 0;
        const bPending = b.submission && b.submission.status === "pending_grade" ? 1 : 0;
        return bPending - aPending;
      });

      const filteredRows = studentTaskRows.filter((r) => {
        if (statusFilter === "priority_help" && !r.openHelp) return false;
        if (statusFilter === "pending_grade" && (!r.submission || r.submission.status !== "pending_grade")) return false;
        if (statusFilter === "graded" && (!r.submission || r.submission.status !== "graded")) return false;
        if (statusFilter === "not_submitted" && r.submission) return false;
        if (!query) return true;
        const hay = `${r.studentName} ${r.studentEmail} ${r.course.title} ${r.assignment.title} ${r.mod.title}`.toLowerCase();
        return hay.includes(query);
      });

      teaRowsCount.textContent = String(filteredRows.length);

      if (!activeCourses.length) {
        teaStudentTaskRows.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__title">No tienes cursos activos vigentes</span><p class="soft-pending-box__note">Los cursos cerrados no se listan en Tareas. Crea un nuevo curso en "Cursos y Módulos" para recibir entregas.</p></div>`;
      } else if (!filteredRows.length) {
        teaStudentTaskRows.innerHTML = `<div class="soft-pending-box"><span class="soft-pending-box__title">Sin registros alumno-tarea con este filtro</span><p class="soft-pending-box__note">Asegúrate de tener alumnos inscritos aprobados y al menos un módulo con tarea habilitada en el curso.</p></div>`;
      } else {
        teaStudentTaskRows.innerHTML = filteredRows
          .map((row, idx) => {
            const sub = row.submission;
            const statusPill = row.openHelp
              ? `<span class="task-pill task-pill--priority">🚨 Pide Apoyo Prioritario</span>`
              : sub
              ? sub.status === "graded"
                ? `<span class="task-pill task-pill--graded">✓ Calificada: ${sub.grade}/10</span>`
                : `<span class="task-pill task-pill--pending">⏳ Pendiente de calificar</span>`
              : `<span class="task-pill">⚪ Aún sin entrega</span>`;

            return `
              <article class="task-card teacher-student-row ${row.openHelp ? "teacher-student-row--priority" : ""}">
                <div style="display:flex; flex-direction:column; gap:8px;">
                  <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    ${statusPill}
                    <span class="task-pill">📚 ${escapeHTML(row.course.title)}</span>
                  </div>

                  <div>
                    <strong style="font-size:1.06rem; color:var(--text-primary);">👤 ${escapeHTML(row.studentName)}</strong>
                    <span style="display:block; font-size:0.78rem; color:var(--text-muted);">${escapeHTML(row.studentEmail)}</span>
                  </div>

                  <div style="padding:10px 12px; border-radius:13px; background:var(--bg-input); font-size:0.83rem;">
                    <strong>Tarea: ${escapeHTML(row.assignment.title)}</strong> <span style="color:var(--text-muted);">(${escapeHTML(row.mod.title)})</span>
                    ${
                      sub
                        ? `<p style="margin-top:5px; color:var(--text-secondary);">
                            ${sub.fileName ? `📎 <a href="${sub.fileDataUrl}" download="${escapeHTML(sub.fileName)}" class="btn--link">${escapeHTML(sub.fileName)} (${escapeHTML(sub.fileSizeLabel || "Descargar")})</a><br/>` : ""}
                            ${sub.textResponse ? escapeHTML(sub.textResponse) : sub.mode === "quiz" ? `Autocalificado (${sub.grade}/10)` : ""}
                          </p>`
                        : `<p style="margin-top:4px; color:var(--text-muted);">El alumno aún no ha subido archivo ni respuesta.</p>`
                    }
                  </div>

                  ${
                    row.openHelp
                      ? `<div class="task-observation-box" style="border-left-color:#ef4444;">
                          <strong>🙋 Duda prioritaria del alumno (${escapeHTML(row.openHelp.createdAtLabel)}):</strong>
                          <p style="margin-top:4px;">"${escapeHTML(row.openHelp.message)}"</p>
                          <div style="display:flex; gap:8px; margin-top:8px;">
                            <input type="text" class="t-input" id="quickHelpReply-${idx}" placeholder="Escribe orientación rápida para el alumno..." />
                            <button type="button" class="btn btn--primary btn--sm" data-reply-help="${escapeHTML(row.openHelp.id)}" data-reply-input="quickHelpReply-${idx}">Responder apoyo</button>
                          </div>
                        </div>`
                      : ""
                  }
                </div>

                <!-- PANEL DERECHO DE CALIFICACIÓN RÁPIDA Y OBSERVACIONES -->
                <div style="display:flex; flex-direction:column; gap:10px; padding:14px; border-radius:16px; background:var(--bg-surface-elevated); border:1px solid var(--border-subtle);">
                  <strong style="font-size:0.85rem; color:var(--text-accent);">Evaluación y Observaciones del Catedrático</strong>
                  <div class="t-field">
                    <label for="gradeInput-${idx}">Calificación (1.0 a 10.0)</label>
                    <input type="number" id="gradeInput-${idx}" class="t-input" min="1" max="10" step="0.1" value="${sub && sub.grade !== null ? sub.grade : ""}" placeholder="Ej. 9.5" />
                  </div>
                  <div class="t-field">
                    <label for="obsInput-${idx}">Observaciones clínicas / retroalimentación para el alumno</label>
                    <textarea id="obsInput-${idx}" class="t-textarea" rows="2" placeholder="Escribe las observaciones que el alumno cargará en su vista de Tareas...">${escapeHTML((sub && sub.teacherFeedback) || "")}</textarea>
                  </div>
                  <button
                    type="button"
                    class="btn btn--primary btn--sm"
                    data-save-grade-row="${idx}"
                    data-course-id="${escapeHTML(row.course.id)}"
                    data-mod-id="${escapeHTML(row.mod.id)}"
                    data-stu-email="${escapeHTML(row.studentEmail)}"
                    data-stu-name="${escapeHTML(row.studentName)}"
                  >
                    💾 Guardar Calificación y Observación
                  </button>
                </div>
              </article>
            `;
          })
          .join("");
      }

      // Pestaña dedicada de Solicitudes de Apoyo Prioritario
      teaPriorityFullList.innerHTML = priorityHelpList.length
        ? priorityHelpList
            .map(
              (req, j) => `
                <article class="task-card teacher-student-row--priority">
                  <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                    <span class="task-pill task-pill--priority">🚨 PRIORIDAD ALTA · ${escapeHTML(req.courseTitle)}</span>
                    <span style="font-size:0.76rem; color:var(--text-muted);">${escapeHTML(req.createdAtLabel)}</span>
                  </div>
                  <strong>👤 ${escapeHTML(req.studentName)} (${escapeHTML(req.studentEmail)}) · Tarea: ${escapeHTML(req.assignmentTitle)}</strong>
                  <p style="font-size:0.86rem; color:var(--text-secondary);">"${escapeHTML(req.message)}"</p>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    <input type="text" id="fullHelpReply-${j}" class="t-input" style="flex:1;" placeholder="Escribe tu orientación académica para resolver la duda del alumno..." />
                    <button type="button" class="btn btn--primary btn--sm" data-reply-help="${escapeHTML(req.id)}" data-reply-input="fullHelpReply-${j}">✓ Enviar apoyo y marcar atendida</button>
                  </div>
                </article>
              `
            )
            .join("")
        : `<div class="soft-pending-box"><span class="soft-pending-box__title">Sin solicitudes de apoyo pendientes</span><p class="soft-pending-box__note">Todas las dudas prioritarias de tareas han sido atendidas.</p></div>`;

      // Eventos de guardado de calificación/observación
      teacherRoot.querySelectorAll("[data-save-grade-row]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = btn.getAttribute("data-save-grade-row");
          const gradeVal = document.getElementById(`gradeInput-${idx}`).value;
          const obsVal = document.getElementById(`obsInput-${idx}`).value;

          const res = store.gradeOrObserveStudentTaskDirect({
            courseId: btn.getAttribute("data-course-id"),
            moduleId: btn.getAttribute("data-mod-id"),
            studentEmail: btn.getAttribute("data-stu-email"),
            studentName: btn.getAttribute("data-stu-name"),
            grade: gradeVal,
            comment: obsVal,
            teacherName: session.names
          });

          if (!res.ok) {
            showToast("error", res.message);
            return;
          }
          renderTeacherWorkspace();
          showToast("success", res.message);
        });
      });

      // Eventos de respuesta a apoyo prioritario
      teacherRoot.querySelectorAll("[data-reply-help]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const reqId = btn.getAttribute("data-reply-help");
          const inputEl = document.getElementById(btn.getAttribute("data-reply-input"));
          const res = store.resolveTaskHelpRequest(reqId, session, inputEl ? inputEl.value : "");
          if (!res.ok) {
            showToast("error", res.message);
            return;
          }
          renderTeacherWorkspace();
          showToast("success", res.message);
        });
      });
    }

    if (closeActiveCourseBtn) {
      closeActiveCourseBtn.addEventListener("click", () => {
        const cId = teaActiveCourseSelect.value;
        if (!cId || cId === "all") return;
        const course = store.getCourseById(cId);
        if (!course) return;

        openModal(
          `🔒 Confirmar Cierre del Curso · ${course.title}`,
          `
            <p style="font-size:0.85rem; color:var(--text-secondary);">
              Al cerrar este curso:
              <br/>• Ya <strong>no aparecerá en Tareas para ti como profesor</strong>.
              <br/>• Para los alumnos pasará a la pestaña <strong>"Tareas de cursos cerrados"</strong>.
              <br/>• Su Chat grupal pasará automáticamente a <strong>Archivados</strong> (conservándose 30 días para el profesor antes de depurarse).
            </p>
            <div style="display:flex; justify-content:flex-end; gap:8px;">
              <button type="button" id="confirmCloseCourseModalBtn" class="btn btn--primary btn--sm">Sí, finalizar y cerrar curso</button>
            </div>
          `
        );

        document.getElementById("confirmCloseCourseModalBtn").addEventListener("click", () => {
          const res = store.closeCourse(cId, session);
          closeModal();
          teaActiveCourseSelect.value = "all";
          renderTeacherWorkspace();
          showToast("info", res.message);
        });
      });
    }

    [teaActiveCourseSelect, teaStatusFilterSelect, teaStudentSearchInput].forEach((el) => {
      if (!el) return;
      el.addEventListener("change", renderTeacherWorkspace);
      el.addEventListener("input", renderTeacherWorkspace);
    });

    renderTeacherWorkspace();
  }

  if (isTeacher) initTeacherExperience();
  else initStudentExperience();
})();