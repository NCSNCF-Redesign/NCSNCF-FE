
import { pythonURI, fetchOptions } from './config.js';

const $ = id => document.getElementById('rsvp-' + id);
const root = pythonURI + '/api/rsvp/dashboard';

let events = [];
let selected = new Set();
let detail = null;
let busy = false;
let timer;
let loaded = false;
let refreshing = null;
let detailVersion = 0;
let tableSignature = '';
let attendeeSignature = '';

const n = v => Number(v) || 0;

const today = () =>
    new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Los_Angeles',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());


// ==========================================
// BACKEND API REQUESTS
// ==========================================

async function request(path = '', body) {
    const r = await fetch(root + path, {
        ...fetchOptions,
        cache: 'no-store',
        method: body === undefined ? 'GET' : 'POST',
        ...(body === undefined
            ? {}
            : { body: JSON.stringify(body) })
    });

    if (!r.ok) {
        const e = new Error('Request failed (' + r.status + ')');
        e.status = r.status;
        throw e;
    }

    return r;
}


// ==========================================
// HTML ELEMENT HELPERS
// ==========================================

function node(tag, text, cls) {
    const el = document.createElement(tag);

    if (text !== undefined) {
        el.textContent = text;
    }

    if (cls) {
        el.className = cls;
    }

    return el;
}

function button(text, fn) {
    const b = node('button', text);

    b.type = 'button';
    b.onclick = fn;

    return b;
}


// ==========================================
// EVENT FILTERING
// ==========================================

function visible() {
    return events.filter(e =>
        $('filter').value === 'all' ||
        (
            $('filter').value === 'upcoming'
                ? String(e.date) >= today()
                : String(e.date) < today()
        )
    );
}


// ==========================================
// EVENT MANAGEMENT TABLE
// ==========================================

function renderTable() {
    const rows = visible();

    const signature = JSON.stringify([rows, [...selected]]);

    if (signature === tableSignature) {
        selection();
        return;
    }

    tableSignature = signature;

    $('events').replaceChildren();

    if (!rows.length) {
        emptyRow(
            $('events'),
            8,
            'No events match this filter.'
        );
    }

    for (const e of rows) {
        const tr = node('tr');
        const td = node('td');
        const cb = node('input');

        cb.type = 'checkbox';
        cb.checked = selected.has(e.id);

        cb.onchange = () => {
            if (cb.checked) {
                selected.add(e.id);
            } else {
                selected.delete(e.id);
            }

            selection();
        };

        td.append(cb);
        tr.append(td);

        const values = [
            e.title,
            e.date,
            e.enabled
                ? (e.open ? 'Open' : 'Closed')
                : 'Disabled',
            n(e.confirmed),
            n(e.waitlisted),
            n(e.cancelled)
        ];

        for (const v of values) {
            tr.append(node('td', v));
        }

        const action = node('td');

        action.append(
            button('Manage', () => openDetail(e.id))
        );

        tr.append(action);

        $('events').append(tr);
    }

    selection();
}


// ==========================================
// BULK EVENT SELECTION
// ==========================================

function selection() {
    const rows = visible();

    $('all').checked =
        rows.length > 0 &&
        rows.every(e => selected.has(e.id));

    $('all').indeterminate =
        rows.some(e => selected.has(e.id)) &&
        !$('all').checked;

    $('enable').disabled =
        $('disable').disabled =
            !selected.size || busy;
}


// ==========================================
// DASHBOARD ANALYTICS
// ==========================================

