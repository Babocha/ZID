/*
 * ZID — les notes façon post-it.
 * Partagé entre l'appli, les post-it posés sur le bureau et le programme principal.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./i18n'));
  else root.Notes = factory(root.I18n);
})(typeof self !== 'undefined' ? self : this, function (I18n) {
  const { tr } = I18n;
  const COLORS = {
    yellow: { get label() { return tr('Jaune'); }, bg: '#FFD95A' },
    pink: { get label() { return tr('Rose'); }, bg: '#FF92C2' },
    green: { get label() { return tr('Vert'); }, bg: '#6BD9A3' },
    blue: { get label() { return tr('Bleu'); }, bg: '#6CCBF5' },
    purple: { get label() { return tr('Violet'); }, bg: '#BCA4F7' },
    white: { get label() { return tr('Crème'); }, bg: '#F4F0E6' },
  };
  const COLOR_IDS = Object.keys(COLORS);
  const TRASH_DAYS = 30;

  // Complète une note (anciennes versions, données importées…)
  function fix(n) {
    n = n && typeof n === 'object' ? n : {};
    return {
      id: String(n.id || 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
      title: typeof n.title === 'string' ? n.title : '',
      body: typeof n.body === 'string' ? n.body : '',
      color: COLORS[n.color] ? n.color : 'yellow',
      desktop: !!n.desktop && !n.deletedAt,
      onTop: n.onTop !== false,
      bounds: n.bounds && Number.isFinite(n.bounds.x) ? n.bounds : null,
      deletedAt: n.deletedAt || null,
      star: !!n.star, // favori
      important: !!n.important,
      remindAt: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(n.remindAt || '') ? n.remindAt : null, // rappel : « 2026-12-21T18:00 »
      order: Number.isFinite(n.order) ? n.order : null, // place dans la grille (glisser-déposer)
      updatedAt: Number(n.updatedAt) || Date.now(),
    };
  }
  // Les notes mises à la corbeille il y a plus de 30 jours disparaissent.
  const purge = (notes, now = Date.now()) => notes.filter((n) => !n.deletedAt || now - n.deletedAt < TRASH_DAYS * 864e5);

  // Donne une place aux notes qui n'en ont pas encore (anciennes notes) : en haut
  function ensureOrder(notes) {
    const miss = notes.filter((n) => !Number.isFinite(n.order)).sort((a, b) => (b.desktop - a.desktop) || (b.updatedAt - a.updatedAt));
    const min = Math.min(0, ...notes.map((n) => n.order).filter(Number.isFinite));
    miss.forEach((n, i) => { n.order = min - miss.length + i; });
    return notes;
  }
  const nextTop = (notes) => Math.min(0, ...notes.map((n) => n.order).filter(Number.isFinite)) - 1;

  const title = (n) => n.title.trim() || (n.body.trim().split('\n')[0] || '').replace(/^(\s*[-*•]\s+|\s*-?\s*\[[ xX]\]\s*)/, '').slice(0, 60) || tr('Nouvelle note');

  // Lit le texte ligne par ligne : « - » = puce, « [ ] » / « [x] » = case à cocher
  const TODO = /^\s*(?:[-*•]\s*)?\[( |x|X)\]\s?(.*)$/;
  const BULLET = /^\s*[-*•]\s+(.*)$/;
  function lines(body) {
    return String(body || '').split('\n').map((l, i) => {
      let m = l.match(TODO);
      if (m) return { type: 'todo', done: m[1] !== ' ', text: m[2], i };
      m = l.match(BULLET);
      if (m) return { type: 'bullet', text: m[1], i };
      return { type: 'text', text: l, i };
    });
  }
  function toggleLine(body, i) {
    const all = String(body || '').split('\n');
    if (all[i] == null) return body;
    all[i] = all[i].replace(/\[( |x|X)\]/, (_m, c) => (c === ' ' ? '[x]' : '[ ]'));
    return all.join('\n');
  }

  const PREFIX = { bullet: '- ', todo: '[ ] ' };
  const strip = (l) => l.replace(/^\s*(?:[-*•]\s*)?\[[ xX]\]\s?/, '').replace(/^\s*[-*•]\s+/, '');
  // Bouton « Liste » / « Cases à cocher » : met (ou enlève) le signe au début des lignes choisies
  function format(value, s, e, kind) {
    const a = value.lastIndexOf('\n', s - 1) + 1;
    let b = value.indexOf('\n', e > s && value[e - 1] === '\n' ? e - 1 : e);
    if (b < 0) b = value.length;
    const ls = value.slice(a, b).split('\n');
    const has = (l) => (kind === 'todo' ? TODO.test(l) : BULLET.test(l) && !TODO.test(l));
    const all = ls.every(has);
    const out = ls.map((l) => (all ? strip(l) : PREFIX[kind] + strip(l))).join('\n');
    return { text: value.slice(0, a) + out + value.slice(b), cursor: a + out.length };
  }
  // Ajoute une nouvelle ligne de liste à la fin
  function appendItem(value, kind) {
    const text = value + (value && !value.endsWith('\n') ? '\n' : '') + PREFIX[kind];
    return { text, cursor: text.length };
  }
  // Touche Entrée dans une liste : la ligne suivante continue la liste (ou l'arrête si la ligne est vide)
  function continueList(value, pos, end) {
    const start = value.lastIndexOf('\n', pos - 1) + 1;
    const m = value.slice(start, pos).match(/^(\s*(?:[-*•]\s+)?\[[ xX]\]\s?|\s*[-*•]\s+)(.*)$/);
    if (!m) return null;
    if (!m[2].trim()) return { text: value.slice(0, start) + value.slice(pos), cursor: start };
    const ins = '\n' + m[1].replace(/\[[xX]\]/, '[ ]');
    return { text: value.slice(0, pos) + ins + value.slice(end), cursor: pos + ins.length };
  }

  return { COLORS, COLOR_IDS, TRASH_DAYS, fix, purge, ensureOrder, nextTop, title, lines, toggleLine, format, appendItem, continueList };
});
