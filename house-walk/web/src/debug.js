// The debug menu: a sheet over the lower part of the screen, so changes show at once.
import { DEFAULTS, saveSettings } from './settings.js';

const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

const percent = (v) => `${Math.round(v * 100)}%`;
const SLIDERS = [
  ['look', 'Look sensitivity', 0.3, 2.5, 0.1, percent],
  ['speed', 'Walking speed', 0.5, 4, 0.1, percent],
  ['fov', 'Field of view', 35, 75, 1, (v) => `${v}°`],
  ['resolution', 'Resolution', 0, 2, 0.25, (v) => (v ? percent(v / 2) : 'Automatic')],
];
const SWITCHES = [
  ['gun', 'Shotgun'],
  ['fly', 'Fly through walls'],
  ['stats', 'Show stats'],
  ['shadows', 'Sun shadows'],
  ['bob', 'Head bob'],
  ['invert', 'Invert up and down'],
];
const TIMES = [['day', 'Day'], ['evening', 'Evening'], ['night', 'Night']];

export function debugMenu(sheet, game, settings, { onTime, updates }) {
  const body = sheet.querySelector('.body');
  const syncs = [];
  const apply = () => {
    saveSettings(settings);
    game.applySettings();
  };
  const section = (title, ...kids) => body.append(el('section', {}, el('h3', { textContent: title }), ...kids));
  const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });
  const grid = (...kids) => el('div', { className: 'grid' }, ...kids);

  const slider = ([key, name, min, max, step, show]) => {
    const input = el('input', { type: 'range', min, max, step });
    const out = el('output');
    const sync = () => {
      input.value = settings[key];
      out.textContent = show(settings[key]);
    };
    input.addEventListener('input', () => {
      settings[key] = Number(input.value);
      sync();
      apply();
    });
    syncs.push(sync);
    return el('label', { className: 'slider' }, el('span', { textContent: name }), out, input);
  };
  const toggle = ([key, name]) => {
    const input = el('input', { type: 'checkbox' });
    input.setAttribute('role', 'switch');
    input.addEventListener('change', () => {
      settings[key] = input.checked;
      apply();
    });
    syncs.push(() => { input.checked = settings[key]; });
    return el('label', { className: 'switch' }, el('span', { textContent: name }), input);
  };

  const times = TIMES.map(([id, name]) => {
    const b = button(name, () => {
      game.setTime(id);
      onTime();
      sync();
    });
    syncs.push(() => b.setAttribute('aria-pressed', game.time === id));
    return b;
  });
  const lights = (on) => () => Object.values(game.rooms).forEach((r) => { r.on = on; });
  const doors = (open) => () => game.doors.forEach((d) => { d.open = open; });

  section('Controls and view', ...SLIDERS.map(slider));
  section('Options', ...SWITCHES.map(toggle));
  section('Time of day', el('div', { className: 'grid three' }, ...times));
  section('House', grid(button('All lights on', lights(true)), button('All lights off', lights(false)),
    button('Open all doors', doors(true)), button('Shut all doors', doors(false)),
    button('Clear shot marks', () => game.gun.clearMarks())));
  section('Go to', grid(...Object.values(game.rooms).map((r) => button(r.name, () => {
    game.goTo(r);
    close();
  }))));
  section('Version', updates.panel());
  section('Reset', button('Reset settings', () => {
    Object.assign(settings, DEFAULTS);
    sync();
    apply();
  }));

  const sync = () => syncs.forEach((f) => f());
  const open = () => {
    sync();
    sheet.classList.add('on');
    game.covered = sheet.offsetHeight / window.innerHeight;
    game.resize();
  };
  const close = () => {
    sheet.classList.remove('on');
    game.covered = 0;
    game.resize();
  };
  sheet.querySelector('.close').addEventListener('click', close);
  return { open, close, get isOpen() { return sheet.classList.contains('on'); } };
}