function render(data) {
    events = data.events;

    const sum = k =>
        events.reduce((a, e) => a + n(e[k]), 0);

    const total = events.length;
    const confirmed = sum('confirmed');
    const cancelled = sum('cancelled');
    const records = sum('registrations');
    const adults = sum('adults');
    const children = sum('children');

    const s = data.summary || {};

    selected = new Set(
        [...selected].filter(id =>
            events.some(e => e.id === id)
        )
    );

    const metrics = [
        [
            'Total events',
            total
        ],
        [
            'Upcoming events',
            events.filter(
                e => String(e.date) >= today()
            ).length
        ],
        [
            'Confirmed people',
            confirmed
        ],
        [
            'Average people / event',
            s.average_people ??
                (total
                    ? (confirmed / total).toFixed(2)
                    : 0)
        ],
        [
            'RSVP records',
            records
        ],
        [
            'Waitlisted people',
            sum('waitlisted')
        ],
        [
            'Cancelled registrations',
            cancelled
        ],
        [
            'Confirmed adults',
            adults
        ],
        [
            'Confirmed children',
            children
        ],
        [
            'RSVP enabled',
            events.filter(e => e.enabled).length
        ],
        [
            'Registration open',
            events.filter(e => e.open).length
        ],
        [
            'Cancellation rate',
            (
                records
                    ? (100 * cancelled / records).toFixed(1)
                    : 0
            ) + '%'
        ]
    ];

    $('metrics').replaceChildren(
        ...metrics.map(([label, value]) => {
            const d = node(
                'div',
                undefined,
                'metric ocs__grid-cell ocs__card'
            );

            d.append(
                node('span', label),
                node('strong', value)
            );

            return d;
        })
    );


    // ======================================
    // ATTENDANCE BY EVENT GRAPH
    // ======================================

    $('chart').replaceChildren();

    const max = Math.max(
        1,
        ...events.map(
            e => n(e.confirmed) + n(e.waitlisted)
        )
    );

    const sortedEvents = [...events].sort(
        (a, b) => n(b.confirmed) - n(a.confirmed)
    );

    for (const e of sortedEvents) {
        const row = node('div', undefined, 'chartrow');
        const track = node('div', undefined, 'track');

        for (const [key, cls] of [
            ['confirmed', 'confirmed'],
            ['waitlisted', 'waiting']
        ]) {
            const bar = node('div', undefined, cls);

            bar.style.width =
                100 * n(e[key]) / max + '%';

            track.append(bar);
        }

        row.append(
            node('span', e.title + ' · ' + e.date),
            track,
            node(
                'span',
                n(e.confirmed) + ' / ' + n(e.waitlisted)
            )
        );

        $('chart').append(row);
    }


    // ======================================
    // ADULT / CHILD ATTENDANCE BREAKDOWN
    // ======================================

    const breakdown = $('breakdown');

    renderDonut(adults, children);

    renderStatusChart(
        confirmed,
        sum('waitlisted'),
        cancelled
    );

    breakdown.replaceChildren();

    for (const [v, cls] of [
        [adults, 'confirmed'],
        [children, 'waiting']
    ]) {
        const bar = node('div', undefined, cls);

        bar.style.width =
            100 * v / Math.max(1, adults + children) + '%';

        breakdown.append(bar);
    }

    $('breakdown-label').textContent =
        `${adults} adults · ${children} children`;

    if (!events.length) {
        $('chart').append(
            node('p', 'No events available.')
        );
    }

    $('sync').textContent =
        'Updated ' + new Date().toLocaleTimeString();

    renderTable();
}


// ==========================================
// ERROR HANDLING AND ADMIN AUTHORIZATION
// ==========================================

function fail(e) {
    $('status').textContent =
        e.status === 401 || e.status === 403
            ? 'Administrator login required.'
            : e.message;

    if (e.status === 401 || e.status === 403) {
        $('content').hidden = true;

        $('attendees').replaceChildren();

        loaded = false;

        detail = null;
        detailVersion++;

        attendeeSignature = '';
        tableSignature = '';

        $('detail').hidden = true;
        $('events').replaceChildren();

        clearInterval(timer);
    }
}


// ==========================================
// LIVE DASHBOARD REFRESH
// ==========================================

function refresh() {
    if (refreshing) {
        return refreshing;
    }

    if (busy) {
        return Promise.resolve();
    }

    refreshing = (async () => {
        try {
            const data = await (
                await request()
            ).json();

            if (!Array.isArray(data.events)) {
                throw new Error(
                    'Unexpected dashboard response'
                );
            }

            render(data);

            $('content').hidden = false;

            loaded = true;

            $('status').textContent = data.summary
                ? 'Live RSVP analytics · refreshes every 15 seconds'
                : 'Live event data · some analytics may be unavailable';

            if (detail !== null) {
                if (events.some(e => e.id === detail)) {
                    await loadDetail(detail);
                } else {
                    $('close').click();
                }
            }

        } catch (e) {
            fail(e);

        } finally {
            refreshing = null;
            selection();
        }
    })();

    return refreshing;
}


// ==========================================
// INDIVIDUAL EVENT REGISTRATIONS
// ==========================================

