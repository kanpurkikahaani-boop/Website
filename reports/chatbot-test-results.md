# Chatbot test results

| Check | Result |
| --- | --- |
| 100 visitor questions | **100/100** (100.0%) |
| Unseen paraphrases + typos (Hinglish, Hindi script) | **311/312** (99.7%) |
| Training phrases (intents × cities) | 1101/1102 (99.9%) |
| Off-topic → polite fallback | **15/15** |
| Missing city → asks with city chips | 4/4 |
| Chips lead to an answer | 226/226 |
| Translations (en/hi/bho/ur, right script) | all present |
| Links/anchors exist on the site | not run (use --links) |

## Paraphrases that missed

- Q30 "kya taj mahal shukravar ko khula hai" → agra-taj-timings /cities/agra#taj-mahal (want agra-taj-friday)

## Training phrases that missed

- itinerary:kanpur: "Kanpur 2 day trip" → weekend-trip

