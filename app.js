let lifts = [];
let tariffs = {};

// Загружаем тарифы
fetch('tariffs.json')
    .then(response => response.json())
    .then(data => {
        tariffs = data;
        console.log("Тарифы загружены");
    })
    .catch(err => {
        alert("Ошибка загрузки tariffs.json.");
    });

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
}

// Расчет стоимости для одной строки (одного типа лифта)
function calculateLift(lift) {
    const { liftType, stops, year, mode, funding, to1Times } = lift;
    const currentYear = 2026;
    const age = currentYear - year;
    const ageCat = age <= 10 ? "до10" : "св10";

    // Определение ключа тарифа
    let key = "";
    if (liftType === "мгр.") key = `мгр_${ageCat}`;
    else if (liftType === "груз.") key = `гр_${ageCat}`;
    else key = `пасс_${ageCat}_${mode === "Парный" ? "пар" : "один"}`;

    const source = funding === "Внебюджет" ? "offbudget" : "budget";
    const t = tariffs[source] || {};

    // Вспомогательная функция получения цены
    const getPrice = (serviceKey, multiplier = 1) => {
        const section = t[serviceKey];
        if (!section) return 0;
        
        if (serviceKey === "диспетчерская") {
            const dispType = document.getElementById('dispType')?.value || "ПДЛ";
            return (section[dispType]?.price || 0) * multiplier;
        }
        
        const tariff = section[key];
        if (!tariff) return 0;
        return (tariff.base + (stops - 9) * tariff.step) * multiplier;
    };

    // Расчет по годовому акту (согласно фото)
    // ТО-1: цена * 12 (год) * кол-во раз в месяц
    const to1 = getPrice("то1", 12) * to1Times; 
    // ТО ст. УЛ: цена * 4 (квартала)
    const toSt = getPrice("то_ст_ул", 4); 
    // Диспетчерская: цена * 4 (квартала)
    const disp = getPrice("диспетчерская", 4); 
    // Аварийное: цена * 12 (месяцев)
    const avar = getPrice("аварийное", 12); 
    // ТО-2: цена * 1 (год)
    const to2 = getPrice("то2", 1); 

    // Сумма за 1 лифт за год без НДС
    const sumPerLift = to1 + toSt + disp + avar + to2;

    return {
        to1, toSt, disp, avar, to2, sumPerLift,
        key, ageText: age <= 10 ? "до 10" : "свыше 10"
    };
}

function addRow() {
    const address = document.getElementById('address').value.trim();
    const liftType = document.getElementById('liftType').value;
    const stops = parseInt(document.getElementById('stops').value);
    const year = parseInt(document.getElementById('year').value);
    const capacity = document.getElementById('capacity').value.trim() || "-";
    const liftCount = parseInt(document.getElementById('liftCount').value);
    const mode = document.getElementById('mode').value;
    const to1Times = parseInt(document.getElementById('to1Times').value);
    const funding = "Бюджет"; // В акте на фото это бюджет

    if (!address || !stops || !year || !liftCount) {
        alert("Заполните все обязательные поля!");
        return;
    }

    const calc = calculateLift({ liftType, stops, year, mode, funding, to1Times });

    lifts.push({
        address, liftType, capacity, stops, liftCount, year, mode, to1Times,
        ...calc
    });

    document.getElementById('address').value = "";
    renderTable();
}

function renderHeader() {
    document.getElementById('tableHead').innerHTML = `
        <tr>
            <th rowspan="2">№ п/п</th>
            <th rowspan="2">Адрес</th>
            <th rowspan="2">Тип лифта</th>
            <th rowspan="2">Грузо-<br>подъем-<br>ность, кг</th>
            <th rowspan="2">Кол-во<br>остановок</th>
            <th rowspan="2">Кол-во<br>лифтов</th>
            <th rowspan="2">Год<br>выпуска</th>
            <th colspan="5">Стоимость обслуживания за год без НДС</th>
        </tr>
        <tr>
            <th>ТО-1<br><small>(ежемесячно)</small></th>
            <th>ТО ст. УЛ<br><small>(ежеквартально)</small></th>
            <th>Диспетчерская<br><small>(ежеквартально)</small></th>
            <th>Аварийное<br><small>(ежемесячно)</small></th>
            <th>ТО-2<br><small>(годовое)</small></th>
        </tr>
    `;
}

