// Windows-1252, the ANSI code page of the English Windows the original runs on, for text that crosses between
// the game's bytes and the browser's characters.
// nativeAnsiText: the characters of bytes, as MultiByteToWideChar(1252) gives them (the five unassigned bytes are
// the C1 controls of their value).
// nativeAnsiByte: the byte an ANSI program receives for a typed or pasted UTF-16 code unit, as
// WideCharToMultiByte(1252, 0) gives it: the character's own byte, else Windows' best-fit character (c for U+010D,
// A for a full-width A), else '?' (0x3f; each half of a surrogate pair is one '?'). One difference: the C1 controls
// U+0080-U+009F, which nobody types, keep their value, so the port's strings that hold bytes as characters pass.
// The best-fit pairs were read from Windows; tests/petz/test_native_ansi_text.py compares every code unit with it.
const HIGH='\u20ac\x81\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\x8d\u017d\x8f\x90\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\x9d\u017e\u0178';
const BEST_FIT=
 '\u0100A\u0101a\u0102A\u0103a\u0104A\u0105a\u0106C\u0107c\u0108C\u0109c\u010aC\u010bc'+
 '\u010cC\u010dc\u010eD\u010fd\u0110\xd0\u0111d\u0112E\u0113e\u0114E\u0115e\u0116E\u0117e'+
 '\u0118E\u0119e\u011aE\u011be\u011cG\u011dg\u011eG\u011fg\u0120G\u0121g\u0122G\u0123g'+
 '\u0124H\u0125h\u0126H\u0127h\u0128I\u0129i\u012aI\u012bi\u012cI\u012di\u012eI\u012fi'+
 '\u0130I\u0131i\u0134J\u0135j\u0136K\u0137k\u0139L\u013al\u013bL\u013cl\u013dL\u013el'+
 '\u0141L\u0142l\u0143N\u0144n\u0145N\u0146n\u0147N\u0148n\u014cO\u014do\u014eO\u014fo'+
 '\u0150O\u0151o\u0154R\u0155r\u0156R\u0157r\u0158R\u0159r\u015aS\u015bs\u015cS\u015ds'+
 '\u015eS\u015fs\u0162T\u0163t\u0164T\u0165t\u0166T\u0167t\u0168U\u0169u\u016aU\u016bu'+
 '\u016cU\u016du\u016eU\u016fu\u0170U\u0171u\u0172U\u0173u\u0174W\u0175w\u0176Y\u0177y'+
 '\u0179Z\u017az\u017bZ\u017cz\u0180b\u0189\xd0\u0191\u0192\u0197I\u019al\u019fO\u01a0O\u01a1o'+
 '\u01abt\u01aeT\u01afU\u01b0u\u01b6z\u01c0|\u01c3!\u01cdA\u01cea\u01cfI\u01d0i\u01d1O'+
 '\u01d2o\u01d3U\u01d4u\u01d5U\u01d6u\u01d7U\u01d8u\u01d9U\u01dau\u01dbU\u01dcu\u01deA'+
 '\u01dfa\u01e4G\u01e5g\u01e6G\u01e7g\u01e8K\u01e9k\u01eaO\u01ebo\u01ecO\u01edo\u01f0j'+
 '\u0261g\u02b9\'\u02ba"\u02bc\'\u02c4^\u02c8\'\u02c9\xaf\u02ca\xb4\u02cb`\u02cd_\u02da\xb0\u0300`'+
 '\u0301\xb4\u0302^\u0303~\u0304\xaf\u0305\xaf\u0308\xa8\u030a\xb0\u030e"\u0327\xb8\u0331_\u0332_\u037e;'+
 '\u0393G\u0398T\u03a3S\u03a6F\u03a9O\u03b1a\u03b2\xdf\u03b4d\u03b5e\u03bc\xb5\u03c0p\u03c3s'+
 '\u03c4t\u03c6f\u04bbh\u0589:\u066a%\u2000 \u2001 \u2002 \u2003 \u2004 \u2005 \u2006 '+
 '\u2007\xa0\u2008 \u2009 \u200a \u2010-\u2011-\u2012-\u2015-\u2017=\u201b\'\u201f"\u2024\xb7'+
 '\u202f\xa0\u2032\'\u2033"\u2035`\u2036"\u2044/\u2070\xb0\u20744\u20755\u20766\u20777\u20788'+
 '\u207fn\u20800\u20811\u20822\u20833\u20844\u20855\u20866\u20877\u20888\u20899\u20a1\xa2'+
 '\u20a4\xa3\u20a7P\u2102C\u2107E\u210ag\u210bH\u210cH\u210dH\u210eh\u2110I\u2111I\u2112L'+
 '\u2113l\u2115N\u2118P\u2119P\u211aQ\u211bR\u211cR\u211dR\u2124Z\u2128Z\u212aK\u212b\xc5'+
 '\u212cB\u212dC\u212ee\u212fe\u2130E\u2131F\u2133M\u2134o\u2205\xd8\u2212-\u2213\xb1\u2215/'+
 '\u2216\\\u2217*\u2218\xb0\u2219\xb7\u221av\u221e8\u2223|\u2229n\u2236:\u223c~\u2248\u02dc\u2261='+
 '\u2264=\u2265=\u226a\xab\u226b\xbb\u22c5\xb7\u2302\xa6\u2303^\u2310\xac\u2320(\u2321)\u2329<\u232a>'+
 '\u2500-\u2502\xa6\u250c+\u2510+\u2514+\u2518+\u251c+\u2524\xa6\u252c-\u2534-\u253c+\u2550-'+
 '\u2551\xa6\u2552+\u2553+\u2554+\u2555+\u2556+\u2557+\u2558+\u2559+\u255a+\u255b+\u255c+'+
 '\u255d+\u255e\xa6\u255f\xa6\u2560\xa6\u2561\xa6\u2562\xa6\u2563\xa6\u2564-\u2565-\u2566-\u2567-\u2568-'+
 '\u2569-\u256a+\u256b+\u256c+\u2580\xaf\u2584_\u2588\xa6\u258c\xa6\u2590\xa6\u2591\xa6\u2592\xa6\u2593\xa6'+
 '\u25a0\xa6\u263c\xa4\u2758|\u3000 \u3008<\u3009>\u300a\xab\u300b\xbb\u301a[\u301b]\u30fb\xb7\uff01!'+
 '\uff02"\uff03#\uff04$\uff05%\uff06&\uff07\'\uff08(\uff09)\uff0a*\uff0b+\uff0c,\uff0d-'+
 '\uff0e.\uff0f/\uff100\uff111\uff122\uff133\uff144\uff155\uff166\uff177\uff188\uff199'+
 '\uff1a:\uff1b;\uff1c<\uff1d=\uff1e>\uff20@\uff21A\uff22B\uff23C\uff24D\uff25E\uff26F'+
 '\uff27G\uff28H\uff29I\uff2aJ\uff2bK\uff2cL\uff2dM\uff2eN\uff2fO\uff30P\uff31Q\uff32R'+
 '\uff33S\uff34T\uff35U\uff36V\uff37W\uff38X\uff39Y\uff3aZ\uff3b[\uff3c\\\uff3d]\uff3e^'+
 '\uff3f_\uff40`\uff41a\uff42b\uff43c\uff44d\uff45e\uff46f\uff47g\uff48h\uff49i\uff4aj'+
 '\uff4bk\uff4cl\uff4dm\uff4en\uff4fo\uff50p\uff51q\uff52r\uff53s\uff54t\uff55u\uff56v'+
 '\uff57w\uff58x\uff59y\uff5az\uff5b{\uff5c|\uff5d}\uff5e~';
export const NATIVE_ANSI_CHARACTERS=Object.freeze(Array.from({length:256},(_,n)=>n>=0x80&&n<0xa0?HIGH[n-0x80]:String.fromCharCode(n)));
const BYTES=new Map(NATIVE_ANSI_CHARACTERS.map((c,n)=>[c.charCodeAt(0),n]));
for(let i=0;i<BEST_FIT.length;i+=2)BYTES.set(BEST_FIT.charCodeAt(i),BYTES.get(BEST_FIT.charCodeAt(i+1)));
for(let n=0x80;n<0xa0;n++)BYTES.set(n,n);
export function nativeAnsiByte(unit){return BYTES.get(unit)??0x3f;}
export function nativeAnsiText(bytes){let text='';for(let i=0;i<bytes.length;i++)text+=NATIVE_ANSI_CHARACTERS[bytes[i]];return text;}
// A string that holds bytes as the characters 0-255 (String.fromCharCode of ANSI bytes), as text to show.
export function nativeAnsiDisplay(text){return text.replace(/[\x80-\x9f]/g,c=>HIGH[c.charCodeAt(0)-0x80]);}
