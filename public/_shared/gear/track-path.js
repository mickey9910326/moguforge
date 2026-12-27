// Umami calls this before it sends anything (data-before-send): the id of a shared gear and the name in its title stay here.
window.moguTrack = (type, payload) => {
  const cut = (url) => (typeof url === 'string' ? url.replace(/^((?:https?:\/\/[^/]+)?\/g\/).*$/, '$1') : url);
  const out = { ...payload };
  for (const key of ['url', 'referrer']) if (key in out) out[key] = cut(out[key]);
  if (typeof out.title === 'string' && out.title.endsWith('的裝備‧魔古工坊')) out.title = '裝備模擬‧魔古工坊';
  return out;
};
