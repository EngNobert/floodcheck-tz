/* FloodCheck TZ: Kiswahili for everything on screen.
   Every text the page shows is looked up here with its numbers and month names taken out,
   so "Hour 3.5 · raining" and "Hour 12 · raining" use one entry. {n} puts the next number back,
   {a} the next number without a minus sign, {1}..{9} a number by position, {m} the next month. */
(function () {
  const W = {
    // ---------- water tools ----------
    "Log in again": "Ingia tena",
    "Wrong phone number, email or password.": "Namba ya simu, barua pepe au nenosiri si sahihi.",
    "Type your phone number or email.": "Andika namba ya simu au barua pepe.",
    "No account with this phone number or email.": "Hakuna akaunti yenye namba hii au barua pepe hii.",
    "Check your email address.": "Kagua barua pepe yako.",
    "This email already has an account. Log in with its password.": "Barua pepe hii tayari ina akaunti. Ingia kwa nenosiri lake.",
    "A code was just sent. Check your email, also Spam. You can ask again in 1 minute.": "Namba imetumwa sasa hivi. Angalia barua pepe yako, pia Spam. Unaweza kuomba tena baada ya dakika 1.",
    "Too many codes today. Contact us and we will help you.": "Umeomba namba nyingi leo. Wasiliana nasi tukusaidie.",
    "The email could not be sent. Try again in a minute.": "Barua pepe haikutumwa. Jaribu tena baada ya dakika moja.",
    "The code has 6 numbers.": "Namba ina tarakimu 6.",
    "This code has ended. Ask for a new one.": "Namba hii imeisha muda. Omba nyingine.",
    "Wrong code. Check the newest email.": "Namba si sahihi. Angalia barua pepe ya mwisho.",
    "Too many tries. Wait {n} minutes and try again.": "Umejaribu mara nyingi. Subiri dakika {n} kisha ujaribu tena.",
    "Pay for this plot first": "Lipia kiwanja hiki kwanza",
    "This number already has an account. Log in with its password.": "Namba hii tayari ina akaunti. Ingia kwa nenosiri lake.",
    "Use a password of at least {n} letters or numbers.": "Tumia nenosiri la herufi au namba {n} au zaidi.",
    "The old password is wrong.": "Nenosiri la zamani si sahihi.",
    "This account uses the admin password.": "Akaunti hii hutumia nenosiri la msimamizi.",
    "No internet. Try again.": "Hakuna intaneti. Jaribu tena.",
    "Could not save. Try again.": "Haikuhifadhiwa. Jaribu tena.",
    "Phone number must be a Tanzanian mobile number, e.g. {n} {n} {n}.": "Weka namba ya simu ya Tanzania, mf. {n} {n} {n}.",
    "Too many requests. Wait an hour or contact us.": "Maombi ni mengi mno. Subiri saa moja au wasiliana nasi.",
    "Check this land now": "Kagua ardhi hii sasa",
    "Choose rain and building": "Chagua mvua na jengo",
    "Log in to ask the AI": "Ingia ili kuuliza AI",
    "Plan": "Mpango",
    "Next": "Endelea",
    "Harvest rain water": "Kuvuna maji ya mvua",
    ": litres a year, the right tank and pond, and how much flood water you hold back": ": lita kwa mwaka, tanki na bwawa sahihi, na mafuriko unayoyapunguza",
    "Fish pond": "Bwawa la samaki",
    ": water level month by month, when to fill it and how many fish": ": kina cha maji kila mwezi, lini ujaze na samaki wangapi",
    "Farming and rain": "Kilimo na mvua",
    ": best planting dates, risk of a bad year and water to save the crop": ": tarehe bora za kupanda, hatari ya mwaka mbaya na maji ya kuokoa mazao",
    "AI help": "Msaada wa AI",
    "in every tool, on your own land": "kwenye kila zana, kwa ardhi yako",
    "Rain water store dug on the plot": "Hifadhi ya maji ya mvua ndani ya kiwanja",
    "None": "Hakuna",
    "Turn this rain into stored water": "Geuza mvua hii kuwa akiba ya maji",
    "See how much you can harvest here, and how much flooding it takes away": "Ona unaweza kuvuna kiasi gani hapa, na mafuriko yanapungua kiasi gani",
    // ---------- FloodCheck Pro ----------
    "FloodCheck Pro for agents, banks and developers": "FloodCheck Pro kwa madalali, benki na wajenzi",
    "Check a report ID": "Kagua namba ya ripoti",
    "Branded report with ID (PDF)": "Ripoti yenye nembo na namba (PDF)",
    "Download data (CSV)": "Pakua takwimu (CSV)",
    "My plots and settings": "Viwanja vyangu na mipangilio",
    "Each branded report gets an ID that banks and buyers can check on this site.": "Kila ripoti yenye nembo hupata namba ambayo benki na wanunuzi wanaweza kuikagua kwenye tovuti hii.",
    "FloodCheck Pro: your logo on the report, a report ID banks can check, data download →": "FloodCheck Pro: nembo yako kwenye ripoti, namba ya ripoti ambayo benki inaweza kukagua, na kupakua takwimu →",
    "Issuing report ID…": "Inatoa namba ya ripoti…",
    "issued. Anyone can check it at": "imetolewa. Mtu yeyote anaweza kuikagua hapa:",
    "FloodCheck Pro is active": "FloodCheck Pro inatumika",
    "until {n}/{n}/{n}.": "hadi {n}/{n}/{n}.",
    "Your company on reports": "Kampuni yako kwenye ripoti",
    "Company or your name": "Jina la kampuni au lako",
    "e.g. Asha Real Estate Ltd": "mf. Asha Real Estate Ltd",
    "Phone, email or website": "Simu, barua pepe au tovuti",
    "Logo (PNG or JPG)": "Nembo (PNG au JPG)",
    "Remove logo": "Ondoa nembo",
    "Save": "Hifadhi",
    "My plots ({n})": "Viwanja vyangu ({n})",
    "My plots": "Viwanja vyangu",
    "Plot": "Kiwanja",
    "Risk": "Hatari",
    "Report ID": "Namba ya ripoti",
    "Plots you check while Pro is active appear here.": "Viwanja unavyokagua ukiwa na Pro vitaonekana hapa.",
    "Use Pro on another phone or computer": "Tumia Pro kwenye simu au kompyuta nyingine",
    "Open FloodCheck there, press “FloodCheck Pro”, then “I already have Pro”, and enter this code. Keep it private: anyone with it can make reports in your name.": "Fungua FloodCheck huko, bonyeza “FloodCheck Pro”, kisha “Tayari nina Pro”, uweke msimbo huu. Utunze kwa siri: mwenye msimbo huu anaweza kutoa ripoti kwa jina lako.",
    "Saved. Your next branded reports use these details.": "Imehifadhiwa. Ripoti zako zijazo zitatumia taarifa hizi.",
    "Could not use this picture. Try a smaller PNG or JPG.": "Picha hii haikufaa. Jaribu PNG au JPG ndogo zaidi.",
    "Every FloodCheck Pro report has an ID like": "Kila ripoti ya FloodCheck Pro ina namba kama",
    ". Enter it to see the original results, so you know the report was not changed.": ". Iweke hapa uone matokeo ya awali, ujue kama ripoti haikubadilishwa.",
    "Check report": "Kagua ripoti",
    "Checking…": "Inakagua…",
    "This report ID exists.": "Namba hii ya ripoti ipo.",
    "Issued on {n}/{n}/{n} for": "Ilitolewa {n}/{n}/{n} kwa",
    "Water on the plot (tested storm)": "Maji kwenye kiwanja (mvua iliyojaribiwa)",
    "Floods about every": "Hufurika takriban kila",
    "less than once in {n} years": "chini ya mara moja katika miaka {n}",
    "Worst case, {n}-in{n}-year storm": "Hali mbaya zaidi, dhoruba ya miaka 100",
    "Water stays above {n} cm": "Muda maji yakiwa juu ya sm {n}",
    "Tested storm": "Mvua iliyojaribiwa",
    "Compare these numbers with the printed report. If they are different, the report was changed.": "Linganisha namba hizi na ripoti iliyochapishwa. Zikitofautiana, ripoti ilibadilishwa.",
    "Show this plot on the map": "Onyesha kiwanja hiki kwenye ramani",
    "Not found.": "Haikupatikana.",
    "No report with this ID. It may be fake.": "Hakuna ripoti yenye namba hii. Huenda ni ya kughushi.",
    "Report ID looks like FCR-ABCD{n}": "Namba ya ripoti huwa kama FCR-ABCD{n}",
    "Your logo and company name": "Nembo na jina la kampuni yako",
    "on every PDF report": "kwenye kila ripoti ya PDF",
    "A report ID": "Namba ya ripoti",
    "on every report. Banks, buyers and lawyers check it on this site to see if the numbers were changed after the report was made.": "kwenye kila ripoti. Benki, wanunuzi na wanasheria huikagua kwenye tovuti hii kuona kama namba zilibadilishwa baada ya ripoti kutolewa.",
    "Download the data": "Pakua takwimu",
    "(CSV) for your own reports and drawings": "(CSV) kwa ripoti na michoro yako",
    "Pro – {n} month": "Pro – mwezi {n}",
    "Pro – {n} months": "Pro – miezi {n}",
    "Pro – {n} year": "Pro – mwaka {n}",
    "One plot – {n} week": "Kiwanja kimoja – wiki {n}",
    "Unlimited plots for {n} days": "Viwanja bila kikomo kwa siku {n}",
    "Best value": "Nafuu zaidi",
    ". Pro starts by itself when your payment arrives.": ". Pro inaanza yenyewe malipo yako yakifika.",
    "We match your payment by this name and number.": "Tunatambua malipo yako kwa jina na namba hii.",
    "Write your full name (two names) exactly as on your mobile money account.": "Andika jina lako kamili (majina mawili) kama lilivyo kwenye akaunti yako ya pesa ya simu.",
    "Your payment message arrived and is being checked by hand. This usually takes a few hours.": "Ujumbe wa malipo yako umefika na unakaguliwa na mtu. Kwa kawaida huchukua saa chache.",
    "Not started after {n} minutes? Call or WhatsApp {n} and give reference": "Haijaanza baada ya dakika {n}? Piga simu au WhatsApp {n} na utaje kumbukumbu",
    // ---------- header, panel, steps ----------
    'Will this land flood?': 'Je, ardhi hii hufurika?',
    'Language': 'Lugha', 'How it works': 'Jinsi inavyofanya kazi', 'Open panel': 'Fungua paneli', 'Show more map': 'Onyesha ramani zaidi',
    'Map': 'Ramani', 'Drag to resize the panel': 'Buruta kubadili ukubwa wa paneli', 'Hide panel': 'Ficha paneli', 'Hide': 'Ficha',
    'Where is the land?': 'Ardhi iko wapi?', 'More ways': 'Njia nyingine', 'Change the land': 'Badili ardhi', 'Open': 'Fungua', 'Plan': 'Mpango', 'See the water on the map': 'Ona maji kwenye ramani', 'Why this answer': 'Kwa nini jibu hili', 'Map type and layers': 'Aina ya ramani',
    'Steps': 'Hatua', 'Land': 'Ardhi', 'Rain': 'Mvua', 'Build': 'Ujenzi', 'Result': 'Majibu', 'Sections': 'Sehemu',
    'Hi, I’m Maji, your flood guide.': 'Habari, mimi ni Maji, mwongozo wako wa mafuriko.',
    'I’ll tell you if this land floods, and how to build safely. First, show me the land.': 'Nitakuambia kama ardhi hii hufurika, na jinsi ya kujenga salama. Kwanza, nionyeshe ardhi.',
    'Tap it on the map': 'Igonge kwenye ramani', 'Quickest': 'Haraka zaidi', 'Draw the boundary': 'Chora mipaka', 'Tap each corner': 'Gonga kila kona',
    'Walk the boundary': 'Tembea mipakani', 'With phone GPS, on site': 'Kwa GPS ya simu, ukiwa eneoni', 'Seller’s KML / KMZ': 'KML / KMZ ya muuzaji',
    'From the surveyor or Google Earth': 'Kutoka kwa mpima au Google Earth', 'I’m on the land now: use my GPS': 'Niko kwenye ardhi sasa: tumia GPS yangu',
    'Use my location': 'Tumia mahali nilipo', 'No land chosen yet.': 'Bado hujachagua ardhi.',
    '{n}, {n} · a {n} m plot around the point is checked': '{n}, {n} · kiwanja cha mita {n} kuzunguka alama kinakaguliwa',
    'Next: the rain': 'Inayofuata: mvua', 'See real floods vs the model': 'Linganisha mafuriko halisi na modeli',
    'Satellite pictures of past Dar es Salaam floods, side by side with what FloodCheck predicts': 'Picha za setilaiti za mafuriko yaliyopita Dar es Salaam, kando na utabiri wa FloodCheck',
    'see a sample': 'tazama mfano',
    'Tap the plot on the map': 'Gonga kiwanja kwenye ramani', '{n} corners': 'kona {n}',
    'Tap each corner of the plot. Drag a number to move it.': 'Gonga kila kona ya kiwanja. Buruta namba kuihamisha.',
    'Stand at a corner and press “Add corner here”. Walk to the next corner and repeat.': 'Simama kwenye kona ubonyeze “Weka kona hapa”. Tembea hadi kona inayofuata urudie.',
    'Tap where the flood happened': 'Gonga mahali mafuriko yalipotokea', 'This device has no GPS.': 'Kifaa hiki hakina GPS.',
    'Chosen point': 'Sehemu uliyochagua', 'My location': 'Mahali nilipo', 'Drawn plot ({n} m² · {n} acres)': 'Kiwanja ulichochora (m² {n} · ekari {n})', 'Drawn plot ({n} ha · {n} acres)': 'Kiwanja ulichochora (ha {n} · ekari {n})', 'Drawn plot ({n} m²)': 'Kiwanja ulichochora (m² {n})', 'Drawn plot ({n} ha)': 'Kiwanja ulichochora (hekta {n})',
    // ---------- rain step ----------
    'How big a storm should I test?': 'Nijaribu dhoruba kubwa kiasi gani?',
    'Bigger storms are rarer but do more damage. If you will live here for years, test a big one.': 'Dhoruba kubwa hutokea mara chache lakini huleta madhara zaidi. Kama utaishi hapa kwa miaka mingi, jaribu kubwa.',
    'Normal heavy rain': 'Mvua kubwa ya kawaida', 'Happens most years': 'Hutokea karibu kila mwaka', 'Big storm': 'Dhoruba kubwa',
    'About once in {n} years': 'Karibu mara moja kila miaka {n}', 'Very big storm': 'Dhoruba kubwa sana', 'Severe storm': 'Dhoruba kali', 'Extreme storm': 'Dhoruba kali kupita kiasi',
    'This week’s forecast': 'Utabiri wa wiki hii', 'Wettest day in the next {n} days': 'Siku yenye mvua nyingi zaidi katika siku {n} zijazo',
    'A real past storm': 'Dhoruba halisi iliyopita', 'Replay a day you remember': 'Rudia siku unayoikumbuka', 'My own amount': 'Kiasi changu mwenyewe', 'Type the rain in mm': 'Andika mvua kwa mm',
    'Storm': 'Dhoruba',
    'Normal heavy rain — Happens most years': 'Mvua kubwa ya kawaida — Hutokea karibu kila mwaka',
    'Big storm — About once in {n} years': 'Dhoruba kubwa — Karibu mara moja kila miaka {n}',
    'Very big storm — About once in {n} years': 'Dhoruba kubwa sana — Karibu mara moja kila miaka {n}',
    'Severe storm — About once in {n} years': 'Dhoruba kali — Karibu mara moja kila miaka {n}',
    'Extreme storm — About once in {n} years': 'Dhoruba kali kupita kiasi — Karibu mara moja kila miaka {n}',
    'This week’s forecast — Wettest day in the next {n} days': 'Utabiri wa wiki hii — Siku yenye mvua nyingi zaidi katika siku {n} zijazo',
    'A real past storm — Replay a day you remember': 'Dhoruba halisi iliyopita — Rudia siku unayoikumbuka',
    'My own amount — Type the rain in mm': 'Kiasi changu mwenyewe — Andika mvua kwa mm',
    'Rain amounts come from {n} years of rainfall records for this exact place.': 'Kiasi cha mvua kinatokana na kumbukumbu za mvua za miaka {n} za mahali hapa hasa.',
    'Date of the storm': 'Tarehe ya dhoruba', 'Total rain (mm)': 'Jumla ya mvua (mm)', 'Rain falls over': 'Mvua inanyesha kwa muda wa',
    '{n} hour': 'saa {n}', '{n} hours': 'saa {n}', '{n} day': 'siku {n}', '{n} days': 'siku {n}', 'Rain duration': 'Muda wa mvua', 'Back': 'Rudi', 'Next: your building': 'Inayofuata: jengo lako',
    // ---------- build step ----------
    'What do you plan to build?': 'Unapanga kujenga nini?', 'I’ll give you advice for exactly that.': 'Nitakupa ushauri kwa ajili ya hilo hasa.',
    'Family house': 'Nyumba ya familia', 'One floor': 'Ghorofa moja (chini)', 'House with floors': 'Nyumba ya ghorofa', 'Ghorofa': 'Ghorofa',
    'Rental rooms': 'Vyumba vya kupangisha', 'Or apartments': 'Au apartimenti', 'Shop or office': 'Duka au ofisi', 'Commercial': 'Biashara',
    'Warehouse': 'Ghala', 'Or workshop': 'Au karakana', 'School, clinic': 'Shule, zahanati', 'Church or mosque': 'Kanisa au msikiti',
    'Farm or garden': 'Shamba au bustani', 'Or animals': 'Au mifugo', 'Just the land': 'Ardhi tu', 'Building later': 'Kujenga baadaye', 'Building plan': 'Mpango wa jengo',
    'Family house — One floor': 'Nyumba ya familia — Ghorofa moja (chini)', 'House with floors — Ghorofa': 'Nyumba ya ghorofa — Ghorofa',
    'Rental rooms — Or apartments': 'Vyumba vya kupangisha — Au apartimenti', 'Shop or office — Commercial': 'Duka au ofisi — Biashara',
    'Warehouse — Or workshop': 'Ghala — Au karakana', 'School, clinic — Church or mosque': 'Shule, zahanati — Kanisa au msikiti',
    'Farm or garden — Or animals': 'Shamba au bustani — Au mifugo', 'Just the land — Building later': 'Ardhi tu — Kujenga baadaye',
    'Expert settings': 'Mipangilio ya kitaalamu', 'Model area': 'Eneo la modeli', '{n} × {n} km': 'km {n} × {n}', 'Detail': 'Undani',
    'Fast (about {n} s)': 'Haraka (karibu sekunde {n})', 'Normal (about {n}–{n} min)': 'Kawaida (karibu dakika {n}–{n})', 'Fine (slower)': 'Undani zaidi (polepole)',
    'Soil': 'Udongo', 'Sandy (water soaks fast)': 'Mchanga (maji hunywea haraka)', 'Sandy loam (typical Dar)': 'Tifutifu la mchanga (kawaida Dar)', 'Clay loam': 'Tifutifu la mfinyanzi',
    'Heavy clay / black cotton': 'Mfinyanzi mzito / udongo mweusi', 'Street drains': 'Mitaro ya barabarani', 'None or blocked': 'Hakuna au imeziba',
    'Poor (most areas)': 'Mibovu (maeneo mengi)', 'Good, maintained': 'Mizuri, inatunzwa', 'Sea level (coast)': 'Kina cha bahari (pwani)',
    'Normal high tide': 'Maji kujaa kwa kawaida', 'Spring high tide': 'Maji kujaa makubwa', 'Storm surge': 'Mawimbi ya dhoruba',
    'River overflow from upstream': 'Mto kufurika kutoka juu', 'Add my result to the community flood map (place and result only, no name)': 'Ongeza majibu yangu kwenye ramani ya jamii (mahali na majibu tu, bila jina)',
    'Check my land': 'Kagua ardhi yangu',
    // ---------- running ----------
    'Working on it.': 'Ninashughulikia.', 'Working…': 'Inafanya kazi…',
    'I’m building the ground, the rain and the rivers, then letting the water flow. Watch the map: the flood appears as it happens.': 'Ninajenga ardhi, mvua na mito, kisha ninaachia maji yatiririke. Tazama ramani: mafuriko yanaonekana yanavyotokea.',
    'Ground shape ({n}D elevation)': 'Umbo la ardhi (mwinuko wa {a}D)', 'Copernicus GLO{n} · {n} m': 'Copernicus GLO{n} · mita {n}', 'SRTM · {n} m': 'SRTM · mita {n}',
    'Buildings, roads, streams (OpenStreetMap)': 'Majengo, barabara, mito (OpenStreetMap)', '{n} features': 'vitu {n}',
    'Rain history and storm size': 'Historia ya mvua na ukubwa wa dhoruba', '{n} years': 'miaka {n}', 'River flows upstream (GloFAS)': 'Mtiririko wa mto juu (GloFAS)',
    '{n} m³/s typical': 'm³/s {n} kwa kawaida', 'Flow paths and low spots': 'Njia za maji na mabonde', '{n} streams/drains · {n} road/rail banks': 'mito/mitaro {n} · tuta za barabara/reli {n}',
    '{n} streams/drains': 'mito/mitaro {n}', 'Live flood simulation': 'Uigaji wa mafuriko moja kwa moja', '{n} steps': 'hatua {n}', 'Testing {n} storm sizes': 'Kujaribu ukubwa {n} wa dhoruba',
    'Writing your report': 'Kuandika ripoti yako', '{n} s total': 'sekunde {n} jumla', 'Searching {n} years of rain and radar passes…': 'Inatafuta miaka {n} ya mvua na picha za rada…',
    // ---------- verdicts  ----------
    'Very high flood risk.': 'Hatari kubwa sana ya mafuriko.', 'High flood risk.': 'Hatari kubwa ya mafuriko.', 'Some flood risk.': 'Kuna hatari ya mafuriko.', 'Low flood risk.': 'Hatari ndogo ya mafuriko.',
    'Very high flood risk': 'Hatari kubwa sana ya mafuriko', 'High flood risk': 'Hatari kubwa ya mafuriko', 'Some flood risk': 'Kuna hatari ya mafuriko', 'Low flood risk': 'Hatari ndogo ya mafuriko',
    'This plot takes water in big storms. Think carefully before you buy. Press': 'Kiwanja hiki hupata maji katika dhoruba kubwa. Fikiri kwa makini kabla ya kununua. Bonyeza',
    'on the map to watch the storm hour by hour. Below I explain why, and how to protect it.': 'kwenye ramani kutazama dhoruba saa kwa saa. Hapa chini ninaeleza kwa nini, na jinsi ya kukilinda.',
    'Play': 'Cheza', 'Pause': 'Simamisha', 'Result': 'Majibu', 'Score {n}/{n}': 'Alama {n}/{n}',
    'The full report shows how deep the water gets, how often it floods, how long it stays and how to build here.': 'Ripoti kamili inaonyesha kina cha maji, mara ngapi hufurika, maji hukaa muda gani na jinsi ya kujenga hapa.',
    // monthly
    'Month by month': 'Mwezi kwa mwezi', 'When the plot': 'Lini kiwanja', 'floods': 'hufurika', 'in a year': 'katika mwaka',
    '{m}: floods in {n}% of years': '{m}: hufurika katika {n}% ya miaka',
    'Each bar: in how many of the last {n} years that month brought a storm of {n} mm or more in a day, which is enough to put ankle-deep water ({n} cm) on this plot. Riskiest months:': 'Kila mstari: katika miaka mingapi kati ya {n} iliyopita mwezi huo ulileta dhoruba ya mm {n} au zaidi kwa siku, inayotosha kuweka maji ya kifundo cha mguu (sm {n}) kwenye kiwanja hiki. Miezi yenye hatari zaidi:',
    '{m}, {m}, {m}': '{m}, {m}, {m}', '{m}, {m}': '{m}, {m}',
    '. To watch a real month play out, choose “A past storm” in step {n}.': '. Kutazama mwezi halisi ukijirudia, chagua “Dhoruba halisi iliyopita” katika hatua ya {n}.',
    'Replay the whole month': 'Rudia mwezi mzima', 'Replay a whole month': 'Rudia mwezi mzima',
    // protect the plot
    'Protect the plot': 'Linda kiwanja', 'Test': 'Jaribu', 'flood measures': 'hatua za kuzuia mafuriko', 'before you build': 'kabla ya kujenga',
    'Pick measures. The same flood is run again with them, so you see what really changes on your plot and for your neighbours.': 'Chagua hatua. Mafuriko yale yale yanaendeshwa tena nazo, ili uone kinachobadilika kweli kwenye kiwanja chako na kwa majirani.',
    'Fill (raise) the ground of the plot': 'Jaza (inua) ardhi ya kiwanja', 'No fill': 'Bila kujaza', '{n} cm of fill': 'sm {n} za kujaza', '{n} m of fill': 'mita {n} za kujaza',
    'Wall or earth bund around the plot': 'Ukuta au tuta la udongo kuzunguka kiwanja', 'No wall': 'Bila ukuta', '{n} cm wall': 'ukuta wa sm {n}', '{n} m wall': 'ukuta wa mita {n}',
    'Drain or culvert from the plot to the nearest stream': 'Mtaro au kalvati kutoka kiwanjani hadi mto ulio karibu', 'Water-holding pond beside the plot': 'Bwawa la kuhifadhi maji kando ya kiwanja',
    'House floor (plinth) above the ground': 'Sakafu ya nyumba (msingi) juu ya ardhi', '{n} cm': 'sm {n}', '{n} m (on columns)': 'mita {n} (juu ya nguzo)',
    'Test these measures': 'Jaribu hatua hizi', 'Running the flood again…': 'Inaendesha mafuriko tena…', 'Running the flood again… {n}%': 'Inaendesha mafuriko tena… {n}%',
    'Before': 'Kabla', 'With measures': 'Pamoja na hatua', 'Water on plot (tested storm)': 'Maji kiwanjani (dhoruba iliyojaribiwa)', 'Hours above {n} cm': 'Saa juu ya sm {n}',
    'Water around the plot ({n} m)': 'Maji kuzunguka kiwanja (mita {n})', 'Show flood before': 'Onyesha mafuriko kabla', 'Show flood with measures': 'Onyesha mafuriko pamoja na hatua',
    'Water still reaches shoulder height on the plot. Neighbours: no real change.': 'Maji bado yanafika usawa wa mabega kiwanjani. Majirani: hakuna mabadiliko makubwa.',
    'Neighbours: no real change.': 'Majirani: hakuna mabadiliko makubwa.',
    'What to build here (Family house — One floor)': 'Cha kujenga hapa (Nyumba ya familia — Ghorofa moja)',
    'Floor at {n} m is': 'Sakafu ya mita {n} ni', 'not enough': 'haitoshi', ': raise it to at least {n} m.': ': iinue hadi angalau mita {n}.', 'enough': 'inatosha',
    // buildings around
    'Buildings around you': 'Majengo yanayokuzunguka', 'How': 'Jinsi', 'existing structures': 'majengo yaliyopo', 'affect the water': 'yanavyoathiri maji',
    '{n} buildings within {n} m are in the model. They block water like solid walls, so it runs along streets and gaps between houses.': 'Majengo {n} ndani ya mita {n} yamo kwenye modeli. Yanazuia maji kama kuta imara, hivyo maji hupita barabarani na kwenye nafasi kati ya nyumba.',
    '{n} of them get water above ankle height in this storm (red and yellow roofs in the engineering view).': '{n} kati yake yanapata maji juu ya kifundo cha mguu katika dhoruba hii (paa nyekundu na njano katika mwonekano wa kihandisi).',
    'At the peak, water reaches the plot mainly from the': 'Wakati wa kilele, maji yanafika kiwanjani hasa kutoka',
    'north': 'kaskazini', 'north-east': 'kaskazini-mashariki', 'east': 'mashariki', 'south-east': 'kusini-mashariki', 'south': 'kusini', 'south-west': 'kusini-magharibi', 'west': 'magharibi', 'north-west': 'kaskazini-magharibi',
    '. Do not block that side with a solid wall; leave openings or lead the water around in a drain.': '. Usiziba upande huo kwa ukuta imara; acha nafasi au peleka maji pembeni kwa mtaro.',
    // check yourself
    'Check it yourself': 'Jikagulie mwenyewe', 'Model vs': 'Modeli dhidi ya', 'real life': 'hali halisi',
    'Tip: choose “Replay a real past storm” in step {n} and enter a date you remember flooding (e.g. {m} {n} {m} {n} {m} {n}) to test the model against a real event. The wettest day on record here was {n}{n}{n}.': 'Dokezo: chagua “Dhoruba halisi iliyopita” katika hatua ya {n} na uweke tarehe unayokumbuka kulikuwa na mafuriko (mf. {m} {n} {m} {n} {m} {n}) kupima modeli dhidi ya tukio halisi. Siku yenye mvua nyingi zaidi kwenye kumbukumbu hapa ilikuwa {n}{n}{n}.',
    'No neighbour reports in this area yet.': 'Bado hakuna taarifa za majirani katika eneo hili.',
    'Ask {n} neighbours: how high did water reach in the worst flood, and when?': 'Uliza majirani {n}: maji yalifika juu kiasi gani katika mafuriko mabaya zaidi, na lini?',
    'Look for water marks or mud lines on walls, fences and trees.': 'Tafuta alama za maji au mistari ya tope kwenye kuta, uzio na miti.',
    'Is the plot lower than the road or neighbours? Water runs to the lowest point.': 'Je, kiwanja kiko chini kuliko barabara au majirani? Maji hutiririka hadi sehemu ya chini kabisa.',
    'Visit right after heavy rain if you can.': 'Tembelea mara baada ya mvua kubwa ikiwezekana.',
    'Worst water people saw on this plot': 'Maji mengi zaidi watu waliyoona kiwanjani hapa', 'Choose…': 'Chagua…', 'Never floods': 'Haifuriki kamwe',
    'Ankle (~{n} cm)': 'Kifundo cha mguu (~sm {n})', 'Knee (~{n} cm)': 'Goti (~sm {n})', 'Waist (~{n} m)': 'Kiuno (~mita {n})', 'Above head': 'Juu ya kichwa', 'Year': 'Mwaka',
    // seen from space
    'Seen from space': 'Inavyoonekana kutoka angani', 'Real flood on': 'Mafuriko halisi tarehe', 'Sentinel{n} radar': 'Rada ya Sentinel{n}',
    'Radar sees through clouds. Pick the day of a flood you remember; the tool finds the nearest satellite pass and compares it with a dry-season picture.': 'Rada huona kupitia mawingu. Chagua siku ya mafuriko unayoikumbuka; zana inatafuta setilaiti iliyopita karibu na siku hiyo na kulinganisha na picha ya kiangazi.',
    'Flood date': 'Tarehe ya mafuriko', 'Known floods': 'Mafuriko yanayojulikana', '{m} {n} (cyclone Hidaya)': '{m} {n} (kimbunga Hidaya)', '{m} {n} rains': 'mvua za {m} {n}',
    '{m} {n} (El Niño)': '{m} {n} (El Niño)', '{m} {n}': '{m} {n}', 'Compare side by side': 'Linganisha kando kwa kando', 'Show the satellite flood': 'Onyesha mafuriko ya setilaiti',
    'Reading radar…': 'Inasoma rada…', 'Export KMZ (Google Earth)': 'Hamisha KMZ (Google Earth)', 'Export KML': 'Hamisha KML',
    'Watch the live simulation on the map. Press Play to replay it, or make a {n}D video.': 'Tazama uigaji kwenye ramani. Bonyeza Cheza kuurudia, au tengeneza video ya {a}D.',
    'Make {n}D video': 'Tengeneza video ya {a}D', 'Recording…': 'Inarekodi…',
    // paywall
    'Full report': 'Ripoti kamili', 'Know exactly what you are': 'Jua hasa unacho', 'buying': 'nunua',
    'Water depth on your plot for {n} storm sizes ({n} in {n} to {n} in {n} years)': 'Kina cha maji kiwanjani kwa ukubwa {n} wa dhoruba (mara {n} kila miaka {n} hadi mara {n} kila miaka {n})',
    'How often it floods and how long water stays': 'Mara ngapi hufurika na maji hukaa muda gani', 'Hour-by-hour rain and water chart': 'Chati ya mvua na maji saa kwa saa',
    'Why: streams, low spots, neighbours’ reports': 'Kwa nini: mito, mabonde, taarifa za majirani', 'Floor height and foundation advice for your building': 'Urefu wa sakafu na ushauri wa msingi kwa jengo lako',
    'Ask the AI flood engineer anything about this plot': 'Muulize mhandisi wa AI chochote kuhusu kiwanja hiki', 'Save as PDF to show the seller, bank or engineer': 'Hifadhi kama PDF kumwonyesha muuzaji, benki au mhandisi',
    'See a sample report': 'Tazama mfano wa ripoti', 'One plot report': 'Ripoti ya kiwanja kimoja', 'TSh {n}': 'TSh {n}',
    '{n} full report, use within {n} days': 'ripoti kamili {n}, tumia ndani ya siku {n}', '{n} plot reports': 'ripoti za viwanja {n}', 'Popular': 'Maarufu',
    '{n} full reports, use within {n} days': 'ripoti kamili {n}, tumia ndani ya siku {n}', 'Unlimited for {n} days': 'Bila kikomo kwa siku {n}',
    'Every plot you check for {n} days — for agents, engineers, developers': 'Kila kiwanja unachokagua kwa siku {n} — kwa madalali, wahandisi, waendelezaji',
    'Pay by M-Pesa, Airtel Money, Mixx by Yas or HaloPesa to': 'Lipa kwa M-Pesa, Airtel Money, Mixx by Yas au HaloPesa kwenda',
    '. Approved automatically when your payment arrives.': '. Inakubaliwa yenyewe malipo yako yanapofika.', 'I already paid on this phone': 'Nimeshalipa kwa simu hii',
    'Your plan is active': 'Mpango wako unatumika', ' — {n} report left': ' — imebaki ripoti {n}', ' — {n} reports left': ' — zimebaki ripoti {n}',
    'Open full report for this plot': 'Fungua ripoti kamili ya kiwanja hiki', 'Open full report for this plot (uses {n} report)': 'Fungua ripoti kamili ya kiwanja hiki (inatumia ripoti {n})',
    'Waiting for your payment': 'Tunasubiri malipo yako', 'to arrive.': 'yafike.', 'Check now': 'Angalia sasa',
    'Fill in the name and number you will pay from, then press': 'Jaza jina na namba utakayolipia, kisha bonyeza', 'Continue': 'Endelea', 'Send': 'Tuma', 'to': 'kwenda',
    'by M-Pesa, Airtel Money, Mixx by Yas or HaloPesa.': 'kwa M-Pesa, Airtel Money, Mixx by Yas au HaloPesa.',
    'Your report opens by itself when the payment arrives — usually within {n} minutes.': 'Ripoti yako inafunguka yenyewe malipo yanapofika — kwa kawaida ndani ya dakika {n}.',
    'Full name on your mobile money account': 'Jina kamili kwenye akaunti yako ya pesa ya simu', 'e.g. Asha Juma Mwinyi': 'mf. Asha Juma Mwinyi', 'Phone number you pay from': 'Namba ya simu unayolipia',
    '{n}xx xxx xxx': '{n}xx xxx xxx', 'We match the payment message by this name and number. Use exactly the name the network shows.': 'Tunalinganisha ujumbe wa malipo kwa jina na namba hii. Tumia jina kamili kama mtandao unavyoonyesha.',
    'Reference': 'Kumbukumbu', 'Reference {n}': 'Kumbukumbu {n}', 'Send TSh {n} to {n}': 'Tuma TSh {n} kwenda {n}',
    'Not approved after {n} minutes? Call or WhatsApp {n} and give reference': 'Haijakubaliwa baada ya dakika {n}? Piga simu au WhatsApp {n} na utaje kumbukumbu',
    'Payment received. Thank you!': 'Malipo yamepokelewa. Asante!', 'Your plan is active with {n} report.': 'Mpango wako unatumika ukiwa na ripoti {n}.', 'Your plan is active with {n} reports.': 'Mpango wako unatumika ukiwa na ripoti {n}.',
    'No payment on this phone or browser yet. Choose a plan first. If you paid on another phone, open the site there.': 'Bado hakuna malipo kwenye simu au kivinjari hiki. Chagua mpango kwanza. Kama ulilipia kwa simu nyingine, fungua tovuti huko.',
    'No reports left on this plan': 'Hakuna ripoti zilizobaki kwenye mpango huu', 'Get the full report': 'Pata ripoti kamili',
    // report a flood
    'Seen': 'Umeona', 'flooding': 'mafuriko', 'here?': 'hapa?', 'Tell your neighbours. Real reports make every check better.': 'Waambie majirani. Taarifa halisi zinaboresha kila ukaguzi.',
    'Report a flood': 'Ripoti mafuriko', 'Check another plot': 'Kagua kiwanja kingine', 'Tap the map where it flooded, then fill this in.': 'Gonga ramani mahali palipofurika, kisha jaza hapa.',
    'How deep was the water': 'Maji yalikuwa na kina gani', 'Ankle (about {n} cm)': 'Kifundo cha mguu (karibu sm {n})', 'Knee (about {n} cm)': 'Goti (karibu sm {n})',
    'Waist (about {n} m)': 'Kiuno (karibu mita {n})', 'Above head (over {n} m)': 'Juu ya kichwa (zaidi ya mita {n})', 'It did not flood here': 'Hapa hapakufurika',
    'Note (optional)': 'Maelezo (si lazima)', 'e.g. April rains, water stayed {n} days': 'mf. mvua za Aprili, maji yalikaa siku {n}', 'Send report': 'Tuma taarifa',
    'Place: your chosen plot ({n}, {n}). Close and tap the map to choose another place.': 'Mahali: kiwanja ulichochagua ({n}, {n}). Funga na ugonge ramani kuchagua mahali pengine.',
    'Place: {n}, {n}': 'Mahali: {n}, {n}', 'Photo (optional)': 'Picha (si lazima)', 'Add a photo of the water': 'Ongeza picha ya maji',
    'Thank you! Your report is on the map.': 'Asante! Taarifa yako iko kwenye ramani.', 'Sending…': 'Inatuma…',
    'Data: OpenStreetMap, SRTM terrain, Open-Meteo (ERA{n} rain, GloFAS rivers), Sentinel{n} (Copernicus via Microsoft Planetary Computer), Esri imagery. A screening tool: confirm with a registered engineer and the local authority before buying.': 'Data: OpenStreetMap, ardhi ya SRTM, Open-Meteo (mvua ya ERA{n}, mito ya GloFAS), Sentinel{n} (Copernicus kupitia Microsoft Planetary Computer), picha za Esri. Hii ni zana ya uchunguzi wa awali: thibitisha na mhandisi aliyesajiliwa na mamlaka ya eneo kabla ya kununua.',
    // map controls
    'Show where I am now (GPS)': 'Onyesha nilipo sasa (GPS)', 'Where am I? (GPS)': 'Niko wapi? (GPS)', 'Zoom in': 'Karibia', 'Zoom out': 'Ondokea', 'Reset bearing to north': 'Rudisha kaskazini juu',
    'Toggle attribution': 'Onyesha vyanzo', 'Search a place': 'Tafuta mahali', 'Search a place, e.g. Jangwani, Tegeta, Kigamboni': 'Tafuta mahali, mf. Jangwani, Tegeta, Kigamboni',
    'Switch satellite / street map': 'Badili setilaiti / ramani ya mitaa', 'Street map': 'Ramani ya mitaa', 'Satellite': 'Setilaiti', '{n}D terrain': 'Ardhi ya {a}D', '{n}D': '{a}D',
    'Water style': 'Mtindo wa maji', 'Realistic water': 'Maji halisi', 'Engineering colours': 'Rangi za kihandisi', 'Blue depth': 'Kina kwa bluu', 'Map layer': 'Tabaka la ramani',
    'Analysis layer': 'Tabaka la uchambuzi', 'Flood water': 'Maji ya mafuriko', 'Height above nearest stream': 'Urefu juu ya mto ulio karibu', 'Where water flows': 'Maji yanapotiririka',
    'Low spots (ponding)': 'Mabonde (maji kutuama)', 'No overlay': 'Bila tabaka', 'Add corner here': 'Weka kona hapa', 'Undo point': 'Futa alama', 'Cancel': 'Ghairi', 'Finish plot': 'Maliza kiwanja',
    'Flood water depth': 'Kina cha maji ya mafuriko', 'Water depth': 'Kina cha maji', 'Simulation time': 'Muda wa uigaji', 'Speed': 'Kasi', 'Make the player smaller': 'Punguza kicheza', 'Show the full player': 'Onyesha kicheza chote', 'Smaller': 'Punguza',
    'Hour': 'Saa', 'h': 'h', '· water held · rain': '· maji yamebaki · mvua', '· raining · rain': '· inanyesha · mvua', '· draining / dry · rain': '· yanakauka · mvua',
    '{n} mm/h': 'mm {n}/saa', '· plot': '· kiwanja', '· flooded': '· eneo lililofurika', '{n} ha': 'hekta {n}', '{n} of {n} h': 'saa {n} kati ya {n}',
    '(ankle) · flooded': '(kifundo cha mguu) · eneo lililofurika', '(knee) · flooded': '(goti) · eneo lililofurika', '(thigh to waist) · flooded': '(paja hadi kiuno) · eneo lililofurika',
    '(chest) · flooded': '(kifua) · eneo lililofurika', '(shoulder) · flooded': '(mabega) · eneo lililofurika', '(above head) · flooded': '(juu ya kichwa) · eneo lililofurika',
    'Imagery © Esri, Maxar, Earthstar': 'Picha © Esri, Maxar, Earthstar',
    // GPS card
    'Finding you…': 'Inakutafuta…', 'Stop': 'Simamisha', 'Allow location when asked. Outdoors, away from walls, is most accurate.': 'Ruhusu mahali ukiulizwa. Nje, mbali na kuta, ndipo usahihi ni mkubwa zaidi.',
    'Map marker': 'Alama ya ramani', 'You are here': 'Uko hapa', 'You are inside the plot': 'Uko ndani ya kiwanja', 'You are at the chosen spot': 'Uko mahali ulipochagua',
    'Outside the plot: {n} m from its centre, which is to your {w}': 'Nje ya kiwanja: mita {n} kutoka katikati yake, upande wa {w} yako',
    '{n} m from the chosen spot, to your {w}': 'mita {n} kutoka mahali ulipochagua, upande wa {w} yako',
    'Accurate to about {n} m': 'Usahihi wa karibu mita {n}', 'Accurate to about {n} m · ground {n} m (model). Wait a few seconds or step into the open.': 'Usahihi wa karibu mita {n} · ardhi mita {n} (modeli). Subiri sekunde chache au nenda sehemu wazi.',
    'Accurate to about {n} m · ground {n} m (model)': 'Usahihi wa karibu mita {n} · ardhi mita {n} (modeli)', 'Accurate to about {n} m · GPS height {n} m': 'Usahihi wa karibu mita {n} · urefu wa GPS mita {n}',
    'Accurate to about {n} m. Wait a few seconds or step into the open.': 'Usahihi wa karibu mita {n}. Subiri sekunde chache au nenda sehemu wazi.',
    'In the {n}-in{n}-year storm:': 'Katika dhoruba ya mara {a1} kila miaka {a2}:', '{n} m of water': 'maji ya mita {n}', 'dry': 'pakavu', 'right where you stand.': 'hapo hapo ulipo simama.',
    'Check this spot': 'Kagua sehemu hii', 'Copy': 'Nakili', 'Copied': 'Imenakiliwa', 'Share': 'Shiriki', 'Link copied': 'Kiungo kimenakiliwa',
    'Location not available': 'Mahali hapapatikani', 'Close': 'Funga',
    'Location is blocked. Allow it for this site in the browser settings, then try again.': 'Mahali pamezuiwa. Ruhusu kwa tovuti hii kwenye mipangilio ya kivinjari, kisha jaribu tena.',
    'This device cannot share its location.': 'Kifaa hiki hakiwezi kutoa mahali kilipo.',
    // how it works
    'How FloodCheck works': 'Jinsi FloodCheck inavyofanya kazi', '{n}. Ground shape.': '{n}. Umbo la ardhi.',
    'Copernicus GLO{n} elevation (TanDEM-X radar, {n}–{n} ~{n} m, resampled to ~{n}–{n} m; SRTM as backup) build a {n}D model of the land around your plot. Streams and drains from OpenStreetMap are carved in.': 'Mwinuko wa Copernicus GLO{n} (rada ya TanDEM-X, {n}–{n} ~mita {n}, umebadilishwa hadi ~mita {n}–{n}; SRTM kama akiba) unajenga modeli ya {a}D ya ardhi inayozunguka kiwanja chako. Mito na mitaro kutoka OpenStreetMap inachongwa ndani.',
    '{n}. What covers the ground.': '{n}. Kinachofunika ardhi.',
    'Buildings, roads, grass, wetlands and water from OpenStreetMap decide how much rain soaks in (SCS curve number) and how fast water moves (Manning roughness).': 'Majengo, barabara, nyasi, maeneo oevu na maji kutoka OpenStreetMap yanaamua kiasi cha mvua kinachonywea ardhini (SCS curve number) na kasi ya maji (ukwaru wa Manning).',
    '{n}. How much rain.': '{n}. Kiasi cha mvua.',
    '{n} years of daily rain (ERA{n} via Open-Meteo) give the storm for each return period (Gumbel fit), spread over the hours with a tropical storm pattern. Or use the real {n}-day forecast.': 'Miaka {n} ya mvua ya kila siku (ERA{n} kupitia Open-Meteo) inatoa dhoruba ya kila kipindi cha kujirudia (Gumbel), ikigawanywa kwa saa kwa mpangilio wa dhoruba za kitropiki. Au tumia utabiri halisi wa siku {a}.',
    '{n}. Water flow.': '{n}. Mtiririko wa maji.',
    'A {n}D shallow-water model (local-inertial, Bates et al. {n}) moves the water cell by cell, second by second: rain, soaking, drains, river inflow from GloFAS and the sea tide at the coast. You watch it live.': 'Modeli ya maji ya kina kifupi ya {a}D (local-inertial, Bates na wenzake {n}) inasogeza maji kisanduku kwa kisanduku, sekunde kwa sekunde: mvua, kunywea, mitaro, maji ya mto kutoka GloFAS na maji kujaa pwani. Unatazama moja kwa moja.',
    '{n}. Terrain analysis.': '{n}. Uchambuzi wa ardhi.',
    'Flow paths, low spots and height above the nearest stream (HAND) show where water naturally collects, even beyond the storm tested.': 'Njia za maji, mabonde na urefu juu ya mto ulio karibu (HAND) vinaonyesha maji hukusanyika wapi kwa asili, hata zaidi ya dhoruba iliyojaribiwa.',
    '{n}. Verdict.': '{n}. Uamuzi.',
    'The model runs {n} storms ({n} in {n} to {n} in {n} years) at once and tells you how often the plot floods, how deep and for how long. Community reports nearby adjust the score. Design advice and the AI engineer turn this into what to build.': 'Modeli inaendesha dhoruba {n} (mara {n} kila miaka {n} hadi mara {n} kila miaka {n}) kwa pamoja na kukuambia kiwanja hufurika mara ngapi, kwa kina gani na kwa muda gani. Taarifa za jamii zilizo karibu zinarekebisha alama. Ushauri wa usanifu na mhandisi wa AI vinageuza haya kuwa cha kujenga.',
    '{n}. Tested against real floods.': '{n}. Imepimwa dhidi ya mafuriko halisi.',
    'FloodCheck replayed the real rain of past Dar es Salaam floods that the Sentinel{n} radar satellite photographed, and checked how many of the flooded places the model also floods:': 'FloodCheck ilirudia mvua halisi ya mafuriko yaliyopita Dar es Salaam yaliyopigwa picha na setilaiti ya rada ya Sentinel{n}, na kukagua ni maeneo mangapi yaliyofurika ambayo modeli pia inayafurisha:',
    'Flood': 'Mafuriko', 'Places caught': 'Maeneo yaliyopatikana', 'Jangwani, {n} {m} {n}': 'Jangwani, {n} {m} {n}', 'Jangwani, {n} {m} {n} (radar {n} days late)': 'Jangwani, {n} {m} {n} (rada siku {n} baadaye)',
    'Jangwani, all together': 'Jangwani, yote kwa pamoja', 'Kilosa, {n} {m} {n} (big inland river)': 'Kilosa, {n} {m} {n} (mto mkubwa wa bara)',
    'What made the difference: the whole river catchment upstream ({n} km² for the Msimbazi), drains running full after a wet week, soaked ground, and Copernicus elevation. The model also shows water in places the radar saw dry; some of that is real (radar cannot see water between buildings or under trees) and some is the model being cautious. Use “Tune to this place” to fit the model to floods at your own area.': 'Kilicholeta tofauti: bonde lote la mto juu (km² {n} kwa Msimbazi), mitaro kujaa baada ya wiki ya mvua, ardhi iliyoloa, na mwinuko wa Copernicus. Modeli pia inaonyesha maji mahali ambapo rada iliona pakavu; baadhi ni kweli (rada haioni maji kati ya majengo au chini ya miti) na baadhi ni modeli kuwa na tahadhari. Tumia “Rekebisha kwa eneo hili” kulinganisha modeli na mafuriko ya eneo lako.',
    'Limits.': 'Mipaka.',
    'SRTM elevation includes trees and roofs and can be a few metres off. Small culverts and blocked drains are not mapped. Treat results as a screening check: ask neighbours, look for water marks, and confirm with a registered engineer.': 'Mwinuko wa SRTM unajumuisha miti na paa na unaweza kukosea kwa mita chache. Kalvati ndogo na mitaro iliyoziba haipo kwenye ramani. Chukulia majibu kama ukaguzi wa awali: uliza majirani, tafuta alama za maji, na thibitisha na mhandisi aliyesajiliwa.',
    // compare / gallery
    'Real flood vs model': 'Mafuriko halisi dhidi ya modeli',
    'Pick a real flood. FloodCheck replays that day’s rain on the model (about {n} seconds), then puts it next to what satellites saw.': 'Chagua mafuriko halisi. FloodCheck inarudia mvua ya siku hiyo kwenye modeli (karibu sekunde {n}), kisha inaweka kando ya kile setilaiti ziliona.',
    'Jangwani, Msimbazi valley': 'Jangwani, bonde la Msimbazi', 'Kilosa town, Mkondoa river': 'Mji wa Kilosa, mto Mkondoa', 'Kigogo, upper Msimbazi': 'Kigogo, Msimbazi ya juu',
    '{n} {m} {n} — radar passed {n} h after the rain': '{n} {m} {n} — rada ilipita saa {n} baada ya mvua', '{m} {n} — cyclone Hidaya rains': '{m} {n} — mvua za kimbunga Hidaya',
    '{m} {n} — long rains': '{m} {n} — masika', '{m} {n} — El Niño rains': '{m} {n} — mvua za El Niño',
    'Best-timed floods': 'Mafuriko yenye muda bora', 'at your place': 'mahali pako', '{n} mm · radar {n} h after': 'mm {n} · rada saa {n} baadaye',
    'Tune the model to this place.': 'Rekebisha modeli kwa eneo hili.',
    'FloodCheck replays the best-timed floods above with different rain strengths, scores each against the radar, and keeps what fits best. Takes about {n} minutes.': 'FloodCheck inarudia mafuriko yaliyo juu kwa nguvu tofauti za mvua, inapima kila moja dhidi ya rada, na kubaki na kinacholingana zaidi. Inachukua karibu dakika {n}.',
    'Tune to this place': 'Rekebisha kwa eneo hili',
    'No heavy storm here was caught by the radar within a day and a half. Use the events above.': 'Hakuna dhoruba kubwa hapa iliyonaswa na rada ndani ya siku moja na nusu. Tumia matukio yaliyo juu.',
    'Could not search the archives right now.': 'Imeshindikana kutafuta kumbukumbu sasa hivi.',
    'Replays the real hourly rain recorded for that day (ERA{n}). Compare the result with what people saw.': 'Inarudia mvua halisi ya kila saa iliyorekodiwa siku hiyo (ERA{n}). Linganisha majibu na kile watu waliona.',
    'Fetching the satellite pictures…': 'Inaleta picha za setilaiti…', 'radar (Sentinel{n}) and photo (Sentinel{n}) for that date.': 'rada (Sentinel{n}) na picha (Sentinel{n}) za tarehe hiyo.',
    'What really happened': 'Kilichotokea kweli', 'What FloodCheck predicts': 'FloodCheck inachotabiri',
    'Sentinel{n} photo, {n}{n}{n} ({n}% cloud). Bright blue = water seen by Sentinel{n} radar on {n}{n}{n}.': 'Picha ya Sentinel{n}, {n}{n}{n} (mawingu {n}%). Bluu angavu = maji yaliyoonwa na rada ya Sentinel{n} tarehe {n}{n}{n}.',
    'The model replaying the real rain of {n}{n}{n} ({n} mm, on ground already soaked). Deep blue = water still there when the radar passed; light blue = flooded at the peak.': 'Modeli ikirudia mvua halisi ya {n}{n}{n} (mm {n}, kwenye ardhi iliyokwisha loa). Bluu iliyokolea = maji yaliyokuwepo rada ilipopita; bluu hafifu = palifurika wakati wa kilele.',
    'The model replaying the real rain of {n}{n}{n} ({n} mm). Deep blue = water still there when the radar passed; light blue = flooded at the peak.': 'Modeli ikirudia mvua halisi ya {n}{n}{n} (mm {n}). Bluu iliyokolea = maji yaliyokuwepo rada ilipopita; bluu hafifu = palifurika wakati wa kilele.',
    'Good match.': 'Inalingana vizuri.', 'Fair match.': 'Inalingana kiasi.', 'Weak match.': 'Inalingana kidogo.',
    'When the radar passed, the model still has water on {n}% of the places the satellite saw under water; at the storm’s peak it flooded {n}% of them.': 'Rada ilipopita, modeli bado ina maji kwenye {n}% ya maeneo ambayo setilaiti iliona yamefunikwa na maji; wakati wa kilele cha dhoruba ilifurisha {n}% yake.',
    'Why they can differ: satellites pass only every few days (Sentinel{n} at about {n}:{n} pm, Sentinel{n} at about {n}:{n} am) and often after the water has gone; clouds hide the photo; radar cannot see water between buildings. The model shows the worst moment of the storm. The dashed white line marks the plot.': 'Kwa nini zinaweza kutofautiana: setilaiti hupita kila baada ya siku chache (Sentinel{n} karibu saa {n}:{n} mchana, Sentinel{n} karibu saa {n}:{n} asubuhi) na mara nyingi baada ya maji kuondoka; mawingu huficha picha; rada haioni maji kati ya majengo. Modeli inaonyesha wakati mbaya zaidi wa dhoruba. Mstari mweupe wa vistari unaonyesha kiwanja.',
    'Other real floods': 'Mafuriko mengine halisi',
    'No Sentinel-1 pass over this place within 10 days after that date. Try another date (passes are every 6–12 days, from 2015).': 'Hakuna setilaiti ya Sentinel-1 iliyopita hapa ndani ya siku 10 baada ya tarehe hiyo. Jaribu tarehe nyingine (hupita kila siku 6–12, tangu 2015).',
    'No dry-season radar picture for comparison here.': 'Hakuna picha ya rada ya kiangazi ya kulinganisha hapa.', 'Satellite archive not reachable right now.': 'Kumbukumbu za setilaiti hazipatikani sasa hivi.',
    'The satellite pass does not cover this place.': 'Setilaiti iliyopita haifuniki mahali hapa.', 'Run the flood check first.': 'Fanya ukaguzi wa mafuriko kwanza.', 'Run a flood check first.': 'Fanya ukaguzi wa mafuriko kwanza.',
    'No plot shape or point found': 'Hakuna umbo la kiwanja wala alama iliyopatikana', 'No KML inside the KMZ': 'Hakuna KML ndani ya KMZ', 'Could not read this file:': 'Imeshindikana kusoma faili hili:',
    'This browser cannot record video. Try Chrome on a computer or Android.': 'Kivinjari hiki hakiwezi kurekodi video. Jaribu Chrome kwenye kompyuta au Android.',
    // sample + full report
    'Sample report': 'Mfano wa ripoti', 'Sample report — example plot': 'Mfano wa ripoti — kiwanja cha mfano', 'Example: Jangwani valley, Dar es Salaam': 'Mfano: bonde la Jangwani, Dar es Salaam',
    'This plot can flood about every {n} years. In the {n}-in{n}-year storm, water could reach thigh to waist height ({n} m) and stay above ankle level for about {n} hours.': 'Kiwanja hiki kinaweza kufurika karibu kila miaka {a1}. Katika dhoruba ya mara {a2} kila miaka {a3}, maji yanaweza kufika paja hadi kiuno (mita {4}) na kukaa juu ya kifundo cha mguu kwa karibu saa {5}.',
    'Deepest water (tested storm)': 'Maji yenye kina zaidi (dhoruba iliyojaribiwa)', 'thigh to waist': 'paja hadi kiuno', 'ankle': 'kifundo cha mguu', 'knee': 'goti', 'chest': 'kifua', 'shoulder': 'mabega', 'above head': 'juu ya kichwa',
    'Floods': 'Hufurika', '{n} in {n}': '{n} kati ya {n}', 'yrs': 'miaka', 'water above ankle': 'maji juu ya kifundo cha mguu', 'Water stays': 'Maji hukaa', 'above {n} cm': 'juu ya sm {n}',
    'Height above stream': 'Urefu juu ya mto', 'ground {n} m above sea': 'ardhi mita {n} juu ya bahari', 'Water level {n} m against a {n} m person': 'Kina cha maji mita {n} ukilinganisha na mtu wa mita {n}',
    'Worst case tested': 'Hali mbaya zaidi iliyojaribiwa', 'In a {n}-in{n}-year storm water on the plot could reach': 'Katika dhoruba ya mara {a1} kila miaka {a2} maji kiwanjani yanaweza kufika',
    '— thigh to waist.': '— paja hadi kiuno.', '— ankle.': '— kifundo cha mguu.', '— knee.': '— goti.', '— chest.': '— kifua.', '— shoulder.': '— mabega.', '— above head.': '— juu ya kichwa.',
    'Water is held here.': 'Maji hukaa hapa.',
    'Some water (over {n} cm) is still on the plot {n} hours after the rain stopped — it drains slowly. Water from {n} upstream catchments outside the model area is included.': 'Maji kiasi (zaidi ya sm {n}) bado yako kiwanjani saa {n} baada ya mvua kukatika — yanakauka polepole. Maji kutoka mabonde {n} ya juu nje ya eneo la modeli yamejumuishwa.',
    'Why': 'Kwa nini', 'Water over ankle height reaches the plot in a {n}-in{n}-year storm.': 'Maji juu ya kifundo cha mguu yanafika kiwanjani katika dhoruba ya mara {a1} kila miaka {a2}.',
    'The land is only {n} m above the nearest stream or drain line — it sits in the flood plain.': 'Ardhi iko mita {n} tu juu ya mto au mtaro ulio karibu — iko kwenye bonde la mafuriko.',
    'There is a low spot on or next to the plot where water can stand ({n} m deep hollow).': 'Kuna bonde ndani au kando ya kiwanja ambapo maji yanaweza kutuama (shimo la kina cha mita {n}).',
    'A stream, drain or water line is about {n} m away.': 'Mto, mtaro au njia ya maji iko karibu mita {n} kutoka hapa.',
    'How often': 'Mara ngapi', 'Water on the plot by': 'Maji kiwanjani kwa', 'storm size': 'ukubwa wa dhoruba', 'Water depth by storm size': 'Kina cha maji kwa ukubwa wa dhoruba',
    '{n} in {n} years: {n} m': 'mara {n} kila miaka {n}: mita {n}', 'ankle {n} cm': 'kifundo sm {n}', 'Rain {n} h': 'Mvua saa {n}', 'Water': 'Maji', 'Hours': 'Saa', '{n} in {n} yrs': 'mara {n} kila miaka {n}', '{n} mm': 'mm {n}',
    'Rain: ERA{n} {n}–{n} (Open-Meteo), Gumbel fit ×{n}, not below coastal Tanzania design values. Wettest day on record here: {n} mm on {n}{n}{n}. River inflow from upstream up to – m³/s (GloFAS).': 'Mvua: ERA{n} {n}–{n} (Open-Meteo), Gumbel ×{n}, si chini ya viwango vya usanifu vya pwani ya Tanzania. Siku yenye mvua nyingi zaidi hapa: mm {n} tarehe {n}{n}{n}. Maji ya mto kutoka juu hadi – m³/s (GloFAS).',
    'Rain: ERA{n} {n}–{n} (Open-Meteo), Gumbel fit ×{n}, not below coastal Tanzania design values. Wettest day on record here: {n} mm on {n}{n}{n}. River inflow from upstream up to {n} m³/s (GloFAS).': 'Mvua: ERA{n} {n}–{n} (Open-Meteo), Gumbel ×{n}, si chini ya viwango vya usanifu vya pwani ya Tanzania. Siku yenye mvua nyingi zaidi hapa: mm {n} tarehe {n}{n}{n}. Maji ya mto kutoka juu hadi m³/s {n} (GloFAS).',
    'Hour by hour': 'Saa kwa saa', '{n}-in{n}-year storm —': 'Dhoruba ya mara {a1} kila miaka {a2} —', '{n}-in{n}-year storm': 'dhoruba ya mara {a1} kila miaka {a2}', 'Rain and water depth over time': 'Mvua na kina cha maji kwa muda',
    '{n} h: {n} mm/h': 'saa {n}: mm {n}/saa', 'mm/h': 'mm/saa', 'rain per hour': 'mvua kwa saa', 'water depth on your plot': 'kina cha maji kiwanjani kwako',
    'Rain by month here (average)': 'Mvua kwa mwezi hapa (wastani)', 'Average monthly rain': 'Wastani wa mvua kwa mwezi', '{m}: {n} mm': '{m}: mm {n}',
    'Design advice': 'Ushauri wa usanifu', 'How to': 'Jinsi ya', 'build': 'kujenga', 'here': 'hapa',
    'Think twice before buying. If you go ahead, build like this:': 'Fikiri mara mbili kabla ya kununua. Ukiamua kuendelea, jenga hivi:',
    'Build like this:': 'Jenga hivi:', 'Floor height': 'Urefu wa sakafu', 'Put the ground floor at least': 'Weka sakafu ya chini angalau', '{n} m above the natural ground': 'mita {n} juu ya ardhi ya asili',
    '(worst water {n} m + {n} m safety).': '(maji mabaya zaidi mita {n} + mita {n} za usalama).',
    'Use a raised slab on well-compacted fill (murram/hardcore in {n} cm layers) inside a strong plinth wall.': 'Tumia sakafu iliyoinuliwa juu ya kujaza kulikoshindiliwa vizuri (moramu/kokoto kwa tabaka za sm {n}) ndani ya ukuta imara wa msingi.',
    'Use concrete blocks with cement mortar below the flood line — never mud or un-burnt bricks.': 'Tumia matofali ya saruji na chokaa cha saruji chini ya mstari wa mafuriko — kamwe usitumie udongo au matofali mabichi.',
    'Ceramic tiles and cement plaster on the lower walls; keep wooden doors and cupboards above the flood line.': 'Vigae na lipu ya saruji kwenye kuta za chini; weka milango na makabati ya mbao juu ya mstari wa mafuriko.',
    'Put sockets, the meter and the DB board at least {n} m above the floor.': 'Weka soketi, mita ya umeme na ubao wa DB angalau mita {n} juu ya sakafu.',
    'Around the plot': 'Kuzunguka kiwanja', 'Shape the ground to slope away from the building (about {n} in {n}) into a side drain or grass swale.': 'Tengeneza ardhi iteremke mbali na jengo (karibu {n} kwa {n}) kuelekea mtaro wa pembeni au mfereji wa nyasi.',
    'Boundary wall: leave openings or grilles at the bottom so water can pass. A solid wall blocks the flow, pushes water to neighbours and can collapse.': 'Ukuta wa mpaka: acha nafasi au nondo chini ili maji yapite. Ukuta imara unazuia mtiririko, unasukuma maji kwa majirani na unaweza kuanguka.',
    'Groundwater is likely shallow here: use a sealed septic tank, not a soak pit, and place it on high ground away from the water path.': 'Maji ya ardhini huenda yako karibu hapa: tumia septiki tanki iliyofungwa, si shimo la kunywea, na liweke sehemu ya juu mbali na njia ya maji.',
    'Collect roof water with gutters into a tank — less water on the ground, free water for the house.': 'Vuna maji ya paa kwa mifereji kwenda kwenye tanki — maji machache ardhini, maji ya bure kwa nyumba.',
    'Do not fill the whole plot and block a natural water path — water will find another way, often into your house.': 'Usijaze kiwanja chote na kuziba njia ya asili ya maji — maji yatatafuta njia nyingine, mara nyingi ndani ya nyumba yako.',
    'Before you pay': 'Kabla ya kulipa',
    'Ask the local government office (Serikali ya Mtaa) and the municipal planning office if the area is a flood zone or a river reserve (no building within {n} m of a river bank by law).': 'Uliza ofisi ya Serikali ya Mtaa na ofisi ya mipango miji ya manispaa kama eneo ni la mafuriko au hifadhi ya mto (kisheria hakuna kujenga ndani ya mita {n} kutoka ukingo wa mto).',
    'Check the title and survey plan match this plot.': 'Hakikisha hati na ramani ya upimaji vinalingana na kiwanja hiki.', 'Get a registered engineer to confirm floor level and foundation.': 'Pata mhandisi aliyesajiliwa athibitishe urefu wa sakafu na msingi.',
    'This is an example report. Your own report is made for your plot and your building plan.': 'Huu ni mfano wa ripoti. Ripoti yako inatengenezwa kwa kiwanja chako na mpango wako wa jengo.',
    'Print or save as PDF': 'Chapisha au hifadhi kama PDF', 'Ask the AI engineer': 'Muulize mhandisi wa AI', 'Ask': 'Uliza', 'Asking…': 'Inauliza…',
    // admin (owner page) — basic words
    'Admin — AI keys': 'Msimamizi — funguo za AI', 'Sign out': 'Toka',
    // other states
    'Only FloodCheck sees photos. The phone’s hidden location data is removed before sending.': 'FloodCheck pekee ndiyo huona picha. Taarifa za mahali zilizofichwa kwenye picha zinaondolewa kabla ya kutuma.',
    'Thank you. Your report is on the map.': 'Asante. Taarifa yako iko kwenye ramani.', 'Too many submissions right now, please try again in a few minutes': 'Taarifa nyingi sana kwa sasa, tafadhali jaribu tena baada ya dakika chache',
    'A whole month': 'Mwezi mzima', 'Replay a real month, day by day': 'Rudia mwezi halisi, siku kwa siku', 'A whole month — Replay a real month, day by day': 'Mwezi mzima — Rudia mwezi halisi, siku kwa siku',
    'Month to replay': 'Mwezi wa kurudia', 'Long dry spells are skipped so it runs in {n}–{n} minutes. Each day keeps its real rain.': 'Vipindi virefu vya ukame vinarukwa ili ichukue dakika {n}–{n}. Kila siku inabaki na mvua yake halisi.',
    'Replays every rainy day of a real month (ERA{n} hourly rain), with the ground getting wetter from one storm to the next.': 'Inarudia kila siku ya mvua ya mwezi halisi (mvua ya kila saa ya ERA{n}), ardhi ikizidi kuloa kutoka dhoruba moja hadi nyingine.',
    '. To watch a real month play out, choose “A whole month” in step {n}.': '. Kutazama mwezi halisi ukijirudia, chagua “Mwezi mzima” katika hatua ya {n}.',
    'That month is not in the records yet.': 'Mwezi huo bado haupo kwenye kumbukumbu.',
    'Uses the hourly rain forecast (Open-Meteo) for the wettest {n} hours of the coming week.': 'Inatumia utabiri wa mvua wa kila saa (Open-Meteo) kwa saa {n} zenye mvua nyingi zaidi wiki ijayo.',
    'Type the rain total you want to test, e.g. {n} mm is a very heavy Dar storm.': 'Andika jumla ya mvua unayotaka kujaribu, mf. mm {n} ni dhoruba kubwa sana kwa Dar.',
    'Getting the land, rain and rivers ready…': 'Inaandaa ardhi, mvua na mito…', '{n} km': 'km {n}', '{n} m': 'mita {n}',
    'Names': 'Majina', 'Show place and street names on the satellite': 'Onyesha majina ya maeneo na mitaa kwenye setilaiti',
    'real storm of {n}{n}{n}': 'dhoruba halisi ya {n}{n}{n}', 'Hide the satellite flood': 'Ficha mafuriko ya setilaiti', 'Testing…': 'Inajaribu…',
    'Moderate': 'Wastani', 'Low': 'Ndogo', 'High': 'Kubwa', 'Very high': 'Kubwa sana',
  };
  const MON = { January: 'Januari', February: 'Februari', March: 'Machi', April: 'Aprili', May: 'Mei', June: 'Juni', July: 'Julai', August: 'Agosti', September: 'Septemba', October: 'Oktoba', November: 'Novemba', December: 'Desemba',
    Jan: 'Jan', Feb: 'Feb', Mar: 'Mac', Apr: 'Apr', Jun: 'Jun', Jul: 'Jul', Aug: 'Ago', Sep: 'Sep', Sept: 'Sep', Oct: 'Okt', Nov: 'Nov', Dec: 'Des' };
  const DIRS = { 'north': 'kaskazini', 'north-east': 'kaskazini-mashariki', 'east': 'mashariki', 'south-east': 'kusini-mashariki', 'south': 'kusini', 'south-west': 'kusini-magharibi', 'west': 'magharibi', 'north-west': 'kaskazini-magharibi' };
  const NUM = /-?\d[\d,]*(?:\.\d+)?/g, MONR = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b/g;
  const DIRR = /\byour (north-east|north-west|south-east|south-west|north|south|east|west)\b/;
  const norm = (s) => s.replace(/\s+/g, ' ').trim().replace(MONR, '{m}').replace(NUM, '{n}');
  const D = {}; for (const k in W) D[norm(k)] = W[k];

  // English pieces (storm names, labels) that sit inside sentences
  const PHR = [
    [/(\d+)-in-(\d+)-year storm/g, 'dhoruba ya mara $1 kila miaka $2'],
    [/real storm of (\d{4}-\d{2}-\d{2})/g, 'dhoruba halisi ya $1'],
    [/\(ground already soaked by (\d+) mm in the 5 days before\)/g, '(ardhi ilikuwa imeshaloa kwa mvua ya mm $1 katika siku 5 kabla)'],
    [/rain records: /g, 'kumbukumbu za mvua: '], [/NASA GPM satellites/g, 'setilaiti za NASA GPM'],
    [/(\d+) mm in (\d+) h \(your amount\)/g, 'mm $1 kwa saa $2 (kiasi chako)'], [/Forecast from /g, 'Utabiri kuanzia '],
    [/real rain of (\w+) (\d{4}) \((\d+) rainy days, (\d+) mm recorded\)/g, (a, mo, y, d, mm) => `mvua halisi ya ${({ January: 'Januari', February: 'Februari', March: 'Machi', April: 'Aprili', May: 'Mei', June: 'Juni', July: 'Julai', August: 'Agosti', September: 'Septemba', October: 'Oktoba', November: 'Novemba', December: 'Desemba' })[mo] || mo} ${y} (siku ${d} za mvua, mm ${mm} zimerekodiwa)`],
    [/\b(\d+(?:\.\d+)?) m\b(?!²|³)/g, 'mita $1'],
  ];
  const phr = (s) => { let o = s; for (const [re, to] of PHR) o = o.replace(re, to); return o; };
  function tr(text) { const r = trCore(text); return r; }
  function trCore(text) {
    const t = text.replace(/\s+/g, ' ').trim(); if (!t || !/[A-Za-z]{2}/.test(t)) return null;
    let w = null, base = t; const dm = t.match(DIRR); if (dm) { w = dm[1]; base = t.replace(DIRR, 'your {w}'); }
    const months = base.match(MONR) || []; const nums = base.replace(MONR, '').match(NUM) || [];
    const key = base.replace(MONR, '{m}').replace(NUM, '{n}'); const v = D[key];
    if (v == null) {
      const p = phr(text); if (p !== text) return tr2(p) || p;
      if (window.__swMiss && key.length < 400) window.__swMiss.add(key); return null;
    }
    let ni = 0, mi = 0;
    const out = v.replace(/\{(a?)(\d?)(n?)\}|\{m\}|\{w\}/g, (all, abs, idx) => {
      if (all === '{m}') { const m = months[mi++]; return m ? (MON[m] || m) : ''; }
      if (all === '{w}') return DIRS[w] || w || '';
      const raw = idx ? nums[+idx - 1] : nums[ni++]; if (raw == null) return '';
      return abs ? raw.replace(/^-/, '') : raw;
    });
    const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0]; return lead + out + trail;
  }

  function tr2(text) { const save = window.__swMiss; window.__swMiss = null; const r = trCore(text); window.__swMiss = save; return r; }
  const ORIG = new Map(), ATTR = ['placeholder', 'aria-label', 'title'], SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE)$/;
  let on = false, busy = false;
  function doText(n) {
    const p = n.parentNode; if (!p || SKIP.test(p.nodeName) || p.closest?.('[data-notr], #admModal')) return;
    const cur = n.nodeValue, rec = ORIG.get(n);
    if (rec && rec.sw === cur) return; // already ours
    const sw = tr(cur); if (sw == null || sw === cur) { if (rec) ORIG.delete(n); return; }
    ORIG.set(n, { en: cur, sw }); n.nodeValue = sw;
  }
  function doEl(el) {
    if (el.closest?.('[data-notr], #admModal')) return;
    for (const a of ATTR) if (el.hasAttribute(a)) {
      const v = el.getAttribute(a), key = 'data-en-' + a; if (el.getAttribute('data-sw-' + a) === v) continue;
      const sw = tr(v); if (sw && sw !== v) { el.setAttribute(key, v); el.setAttribute('data-sw-' + a, sw); el.setAttribute(a, sw); }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP.test(root.nodeName)) return;
    doEl(root); const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = it.nextNode())) n.nodeType === 3 ? doText(n) : doEl(n);
  }
  const mo = new MutationObserver((ms) => {
    if (!on || busy) return; busy = true;
    try { for (const m of ms) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doEl(m.target); else m.addedNodes.forEach(walk); } }
    finally { busy = false; }
  });
  function setSw(v) {
    on = v; document.documentElement.lang = v ? 'sw' : 'en';
    if (v) { busy = true; walk(document.body); busy = false; mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR }); }
    else {
      mo.disconnect();
      for (const [n, r] of ORIG) if (n.nodeValue === r.sw) n.nodeValue = r.en; ORIG.clear();
      document.querySelectorAll('[data-en-placeholder],[data-en-aria-label],[data-en-title]').forEach((el) => { for (const a of ATTR) { const k = 'data-en-' + a; if (el.hasAttribute(k)) { el.setAttribute(a, el.getAttribute(k)); el.removeAttribute(k); el.removeAttribute('data-sw-' + a); } } });
    }
    if (ORIG.size > 8000) for (const n of ORIG.keys()) if (!n.isConnected) ORIG.delete(n);
  }
  const t = (s) => (on ? tr(String(s)) || String(s) : String(s));
  const _alert = window.alert.bind(window), _confirm = window.confirm.bind(window);
  window.alert = (m) => _alert(t(m)); window.confirm = (m) => _confirm(t(m));
  window.FCSW = { setSw, tr, t, get on() { return on; } };
})();
