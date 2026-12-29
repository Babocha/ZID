/*
 * ZID — ce que dit la Haja, la petite grand-mère qui guide.
 * Un seul fichier pour la fenêtre et les notifications.
 *
 * Dans les phrases : {toi} = « wlidi », « bnti » ou le prénom · {zid} = « Zid » ou « Zidi »
 *                    {tache} = la prochaine tâche · {reste} = combien il en reste
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./i18n'));
  else root.Haja = factory(root.I18n);
})(typeof self !== 'undefined' ? self : this, function (I18n) {
  'use strict';
  const { tr } = I18n;

  const defaults = () => ({ on: true, name: 'Mmi Lhaja', call: 'prenom', tone: 'taquine' });
  const CALLS = ['wlidi', 'bnti', 'prenom'];
  const TONES = ['douce', 'taquine', 'stricte'];
  function fix(h) {
    const d = defaults(), s = { ...d, ...(h && typeof h === 'object' ? h : {}) };
    s.on = s.on !== false;
    s.name = String(s.name || '').trim().slice(0, 30) || d.name;
    if (!CALLS.includes(s.call)) s.call = d.call;
    if (!TONES.includes(s.tone)) s.tone = d.tone;
    return s;
  }

  // Une phrase « toutes » va à tous les caractères ; les autres s'ajoutent selon le caractère choisi.
  const LINES = {
    matin: {
      toutes: ['Sbah lkhir {toi} ! On commence par : {tache}.'],
      douce: ['Sbah lkhir {toi}. Tout doucement, on commence par : {tache}.', 'Bois ton thé tranquille {toi}, puis : {tache}.'],
      taquine: ['Sbah lkhir {toi} ! Le soleil est déjà debout, lui. Allez : {tache}.', 'Le thé est prêt. Toi aussi ? On y va : {tache}.'],
      stricte: ['Sbah lkhir {toi}. Pas de temps à perdre : {tache}.', 'Debout, on y va. Première chose : {tache}.'],
    },
    journee: {
      toutes: ['{toi}, maintenant : {tache}.'],
      douce: ['Chwiya b chwiya {toi}. Maintenant : {tache}.', 'Une chose à la fois. Là, c’est : {tache}.'],
      taquine: ['Yallah {toi}, {tache}. Je te regarde, hein.', 'Le téléphone, il va pas s’envoler. {tache}, et après on verra.'],
      stricte: ['{tache}. Maintenant, {toi}, pas tout à l’heure.', 'On a dit quoi ? {tache}. Yallah.'],
    },
    attend: { // la journée avance et rien n'est coché
      toutes: ['Alors {toi}, on commence quand ? {tache}, juste ça.'],
      douce: ['Il n’est pas trop tard {toi}. Juste une petite chose : {tache}.'],
      taquine: ['J’ai fini mon thé, ma sieste et ma vaisselle. Et toi {toi} ? {tache}, yallah.'],
      stricte: ['Rien de coché, {toi}. On corrige ça tout de suite : {tache}.'],
    },
    suite: { // au moins une tâche faite
      toutes: ['{zid} {toi} ! La suite : {tache}.'],
      douce: ['C’est bien {toi}. {zid}, la suite c’est : {tache}.'],
      taquine: ['Tu vois, quand tu veux ! {zid} : {tache}.', 'Tu es sur ta lancée {toi}, t’arrête pas : {tache}.'],
      stricte: ['Bien. Ne t’arrête pas : {tache}.'],
    },
    soir: {
      toutes: ['La journée se termine {toi}. {reste}. D’abord : {tache}.'],
      douce: ['{reste} {toi}. Si tu as la force : {tache}. Sinon, demain.'],
      taquine: ['Regarde l’heure {toi} ! {reste}. Vite : {tache}.'],
      stricte: ['{reste}, et il est tard. {tache}, puis au lit.'],
    },
    nuit: {
      toutes: ['Safi {toi}, demain est un autre jour. Va dormir.'],
      douce: ['Tu as fait ce que tu as pu {toi}. Dors bien, on reprend demain.'],
      taquine: ['Même ma théière dort à cette heure {toi}. Au lit !'],
      stricte: ['Il est tard {toi}. Éteins l’écran, on reprend demain.'],
    },
    bravo: {
      toutes: ['Tbarkallah 3lik {toi} !', 'Tbarkallah ! {zid}, on continue.'],
      douce: ['Je suis fière de toi {toi}.'],
      taquine: ['Ah ! Je savais que tu pouvais, {toi}.', 'Tbarkallah ! Je vais le dire à toutes les voisines.'],
      stricte: ['C’est bien {toi}. On garde le rythme.'],
    },
    fini: {
      toutes: ['Tout est fait ! Lay rdi 3lik {toi}. Va te reposer.', 'Tbarkallah 3lik {toi} ! Journée finie.', 'Lay ykemmel b lkhir {toi}. Tout est fait !', 'Tout est coché {toi} ! Ce soir, je dors tranquille.'],
      douce: ['Tout est fait {toi}. Lay rdi 3lik, tu m’as remplie de joie.', 'Viens que je t’embrasse {toi} ! Tu as tout fini.'],
      taquine: ['Tout est fait ? Attends, je mets mes lunettes… Tbarkallah {toi} !', 'Tout est fini ? Bon, je sors les cornes de gazelle.'],
      stricte: ['Tout est fait. Voilà ce que j’aime voir. Lay rdi 3lik.'],
    },
    libre: { toutes: ['Rien de prévu aujourd’hui {toi}. Viens boire un thé, et appelle ta famille.', 'Journée libre {toi}. Le repos aussi, ça compte.'] },
    vide: { toutes: ['Dis-moi ce que tu fais chaque semaine {toi}. Moi, je m’occupe de te le rappeler.'] },
    sadaqa: { toutes: ['Allah yta9abal mennek {toi}.', 'Lay khlef 3lik {toi}.', 'Ce que tu donnes ne se perd jamais {toi}.', 'Même un sourire, ça compte {toi}. Tbarkallah 3lik.'] },
    epargne: { toutes: ['Chwiya b chwiya {toi}, le bocal se remplit.', 'Une pièce, puis une autre… {zid} {toi} !', 'C’est bien {toi}. Demain te dira merci.', 'Moi, je cachais tout sous le matelas. Ton bocal, c’est mieux.'] },
    epargneFin: { toutes: ['Tbarkallah {toi} ! Le bocal est plein.', 'Pièce après pièce, tu as réussi {toi}. Lay rdi 3lik !'] },
    priere: { toutes: ['{priere} {toi}. Prépare-toi, le reste peut attendre.'] },
  };
  // Les mêmes en anglais. Ses mots en darija restent : c'est elle.
  const LINES_EN = {
    matin: {
      toutes: ["Sbah lkhir {toi}! Let's start with: {tache}."],
      douce: ["Sbah lkhir {toi}. Nice and slow, let's start with: {tache}.", 'Enjoy your tea {toi}, then: {tache}.'],
      taquine: ['Sbah lkhir {toi}! The sun is already up, you know. Come on: {tache}.', "The tea is ready. Are you? Let's go: {tache}."],
      stricte: ['Sbah lkhir {toi}. No time to waste: {tache}.', "Up you get. First thing: {tache}."],
    },
    journee: {
      toutes: ['{toi}, now: {tache}.'],
      douce: ['Chwiya b chwiya {toi}. Now: {tache}.', 'One thing at a time. Right now: {tache}.'],
      taquine: ["Yallah {toi}, {tache}. I'm watching you, you know.", "Your phone won't fly away. {tache}, and then we'll see."],
      stricte: ['{tache}. Now, {toi}, not later.', 'What did we say? {tache}. Yallah.'],
    },
    attend: {
      toutes: ['So {toi}, when do we start? {tache}, just that.'],
      douce: ["It's not too late {toi}. Just one small thing: {tache}."],
      taquine: ["I've finished my tea, my nap and my dishes. What about you, {toi}? {tache}, yallah."],
      stricte: ["Nothing checked off, {toi}. Let's fix that right now: {tache}."],
    },
    suite: {
      toutes: ['{zid} {toi}! Next: {tache}.'],
      douce: ['Well done {toi}. {zid}, next is: {tache}.'],
      taquine: ['See, you can when you want to! {zid}: {tache}.', "You're on a roll {toi}, don't stop: {tache}."],
      stricte: ["Good. Don't stop: {tache}."],
    },
    soir: {
      toutes: ['The day is ending {toi}. {reste}. First: {tache}.'],
      douce: ['{reste} {toi}. If you have the strength: {tache}. If not, tomorrow.'],
      taquine: ['Look at the time {toi}! {reste}. Quick: {tache}.'],
      stricte: ["{reste}, and it's late. {tache}, then bed."],
    },
    nuit: {
      toutes: ['Safi {toi}, tomorrow is another day. Go to sleep.'],
      douce: ['You did what you could {toi}. Sleep well, we start again tomorrow.'],
      taquine: ['Even my teapot is asleep at this hour {toi}. Off to bed!'],
      stricte: ["It's late {toi}. Turn off the screen, we start again tomorrow."],
    },
    bravo: {
      toutes: ['Tbarkallah 3lik {toi}!', "Tbarkallah! {zid}, let's keep going."],
      douce: ["I'm proud of you {toi}."],
      taquine: ['Ah! I knew you could do it, {toi}.', "Tbarkallah! I'm going to tell all the neighbours."],
      stricte: ["That's good {toi}. Keep up the pace."],
    },
    fini: {
      toutes: ['Everything is done! Lay rdi 3lik {toi}. Go and rest.', 'Tbarkallah 3lik {toi}! Your day is complete.', 'Lay ykemmel b lkhir {toi}. Everything is done!', 'Everything is checked off {toi}! I will sleep well tonight.'],
      douce: ['Everything is done {toi}. Lay rdi 3lik, you filled me with joy.', 'Come here and let me hug you {toi}! You finished everything.'],
      taquine: ['Everything is done? Wait, let me put my glasses on… Tbarkallah {toi}!', 'All finished? Fine, I am bringing out the gazelle horns.'],
      stricte: ["Everything is done. That's what I like to see. Lay rdi 3lik."],
    },
    libre: { toutes: ['Nothing planned today {toi}. Come and have some tea, and call your family.', 'Free day {toi}. Rest counts too.'] },
    vide: { toutes: ["Tell me what you do every week {toi}. I'll take care of reminding you."] },
    sadaqa: { toutes: ['Allah yta9abal mennek {toi}.', 'Lay khlef 3lik {toi}.', 'What you give is never lost {toi}.', 'Even a smile counts {toi}. Tbarkallah 3lik.'] },
    epargne: { toutes: ['Chwiya b chwiya {toi}, the jar is filling up.', 'One coin, then another… {zid} {toi}!', 'Good {toi}. Tomorrow will thank you.', 'I used to hide everything under the mattress. Your jar is better.'] },
    epargneFin: { toutes: ['Tbarkallah {toi}! The jar is full.', 'You made it, coin after coin {toi}. Lay rdi 3lik!'] },
    priere: { toutes: ['{priere} {toi}. Get ready, the rest can wait.'] },
  };
  /*
   * Ses phrases enregistrées, en darija (voix ElevenLabs « Mmi Lhaja »).
   * Trois versions de chaque : src/assets/voix/wlidi-…, bnti-… et prenom-… (sans nom, on ne peut pas enregistrer tous les prénoms).
   */
  const VOICED = {
    fini: [
      { text: 'Tbarkallah 3lik {toi} ! Kmmelti kolchi lyoum.', fr: 'Que Dieu te bénisse ! Tu as tout fini aujourd’hui.', en: 'God bless you! You finished everything today.' },
      { text: 'Lay rdi 3lik {toi}. Daba weqt rra7a.', fr: 'Que Dieu soit content de toi. Maintenant, repos.', en: 'May God be pleased with you. Now it is time to rest.' },
      { text: 'Bravo 3lik {toi} ! Wllah ta ferre7tini.', fr: 'Bravo ! Tu m’as vraiment fait plaisir.', en: 'Well done! You really made me happy.' },
      { text: 'Lay kemmel b lkhir {toi} ! Ghedda nzido, inchallah.', fr: 'Que ça finisse en beauté ! Demain on continue, inchallah.', en: 'May it end well! Tomorrow we continue, inchallah.' },
    ],
    sadaqa: [
      { text: 'Allah yta9abal mennek {toi}.', fr: 'Que Dieu l’accepte de toi.', en: 'May God accept it from you.' },
      { text: 'Lay khlef 3lik {toi}.', fr: 'Que Dieu te le rende.', en: 'May God repay you.' },
    ],
    epargne: [{ text: 'Chwia b chwia {toi}, tbarkallah 3lik.', fr: 'Petit à petit. Que Dieu te bénisse !', en: 'Little by little. God bless you!' }],
    epargneFin: [{ text: 'Tbarkallah {toi} ! Snidi9a 3merate !', fr: 'Bravo ! La tirelire est pleine !', en: 'Well done! The money box is full!' }],
  };
  const POSES = { sadaqa: 'bravo', epargne: 'the', epargneFin: 'bravo', matin: 'the', journee: 'guide', attend: 'attend', suite: 'guide', soir: 'montre', nuit: 'soir', bravo: 'bravo', fini: 'bravo', libre: 'the', vide: 'salut', priere: 'montre' };

  const up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const left = (n) => (I18n.en ? (n === 1 ? 'You have one thing left' : `You have ${n} things left`) : n === 1 ? 'Il te reste une chose' : `Il te reste ${n} choses`);

  function write(line, state, v = {}) {
    const h = fix(state.settings.haja), name = ((state.profile && state.profile.name) || '').trim();
    // « a wlidi », « a bnti » : c'est ainsi qu'on interpelle quelqu'un en darija
    const toi = h.call === 'prenom' ? name : `a ${h.call}`;
    let s = line.replace(/\{zid\}/g, h.call === 'bnti' ? 'Zidi' : 'Zid');
    s = toi ? s.replace(/^\{toi\}/, h.call === 'prenom' ? name : up(h.call)).replace(/(\bEt toi|toi|fière de toi) \{toi\}/g, '$1')
      .replace(/, \{toi\}/g, `, ${toi.replace(/^a /, '')}`).replace(/\{toi\}/g, toi)
      : s.replace(/^\{toi\},? ?/, '').replace(/,? \{toi\}/g, '');
    s = s.replace(/\{tache\}/g, () => v.task || '').replace(/\{reste\}/g, left(v.left || 0)).replace(/\{priere\}/g, v.prayer || '');
    // espace insécable avant : ! ? pour ne jamais couper la ligne à cet endroit
    return up(s).replace(/ ([:!?])/g, '\u00a0$1').replace(/([.!?]) ([a-zà-ÿ])/g, (_, a, b) => `${a} ${b.toUpperCase()}`);
  }
  // Une phrase enregistrée : le texte, son sens, et le fichier à jouer
  function voiced(kind, state, seed = 0) {
    const list = VOICED[kind], i = seed % list.length, call = fix(state.settings.haja).call;
    const text = write(list[i].text, call === 'prenom' ? { ...state, profile: { name: '' } } : state);
    return { kind, pose: POSES[kind], text: I18n.en ? text.replace(/\u00a0/g, '') : text, sens: I18n.en ? list[i].en : list[i].fr, file: `${call}-${kind}${i + 1}.mp3` };
  }
  function speak(kind, state, v = {}, seed = 0) {
    const l = (I18n.en ? LINES_EN : LINES)[kind], tone = fix(state.settings.haja).tone;
    const all = [...(l[tone] || []), ...l.toutes];
    return { kind, pose: POSES[kind], text: write(all[((seed % all.length) + all.length) % all.length], state, v) };
  }

  /*
   * Ce qu'elle dit maintenant.
   * tasks : les tâches du jour · next : celle qu'elle propose · praise : on vient de cocher
   * prayer : { fr, minutes } si une prière arrive dans moins de 15 minutes
   */
  function now({ state, date, tasks, next, praise, prayer, empty }) {
    const h = date.getHours(), done = tasks.filter((t) => t.done).length, rest = tasks.length - done;
    const seed = date.getDate() + h + done, v = { task: next && next.title, left: rest };
    if (prayer) return speak('priere', state, { prayer: I18n.en ? (prayer.minutes > 0 ? `${prayer.fr} in ${prayer.minutes} min` : `It's time for ${prayer.fr}`) : prayer.minutes > 0 ? `${prayer.fr} dans ${prayer.minutes} min` : `C’est l’heure de ${prayer.fr}` }, seed);
    if (!tasks.length) return speak(empty ? 'vide' : h >= 23 || h < 4 ? 'nuit' : 'libre', state, v, seed);
    if (!rest) return speak('fini', state, v, seed);
    if (praise) return speak('bravo', state, v, seed);
    if (h >= 23 || h < 4) return speak('nuit', state, v, seed);
    if (h >= 20) return speak('soir', state, v, seed);
    if (done) return speak('suite', state, v, seed);
    if (h < 12) return speak('matin', state, v, seed);
    return speak(h >= 16 ? 'attend' : 'journee', state, v, seed);
  }

  return { LINES, LINES_EN, VOICED, voiced, POSES, TONES, CALLS, defaults, fix, write, speak, now };
});