async function loadDetail(id) {
    const version = ++detailVersion;

    const data = await (
        await request('/' + id)
    ).json();

    if (detail !== id || version !== detailVersion) {
        return;
    }

    if (!Array.isArray(data.registrations)) {
        throw new Error(
            'Unexpected registration response'
        );
    }

    const signature = JSON.stringify([
        id,
        data.registrations
    ]);

    if (signature === attendeeSignature) {
        return;
    }

    attendeeSignature = signature;

    $('attendees').replaceChildren();

    if (!data.registrations.length) {
        emptyRow(
            $('attendees'),
            5,
            'No registrations for this event.'
        );
    }

    for (const r of data.registrations) {
        const tr = node('tr');

        const values = [
            r.full_name,
            r.email,
            r.total_attendees,
            r.status
        ];

        for (const v of values) {
            tr.append(node('td', v));
        }

        const td = node('td');

        if (r.status !== 'cancelled') {
            td.append(
                button('Cancel RSVP', async () => {
                    if (!confirm(
                        'Cancel this registration?'
                    )) {
                        return;
                    }

                    await mutate(
                        '/' + id + '/' + r.id + '/cancel',
                        {}
                    );
                })
            );
        }

        tr.append(td);

        $('attendees').append(tr);
    }
}


// ==========================================
// OPEN EVENT DETAILS
// ==========================================

async function openDetail(id) {
    detail = id;

    $('detail-title').textContent =
        events.find(e => e.id === id)?.title ||
        'Registrations';

    $('attendees').replaceChildren();

    attendeeSignature = '';

    $('detail').hidden = false;

    emptyRow(
        $('attendees'),
        5,
        'Loading registrations…'
    );

    $('detail').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });

    try {
        await loadDetail(id);

    } catch (e) {
        if (detail === id) {
            $('attendees').replaceChildren();

            emptyRow(
                $('attendees'),
                5,
                e.message
            );

            fail(e);
        }
    }
}


// ==========================================
// UPDATE BACKEND REGISTRATION DATA
// ==========================================

async function mutate(path, body) {
    if (busy) {
        return;
    }

    busy = true;

    selection();

    try {
        if (refreshing) {
            await refreshing;
        }

        await request(path, body);

    } catch (e) {
        fail(e);
        return;

    } finally {
        busy = false;
        selection();
    }

    await refresh();
}


// ==========================================
// REFRESH AND FILTER BUTTONS
// ==========================================

$('refresh').onclick = refresh;

$('filter').onchange = renderTable;


// ==========================================
// SELECT ALL EVENTS
// ==========================================

$('all').onchange = () => {
    for (const e of visible()) {
        if ($('all').checked) {
            selected.add(e.id);
        } else {
            selected.delete(e.id);
        }
    }

    renderTable();
};


// ==========================================
// BULK ENABLE / DISABLE RSVP
// ==========================================

for (const [id, enabled] of [
    ['enable', true],
    ['disable', false]
]) {
    $(id).onclick = () => {
        const action = enabled ? 'Enable' : 'Disable';

        if (
            confirm(
                action +
                ' RSVP for ' +
                selected.size +
                ' events?'
            )
        ) {
            mutate('/bulk', {
                ids: [...selected],
                enabled
            });
        }
    };
}


// ==========================================
// CLOSE EVENT DETAILS
// ==========================================

$('close').onclick = () => {
    detail = null;

    detailVersion++;

    attendeeSignature = '';

    $('detail').hidden = true;

    $('attendees').replaceChildren();
};


// ==========================================
// EXPORT REGISTRATIONS TO CSV
// ==========================================

$('export').onclick = async () => {
    const id = detail;

    if (id === null) {
        return;
    }

    try {
        const blob = await (
            await request(
                '/' + id + '/export?status=all'
            )
        ).blob();

        const url = URL.createObjectURL(blob);

        const a = node('a');

        a.href = url;

        a.download =
            'event-' + id + '-registrations.csv';

        a.click();

        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

    } catch (e) {
        fail(e);
    }
};


// ==========================================
// EMPTY TABLE STATE
// ==========================================

function emptyRow(tbody, columns, message) {
    const row = node('tr');

    const cell = node('td', message);

    cell.colSpan = columns;

    row.append(cell);

    tbody.append(row);
}


// ==========================================
// ADULT / CHILD DONUT CHART
// ==========================================

