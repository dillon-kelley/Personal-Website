// What the 3D viewer shows. Each part id is a named node in models/viewer/<project>.glb.
// `move` is how far a part travels when taken apart, in mm: [right, back, up]. `view` is the camera direction, same axes.
const XIAO = 'The microcontroller. Runs ESPHome and talks to Home Assistant over Wi-Fi.';

export const PROJECTS = [
  {
    id: 'aqm1', group: 'Air quality monitors', short: 'V1', title: 'Air Quality Monitor V1', page: 'aqm-v1.html',
    repo: 'https://github.com/dillon-kelley/Air-Quality-Sensor', view: [1, -1.25, 0.75],
    parts: [
      { id: 'pms', name: 'PMSA003I', text: 'Measures particulate matter.', move: [0, 0, 44] },
      { id: 'sgp', name: 'SGP30', text: 'Estimates eCO2. Drawn here with Adafruit\u2019s SGP40 board.', move: [0, 0, 44] },
      { id: 'bme', name: 'BME680', text: 'Measures temperature, humidity, pressure and gas.', move: [0, 0, 44] },
      { id: 'feather', name: 'ESP32-S2 Feather', text: 'The microcontroller. Mounts to the underside of the lid.', move: [0, 0, 58] },
      { id: 'lid', name: 'Lid', case: true, text: 'Holds the Feather.', move: [0, 0, 84] },
      { id: 'case', name: 'Case', case: true, text: 'The center wall separates the PMSA003I from the two smaller sensors.', move: [0, 0, 0] },
      { id: 'feet', name: 'Feet', case: true, text: 'Raise the case off the table so air reaches the vents.', move: [0, 0, -16] },
      { id: 'screws', nodes: { screws_top: [0, 0, 100], screws_bottom: [0, 0, -30] }, name: 'Case screws', case: true, text: 'Four in the lid and four in the feet.' },
    ],
  },
  {
    id: 'aqm2', group: 'Air quality monitors', short: 'V2', title: 'Air Quality Monitor V2', page: 'aqm-v2.html',
    repo: 'https://github.com/dillon-kelley/Air-Quality-Monitor-2---SEN55', view: [0.45, -1.2, 0.95],
    files: { Body: 'models/AQM2/HAQ-Case-Final-Body.3mf', Top: 'models/AQM2/HAQ-Case-Final-Top-Body.3mf', Bottom: 'models/AQM2/HAQ-Case-Final-Bottom-Body.3mf' },
    parts: [
      { id: 'sen55', name: 'SEN55', text: 'Measures particulate matter, VOC and NOx indices, temperature and humidity.', move: [0, 0, 36] },
      { id: 'scd41', name: 'SCD41', text: 'Measures actual CO2 instead of estimating it.', move: [0, 0, 36] },
      { id: 'adapter', name: 'SEN5x adapter', text: 'Connects the SEN55\u2019s small JST plug to STEMMA QT.', move: [0, 0, 36] },
      { id: 'xiao', name: 'XIAO ESP32-C6', text: XIAO, move: [0, 0, 36] },
      { id: 'clip', name: 'XIAO clip', case: true, text: 'Clamps the XIAO into its slot.', move: [0, 0, 50] },
      { id: 'top', name: 'Top', case: true, text: 'Vented on all four sides.', move: [0, 0, 74] },
      { id: 'body', name: 'Body', case: true, text: 'A full-height wall separates the SEN55 from the other boards.', move: [0, 0, 0] },
      { id: 'inserts', nodes: { inserts_top: [0, 0, 14], inserts_bottom: [0, 0, -10], inserts_boards: [0, 0, 8] }, name: 'Heat-set inserts', case: true, text: 'Brass threads melted into the plastic: M3 in the outer corners, M2 for the boards and the clip.' },
      { id: 'screws-m3', nodes: { screws_top: [0, 0, 92], screws_bottom: [0, 0, -40] }, name: 'M3 screws', case: true, text: 'Four hold the top and four hold the bottom.' },
      { id: 'screws-m2', nodes: { screws_boards: [0, 0, 62] }, name: 'M2 screws', case: true, text: 'Two hold each Adafruit board and one holds the XIAO clip.' },
      { id: 'bottom', name: 'Bottom', case: true, text: 'Vented on all four sides.', move: [0, 0, -24] },
    ],
  },
  {
    id: 'aqm3', group: 'Air quality monitors', short: 'V3', title: 'Air Quality Monitor V3', page: 'aqm-v3.html',
    repo: 'https://github.com/dillon-kelley/Air-Quality-Monitor-3---SEN66', view: [-1.25, 0.95, 0.6],
    files: { Body: 'models/AQM3/AQM3-Body.3mf', 'ESP32 retainer': 'models/AQM3/AQM3-ESP32-Retainer.3mf', 'Back cover': 'models/AQM3/AQM3-Back-Cover.3mf' },
    parts: [
      { id: 'sen66', name: 'SEN66', text: 'Measures particulate matter, CO2, VOC and NOx indices, temperature and humidity in one module.', move: [0, 66, 0] },
      { id: 'xiao', name: 'XIAO ESP32-C6', text: XIAO, move: [0, 58, 0] },
      { id: 'retainer', name: 'ESP32 retainer', case: true, text: 'Clamps the XIAO to the floor of the case.', move: [0, 26, 0] },
      { id: 'body', name: 'Body', case: true, text: 'The SEN66 snaps in behind the front openings.', move: [0, 0, 0] },
      { id: 'lid', name: 'Back cover', case: true, text: 'Has a cutout for the USB-C port.', move: [0, 92, 0] },
      { id: 'inserts', name: 'Heat-set inserts', case: true, text: 'Brass M3 threads melted into the four corner posts.', move: [0, 14, 0] },
      { id: 'screws', nodes: { screws_back: [0, 108, 0], screws_retainer: [0, 26, 0] }, name: 'M3 screws', case: true, text: 'Four hold the back cover and two hold the retainer.' },
    ],
  },
  ...[
    ['presence-compact', 'Compact', 'compact', []],
    ['presence-battery', 'Battery', 'battery', [{ id: 'battery', name: 'Battery space', text: 'The 50 \u00d7 20 \u00d7 10 mm space the case leaves for a LiPo cell.', move: [0, 0, 0] }]],
  ].map(([id, short, file, extra]) => ({
    id, group: 'Presence sensor', short, title: 'mmWave Presence Sensor, ' + file + ' case', page: 'presence-sensor.html',
    repo: 'https://github.com/dillon-kelley/esphome-mmwave-presence-case', view: [-0.95, -1.25, 0.75],
    files: { ['Shell and lid']: 'models/Presence/mmwave-presence-' + file + '.3mf' },
    parts: [
      { id: 'radar', name: '24 GHz mmWave', text: 'Detects people even when they are sitting still. Faces the room.', move: [0, 0, 16] },
      { id: 'headers', name: 'Pin headers', text: 'Stack the two boards directly on top of each other.', move: [0, 0, 0] },
      { id: 'xiao', name: 'XIAO ESP32-C6', text: XIAO, move: [0, 0, -13] },
      ...extra,
      { id: 'shell', name: 'Shell', case: true, text: 'Has a thinner window in front of the radar.', move: [0, 0, 40] },
      { id: 'lid', name: 'Lid', case: true, text: 'Its ribs hold the board stack in place.', move: [0, 0, -30] },
    ],
  })),
];

// Older links used ?model=<file path>. Send them to the matching project and part.
export function fromLegacyPath(path) {
  for (const p of PROJECTS) {
    const label = Object.keys(p.files || {}).find((k) => p.files[k] === path);
    if (label) return { project: p, part: { Top: 'top', Bottom: 'bottom', 'ESP32 retainer': 'retainer', 'Back cover': 'lid' }[label] };
  }
  return null;
}
