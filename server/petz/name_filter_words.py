"""Rules of the name check for pets shared through rehoming (server/petz/name_filter.py reads a name by them, and so
does the browser, web/petz/browser-rehoming-name-filter.js, which is given them by the server).

RULES: maxLength (the longest pet name), cp1252 (the characters of bytes 0x80-0x9f in Windows-1252, the pet
file's text encoding), letters (accented letters and their base letters), symbols (look-alike digits and
symbols and the letter or two letters each can stand for), and three word lists of lowercase letters:
anywhere (blocked wherever they appear inside a word), word (blocked as a whole word) and allowed (innocent
words that contain a blocked one, or are one when written as two or three words).

The lists are offensive by nature: never show them to a player and never log them.

Sources. The lists were compiled for this project. Of the 192 blocked words, 148 are entries of the word maps
of cuss 2.2.0 (https://www.npmjs.com/package/cuss/v/2.2.0, English 133, Spanish 5, French 4, Italian 3,
Portuguese 1; tarball SHA-256 66b19c6086d3fb3eac3769daf97dd695290ecc24b0fddbc30688418c629b776f) or of the
English preset of obscenity 0.4.6 (https://www.npmjs.com/package/obscenity/v/0.4.6, itself taken from cuss;
tarball SHA-256 7b00239506036326205e6e42580b438b3458492a1845d8f15e53c263532b368b); the other 44 (spellings
such as "fvck", phrases, four German words and one Polish word) and the allowed list were added here. Which
words are blocked anywhere and which only as whole words, and the allowed words, follow the idea of that
preset (patterns with word boundaries and whitelisted terms). No code of either package is used. Both are
under the MIT licence; their notices (the second with its typographic quotes and copyright sign in ASCII):

cuss:

(The MIT License)

Copyright (c) 2016 Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

obscenity:

The MIT License (MIT)

Copyright (c) 2025 Joseph Liu.

Permission is hereby granted, free of charge, to any person
obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use,
copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following
conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.
"""
RULES = {
    'maxLength': 64,
    'cp1252': "\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178",
    'letters': {"\u00aa": "a", "\u00b5": "u", "\u00ba": "o", "\u00c0": "a", "\u00c1": "a", "\u00c2": "a", "\u00c3": "a", "\u00c4": "a", "\u00c5": "a", "\u00c6": "ae", "\u00c7": "c", "\u00c8": "e", "\u00c9": "e", "\u00ca": "e", "\u00cb": "e", "\u00cc": "i", "\u00cd": "i", "\u00ce": "i", "\u00cf": "i", "\u00d0": "d", "\u00d1": "n", "\u00d2": "o", "\u00d3": "o", "\u00d4": "o", "\u00d5": "o", "\u00d6": "o", "\u00d8": "o", "\u00d9": "u", "\u00da": "u", "\u00db": "u", "\u00dc": "u", "\u00dd": "y", "\u00de": "th", "\u00df": "ss", "\u00e0": "a", "\u00e1": "a", "\u00e2": "a", "\u00e3": "a", "\u00e4": "a", "\u00e5": "a", "\u00e6": "ae", "\u00e7": "c", "\u00e8": "e", "\u00e9": "e", "\u00ea": "e", "\u00eb": "e", "\u00ec": "i", "\u00ed": "i", "\u00ee": "i", "\u00ef": "i", "\u00f0": "d", "\u00f1": "n", "\u00f2": "o", "\u00f3": "o", "\u00f4": "o", "\u00f5": "o", "\u00f6": "o", "\u00f8": "o", "\u00f9": "u", "\u00fa": "u", "\u00fb": "u", "\u00fc": "u", "\u00fd": "y", "\u00fe": "th", "\u00ff": "y", "\u0152": "oe", "\u0153": "oe", "\u0160": "s", "\u0161": "s", "\u0178": "y", "\u017d": "z", "\u017e": "z", "\u0192": "f"},
    'symbols': {"0": "o", "1": "il", "2": "z", "3": "e", "4": "a", "5": "s", "6": "g", "7": "t", "8": "b", "9": "g", "@": "a", "$": "s", "!": "il", "\u00a1": "il", "+": "t", "\u20ac": "e", "\u00a3": "l", "\u00a2": "c", "\u00a5": "y", "\u00a7": "s", "\u00d7": "x", "\u00b9": "il", "\u00b2": "z", "\u00b3": "e"},
    'anywhere': ["fuck", "fvck", "fuxk", "phuck", "shit", "bitch", "biatch", "bytch", "cunt", "nigger", "nigga", "faggot", "asshole", "arsehole", "whore", "slut", "bastard", "dildo", "penis", "vagina", "clitoris", "blowjob", "handjob", "rimjob", "jizz", "cocksuck", "dickhead", "cumshot", "porn", "masturbat", "orgasm", "gangbang", "hentai", "bollock", "wetback", "towelhead", "golliwog", "jigaboo", "hitler", "pedophil", "paedophil", "molest", "shemale", "poontang", "bukkake", "smegma", "mongoloid", "wanker"],
    'word': ["ass", "arse", "asshat", "asswipe", "assface", "asslick", "asslicker", "assclown", "assmunch", "cock", "cockhead", "cockface", "kock", "dick", "dickface", "dickwad", "dickweed", "bigdick", "mydick", "suckmydick", "suckmycock", "pussy", "pussies", "pussie", "pusy", "pussi", "cum", "cumming", "tit", "titty", "titties", "tittie", "boobs", "boobies", "anal", "anus", "sex", "sexy", "clit", "orgy", "orgies", "milf", "skank", "skanky", "rape", "raped", "raper", "rapist", "pedo", "paedo", "semen", "queef", "boner", "bellend", "knobhead", "minge", "twat", "prick", "wank", "wanking", "tosser", "douche", "douchebag", "jackoff", "jerkoff", "schlong", "incest", "piss", "pissed", "pisser", "pissing", "pisshead", "pissoff", "nig", "niglet", "nignog", "raghead", "spic", "spick", "beaner", "chink", "chinky", "gook", "kike", "kyke", "yid", "heeb", "paki", "wop", "dago", "wog", "abo", "abbo", "tranny", "trannie", "fag", "fagot", "faggy", "dyke", "homo", "lesbo", "retard", "retarded", "spaz", "spastic", "nazi", "kkk", "wtf", "stfu", "gtfo", "fuk", "fuq", "fck", "fcuk", "fuc", "fuker", "fukker", "fukin", "fuking", "fukking", "phuk", "phuq", "shyt", "sht", "btch", "kunt", "puta", "puto", "putain", "merde", "mierda", "pendejo", "cabron", "scheisse", "arschloch", "fotze", "hurensohn", "cazzo", "stronzo", "vaffanculo", "salope", "connard", "caralho", "kurwa"],
    'allowed': ["shitake", "shiitake", "shiite", "shitzu", "cushitic", "cushite", "lifshitz", "oshita", "takeshita", "sakashita", "peniston", "pennisi", "slutsky", "slutzky", "sporn", "homoerectus", "scunthorpe", "snigger", "sniggered", "sniggering", "penistone", "yamashita", "kinoshita", "matsushita", "morishita", "miyashita", "ishita", "nishita", "akshita", "harshita", "ashita", "yoshitaka", "yoshito", "yoshitomo", "yoshitsune", "pussycat", "pussywillow", "pussyfoot", "mobydick", "dickvandyke", "dicktracy", "dickwhittington", "dickturpin", "spotteddick", "vandyke", "homosapiens", "homosapien", "cockapoo", "cockadoodledoo", "cockadoodle", "cockrobin", "peacock", "woodcock", "shuttlecock", "gamecock", "weathercock", "doowop", "spicandspan", "bluetit", "greattit", "tomtit", "titfortat", "cumlaude", "magnacumlaude", "summacumlaude"],
}
