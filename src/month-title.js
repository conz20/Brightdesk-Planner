// The month above a calendar, such as "January 2027", and its day names, in the chosen language.
(function attachMonthTitle(root, make) {
  const monthTitle = make(root);
  if (typeof module === 'object' && module.exports) module.exports = monthTitle;
  else root.BrightdeskMonthTitle = monthTitle;
})(typeof globalThis === 'object' ? globalThis : this, root => {
  // The desktop window has no month names for these languages and would show English, or only a number. From Unicode CLDR 48,
  // except Sinhala: CLDR gives the months of the moon there, and people use these every day.
  const MONTHS = {
    'ha-NG': ["Janairu {year}", "Faburairu {year}", "Maris {year}", "Afirilu {year}", "Mayu {year}", "Yuni {year}", "Yuli {year}", "Agusta {year}", "Satumba {year}", "Oktoba {year}", "Nuwamba {year}", "Disamba {year}"],
    'ig-NG': ["Jenụwarị {year}", "Febrụwarị {year}", "Maachị {year}", "Epreel {year}", "Mee {year}", "Jun {year}", "Julaị {year}", "Ọgọọst {year}", "Septemba {year}", "Ọktoba {year}", "Novemba {year}", "Disemba {year}"],
    'km-KH': ["មករា {year}", "កុម្ភៈ {year}", "មីនា {year}", "មេសា {year}", "ឧសភា {year}", "មិថុនា {year}", "កក្កដា {year}", "សីហា {year}", "កញ្ញា {year}", "តុលា {year}", "វិច្ឆិកា {year}", "ធ្នូ {year}"],
    'my-MM': ["{year} ဇန်နဝါရီ", "{year} ဖေဖော်ဝါရီ", "{year} မတ်", "{year} ဧပြီ", "{year} မေ", "{year} ဇွန်", "{year} ဇူလိုင်", "{year} ဩဂုတ်", "{year} စက်တင်ဘာ", "{year} အောက်တိုဘာ", "{year} နိုဝင်ဘာ", "{year} ဒီဇင်ဘာ"],
    'ne-NP': ["{year} जनवरी", "{year} फेब्रुअरी", "{year} मार्च", "{year} अप्रिल", "{year} मे", "{year} जुन", "{year} जुलाई", "{year} अगस्ट", "{year} सेप्टेम्बर", "{year} अक्टोबर", "{year} नोभेम्बर", "{year} डिसेम्बर"],
    'pa-IN': ["ਜਨਵਰੀ {year}", "ਫ਼ਰਵਰੀ {year}", "ਮਾਰਚ {year}", "ਅਪ੍ਰੈਲ {year}", "ਮਈ {year}", "ਜੂਨ {year}", "ਜੁਲਾਈ {year}", "ਅਗਸਤ {year}", "ਸਤੰਬਰ {year}", "ਅਕਤੂਬਰ {year}", "ਨਵੰਬਰ {year}", "ਦਸੰਬਰ {year}"],
    'si-LK': ["ජනවාරි {year}", "පෙබරවාරි {year}", "මාර්තු {year}", "අප්‍රේල් {year}", "මැයි {year}", "ජූනි {year}", "ජූලි {year}", "අගෝස්තු {year}", "සැප්තැම්බර් {year}", "ඔක්තෝබර් {year}", "නොවැම්බර් {year}", "දෙසැම්බර් {year}"],
    'yo-NG': ["Oṣù Ṣẹ́rẹ́ {year}", "Oṣù Èrèlè {year}", "Oṣù Ẹrẹ̀nà {year}", "Oṣù Ìgbé {year}", "Oṣù Ẹ̀bibi {year}", "Oṣù Òkúdu {year}", "Oṣù Agẹmọ {year}", "Oṣù Ògún {year}", "Oṣù Owewe {year}", "Oṣù Ọ̀wàrà {year}", "Oṣù Bélú {year}", "Oṣù Ọ̀pẹ̀ {year}"],
    'zu-ZA': ["Januwari {year}", "Februwari {year}", "Mashi {year}", "Ephreli {year}", "Meyi {year}", "Juni {year}", "Julayi {year}", "Agasti {year}", "Septhemba {year}", "Okthoba {year}", "Novemba {year}", "Disemba {year}"]
  };
  const chosen = () => root.document?.documentElement?.lang || undefined;

  function title(year, number, language = chosen()) {
    const own = MONTHS[language];
    if (own) return own[number - 1].replace('{year}', year);
    // Arabic and Persian would otherwise show the year and month of another calendar than the days below it.
    return new Date(year, number - 1, 1).toLocaleDateString(language, { calendar: 'gregory', numberingSystem: 'latn', month: 'long', year: 'numeric' });
  }
  // The same day names as on the screen.
  function days() {
    const say = root.BrightdeskWindowWords?.say ?? (day => day);
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => say(day));
  }

  return Object.freeze({ title, days, MONTHS });
});
