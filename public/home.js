
let hospitals = [];
let map;
let selectedHospital = null;

function getColor(occPct) {
  if (occPct < 80) return 'green';
  if (occPct <= 100) return 'yellow';
  return 'red';
}

async function loadHospitals() {
  await fetch('/api/hospitals')
    .then((result) => result.json())
    .then((resultJson) => {
      console.log('Result JSON', resultJson);

      hospitals = resultJson.rows.filter((h) => typeof h.occPct === 'number');
      hospitals.sort((a, b) => a.occPct - b.occPct);

      const list = document.getElementById('hospitalList');
      list.innerHTML = '';

      hospitals.slice(0, 5).forEach((hospital) => {
        const item = document.createElement('p');
        item.style.cursor = 'pointer';
        item.onclick = () => selectHospital(hospital.id);

        const dot = document.createElement('span');
        dot.className = 'dot ' + getColor(hospital.occPct);

        item.appendChild(dot);
        item.append(` ${hospital.name} - ${hospital.occPct}%`);
        list.appendChild(item);
      });

      addMarkers();
    });
}

function selectHospital(id) {
  selectedHospital = hospitals.find((h) => h.id === id);

  const box = document.getElementById('selected');
  box.innerHTML = '';

  const name = document.createElement('h3');
  name.textContent = selectedHospital.name;

  const info = document.createElement('p');
  info.textContent =
    `Occupancy: ${selectedHospital.occPct}% | Waiting: ${selectedHospital.waiting} | ` +
    `Doctor wait: ${selectedHospital.docWaitMin ?? 'N/A'} min`;

  const saveButton = document.createElement('button');
  saveButton.textContent = 'Save this hospital';
  saveButton.onclick = saveHospital;

  box.appendChild(name);
  box.appendChild(info);
  box.appendChild(saveButton);
}

async function saveHospital() {
  await fetch(`/api/saved`, {
    method: 'POST',
    body: JSON.stringify({
      hospital_id: selectedHospital.id,
      hospital_name: selectedHospital.name,
      occ_pct: selectedHospital.occPct,
    }),
    headers: {
      'content-type': 'application/json',
    },
  }).then((result) => result.json());

  await loadSaved();
}


async function loadSaved() {
  await fetch('/api/saved')
    .then((result) => result.json())
    .then((resultJson) => {
      console.log(`Result JSON`, resultJson);
      const table = document.createElement('table');
      table.setAttribute('id', 'savedTable');
      const tableRow = document.createElement('tr');

      const tableHeadingName = document.createElement('th');
      tableHeadingName.innerHTML = 'Hospital';

      const tableHeadingOcc = document.createElement('th');
      tableHeadingOcc.innerHTML = 'Occupancy %';

      tableRow.appendChild(tableHeadingName);
      tableRow.appendChild(tableHeadingOcc);
      table.appendChild(tableRow);

      resultJson.forEach((saved) => {
        const savedRow = document.createElement('tr');
        const savedName = document.createElement('td');
        const savedOcc = document.createElement('td');

        savedName.innerHTML = saved['hospital_name'];
        savedOcc.innerHTML = saved['occ_pct'];

        savedRow.appendChild(savedName);
        savedRow.appendChild(savedOcc);
        table.appendChild(savedRow);
      });

      const preExistingTable = document.getElementById('savedTable');
      if (preExistingTable) {
        preExistingTable.remove();
      }

      document.getElementById('savedList').appendChild(table);
    });
}

function loadMap() {
  map = L.map('map').setView([47.5, -71], 5);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}

function addMarkers() {
  hospitals.forEach((hospital) => {
    if (typeof hospital.lat !== 'number' || typeof hospital.lng !== 'number') return;

    L.circleMarker([hospital.lat, hospital.lng], {
      radius: 7,
      color: 'black',
      weight: 1,
      fillColor: getColor(hospital.occPct),
      fillOpacity: 1,
    })
      .addTo(map)
      .bindTooltip(`${hospital.name} (${hospital.occPct}%)`)
      .on('click', () => selectHospital(hospital.id));
  });
}

window.onload = function () {
  loadMap();
  loadHospitals();
  loadSaved();
};

