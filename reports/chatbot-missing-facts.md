# Facts the chatbot needs that the site doesn't have yet

The bot says honestly that it doesn't know these and links the closest page. Add them to the site, then update the intent's answer in `src/data/chatbot-knowledge.json` and remove its `missing` note.

| Question (intent) | Missing fact | Bot currently links to |
| --- | --- | --- |
| is it safe for solo female travellers (`solo-safety`) | A travel safety / solo & women travellers tips page | `/contact#feedback` |
| allen forest zoo timings (`kanpur-zoo`) | Allen Forest Zoo opening hours and ticket price | `/tourism#allen-forest-zoo` |
| ambedkar park evening visit (`lucknow-ambedkar-park`) | Ambedkar Memorial Park opening hours and entry fee | `/cities/lucknow#ambedkar-memorial-park` |
| lucknow metro to charbagh station (`lucknow-metro`) | A Lucknow Metro guide (lines, stations incl. Charbagh, fares) | `/cities/lucknow#getting-title` |
| taj mahal ticket price (`agra-taj-tickets`) | Taj Mahal ticket prices (Indian / foreign / children) | `/cities/agra#taj-mahal` |
| taj mahal timings (`agra-taj-timings`) | Taj Mahal opening / closing times | `/cities/agra#taj-mahal` |
| best time to see taj mahal sunrise (`agra-taj-sunrise`) | Taj Mahal sunrise gate-opening time | `/cities/agra#taj-mahal` |
| agra petha shops (`agra-petha`) | Named petha shops in Agra (Panchhi Petha etc.) | `/cities/agra#agra-petha` |
| agra heritage walk (`agra-heritage-walk`) | An Agra heritage walk route | `/cities/agra#places-title` |
| ganga aarti timing at dashashwamedh ghat (`varanasi-aarti`) | Exact Ganga Aarti start times by season | `/cities/varanasi#dashashwamedh-ghat` |
| kashi vishwanath darshan process (`varanasi-kashi-vishwanath`) | Kashi Vishwanath darshan process (queues, sugam darshan booking, timings) | `/cities/varanasi#kashi-vishwanath` |
| boat ride in varanasi cost (`varanasi-boat`) | Varanasi boat ride prices (shared / private, sunrise) | `/cities/varanasi#ghats-boat-ride` |
| can tourists go to manikarnika ghat (`varanasi-manikarnika`) | Manikarnika Ghat visitor etiquette (photography, entry) | `/cities/varanasi#ghats-boat-ride` |
| dev deepawali kab hai (`varanasi-dev-deepawali`) | This year's Dev Deepawali date | `/celebrations#dev-deepawali` |
| famous lassi shop in varanasi (`varanasi-lassi`) | Named lassi shops in Varanasi (e.g. Blue Lassi) | `/cities/varanasi#food-title` |
| when is the next magh mela (`prayagraj-magh-mela`) | Next Magh Mela dates (snan days) | `/updates` |
| anand bhawan visit (`prayagraj-anand-bhawan`) | Anand Bhawan opening hours and ticket price | `/cities/prayagraj#anand-bhawan` |
| kumbh mela information (`prayagraj-kumbh`) | A Kumbh Mela guide with next dates | `/cities/prayagraj#about-title` |
| is allahabad fort open for public (`prayagraj-fort`) | Allahabad Fort public access rules and timings | `/cities/prayagraj#allahabad-fort` |
| boat ride to sangam (`prayagraj-sangam-boat`) | Sangam boat fares | `/cities/prayagraj#triveni-sangam` |
| ram mandir darshan timings (`ayodhya-ram-mandir-timings`) | Ram Mandir darshan and aarti timings | `/cities/ayodhya#ram-janmabhoomi-mandir` |
| how to reach ayodhya from lucknow (`ayodhya-from-lucknow`) | Lucknow → Ayodhya travel times (road/train) | `/cities/ayodhya#getting-title` |
| saryu aarti (`ayodhya-saryu-aarti`) | Saryu Aarti start times | `/cities/ayodhya#saryu-aarti` |
| deepotsav ayodhya dates (`ayodhya-deepotsav`) | This year's Deepotsav dates | `/updates` |
| places to stay near ram mandir (`ayodhya-stay-ram-mandir`) | Distance of each stay from Ram Mandir | `/discover-stay/accommodation?city=ayodhya` |
| is there a dress code for ram mandir (`ayodhya-dress-code`) | Ram Mandir dress code and what you can carry | `/cities/ayodhya#ram-janmabhoomi-mandir` |
| where to eat tunday kababi (`lucknow-tunday`) | Tunday Kababi (and other named Lucknow eateries) | `/cities/lucknow#food-title` |
| veg food in lucknow (`lucknow-veg`) | Vegetarian restaurants in Lucknow | `/cities/lucknow#food-title` |
| banarasi paan kahan milega (`varanasi-paan`) | Named paan shops in Varanasi | `/cities/varanasi#food-title` |
| stay near kanpur central station (`stay-kanpur-central`) | Distance of each stay from Kanpur Central station | `/discover-stay/accommodation?city=kanpur` |
| ghat facing hotel in banaras (`stay-ghat-varanasi`) | Which stays have a Ganga / ghat view | `/discover-stay/accommodation?city=varanasi` |
| agra to varanasi train (`agra-to-varanasi-train`) | Travel between the nearby cities (e.g. Agra → Varanasi), not only from Kanpur | `/cities/varanasi#getting-title` |
| how do i get around varanasi (`varanasi-getting-around`) | A 'getting around' section for each city (autos, e-rickshaws, local transport) | `/cities/varanasi#getting-title` |

## Pages / sections to create

The questions below link to the closest page that exists today. A dedicated page or section would let the bot link straight to the answer:

- **Travel tips / safety page (solo & women travellers)** — Q7 links to the Contact form for now
- **Itinerary blog posts (5-day multi-city, Lucknow / Varanasi / Ayodhya in a day)** — Q3, Q25, Q46, Q64 use /nearby#circuits-title and each city's #itinerary section
- **'Getting around' section on each city page (autos, e-rickshaws, Lucknow Metro incl. Charbagh)** — Q28, Q89 link to #getting-title, which only covers getting there from Kanpur
- **Kanpur 'Getting there' section that also covers arriving from Lucknow** — Q86 links to /cities/lucknow#getting-title (Kanpur ↔ Lucknow facts live there); Q85 uses the home page #reach-title
- **Travel between the nearby cities (e.g. Agra → Varanasi, Lucknow → Ayodhya)** — Q58, Q88: the site only lists journeys from Kanpur
- **An events/festivals section on each city page (Magh Mela, Kumbh, Deepotsav, Dev Deepawali with dates)** — Q47, Q50, Q53, Q61 link to /celebrations or Daily Updates
- **Agra heritage walk** — Q38 links to /cities/agra#places-title
- **Named eateries and shops (Tunday Kababi, petha, lassi and paan shops)** — Q35, Q48, Q68, Q70 link to the city's food section