function renderTable() {
    const tbody = document.getElementById('tableBody');
    const tfoot = document.getElementById('tableFooter');
    tbody.innerHTML = "";

    let globalTotals = { to1: 0, toSt: 0, disp: 0, avar: 0, to2: 0, total: 0 };

    lifts.forEach((lift, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td style="text-align:left;">${escapeHtml(lift.address)}</td>
            <td>${lift.liftType}</td>
            <td>${lift.capacity}</td>
            <td>${lift.stops}</td>
            <td>${lift.liftCount}</td>
            <td>${lift.year}</td>
            <td>${(lift.to1 * lift.liftCount).toFixed(2)}</td>
            <td>${(lift.toSt * lift.liftCount).toFixed(2)}</td>
            <td>${(lift.disp * lift.liftCount).toFixed(2)}</td>
            <td>${(lift.avar * lift.liftCount).toFixed(2)}</td>
            <td>${(lift.to2 * lift.liftCount).toFixed(2)}</td>
            <td><button class="btn-delete" onclick="removeLift(${index})">X</button></td>
        `;
        tbody.appendChild(tr);

        globalTotals.to1 += lift.to1 * lift.liftCount;
        globalTotals.toSt += lift.toSt * lift.liftCount;
        globalTotals.disp += lift.disp * lift.liftCount;
        globalTotals.avar += lift.avar * lift.liftCount;
        globalTotals.to2 += lift.to2 * lift.liftCount;
    });

    const totalNoNds = globalTotals.to1 + globalTotals.toSt + globalTotals.disp + globalTotals.avar + globalTotals.to2;
    const nds = totalNoNds * 0.20;
    const totalWithNds = totalNoNds + nds;

    // Итоговая строка внизу (как на фото)
    tfoot.innerHTML = `
        <tr class="total-row">
            <td colspan="7" style="text-align:right; font-weight:bold;">ИТОГО за год без НДС:</td>
            <td>${globalTotals.to1.toFixed(2)}</td>
            <td>${globalTotals.toSt.toFixed(2)}</td>
            <td>${globalTotals.disp.toFixed(2)}</td>
            <td>${globalTotals.avar.toFixed(2)}</td>
            <td>${globalTotals.to2.toFixed(2)}</td>
            <td></td>
        </tr>
        <tr class="total-row">
            <td colspan="7" style="text-align:right; font-weight:bold;">Сумма без НДС:</td>
            <td colspan="5" style="text-align:left; padding-left: 10px;">${totalNoNds.toFixed(2)}</td>
            <td></td>
        </tr>
        <tr class="total-row">
            <td colspan="7" style="text-align:right; font-weight:bold;">НДС 20%:</td>
            <td colspan="5" style="text-align:left; padding-left: 10px;">${nds.toFixed(2)}</td>
            <td></td>
        </tr>
        <tr class="total-row">
            <td colspan="7" style="text-align:right; font-weight:bold;">Всего с НДС:</td>
            <td colspan="5" style="text-align:left; padding-left: 10px; font-size:1.1em;">${totalWithNds.toFixed(2)}</td>
            <td></td>
        </tr>
    `;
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
        "№ п/п", "Адрес", "Тип лифта", "Грузоподъемность", "Кол-во остановок", 
        "Кол-во лифтов", "Год выпуска", 
        "ТО-1 (год)", "ТО ст. УЛ (год)", "Диспетчерская (год)", 
        "Аварийное (год)", "ТО-2 (год)", "Сумма по лифтам без НДС"
    ];
    
    let csv = header.map(csvField).join(";") + "\n";
    let totalNoNds = 0;

    lifts.forEach((l, i) => {
        const sum = (l.to1 + l.toSt + l.disp + l.avar + l.to2) * l.liftCount;
        totalNoNds += sum;
        
        const row = [
            i + 1, l.address, l.liftType, l.capacity, l.stops, l.liftCount, l.year,
            (l.to1 * l.liftCount).toFixed(2), 
            (l.toSt * l.liftCount).toFixed(2), 
            (l.disp * l.liftCount).toFixed(2), 
            (l.avar * l.liftCount).toFixed(2), 
            (l.to2 * l.liftCount).toFixed(2),
            sum.toFixed(2)
        ];
        csv += row.map(csvField).join(";") + "\n";
    });

    const nds = totalNoNds * 0.20;
    const totalWithNds = totalNoNds + nds;

    csv += `\nИТОГО без НДС:;;;;;;${totalNoNds.toFixed(2)}\n`;
    csv += `НДС 20%:;;;;;;${nds.toFixed(2)}\n`;
    csv += `ВСЕГО с НДС:;;;;;;${totalWithNds.toFixed(2)}\n`;

    const blob = new Blob(["﻿" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Акт_лифты.csv";
    link.click();
}

renderHeader();
renderTable();