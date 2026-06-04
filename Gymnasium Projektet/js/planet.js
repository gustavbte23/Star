window.getPlanetState = function() {
    return { planetary, mercury, venus, terra, luna, mars, jupiter, saturn, uranus, neptune, pluto };
};


function orbital(period, time, offset) {
    const offknock = Math.floor(time / period);
    const pretime = period * offknock;
    time = time - pretime + offset;
    return time;
}

function position(period, time) {
    const pose = (time/period) * (2 * Math.PI);
    return pose;
}

function Cosx(pose) {
    const cosinus = Math.cos(pose + Math.PI);
    return cosinus;
}

function Siny(pose) {
    const sinus = Math.sin(pose + Math.PI);
    return sinus;
}

function Orbitalz(period, mult, offset){
    offset = (offset/360) * period; 
    const orb = orbital(period, planetary, offset);
    const pos = position(period, orb);

    const set = [
        orb,
        Cosx(pos),
        Siny(pos),
        mult
    ];
    return set;
}

let planetary;
let mercury, venus, terra, luna, mars, jupiter, saturn, uranus, neptune, pluto;

const PLANET_PERIODS = {
    mercury: 87.969,
    venus:   224.701,
    earth:   365.256,
    moon:    27.322,
    mars:    686.980,
    jupiter: 4332.589,
    saturn:  10759.22,
    uranus:  30688.5,
    neptune: 60195.0,
    pluto:   90560.0
};

function placing(name, orbi, size, dayLength) {
    const solarSystem = document.getElementById("solar-system");
    const scaling = document.getElementById("Zoom").value / 5;

    const dateVal = document.getElementById("time").value;
    const date = new Date(dateVal.includes('T') ? dateVal + 'Z' : dateVal + 'T00:00Z');
    const refDate = new Date('2026-01-01T00:00Z');
    const totalDays = (date.getTime() - refDate.getTime()) / 86400000;
    const orbitalPeriod = PLANET_PERIODS[name.toLowerCase()] || 365.256;
    const earthDaysIntoOrbit = ((totalDays % orbitalPeriod) + orbitalPeriod) % orbitalPeriod;
    const planetDaysIntoOrbit = earthDaysIntoOrbit / dayLength;

    var pImg = document.createElement("img");
    pImg.setAttribute('src', 'img/' + name + '.png');
    pImg.setAttribute('height', (size * scaling) + 'px');
    pImg.setAttribute('width', (size * scaling) + 'px');
    pImg.className = 'planet';
    pImg.style.position = "absolute";
    pImg.style.left = 50 - (orbi[1] * orbi[3] / 12) * scaling + '%';
    pImg.style.top = 50 + (orbi[2] * orbi[3] / 12) * scaling + '%';
    pImg.style.transform = 'translate(-50%, -50%)';
    pImg.style.cursor = 'pointer';

    pImg.addEventListener('click', () => {
        const existing = document.querySelector('.tooltip');
        if (existing) existing.remove();

        const tooltip = document.createElement("div");
        tooltip.className = 'tooltip';
        tooltip.innerHTML = `Name: ${name.charAt(0).toUpperCase() + name.slice(1)}<br>
                             Earth Day: ${earthDaysIntoOrbit.toFixed(1)}<br>
                             ${name.charAt(0).toUpperCase() + name.slice(1)} Day: ${planetDaysIntoOrbit.toFixed(1)}`;
        tooltip.style.left = pImg.style.left;
        tooltip.style.top = pImg.style.top;

        solarSystem.appendChild(tooltip);
    });

    solarSystem.appendChild(pImg);
}

