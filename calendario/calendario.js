/* ==========================================================================
   MCME Medical Courses - Controlador del Calendario Académico
   Archivo: calendario/calendario.js
   Versión: v0.9.1
   ========================================================================== */

(function initCalendarModule() {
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

    const calToast = document.getElementById("calToast");
    const calMonthTitle = document.getElementById("calMonthTitle");
    const calPrevMonthBtn = document.getElementById("calPrevMonthBtn");
    const calTodayBtn = document.getElementById("calTodayBtn");
    const calNextMonthBtn = document.getElementById("calNextMonthBtn");
    const calToggleAgendaBtn = document.getElementById("calToggleAgendaBtn");

    const monthGridContainer = document.getElementById("monthGridContainer");
    const agendaListContainer = document.getElementById("agendaListContainer");
    const calDaysGrid = document.getElementById("calDaysGrid");
    const calFullAgendaList = document.getElementById("calFullAgendaList");

    const selectedDayHeading = document.getElementById("selectedDayHeading");
    const selectedDayEventsList = document.getElementById("selectedDayEventsList");

    const addCalendarEventForm = document.getElementById("addCalendarEventForm");
    const calEventTitleInput = document.getElementById("calEventTitleInput");
    const calEventDateInput = document.getElementById("calEventDateInput");
    const calEventTimeInput = document.getElementById("calEventTimeInput");
    const calEventTypeSelect = document.getElementById("calEventTypeSelect");

    const now = new Date();
    let viewYear = now.getFullYear();
    let viewMonth = now.getMonth();
    let selectedDateStr = formatDateISO(now);
    let isAgendaMode = false;
    let toastTimer = null;

    function escapeHTML(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function showToast(type, message) {
        if (!calToast) return;
        calToast.className = `alert-banner is-visible alert-banner--${type}`;
        calToast.textContent = message;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            calToast.className = "alert-banner";
        }, 3800);
    }

    window.addEventListener("mcme:notify", (event) => {
        if (event.detail && event.detail.message) {
            showToast(event.detail.type || "info", event.detail.message);
        }
    });

    function formatDateISO(dateObj) {
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, "0");
        const d = String(dateObj.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function getAllCalendarEvents() {
        if (!store || typeof store.getCalendarEventsForUser !== "function") return [];
        return store.getCalendarEventsForUser(session);
    }

    function renderMonthGrid() {
        if (!calDaysGrid || !calMonthTitle) return;

        const firstOfMonth = new Date(viewYear, viewMonth, 1);
        calMonthTitle.textContent = firstOfMonth.toLocaleDateString("es-MX", {
            month: "long",
            year: "numeric"
        });

        const allEvents = getAllCalendarEvents();
        const todayISO = formatDateISO(new Date());

        const startWeekday = (firstOfMonth.getDay() + 6) % 7;
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

        calDaysGrid.innerHTML = "";

        for (let i = startWeekday - 1; i >= 0; i--) {
            const dNum = prevMonthDays - i;
            const prevDate = new Date(viewYear, viewMonth - 1, dNum);
            calDaysGrid.appendChild(createDayCell(prevDate, dNum, true, false, false, []));
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const cellDate = new Date(viewYear, viewMonth, day);
            const iso = formatDateISO(cellDate);
            const dayEvents = allEvents.filter((ev) => ev.date === iso);
            calDaysGrid.appendChild(
                createDayCell(
                    cellDate,
                    day,
                    false,
                    iso === todayISO,
                    iso === selectedDateStr,
                    dayEvents
                )
            );
        }

        const totalCells = calDaysGrid.children.length;
        const trailing = (7 - (totalCells % 7)) % 7;
        for (let t = 1; t <= trailing; t++) {
            const nextDate = new Date(viewYear, viewMonth + 1, t);
            calDaysGrid.appendChild(createDayCell(nextDate, t, true, false, false, []));
        }
    }

    function createDayCell(dateObj, dayNum, isMuted, isToday, isSelected, dayEvents) {
        const iso = formatDateISO(dateObj);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `cal-day-cell ${isMuted ? "is-muted" : ""} ${isToday ? "is-today" : ""} ${
            isSelected ? "is-selected" : ""
        } ${dayEvents.length > 0 ? "has-events" : ""}`;

        const miniHTML = dayEvents
            .slice(0, 2)
            .map(
                (ev) => `<span class="cal-mini-event cal-mini-event--${ev.kind}">${escapeHTML(ev.title)}</span>`
            )
            .join("");

        const extraBadge =
            dayEvents.length > 2
                ? `<span class="cal-mini-event">+${dayEvents.length - 2} más</span>`
                : "";

        btn.innerHTML = `
            <span class="cal-day-num">${dayNum}</span>
            <div class="cal-day-dots">${miniHTML}${extraBadge}</div>
        `;

        btn.addEventListener("click", () => {
            selectedDateStr = iso;
            viewYear = dateObj.getFullYear();
            viewMonth = dateObj.getMonth();
            if (calEventDateInput) calEventDateInput.value = iso;
            renderMonthGrid();
            renderSelectedDayPanel();
        });

        return btn;
    }

    function renderSelectedDayPanel() {
        if (!selectedDayHeading || !selectedDayEventsList) return;

        const parts = selectedDateStr.split("-");
        const prettyDate = new Date(
            Number(parts[0]),
            Number(parts[1]) - 1,
            Number(parts[2])
        ).toLocaleDateString("es-MX", {
            weekday: "long",
            day: "numeric",
            month: "long"
        });

        selectedDayHeading.textContent = prettyDate;
        const dayEvents = getAllCalendarEvents().filter((ev) => ev.date === selectedDateStr);

        if (dayEvents.length === 0) {
            selectedDayEventsList.innerHTML = `
                <li class="soft-pending-box">
                    <span class="soft-pending-box__title">Sin eventos programados este día</span>
                    <p class="soft-pending-box__note">Agrega un recordatorio abajo o agenda una sesión Zoom desde tus módulos.</p>
                </li>
            `;
            return;
        }

        selectedDayEventsList.innerHTML = dayEvents
            .map(
                (ev) => `
                <li class="cal-event-item">
                    <div class="cal-event-item__top">
                        <span class="cal-event-item__title">${escapeHTML(ev.title)}</span>
                        ${
                            ev.deletable
                                ? `<button type="button" class="gpa-remove-btn" data-del-ev="${ev.id}" title="Eliminar">✕</button>`
                                : `<span class="c-pill">${ev.kind === "zoom" ? "Zoom" : "Curso"}</span>`
                        }
                    </div>
                    ${ev.time ? `<span class="cal-event-item__meta">🕒 ${escapeHTML(ev.time)}</span>` : ""}
                    ${ev.subtitle ? `<span class="cal-event-item__meta">${escapeHTML(ev.subtitle)}</span>` : ""}
                    ${
                        ev.zoomUrl
                            ? `<a href="${escapeHTML(ev.zoomUrl)}" target="_blank" rel="noopener" class="btn btn--primary btn--sm" style="width:fit-content; margin-top:4px; text-decoration:none;">Abrir sala Zoom</a>`
                            : ""
                    }
                    ${
                        ev.courseId && ev.courseId !== "live-general"
                            ? `<a href="../cursos/cursos.html?course=${encodeURIComponent(ev.courseId)}" class="btn--link" style="font-size:0.78rem;">Ir al curso →</a>`
                            : ""
                    }
                </li>
            `
            )
            .join("");

        selectedDayEventsList.querySelectorAll("[data-del-ev]").forEach((btn) => {
            btn.addEventListener("click", () => {
                store.removeCustomCalendarEvent(session.email, btn.getAttribute("data-del-ev"));
                refreshCalendarViews();
            });
        });
    }

    function renderFullAgenda() {
        if (!calFullAgendaList) return;
        const allEvents = getAllCalendarEvents();

        if (allEvents.length === 0) {
            calFullAgendaList.innerHTML = `
                <li class="soft-pending-box">
                    <span class="soft-pending-box__title">Aún no hay eventos en tu agenda</span>
                    <p class="soft-pending-box__note">Crea un evento en el panel lateral o agenda una sesión Zoom desde cualquier módulo.</p>
                </li>
            `;
            return;
        }

        calFullAgendaList.innerHTML = allEvents
            .map(
                (ev) => `
                <li class="cal-event-item">
                    <div class="cal-event-item__top">
                        <span class="cal-event-item__title">${escapeHTML(ev.title)}</span>
                        <span class="c-pill">${escapeHTML(ev.date)}</span>
                    </div>
                    ${ev.subtitle ? `<span class="cal-event-item__meta">${escapeHTML(ev.subtitle)}</span>` : ""}
                </li>
            `
            )
            .join("");
    }

    function refreshCalendarViews() {
        renderMonthGrid();
        renderSelectedDayPanel();
        if (isAgendaMode) renderFullAgenda();
    }

    if (calPrevMonthBtn) {
        calPrevMonthBtn.addEventListener("click", () => {
            viewMonth -= 1;
            if (viewMonth < 0) {
                viewMonth = 11;
                viewYear -= 1;
            }
            renderMonthGrid();
        });
    }

    if (calNextMonthBtn) {
        calNextMonthBtn.addEventListener("click", () => {
            viewMonth += 1;
            if (viewMonth > 11) {
                viewMonth = 0;
                viewYear += 1;
            }
            renderMonthGrid();
        });
    }

    if (calTodayBtn) {
        calTodayBtn.addEventListener("click", () => {
            const d = new Date();
            viewYear = d.getFullYear();
            viewMonth = d.getMonth();
            selectedDateStr = formatDateISO(d);
            if (calEventDateInput) calEventDateInput.value = selectedDateStr;
            refreshCalendarViews();
        });
    }

    if (calToggleAgendaBtn && monthGridContainer && agendaListContainer) {
        calToggleAgendaBtn.addEventListener("click", () => {
            isAgendaMode = !isAgendaMode;
            monthGridContainer.style.display = isAgendaMode ? "none" : "block";
            agendaListContainer.style.display = isAgendaMode ? "flex" : "none";
            calToggleAgendaBtn.textContent = isAgendaMode ? "Vista Mes" : "Vista Agenda";
            if (isAgendaMode) renderFullAgenda();
        });
    }

    if (addCalendarEventForm) {
        if (calEventDateInput) calEventDateInput.value = selectedDateStr;

        addCalendarEventForm.addEventListener("submit", (event) => {
            event.preventDefault();
            const title = calEventTitleInput ? calEventTitleInput.value.trim() : "";
            const date = calEventDateInput ? calEventDateInput.value.trim() : "";
            const time = calEventTimeInput ? calEventTimeInput.value.trim() : "";
            const type = calEventTypeSelect ? calEventTypeSelect.value : "estudio";

            const res = store.addCustomCalendarEvent(session.email, { title, date, time, type });
            if (!res.ok) {
                showToast("error", res.message);
                return;
            }

            const parts = date.split("-");
            viewYear = Number(parts[0]);
            viewMonth = Number(parts[1]) - 1;
            selectedDateStr = date;

            calEventTitleInput.value = "";
            if (calEventTimeInput) calEventTimeInput.value = "";

            refreshCalendarViews();
            showToast("success", res.message);
        });
    }

    window.addEventListener("mcme:calendar-updated", refreshCalendarViews);
    refreshCalendarViews();
})();