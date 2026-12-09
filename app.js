let lifts = [];
let tariffs = {};

// Услуги акта. key — раздел в tariffs.json.
// byStops: true — прейскурант по этажности (base + (stops - 9) * step),
// false — фиксированная цена (поле price).
const SERVICES = [
    { id: "to1",   key: "то1",                    title: "ТО-1 (ежемесячно)",            byStops: true },
    { id: "toSt",  key: "то_ст_ул",               title: "ТО ст.УЛ (1 раз в квартал)",   byStops: true },
    { id: "disp",  key: "диспетчерская",          title: "Диспетч. связь (ежеквартально)", byStops: false },
    { id: "avar",  key: "аварийное",              title: "Аварийное обслуживание",       byStops: true },
    { id: "tech",  key: "техосвидетельствование", title: "Тех. освидетельствование",     byStops: true },
    { id: "to2",   key: "то2",                    title: "ТО-2 (годовое)",               byStops: true },
    { id: "duty",  key: "дежурство",              title: "Дежурство электромеханика",    byStops: true }
];

// Загружаем тарифы при старте
fetch('tariffs.json')
    .then(response => response.json())
    .then(data => {
        tariffs = data;
        console.log("Тарифы загружены");
    })
    .catch(err => {
        alert("Ошибка загрузки tariffs.json. Убедитесь, что файл есть в репозитории.");
    });

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
}

function calculate(liftType, stops, year, mode, funding, to1Times) {
    const currentYear = 2026;
    const age = currentYear - year;
    const ageCat = age <= 10 ? "до10" : "св10";

    let key = "";
    if (liftType === "Малогрузовой") {
        key = `мгр_${ageCat}`;
    } else if (liftType === "Грузовой") {
        key = `гр_${ageCat}`;
    } else {
        const parn = mode === "Парный" ? "пар" : "один";
        key = `пасс_${ageCat}_${parn}`;
    }

    const source = funding === "Внебюджет" ? "offbudget" : "budget";
    const sourceTariffs = tariffs[source] || {};

    const services = {};
    for (const service of SERVICES) {
        const section = sourceTariffs[service.key];
        let price;
        if (service.byStops) {
            const tariff = section && section[key];
            if (!tariff) {
                return { error: `Нет тарифа «${service.title}»` };
            }
            price = tariff.base + (stops - 9) * tariff.step;
        } else {
            const dispType = (typeof document !== "undefined" && document.getElementById('dispType') && document.getElementById('dispType').value) || "ПДЛ";
            const item = section && (typeof section.price === "number" ? section : section[dispType]);
            if (!item || typeof item.price !== "number") {
                return { error: `Нет тарифа «${service.title}»` };
            }
            price = item.price;
        }
        if (service.id === "to1") price *= to1Times;
        services[service.id] = price;
    }

    const price_no_nds = SERVICES.reduce((sum, s) => sum + services[s.id], 0);
    const nds = price_no_nds * 0.20;
    return {
        services,
        price_no_nds: price_no_nds,
        nds: nds,
        total: price_no_nds + nds,
        age: age,
        ageText: age <= 10 ? "до 10" : "свыше 10"
    };
}

function addLift() {
    const address = document.getElementById('address').value.trim();
    const liftType = document.getElementById('liftType').value;
    const stops = parseInt(document.getElementById('stops').value);
    const year = parseInt(document.getElementById('year').value);
    const mode = document.getElementById('mode').value;
    const funding = document.getElementById('funding').value;
    const to1Times = parseInt(document.getElementById('to1Times').value);

    if (!address || !stops || !year) {
        alert("Заполните все поля!");
        return;
    }
    if (isNaN(to1Times) || to1Times < 0) {
        alert("Укажите, сколько раз в месяц выполняется ТО-1");
        return;
    }

    const result = calculate(liftType, stops, year, mode, funding, to1Times);

    if (result.error) {
        alert(`Ошибка: ${result.error} для ${address}`);
        return;
    }

    lifts.push({
        address, liftType, stops, year, mode, funding, to1Times,
        ageText: result.ageText,
        services: result.services,
        price_no_nds: result.price_no_nds,
        nds: result.nds,
        total: result.total
    });

    document.getElementById('address').value = "";
    renderTable();
}

