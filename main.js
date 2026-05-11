
let loadedCount = 0;
const TOTAL_FILES = 3;

function updateProgress() {
    loadedCount++;
    const pct = (loadedCount / TOTAL_FILES) * 100;
    document.getElementById('loader-bar').style.width = pct + '%';
    if (loadedCount >= TOTAL_FILES) {
        setTimeout(() => {
            const overlay = document.getElementById('loading-overlay');
            overlay.classList.add('fade-out');
            setTimeout(() => overlay.remove(), 500);
        }, 400);
    }
}

// ──────────────────────────────────────────────────
// 1. MAP INIT
// ──────────────────────────────────────────────────
var map = L.map('map', {
    center: [13.7563, 100.5018],
    zoom: 11,
    zoomControl: true,
    attributionControl: true
});

// ──────────────────────────────────────────────────
// 2. BASEMAPS
// ──────────────────────────────────────────────────
var basemaps = {
    dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap contributors © CARTO',
        maxZoom: 19
    }),
    osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19
    }),
    satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles © Esri — Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP',
        maxZoom: 19
    })
};

var currentBasemap = 'dark';
basemaps.dark.addTo(map);

// ──────────────────────────────────────────────────
// 3. LAYER GROUPS
// ──────────────────────────────────────────────────
var layers = {
    bts_sukhumvit: L.layerGroup().addTo(map),
    bts_silom:     L.layerGroup().addTo(map),
    bts_gold:      L.layerGroup().addTo(map),
    mrt_blue:      L.layerGroup().addTo(map),
    mrt_purple:    L.layerGroup().addTo(map),
    mrt_yellow:    L.layerGroup().addTo(map),
    buffer05:      L.layerGroup().addTo(map),
    buffer10:      L.layerGroup(),
    lu_U:          L.layerGroup(),
    lu_A:          L.layerGroup(),
    lu_W:          L.layerGroup(),
    lu_F:          L.layerGroup(),
    lu_M:          L.layerGroup(),
    liver_:          L.layerGroup()
};

// ──────────────────────────────────────────────────
// 4. COLOUR CONFIG
// ──────────────────────────────────────────────────
var btsConfig = {
    2: { color: '#00C853', label: 'BTS สายสุขุมวิท', layer: 'bts_sukhumvit' },
    1: { color: '#1B5E20', label: 'BTS สายสีลม',    layer: 'bts_silom' },
    3: { color: '#FFD600', label: 'BTS สายสีทอง',   layer: 'bts_gold' }
};

var mrtLineMap = {
    '001': { color: '#1565C0', label: 'MRT สายสีน้ำเงิน', layer: 'mrt_blue' },
    '002': { color: '#6A1B9A', label: 'MRT สายสีม่วง',    layer: 'mrt_purple' },
    '003': { color: '#F9A825', label: 'MRT สายสีเหลือง',  layer: 'mrt_yellow' }
};

var luConfig = {
    'U': { color: '#E53935', layer: 'lu_U' },
    'A': { color: '#43A047', layer: 'lu_A' },
    'W': { color: '#1E88E5', layer: 'lu_W' },
    'F': { color: '#00897B', layer: 'lu_F' },
    'M': { color: '#8E24AA', layer: 'lu_M' }
};

// ──────────────────────────────────────────────────
// 5. STATION CARD HELPER
// ──────────────────────────────────────────────────
function showCard(type, name, line, location, connection) {
    var card = document.getElementById('station-card');
    var badge = document.getElementById('sc-badge');
    badge.textContent = type;
    badge.className = 'sc-badge' + (type === 'MRT' ? ' mrt' : '');
    document.getElementById('sc-name').textContent = name || '–';
    document.getElementById('sc-line').textContent = line || '';
    document.getElementById('sc-location').textContent = location || '';
    var connEl = document.getElementById('sc-connection');
    connEl.textContent = connection ? '🔗 ' + connection : '';
    card.classList.remove('hidden');
}

document.getElementById('close-card').addEventListener('click', () => {
    document.getElementById('station-card').classList.add('hidden');
});

// ──────────────────────────────────────────────────
// 6. BUFFER HELPER
// ──────────────────────────────────────────────────
function addBuffer(data, radiusKm, color, opacity, targetLayer) {
    data.features.forEach(function(feature) {
        try {
            var buffered = turf.buffer(feature, radiusKm, { units: 'kilometers' });
            L.geoJSON(buffered, {
                style: {
                    color: color,
                    weight: 1,
                    fillColor: color,
                    fillOpacity: opacity,
                    interactive: false,
                    dashArray: radiusKm > 0.5 ? '4,4' : null
                }
            }).addTo(targetLayer);
        } catch(e) {}
    });
}