function moonplacing(name, origin, orbi, size, dayLength) {
    const solarSystem = document.getElementById("solar-system");
    const scaling = document.getElementById("Zoom").value / 5;

    const dateVal = document.getElementById("time").value;
    const date = new Date(dateVal.includes('T') ? dateVal + 'Z' : dateVal + 'T00:00Z');
    const refDate = new Date('2026-03-28T00:00Z');
    const totalDays = (date.getTime() - refDate.getTime()) / 86400000;
    const orbitalPeriod = PLANET_PERIODS[name.toLowerCase()] || 27.322;
    const earthDaysIntoOrbit = ((totalDays % orbitalPeriod) + orbitalPeriod) % orbitalPeriod;
    const planetDaysIntoOrbit = earthDaysIntoOrbit / dayLength;

    var pImg = document.createElement("img");
    pImg.setAttribute('src', 'img/' + name + '.png');
    pImg.setAttribute('height', (size * scaling) + 'px');
    pImg.setAttribute('width', (size * scaling) + 'px');
    pImg.className = 'planet';
    pImg.style.position = "absolute";
    pImg.style.left = 50 - (origin[1] * origin[3] / 12) * scaling - (orbi[1] * orbi[3] / 12) * scaling + '%';
    pImg.style.top = 50 + (origin[2] * origin[3] / 12) * scaling + (orbi[2] * orbi[3] / 12) * scaling + '%';
    pImg.style.transform = 'translate(-50%, -50%)';
    pImg.style.cursor = 'pointer';

    pImg.addEventListener('click', () => {
        const existing = document.querySelector('.tooltip');
        if (existing) existing.remove();

        const tooltip = document.createElement("div");
        tooltip.className = 'tooltip';
        tooltip.innerHTML = `Name: ${name.charAt(0).toUpperCase() + name.slice(1)}<br>
                             Earth Day: ${earthDaysIntoOrbit.toFixed(1)}<br>
                             ${name.charAt(0).toUpperCase() + name.slice(1)} Day: ${planetDaysIntoOrbit.toFixed(1)}`;
        tooltip.style.left = pImg.style.left;
        tooltip.style.top = pImg.style.top;

        solarSystem.appendChild(tooltip);
    });

    solarSystem.appendChild(pImg);
}

function updatePlanets() {
    const oldPlanets = document.querySelectorAll('.planet');
    oldPlanets.forEach(planet => planet.remove());

    const scaling = document.getElementById("Zoom").value / 5;
    const sol = document.getElementById("Sol");
    sol.style.maxHeight = (100 * scaling) + 'px';
    sol.style.maxWidth = (100 * scaling) + 'px';

    planetary = new Date(document.getElementById("time").value + 'Z').getTime() - new Date('2026-03-28T00:00').getTime();
    planetary = planetary / 86400000;


    mercury = Orbitalz(87.969, 140, 230);
    venus   = Orbitalz(224.701, 220, 48);
    terra   = Orbitalz(365.256, 360, 187);
    luna    = Orbitalz(27.322, 60, 145);
    mars    = Orbitalz(686.980, 500, 330);
    jupiter = Orbitalz(4332.589, 580, 98);
    saturn  = Orbitalz(10759.22, 660, 6);
    uranus  = Orbitalz(30688.5, 740, 59);
    neptune = Orbitalz(60195.0, 820, 359);
    pluto   = Orbitalz(90560.0, 2700, 300);

    placing("mercury", mercury, 20, 58.646);
    placing("venus", venus, 35, 243.025);
    placing("earth", terra, 40, 1);
    moonplacing("moon", terra, luna, 12, 27.321);
    placing("mars", mars, 28, 1.026);
    placing("jupiter", jupiter, 70, 0.413);
    placing("saturn", saturn, 65, 0.444);
    placing("uranus", uranus, 55, 0.718);
    placing("neptune", neptune, 52, 0.671);
    placing("pluto", pluto, 10, 6.387);
}

document.getElementById("solar-system").addEventListener('click', (e) => {
    if (!e.target.classList.contains('planet')) {
        const existing = document.querySelector('.tooltip');
        if (existing) existing.remove();
    }
});

let simInterval = null;

function toggleSim() {
    const btn = document.getElementById("simBtn");

    if (simInterval) {
        clearInterval(simInterval);
        simInterval = null;
        btn.value = "Start";
    } else {
        btn.value = "Stop";
        simInterval = setInterval(() => {
            const step = parseFloat(document.getElementById("simStep").value) || 1;
            const timeInput = document.getElementById("time");

            const current = new Date(timeInput.value + 'Z');

            current.setTime(current.getTime() + step * 864000);

            timeInput.value = current.toISOString().slice(0, 16);
            updatePlanets();
        }, 1);
    }
}

document.getElementById("Zoom").addEventListener('input', updatePlanets);
document.getElementById("submit").addEventListener('click', updatePlanets);
document.getElementById("simBtn").addEventListener('click', toggleSim);
document.getElementById("spreadsheetBtn").addEventListener('click', () => {
    openOverlay(document.getElementById("time").value.split('T')[0]);
});