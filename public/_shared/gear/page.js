import { decodeGear, ERROR_TEXT } from './codec.js';

const form = document.querySelector('#gear-form');
const input = document.querySelector('#gear-code');
const error = document.querySelector('#gear-error');
const status = document.querySelector('#gear-status');
const intro = document.querySelector('#gear-intro');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await decodeGear(input.value);
  error.hidden = r.ok;
  status.hidden = !r.ok;
  intro.hidden = r.ok;
  input.setAttribute('aria-invalid', String(!r.ok));
  if (!r.ok) {
    error.textContent = ERROR_TEXT[r.error];
    return;
  }
  const items = Array.isArray(r.gear.items) ? r.gear.items.length : 0;
  status.textContent = `已讀取${r.gear.name ? `「${r.gear.name}」` : ''}的裝備代碼，共 ${items} 件裝備。`;
});
