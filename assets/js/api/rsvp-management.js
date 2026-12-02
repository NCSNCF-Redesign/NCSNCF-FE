
import { pythonURI, fetchOptions } from './config.js';

const $ = id => document.getElementById('rsvp-' + id);
const root = pythonURI + '/api/rsvp/dashboard';

let events = [];
let selected = new Set();
let detail = null;
let busy = false;
let timer;
let loaded = false;

const n = v => Number(v) || 0;

const today = () =>
    new Intl.DateTimeFormat('en-CA', {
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

    $('events').replaceChildren();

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
            const d = node('div', undefined, 'metric');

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

        clearInterval(timer);
    }
}


// ==========================================
// LIVE DASHBOARD REFRESH
// ==========================================

async function refresh() {
    if (busy) {
        return;
    }

    busy = true;

    try {
        const data = await (await request()).json();

        if (!Array.isArray(data.events)) {
            throw new Error('Unexpected dashboard response');
        }

        render(data);

        $('content').hidden = false;

        loaded = true;

        $('status').textContent = data.summary
            ? 'Live RSVP analytics'
            : 'Live event data (summary calculated from available event fields)';

        if (detail !== null) {
            await loadDetail(detail);
        }

    } catch (e) {
        fail(e);

    } finally {
        busy = false;
        selection();
    }
}


// ==========================================
// INDIVIDUAL EVENT REGISTRATIONS
// ==========================================

async function loadDetail(id) {
    const data = await (
        await request('/' + id)
    ).json();

    if (detail !== id) {
        return;
    }

    $('attendees').replaceChildren();

    for (const r of data.registrations || []) {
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
                    if (!confirm('Cancel this registration?')) {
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

    $('detail').hidden = false;

    try {
        await loadDetail(id);

    } catch (e) {
        fail(e);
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

    try {
        await request(path, body);

    } catch (e) {
        fail(e);
        return;

    } finally {
        busy = false;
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

    $('detail').hidden = true;

    $('attendees').replaceChildren();
};


// ==========================================
// EXPORT REGISTRATIONS TO CSV
// ==========================================

$('export').onclick = async () => {
    try {
        const blob = await (
            await request(
                '/' + detail + '/export?status=all'
            )
        ).blob();

        const url = URL.createObjectURL(blob);

        const a = node('a');

        a.href = url;

        a.download =
            'event-' + detail + '-registrations.csv';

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
// INITIALIZATION AND AUTOMATIC REFRESH
// ==========================================

// Refresh the dashboard every 15 seconds.
timer = setInterval(refresh, 15000);

// Load dashboard immediately.
refresh();