function renderDonut(adults, children) {
    const host = $('breakdown');

    let donut = $('donut');

    if (!donut) {
        donut = node(
            'div',
            undefined,
            'donut-chart'
        );

        donut.id = 'rsvp-donut';

        host.before(donut);
    }

    const ns = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(ns, 'svg');

    svg.setAttribute('viewBox', '0 0 120 120');

    svg.setAttribute('role', 'img');

    svg.setAttribute(
        'aria-label',
        `${adults} adults, ${children} children`
    );

    const total = adults + children;

    const circumference = 2 * Math.PI * 44;

    let offset = 0;

    for (const [value, color] of [
        [
            total || 1,
            'var(--ui-border, currentColor)'
        ],
        [
            adults,
            'var(--rsvp-accent)'
        ],
        [
            children,
            'var(--rsvp-secondary)'
        ]
    ]) {
        const circle = document.createElementNS(
            ns,
            'circle'
        );

        const attributes = {
            cx: 60,
            cy: 60,
            r: 44,
            fill: 'none',
            stroke: color,
            'stroke-width': 16,
            transform: 'rotate(-90 60 60)'
        };

        for (const [key, val] of Object.entries(attributes)) {
            circle.setAttribute(key, val);
        }

        const length =
            circumference * value / Math.max(1, total);

        circle.setAttribute(
            'stroke-dasharray',
            `${length} ${circumference}`
        );

        circle.setAttribute(
            'stroke-dashoffset',
            -offset
        );

        svg.append(circle);

        offset += length;
    }

    const label = document.createElementNS(
        ns,
        'text'
    );

    label.setAttribute('x', '60');
    label.setAttribute('y', '65');

    label.setAttribute(
        'text-anchor',
        'middle'
    );

    label.setAttribute(
        'fill',
        'currentColor'
    );

    label.textContent = total;

    svg.append(label);

    donut.replaceChildren(svg);
}


// ==========================================
// RSVP ACTIVITY GRAPH
// ==========================================

function renderStatusChart(
    confirmed,
    waiting,
    cancelled
) {
    let panel = $('status-chart');

    if (!panel) {
        panel = node(
            'section',
            undefined,
            'panel ocs__card'
        );

        panel.id = 'rsvp-status-chart';

        $('breakdown')
            .closest('section')
            .after(panel);
    }

    panel.replaceChildren(
        node(
            'h2',
            'RSVP activity',
            'ocs__section-title'
        )
    );

    // Cancelled is a registration count,
    // not a people count. Keep it separate.

    const max = Math.max(
        1,
        confirmed,
        waiting
    );

    for (const [label, value, cls] of [
        [
            'Confirmed people',
            confirmed,
            'confirmed'
        ],
        [
            'Waitlisted people',
            waiting,
            'waiting'
        ]
    ]) {
        const row = node(
            'div',
            undefined,
            'chartrow'
        );

        const track = node(
            'div',
            undefined,
            'track'
        );

        const bar = node(
            'div',
            undefined,
            cls
        );

        bar.style.width =
            `${100 * value / max}%`;

        track.append(bar);

        row.append(
            node('span', label),
            track,
            node('span', value)
        );

        panel.append(row);
    }

    panel.append(
        node(
            'p',
            `Cancelled registrations: ${cancelled} records`,
            'ocs__card-description'
        )
    );
}


// ==========================================
// OCS DESIGN SYSTEM INTEGRATION
// ==========================================

// Apply existing OCS layout classes
// without changing element IDs.

$('metrics').classList.add(
    'ocs__grid',
    'ocs__grid--standard'
);

document.querySelectorAll(
    '#rsvp-app .panel'
).forEach(panel => {
    panel.classList.add('ocs__card');
});

document.querySelectorAll(
    '#rsvp-app h2'
).forEach(heading => {
    heading.classList.add('ocs__section-title');
});


// ==========================================
// INITIALIZATION AND AUTOMATIC REFRESH
// ==========================================

// Refresh when returning to the browser tab.

document.addEventListener(
    'visibilitychange',
    () => {
        if (!document.hidden) {
            refresh();
        }
    }
);

// Refresh when the browser window gains focus.

window.addEventListener(
    'focus',
    refresh
);

// Refresh dashboard every 15 seconds.

timer = setInterval(
    refresh,
    15000
);

// Load dashboard immediately.

refresh();
