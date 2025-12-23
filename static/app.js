let calendarEl = document.getElementById('calendar');
let monthLabelAbove = document.getElementById('monthLabelAbove');
let modal = document.getElementById('modal');
let deleteBtn = document.getElementById('deleteBtn');

let mTitle = document.getElementById('mTitle');
let mDate = document.getElementById('mDate');
let mTime = document.getElementById('mTime');
let mLocation = document.getElementById('mLocation');
let mNotes = document.getElementById('mNotes');

let editingId = null;

// Character countdown
let charCount = document.createElement('div');
charCount.className = 'text-sm text-gray-500 dark:text-gray-300 text-right';
mNotes.after(charCount);
mNotes.addEventListener('input', () => {
    let remaining = 35 - mNotes.value.length;
    charCount.innerText = `${remaining} characters remaining`;
});

// Dark Mode
function toggleDark() {
    document.documentElement.classList.toggle("dark");
}

// ---------- FullCalendar ----------
let calendar = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    headerToolbar: { left: 'prev,next today', center: '', right: '' },
    dateClick: function(info) { openNewEvent(info.dateStr) },
    eventClick: function(info) { openEdit(info.event.extendedProps.data) },
    eventDidMount: function(info) {
        info.el.style.cursor = "pointer";

        // Hover tooltip
        let tooltip = document.createElement('div');
        tooltip.className = 'fc-tooltip hidden absolute p-2 bg-gray-700 text-white rounded text-sm z-50';
        tooltip.innerHTML = `
            <strong>${info.event.title}</strong><br>
            ${info.event.extendedProps.data.date}<br>
            ${info.event.extendedProps.data.time || ''}<br>
            ${info.event.extendedProps.data.location || ''}
        `;
        document.body.appendChild(tooltip);

        info.el.addEventListener('mouseenter', e => {
            tooltip.classList.remove('hidden');
            tooltip.style.top = e.pageY + 10 + 'px';
            tooltip.style.left = e.pageX + 10 + 'px';
        });
        info.el.addEventListener('mousemove', e => {
            tooltip.style.top = e.pageY + 10 + 'px';
            tooltip.style.left = e.pageX + 10 + 'px';
        });
        info.el.addEventListener('mouseleave', () => tooltip.classList.add('hidden'));
    },
    eventContent: function(arg) {
        return { html: `<div class="text-white">${arg.event.title}</div>` };
    },
    events: function(fetchInfo, successCallback) {
        let month = fetchInfo.start.toISOString().slice(0,7);
        fetch(`/events?month=${month}`)
            .then(r => r.json())
            .then(data => {
                successCallback(data.map(e => ({
                    title: e.title,
                    start: e.date,
                    extendedProps: { data: e },
                    color: "#4CAF50",
                    textColor: "#fff",
                    id: e.id
                })));
            });
    }
});
calendar.render();
updateMonthLabel();
calendar.on('datesSet', updateMonthLabel);

function updateMonthLabel() { monthLabelAbove.innerText = calendar.view.title; }

// ---------- Modal ----------
function openNewEvent(dateStr) {
    editingId = null;
    deleteBtn.classList.add('hidden');
    modal.classList.remove('hidden');
    mDate.value = formatDateDDMMYYYY(dateStr);
    mTitle.value = mTime.value = mLocation.value = mNotes.value = '';
}

function openEdit(e) {
    editingId = e.id;
    deleteBtn.classList.remove('hidden');
    modal.classList.remove('hidden');
    mTitle.value = e.title;
    mDate.value = formatDateDDMMYYYY(e.date);
    mTime.value = e.time || '';
    mLocation.value = e.location;
    mNotes.value = e.notes || '';
}

function closeModal() {
    modal.classList.add('hidden');
    let errorDiv = document.getElementById('modalError');
    if(errorDiv) errorDiv.remove();
}

function formatDateDDMMYYYY(dateStr) {
    let d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}

// ---------- Save / Delete ----------
function saveEvent() {
    try {
        let dateParts = mDate.value.split('/');
        if(dateParts.length !== 3) throw "Invalid date format (DD/MM/YYYY)";
        let formattedDate = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

        let today = new Date();
        let selectedDate = new Date(formattedDate);
        if(selectedDate < today.setHours(0,0,0,0)) throw "Date cannot be in the past";

        if(mTitle.value.length < 5) throw "Title must be at least 5 characters";
        if(!mLocation.value) throw "Location is required";

        if(mTime.value && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(mTime.value)) throw "Invalid time format (HH:MM 24-hour)";
        if(mNotes.value.length > 35) throw "Notes max 35 characters";

        let payload = {
            title: mTitle.value,
            date: formattedDate,
            time: mTime.value,
            location: mLocation.value,
            notes: mNotes.value
        };

        fetch(editingId ? `/update/${editingId}` : '/add', {
            method: editingId ? 'PUT' : 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        }).then(() => {
            closeModal();
            calendar.refetchEvents();
            loadTable();
        });
    } catch(err) { showInlineError(err); }
}

function showInlineError(msg) {
    let errorDiv = document.getElementById('modalError');
    if(!errorDiv) {
        errorDiv = document.createElement('div');
        errorDiv.id = 'modalError';
        errorDiv.className = 'text-red-500 text-sm';
        modal.querySelector('h2').after(errorDiv);
    }
    errorDiv.innerText = msg;
}

function deleteEvent() {
    if(!editingId) return;
    fetch(`/delete/${editingId}`, {method:'DELETE'})
        .then(() => {
            closeModal();
            calendar.refetchEvents();
            loadTable();
        });
}

// ---------- Table View / Search ----------
function toggleTable() {
    let tableView = document.getElementById('tableView');
    tableView.classList.toggle('hidden');
    if(!tableView.classList.contains('hidden')) loadTable();
}

function loadTable() {
    let tableView = document.getElementById('tableView');
    let searchVal = document.getElementById('searchInput')?.value.toLowerCase() || '';
    fetch("/events/all")
        .then(r => r.json())
        .then(data => {
            data = data.filter(e => e.title.toLowerCase().includes(searchVal) || 
                                     e.location.toLowerCase().includes(searchVal) || 
                                     (e.notes || '').toLowerCase().includes(searchVal));
            tableView.innerHTML = data.map((e,i) => `
                <div class="p-4 mb-2 border-2 rounded shadow-sm dark:bg-[#1F553A]">
                    <div class="flex justify-between items-center">
                        <div><strong>${i+1}. ${e.title}</strong></div>
                        <button onclick="openEdit(${e.id}); fetch('/events/all').then(r=>r.json()).then(events => openEdit(events.find(ev=>ev.id===${e.id})))"
                            class="px-3 py-1 rounded bg-[#4CAF50] text-white dark:bg-[#16503A]">Show Details</button>
                    </div>
                </div>
            `).join('');
        });
}

document.getElementById('searchInput')?.addEventListener('input', loadTable);