// ──────────────────────────────────────────────────
// 7. BTS DATA
// ──────────────────────────────────────────────────
var btsCounts = { bts_sukhumvit: 0, bts_silom: 0, bts_gold: 0 };

fetch('btsjson.geojson')
    .then(r => r.json())
    .then(data => {
        // Add buffer first (rendered under stations)
        addBuffer(data, 0.5, '#4ade80', 0.12, layers.buffer05);
        addBuffer(data, 1.0, '#60a5fa', 0.08, layers.buffer10);

        data.features.forEach(function(feature) {
            var lid = feature.properties.id_btsline;
            var cfg = btsConfig[lid] || { color: '#aaa', label: 'BTS', layer: 'bts_sukhumvit' };
            var lname = feature.properties.name || '–';
            var loc = feature.properties.location || '';
            var conn = feature.properties.station_co || '';

            var marker = L.circleMarker(
                [feature.geometry.coordinates[1], feature.geometry.coordinates[0]],
                {
                    radius: 6,
                    fillColor: cfg.color,
                    color: '#fff',
                    weight: 1.5,
                    fillOpacity: 1
                }
            );

            marker.on('click', function() {
                showCard('BTS', lname, cfg.label, loc, conn);
            });

            marker.bindTooltip(lname, { direction: 'top', offset: [0, -8], className: 'station-tooltip' });
            marker.addTo(layers[cfg.layer]);
            btsCounts[cfg.layer]++;
        });

        // Update counts
        document.getElementById('cnt-bts-s').textContent  = btsCounts.bts_sukhumvit;
        document.getElementById('cnt-bts-sl').textContent = btsCounts.bts_silom;
        document.getElementById('cnt-bts-g').textContent  = btsCounts.bts_gold;

        updateProgress();
        recalcAnalysis();
    })
    .catch(e => { console.error('BTS load error', e); updateProgress(); });

// ──────────────────────────────────────────────────
// 8. MRT DATA
// ──────────────────────────────────────────────────
var mrtCounts = { mrt_blue: 0, mrt_purple: 0, mrt_yellow: 0 };

// MRT station name lookup (since file has encoding issues)
var mrtNames = {
    'BL01':'สถานีหลักสอง','BL02':'สถานีบางแค','BL03':'สถานีหลักสอง','BL04':'สถานีเพชรเกษม48',
    'BL05':'สถานีภาษีเจริญ','BL06':'สถานีบางหว้า','BL07':'สถานีบางไผ่','BL08':'สถานีบางแวก',
    'BL09':'สถานีสิรินธร','BL10':'สถานีบางพลัด','BL11':'สถานีบางซื่อ','BL12':'สถานีเตาปูน',
    'BL13':'สถานีสวนจตุจักร','BL14':'สถานีกำแพงเพชร','BL15':'สถานีลาดพร้าว',
    'BL16':'สถานีรัชดาภิเษก','BL17':'สถานีห้วยขวาง','BL18':'สถานีศูนย์วัฒนธรรม',
    'BL19':'สถานีพระราม9','BL20':'สถานีสุทธิสาร','BL21':'สถานีเพชรบุรี',
    'BL22':'สถานีเพชรบุรี','BL23':'สถานีศูนย์ฯสิริกิติ์','BL24':'สถานีคลองเตย',
    'BL25':'สถานีลุมพินี','BL26':'สถานีสีลม','BL27':'สถานีสามย่าน','BL28':'สถานีหัวลำโพง',
    'BL29':'สถานีวัดมังกร','BL30':'สถานีสนามไชย','BL31':'สถานีอิสรภาพ',
    'BL32':'สถานีท่าพระ','BL33':'สถานีบางปะแก้ว','BL34':'สถานีบางไผ่',
    'BL35':'สถานีวุฒากาศ','BL36':'สถานีราษฎร์บูรณะ','BL37':'สถานีพระประแดง',
    'BL38':'สถานีบางพึ่ง','BL39':'สถานีบางจาก','BL40':'สถานีบางครุ',
    'PP01':'สถานีคลองบางไผ่','PP02':'สถานีตลาดบางใหญ่','PP03':'สถานีสามแยกบางใหญ่',
    'PP04':'สถานีบางพลู','PP05':'สถานีแยกนนทบุรี','PP06':'สถานีสนามบินน้ำ',
    'PP07':'สถานีศูนย์ราชการนนทบุรี','PP08':'สถานีกระทรวงสาธารณสุข',
    'PP09':'สถานีแยกติวานนท์','PP10':'สถานีวงศ์สว่าง','PP11':'สถานีบางซื่อ',
    'PP12':'สถานีเตาปูน','PP13':'สถานีบางโพ','PP14':'สถานีบางอ้อ',
    'PP15':'สถานีบางพลัด','PP16':'สถานีสิรินธร',
    'YL01':'สถานีลาดพร้าว','YL02':'สถานีภาวนา','YL03':'สถานีโชคชัย4',
    'YL04':'สถานีลาดพร้าว71','YL05':'สถานีลาดพร้าว83','YL06':'สถานีลาดพร้าว101',
    'YL07':'สถานีบางกะปิ','YL08':'สถานีแยกลำสาลี','YL09':'สถานีศรีกรีฑา',
    'YL10':'สถานีหัวหมาก','YL11':'สถานีสำโรง','YL12':'สถานีแยกสำโรง',
    'YL13':'สถานีปู่เจ้า','YL14':'สถานีอดิศร','YL15':'สถานีเทพารักษ์',
    'YL16':'สถานีสำราญ','YL17':'สถานีศรีเอี่ยม','YL18':'สถานีศรีด่าน',
    'YL19':'สถานีศรีลาซาล','YL20':'สถานีศรีแบริ่ง','YL21':'สถานีสำโรง',
    'YL22':'สถานีปู่เจ้าสมิงพราย','YL23':'สถานีเทพารักษ์'
};

