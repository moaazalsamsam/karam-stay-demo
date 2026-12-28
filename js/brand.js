// Single identity setting. The two names share the approved sign. Each has its own Arabic line.
const identity = { name: 'karam' };
const approvedLine = ['بيتك عامر، حتى بغيابك', 'A home full of life, even while you’re away.'];
const names = {
  karam: {ar:'كرم ستاي', en:'Karam Stay', slogan:approvedLine},
  aamera: {ar:'عامرة', en:'Aamera', slogan:['ديارك عامرة، حتى بغيابك', approvedLine[1]]}
};
const {name} = identity;
const {ar,en,slogan} = names[name];

export const brand = {
  name, ar, en, slogan,
  title: `${en} · ${ar}`,
  icon: `identity/${name}-favicon.svg`,
  tile: `identity/${name}-app.svg`,
  logo: '<img class="logo" width="32" height="32" src="identity/mark-reverse.svg" alt="">',
  lockup(lang,dark) {
    const version = dark ? 'reverse' : 'primary';
    return `<img src="identity/${name}-${lang}-${version}.svg" alt="${names[name][lang]}" class="lockup">`;
  }
};
