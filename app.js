let lifts = [];
let tariffs = {};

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

function calculate(liftType, stops, year, mode, funding) {
    const currentYear = 2026;
    const age = currentYear - year;
    const ageCat = age <= 10 ? "до10" : "св10";
    
    let key = "";
    if (liftType === "Малогрузовой") {
        key = `мгр_${ageCat}`;
    } else {
        const parn = mode === "Парный" ? "пар" : "один";
        key = `пасс_${ageCat}_${parn}`;
    }

    const source = funding === "Внебюджет" ? "offbudget" : "budget";
    
    if (!tariffs[source] || !tariffs[source][key]) {
        return { price_no_nds: 0, nds: 0, total: 0, error: "Нет тарифа" };
    }

    const base = tariffs[source][key].base;
    const step = tariffs[source][key].step;
    
    const price_no_nds = base + (stops - 9) * step;
    const nds = price_no_nds * 0.20;
    return { 
        price_no_nds: price_no_nds, 
        nds: nds, 
        total: price_no_nds + nds, 
        age: age,
        ageText: age <= 10 ? "до 10" : "свыше 10"
    };
}

function addLift() {
    const address = document.getElementById('address').value;
    const liftType = document.getElementById('liftType').value;
    const stops = parseInt(document.getElementById('stops').value);
    const year = parseInt(document.getElementById('year').value);
    const mode = document.getElementById('mode').value;
    const funding = document.getElementById('funding').value;

    if (!address || !stops || !year) {
        alert("Заполните все поля!");
        return;
    }

    const result = calculate(liftType, stops, year, mode, funding);

    if (result.error) {
        alert(`Ошибка: ${result.error} для ${address}`);
        return;
    }

    lifts.push({
        address, liftType, stops, year, mode, funding,
        ageText: result.ageText,
        price_no_nds: result.price_no_nds,
        nds: result.nds,
        total: result.total
    });

    document.getElementById('address').value = "";
    renderTable();
}

function renderTable() {
    const tbody = document.getElementById('tableBody');
    const tfoot = document.getElementById('tableFooter');
    tbody.innerHTML = "";

    let totalBudget = 0;
    let totalOffbudget = 0;

    lifts.forEach((lift, index) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${lift.address}</td>
            <td>${lift.liftType}</td>
            <td>${lift.stops}</td>
            <td>${lift.ageText}</td>
            <td>${lift.mode}</td>
            <td>${lift.funding}</td>
            <td>${lift.price_no_nds.toFixed(2)}</td>
            <td>${lift.nds.toFixed(2)}</td>
            <td>${lift.total.toFixed(2)}</td>
            <td><button class="btn-delete" onclick="removeLift(${index})">X</button></td>
        `;
        tbody.appendChild(tr);

        if (lift.funding === "Внебюджет") totalOffbudget += lift.price_no_nds;
        else totalBudget += lift.price_no_nds;
    });

    tfoot.innerHTML = `
        <tr><td colspan="6" style="text-align:right;">ИТОГО Бюджет (без НДС):</td><td colspan="3">${totalBudget.toFixed(2)}</td></tr>
        <tr><td colspan="6" style="text-align:right;">ИТОГО Внебюджет (без НДС):</td><td colspan="3">${totalOffbudget.toFixed(2)}</td></tr>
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

function downloadCSV() {
    if (lifts.length === 0) return alert("Нет данных для скачивания");
    
    let csv = "Адрес;Тип;Этажи;Возраст;Режим;Финансирование;Без НДС;НДС;С НДС\n";
    lifts.forEach(l => {
        csv += `${l.address};${l.liftType};${l.stops};${l.ageText};${l.mode};${l.funding};${l.price_no_nds.toFixed(2)};${l.nds.toFixed(2)};${l.total.toFixed(2)}\n`;
    });
    
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "Акт_лифты.csv";
    link.click();
}