fetch('mrtjson.geojson')
    .then(r => r.json())
    .then(data => {
        addBuffer(data, 0.5, '#4ade80', 0.09, layers.buffer05);
        addBuffer(data, 1.0, '#60a5fa', 0.06, layers.buffer10);

        data.features.forEach(function(feature) {
            var lid = feature.properties.id_mrtline;
            var sid = feature.properties.id_station || '';
            var cfg = mrtLineMap[lid] || { color: '#aaa', label: 'MRT', layer: 'mrt_blue' };
            var lname = mrtNames[sid] || 'สถานี MRT ' + sid;
            var conn = feature.properties.station_co || '';

            var marker = L.circleMarker(
                [feature.geometry.coordinates[1], feature.geometry.coordinates[0]],
                {
                    radius: 6,
                    fillColor: cfg.color,
                    color: '#fff',
                    weight: 1.5,
                    fillOpacity: 1
                }
            );

            marker.on('click', function() {
                showCard('MRT', lname, cfg.label, '', conn);
            });

            marker.bindTooltip(lname, { direction: 'top', offset: [0, -8], className: 'station-tooltip' });
            marker.addTo(layers[cfg.layer]);
            mrtCounts[cfg.layer]++;
        });

        document.getElementById('cnt-mrt-bl').textContent = mrtCounts.mrt_blue;
        document.getElementById('cnt-mrt-pp').textContent = mrtCounts.mrt_purple;
        document.getElementById('cnt-mrt-yl').textContent = mrtCounts.mrt_yellow;

        updateProgress();
        recalcAnalysis();
    })
    .catch(e => { console.error('MRT load error', e); updateProgress(); });

// ──────────────────────────────────────────────────
// 9. LANDUSE DATA
// ──────────────────────────────────────────────────
var luAreaTotals = { U: 0, A: 0, W: 0, F: 0, M: 0 };

fetch('landuse.geojson')
    .then(r => r.json())
    .then(data => {
        data.features.forEach(function(feature) {
            var code = feature.properties.LUL1_CODE;
            var cfg = luConfig[code];
            if (!cfg) return;

            var area = feature.properties.Area_Sqm || 0;
            luAreaTotals[code] = (luAreaTotals[code] || 0) + area;

            L.geoJSON(feature, {
                style: {
                    fillColor: cfg.color,
                    weight: 0.3,
                    opacity: 0.6,
                    color: cfg.color,
                    fillOpacity: 0.45
                },
                onEachFeature: (f, layer) => {
                    layer.bindTooltip(
                        '<div style="font-size:12px;font-family:Sarabun,sans-serif">' +
                        '<strong>' + (f.properties.LU_DES_TH || '–') + '</strong><br>' +
                        (f.properties.LU_DES_EN || '') + '</div>',
                        { sticky: true }
                    );
                }
            }).addTo(layers[cfg.layer]);
        });

        updateProgress();
        recalcAnalysis();
    })
    .catch(e => { console.error('Landuse load error', e); updateProgress(); });

// ──────────────────────────────────────────────────
// 10. ANALYSIS PANEL
// ──────────────────────────────────────────────────
function recalcAnalysis() {
    var totalStations = (btsCounts.bts_sukhumvit || 0) + (btsCounts.bts_silom || 0) +
                        (btsCounts.bts_gold || 0) + (mrtCounts.mrt_blue || 0) +
                        (mrtCounts.mrt_purple || 0) + (mrtCounts.mrt_yellow || 0);

    var maxStations = 139;
    var transitScore = Math.min(100, Math.round((totalStations / maxStations) * 100));
    setWbCard('transit', totalStations + ' สถานี', transitScore);

    var totalArea = Object.values(luAreaTotals).reduce((a, b) => a + b, 0);
    if (totalArea > 0) {
        var urbanScore  = Math.round((luAreaTotals.U / totalArea) * 100);
        var greenScore  = Math.round(((luAreaTotals.A + luAreaTotals.F) / totalArea) * 100);
        var waterScore  = Math.round((luAreaTotals.W / totalArea) * 100);

        setWbCard('urban', urbanScore + '% ของพื้นที่', Math.min(100, urbanScore * 1.5));
        setWbCard('green', greenScore + '% ของพื้นที่', Math.min(100, greenScore * 2));
        setWbCard('water', waterScore + '% ของพื้นที่', Math.min(100, waterScore * 3));
    }
}

