// ── Overlay DOM ──────────────────────────────────────────────────────────────

function buildOverlay() {
    if (document.getElementById("overlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "overlay";
    overlay.innerHTML = `
        <div id="overlay-inner">
            <h2>Astronomical Events</h2>
            <button id="close-overlay">✕ Close</button>
            <div id="overlay-controls">
                <label>Scan range (days): <input type="number" id="scanRange" value="90" min="1" max="3650"/></label>
                <button id="rescanBtn">Scan</button>
            </div>
            <div id="overlay-loading"></div>
            <div id="event-list"></div>
        </div>
    `;
    document.body.appendChild(overlay);

    document.getElementById("close-overlay").addEventListener('click', closeOverlay);
    document.getElementById("rescanBtn").addEventListener('click', () => {
        const startDate = document.getElementById("time").value;
        runScan(startDate);
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeOverlay();
    });
}

function openOverlay(startDate) {
    buildOverlay();
    document.getElementById("overlay").style.display = "block";
    runScan(startDate);
}

function closeOverlay() {
    const overlay = document.getElementById("overlay");
    if (overlay) overlay.style.display = "none";
}

// ── Orbital Helpers (mirror of planet.js, standalone) ────────────────────────

function ss_orbital(period, time, offset) {
    const offknock = Math.floor(time / period);
    time = time - period * offknock + offset;
    return time;
}

function ss_position(period, time) {
    return (time / period) * (2 * Math.PI);
}

function ss_orbitalz(period, mult, offset, planetary) {
    offset = (offset / 360) * period;
    const orb = ss_orbital(period, planetary, offset);
    const pos = ss_position(period, orb);
    return {
        orb,
        x: Math.cos(pos + 0.5 * Math.PI) * mult,
        y: Math.sin(pos + 0.5 * Math.PI) * mult,
        mult
    };
}

const PLANETS_DEF = [
    { name: "Mercury", period: 115.88,           mult: 140, offset: 260, dayLength: 58.646  },
    { name: "Venus",   period: 224.701,           mult: 220, offset: 327, dayLength: 243.025 },
    { name: "Earth",   period: 365.256363004,     mult: 360, offset: 0,   dayLength: 1       },
    { name: "Mars",    period: 686.980,            mult: 500, offset: 121, dayLength: 1.026   },
    { name: "Jupiter", period: 4332.59,            mult: 580, offset: 76,  dayLength: 0.413   },
    { name: "Saturn",  period: 10755.70,           mult: 660, offset: 349, dayLength: 0.444   },
    { name: "Uranus",  period: 30688.5,            mult: 740, offset: 27,  dayLength: 0.718   },
    { name: "Neptune", period: 60195,              mult: 820, offset: 358, dayLength: 0.671   },
    { name: "Pluto",   period: 90560,              mult: 900, offset: 1,   dayLength: 6.387   },
];

const MOON_DEF = { period: 27.321661, mult: 60, offset: 26 };

function getPositions(dayOffset) {
    const positions = {};
    for (const p of PLANETS_DEF) {
        positions[p.name] = ss_orbitalz(p.period, p.mult, p.offset, dayOffset);
    }
    positions["Moon"] = ss_orbitalz(MOON_DEF.period, MOON_DEF.mult, MOON_DEF.offset, dayOffset);
    return positions;
}

// ── Angle & Distance Utilities ───────────────────────────────────────────────

function angleBetween(a, b) {
    const ax = a.x / a.mult, ay = a.y / a.mult;
    const bx = b.x / b.mult, by = b.y / b.mult;
    const dot = ax * bx + ay * by;
    return Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
}

function distBetween(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function angleFromSun(p) {
    return Math.atan2(p.y, p.x) * (180 / Math.PI);
}

function angleDiff(a, b) {
    let d = ((a - b) + 360) % 360;
    if (d > 180) d = 360 - d;
    return d;
}

// ── Moon Phase ───────────────────────────────────────────────────────────────

function getMoonPhase(pos) {
    const earth = pos["Earth"];
    const moon  = pos["Moon"];

    const earthDist = Math.sqrt(earth.x ** 2 + earth.y ** 2);
    const earthNormX = earth.x / earthDist;
    const earthNormY = earth.y / earthDist;

    const sunAngleFromEarth = Math.atan2(-earthNormY, -earthNormX) * (180 / Math.PI);

    const moonDist = Math.sqrt(moon.x ** 2 + moon.y ** 2);
    const moonNormX = moon.x / moonDist;
    const moonNormY = moon.y / moonDist;

    const moonAngleFromEarth = Math.atan2(moonNormY, moonNormX) * (180 / Math.PI);

    // Add 180 to flip the phase
    let phase = ((moonAngleFromEarth - sunAngleFromEarth + 180) + 360) % 360;

    if      (phase < 22.5)  return "🌑 New Moon";
    else if (phase < 67.5)  return "🌒 Waxing Crescent";
    else if (phase < 112.5) return "🌓 First Quarter";
    else if (phase < 157.5) return "🌔 Waxing Gibbous";
    else if (phase < 202.5) return "🌕 Full Moon";
    else if (phase < 247.5) return "🌖 Waning Gibbous";
    else if (phase < 292.5) return "🌗 Last Quarter";
    else if (phase < 337.5) return "🌘 Waning Crescent";
    else                    return "🌑 New Moon";
}




// ── Event Detectors ──────────────────────────────────────────────────────────

// Alignment: two planets within alignThreshold degrees as seen from Sun
const ALIGN_THRESHOLD = 3;

// Close pass: planets within distance threshold (in mult units)
const CLOSE_THRESHOLD = 80;

// Eclipse: Moon between Earth & Sun (solar) or Earth between Sun & Moon (lunar)
const ECLIPSE_THRESHOLD = 8;

// Opposition/Conjunction threshold (degrees)
const OPP_CON_THRESHOLD = 4;

// Perihelion/Aphelion: detected when planet crosses its closest/farthest point
// We track dist from sun (mult is proportional to orbital radius in our system)

function detectEvents(prevPos, currPos, date) {
    const events = [];
    const outerPlanets = ["Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"];
    const allPlanets   = PLANETS_DEF.map(p => p.name);

    // ── Moon Phase changes ──
    const phase = getMoonPhase(currPos);
    const prevPhase = getMoonPhase(prevPos);
    if (phase !== prevPhase) {
        events.push({ date, type: "Moon Phase", desc: `${phase}` });
    }

    // ── Alignments (any two planets within threshold, seen from Sun) ──
    for (let i = 0; i < allPlanets.length; i++) {
        for (let j = i + 1; j < allPlanets.length; j++) {
            const a = allPlanets[i], b = allPlanets[j];
            const curr = angleDiff(angleFromSun(currPos[a]), angleFromSun(currPos[b]));
            const prev = angleDiff(angleFromSun(prevPos[a]), angleFromSun(prevPos[b]));
            if (prev > ALIGN_THRESHOLD && curr <= ALIGN_THRESHOLD) {
                events.push({ date, type: "Alignment", desc: `${a} & ${b} aligned (${curr.toFixed(1)}° apart)` });
            }
        }
    }

    // ── Close Passes (visible proximity in display units) ──
    for (let i = 0; i < allPlanets.length; i++) {
        for (let j = i + 1; j < allPlanets.length; j++) {
            const a = allPlanets[i], b = allPlanets[j];
            const currD = distBetween(currPos[a], currPos[b]);
            const prevD = distBetween(prevPos[a], prevPos[b]);
            // Detect local minimum crossing threshold
            if (prevD > CLOSE_THRESHOLD && currD <= CLOSE_THRESHOLD) {
                events.push({ date, type: "Close Pass", desc: `${a} & ${b} in close approach` });
            }
        }
    }

    // ── Solar Eclipse (Moon near Sun from Earth's perspective) ──
    {
        const earth = currPos["Earth"];
        const moon  = currPos["Moon"];
        const sunAngleFromEarth = Math.atan2(-earth.y, -earth.x) * (180 / Math.PI);
        const moonAngleFromEarth = Math.atan2(moon.y, moon.x) * (180 / Math.PI);
        const sep = angleDiff(sunAngleFromEarth, moonAngleFromEarth);
        const prevEarth = prevPos["Earth"];
        const prevMoon  = prevPos["Moon"];
        const prevSep = angleDiff(
            Math.atan2(-prevEarth.y, -prevEarth.x) * (180 / Math.PI),
            Math.atan2(prevMoon.y, prevMoon.x) * (180 / Math.PI)
        );
        if (prevSep > ECLIPSE_THRESHOLD && sep <= ECLIPSE_THRESHOLD) {
            events.push({ date, type: "🌕 Lunar Eclipse", desc: "Earth passes between Sun and Moon" });
        }
    }

    // ── Lunar Eclipse (Moon opposite Sun from Earth) ──
    {
        const earth = currPos["Earth"];
        const moon  = currPos["Moon"];
        const sunAngleFromEarth = Math.atan2(-earth.y, -earth.x) * (180 / Math.PI);
        const moonAngleFromEarth = Math.atan2(moon.y, moon.x) * (180 / Math.PI);
        const opp = angleDiff(sunAngleFromEarth + 180, moonAngleFromEarth);
        const prevEarth = prevPos["Earth"];
        const prevMoon  = prevPos["Moon"];
        const prevOpp = angleDiff(
            Math.atan2(-prevEarth.y, -prevEarth.x) * (180 / Math.PI) + 180,
            Math.atan2(prevMoon.y, prevMoon.x) * (180 / Math.PI)
        );
        if (prevOpp > ECLIPSE_THRESHOLD && opp <= ECLIPSE_THRESHOLD) {
            events.push({ date, type: "☀️ Solar Eclipse", desc: "Moon passes between Earth and Sun" });
        }
    }

    // ── Opposition & Conjunction (outer planets vs Sun from Earth) ──
    for (const name of outerPlanets) {
        const earthAngle  = angleFromSun(currPos["Earth"]);
        const planetAngle = angleFromSun(currPos[name]);
        const prevEarthAngle  = angleFromSun(prevPos["Earth"]);
        const prevPlanetAngle = angleFromSun(prevPos[name]);

        const currOpp = angleDiff(earthAngle + 180, planetAngle);
        const prevOpp = angleDiff(prevEarthAngle + 180, prevPlanetAngle);
        if (prevOpp > OPP_CON_THRESHOLD && currOpp <= OPP_CON_THRESHOLD) {
            events.push({ date, type: "Opposition", desc: `${name} at opposition — best viewing opportunity` });
        }

        const currConj = angleDiff(earthAngle, planetAngle);
        const prevConj = angleDiff(prevEarthAngle, prevPlanetAngle);
        if (prevConj > OPP_CON_THRESHOLD && currConj <= OPP_CON_THRESHOLD) {
            events.push({ date, type: "Conjunction", desc: `${name} in conjunction with Sun` });
        }
    }

    // ── Retrograde Motion (planet appears to reverse direction from Earth) ──
    for (const name of outerPlanets) {
        const earth = currPos["Earth"];
        const planet = currPos[name];
        const prevEarth = prevPos["Earth"];
        const prevPlanet = prevPos[name];

        const currRelAngle = Math.atan2(planet.y - earth.y, planet.x - earth.x) * (180 / Math.PI);
        const prevRelAngle = Math.atan2(prevPlanet.y - prevEarth.y, prevPlanet.x - prevEarth.x) * (180 / Math.PI);

        let delta = currRelAngle - prevRelAngle;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;

        let prevDelta = 0;
        // We approximate: store sign change detection via a global map
        if (!detectEvents._retrograde) detectEvents._retrograde = {};
        const key = name;
        const prevSign = detectEvents._retrograde[key];
        const currSign = Math.sign(delta);
        if (prevSign !== undefined && prevSign !== currSign) {
            const label = currSign < 0 ? "Begins" : "Ends";
            events.push({ date, type: "Retrograde", desc: `${name} retrograde ${label}` });
        }
        detectEvents._retrograde[key] = currSign;
    }

    return events;
}

// ── Scanner ──────────────────────────────────────────────────────────────────

function runScan(startDateStr) {
    const loading = document.getElementById("overlay-loading");
    const list    = document.getElementById("event-list");
    loading.textContent = "Scanning...";
    list.innerHTML = "";

    // Reset stateful detectors
    detectEvents._retrograde = {};

    const range = parseInt(document.getElementById("scanRange").value) || 90;

    const datePart = startDateStr.split('T')[0];
    const [y, m, d] = startDateStr.split('-').map(Number);
    const startMs = Date.UTC(y, m - 1, d);
    const baseMs  = new Date('2025-01-01').getTime();

    const events = [];

    // Use setTimeout to avoid blocking UI
    let day = 0;
    let prevPos = getPositions((startMs - baseMs) / 86400000);

    const currentPhase = getMoonPhase(prevPos);
    events.push({ date: startDateStr, type: "Moon Phase", desc: `Current phase: ${currentPhase}` });

    function scanChunk() {
        const chunkSize = 10;
        for (let i = 0; i < chunkSize && day < range; i++, day++) {
            const ms  = startMs + day * 86400000;
            const currPos = getPositions((ms - baseMs) / 86400000);
            const dateStr = new Date(ms).toISOString().split('T')[0];
            const found = detectEvents(prevPos, currPos, dateStr);
            events.push(...found);
            prevPos = currPos;
        }

        if (day < range) {
            loading.textContent = `Scanning... ${Math.round((day / range) * 100)}%`;
            setTimeout(scanChunk, 0);
        } else {
            loading.textContent = "";
            renderEvents(events);
        }
    }

    scanChunk();
}

// ── Renderer ─────────────────────────────────────────────────────────────────

function renderEvents(events) {
    const list = document.getElementById("event-list");
    list.innerHTML = "";

    if (events.length === 0) {
        list.innerHTML = `<div style="text-align:center;color:#aaa;padding:30px;">No significant events found in this range.</div>`;
        return;
    }

    // Sort chronologically
    events.sort((a, b) => a.date.localeCompare(b.date));

    for (const ev of events) {
        const row = document.createElement("div");
        row.className = "event-entry";
        row.innerHTML = `
            <span class="event-date">${ev.date}</span>
            <span class="event-type">${ev.type}</span>
            <span class="event-desc">${ev.desc}</span>
        `;
        list.appendChild(row);
    }
}