function renderHeader() {
    const thead = document.getElementById('tableHead');
    thead.innerHTML = `
        <tr>
            <th>Адрес</th>
            <th>Тип</th>
            <th>Этажи</th>
            <th>Возраст</th>
            <th>Режим</th>
            <th>Финанс.</th>
            <th>ТО-1, раз/мес</th>
            ${SERVICES.map(s => `<th>${s.title}</th>`).join("")}
            <th>Итого без НДС</th>
            <th>НДС 20%</th>
            <th>Итого с НДС</th>
            <th></th>
        </tr>
    `;
}

function renderTable() {
    const tbody = document.getElementById('tableBody');
    const tfoot = document.getElementById('tableFooter');
    tbody.innerHTML = "";

    const emptyTotals = () => {
        const t = { price_no_nds: 0, nds: 0, total: 0 };
        SERVICES.forEach(s => t[s.id] = 0);
        return t;
    };
    const totals = { budget: emptyTotals(), offbudget: emptyTotals() };

    lifts.forEach((lift, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${escapeHtml(lift.address)}</td>
            <td>${lift.liftType}</td>
            <td>${lift.stops}</td>
            <td>${lift.ageText}</td>
            <td>${lift.mode}</td>
            <td>${lift.funding}</td>
            <td>${lift.to1Times}</td>
            ${SERVICES.map(s => `<td>${lift.services[s.id].toFixed(2)}</td>`).join("")}
            <td>${lift.price_no_nds.toFixed(2)}</td>
            <td>${lift.nds.toFixed(2)}</td>
            <td>${lift.total.toFixed(2)}</td>
            <td><button class="btn-delete" onclick="removeLift(${index})">X</button></td>
        `;
        tbody.appendChild(tr);

        const t = lift.funding === "Внебюджет" ? totals.offbudget : totals.budget;
        SERVICES.forEach(s => t[s.id] += lift.services[s.id]);
        t.price_no_nds += lift.price_no_nds;
        t.nds += lift.nds;
        t.total += lift.total;
    });

    const footerRow = (label, t) => `
        <tr>
            <td colspan="7" style="text-align:right;">${label}:</td>
            ${SERVICES.map(s => `<td>${t[s.id].toFixed(2)}</td>`).join("")}
            <td>${t.price_no_nds.toFixed(2)}</td>
            <td>${t.nds.toFixed(2)}</td>
            <td>${t.total.toFixed(2)}</td>
            <td></td>
        </tr>
    `;

    tfoot.innerHTML = footerRow("ИТОГО Бюджет", totals.budget) + footerRow("ИТОГО Внебюджет", totals.offbudget);
}

function removeLift(index) {
    lifts.splice(index, 1);
    renderTable();
}

function clearAll() {
    if(confirm("Очистить все данные?")) {
        lifts = [];
        renderTable();
    }
}

function csvField(value) {
    const s = String(value);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCSV() {
    if (lifts.length === 0) return alert("Нет данных для скачивания");

    const header = [
        "Адрес", "Тип", "Этажи", "Возраст", "Режим", "Финансирование", "ТО-1, раз в месяц",
        ...SERVICES.map(s => s.title),
        "Итого без НДС", "НДС 20%", "Итого с НДС"
    ];
    let csv = header.map(csvField).join(";") + "\n";
    lifts.forEach(l => {
        const row = [
            l.address, l.liftType, l.stops, l.ageText, l.mode, l.funding, l.to1Times,
            ...SERVICES.map(s => l.services[s.id].toFixed(2)),
            l.price_no_nds.toFixed(2), l.nds.toFixed(2), l.total.toFixed(2)
        ];
        csv += row.map(csvField).join(";") + "\n";
    });

    const blob = new Blob(["﻿" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Акт_лифты.csv";
    link.click();
}

renderHeader();
renderTable();