function setWbCard(id, value, barPct) {
    var valEl = document.getElementById('val-' + id);
    var barEl = document.getElementById('bar-' + id);
    if (valEl) valEl.textContent = value;
    if (barEl) setTimeout(() => { barEl.style.width = barPct + '%'; }, 800);
}

// ──────────────────────────────────────────────────
// 11. LAYER CHECKBOXES
// ──────────────────────────────────────────────────
function bindCheckbox(id, layerKey) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', function() {
        if (this.checked) map.addLayer(layers[layerKey]);
        else map.removeLayer(layers[layerKey]);
    });
}

bindCheckbox('chk-bts-sukhumvit', 'bts_sukhumvit');
bindCheckbox('chk-bts-silom',     'bts_silom');
bindCheckbox('chk-bts-gold',      'bts_gold');
bindCheckbox('chk-mrt-blue',      'mrt_blue');
bindCheckbox('chk-mrt-purple',    'mrt_purple');
bindCheckbox('chk-mrt-yellow',    'mrt_yellow');
bindCheckbox('chk-buf05',         'buffer05');
bindCheckbox('chk-buf10',         'buffer10');
bindCheckbox('chk-lu-U',          'lu_U');
bindCheckbox('chk-lu-A',          'lu_A');
bindCheckbox('chk-lu-W',          'lu_W');
bindCheckbox('chk-lu-F',          'lu_F');
bindCheckbox('chk-lu-M',          'lu_M');

// ──────────────────────────────────────────────────
// 12. SIDEBAR TOGGLE
// ──────────────────────────────────────────────────
var sidebar = document.getElementById('sidebar');
document.getElementById('sidebar-toggle').addEventListener('click', function() {
    sidebar.classList.toggle('collapsed');
    // Invalidate map size after transition
    setTimeout(() => map.invalidateSize(), 280);
});

// ──────────────────────────────────────────────────
// 13. TAB NAVIGATION
// ──────────────────────────────────────────────────
document.querySelectorAll('.nav-tab').forEach(function(btn) {
    btn.addEventListener('click', function() {
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        var tab = btn.dataset.tab;
        var tabEl = document.getElementById('tab-' + tab);
        if (tabEl) tabEl.classList.add('active');
    });
});

// ──────────────────────────────────────────────────
// 14. MAP BUTTONS
// ──────────────────────────────────────────────────
// Locate me
document.getElementById('btn-locate').addEventListener('click', function() {
    map.locate({ setView: true, maxZoom: 15 });
    map.once('locationfound', function(e) {
        L.circleMarker(e.latlng, {
            radius: 8, fillColor: '#4ade80', color: '#fff', weight: 2, fillOpacity: 1
        }).addTo(map).bindPopup('ตำแหน่งของคุณ').openPopup();
    });
    map.once('locationerror', function() {
        alert('ไม่สามารถระบุตำแหน่งได้');
    });
});

// Reset view
document.getElementById('btn-reset').addEventListener('click', function() {
    map.setView([13.7563, 100.5018], 11);
});

// Toggle basemap
var basemapCycle = ['dark', 'osm', 'satellite'];
var basemapIdx = 0;
document.getElementById('btn-basemap').addEventListener('click', function() {
    map.removeLayer(basemaps[basemapCycle[basemapIdx]]);
    basemapIdx = (basemapIdx + 1) % basemapCycle.length;
    basemaps[basemapCycle[basemapIdx]].addTo(map);
    basemaps[basemapCycle[basemapIdx]].bringToBack();
    var labels = ['🌙 Dark', '🗺️ OSM', '🛰️ Satellite'];
    document.getElementById('btn-basemap').title = 'เปลี่ยนเป็น: ' + labels[(basemapIdx + 1) % 3];
});

// ──────────────────────────────────────────────────
// 15. STATUS BAR
// ──────────────────────────────────────────────────
map.on('mousemove', function(e) {
    document.getElementById('coords').textContent =
        'lat: ' + e.latlng.lat.toFixed(5) + ' | lng: ' + e.latlng.lng.toFixed(5);
});

map.on('zoomend', function() {
    document.getElementById('zoom-level').textContent = 'zoom: ' + map.getZoom();
});
