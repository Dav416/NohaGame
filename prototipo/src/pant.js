// How a real dog pants. Measured from the recording "Dog Panting" by onehugeeye (freesound.org/s/511319, public domain, CC0).
// This is not audio: it says how loud each of 14 bands is every 10 ms, in steps of 2 dB from '0', and noise fills it in.
const SLICE = 0.01, BANDS = 14, LOW = 120, HIGH = 10000;
const TABLE =
  '?@D>@BCBB@A?=<=@A=@EEEFDFA?=B?D>?EEEIFIDB?CBC<DIIFIFIEB@E@DDBIHFIFHCA>HFCB>GEDHBFA>=AAE>BEDBCAB?=<A?BA@B?AA>@=><?A?AA@@=@?>>=;?A?=?AB?C@@>=;' +
  'CDCFEHFEDDEB?<BFEEEHIHIFHFB>?GHFHJJGLHJHC@AAEHGLJHKILIE@DDFDGKKILJKGD@ECGFHJJHIFHEC?DGICEJIEHEFB@>BCC@CFCBEBB?=<?BA?>AD@B@A><;AEC<ACDBCBB=<;' +
  'BCFCAFCFHFJC@?BAFFBJLILHKFC@F;CEEJLHKJLFC@EBFBHLKJJHKGDAFHFAEKJIKFIEB@A@CCCJGEJEGDA>F;GEDIGEFCE@?<ADEBAFDDD@C><<@CB=@BB@B>@><<BCBA?@@?A=@=<<' +
  'DECB?CCBC?B==<@BCDCEGEFEE@?=A<CDFHHIHFIC@>EDCCFLJHIFIFA>EFFDHMIGIGHFC?GFGIGKHFGDEBA=BBCCFIFCFBC?><FBACBDAAB?@==<FD>@@BA@@>@==<@AC9>DFDBDD?=<' +
  '@9ECCIIGIGHCB?ADEBGKJHIGJFEAIFEDBKKHJJKED@JHG@CKGHIHJDC@CCCCBKJEHFHA@>CAE@DGEEDBC>>=>ACB=CBAB@?==<B?BB=AA?A>?<<<B@?:?A@>@>>=<<D@C>AB@@B?A<=<' +
  'ECACDHDDECD@>;?ABB@FDFHFGCB=A<D@AHHFGFHBB>DFHDDKHGFEFD@<?=DEAHGEEBD@?=C=EA@ECAA?@=><DCAAAA@@@=?<>=@A?AAFA@A@@><<CBCCAGCDFEFA@<CFEBDIGHIGICC>' +
  'DFHDDKJGJGJED@HFEFDIJHIGJEDAIGCDEJHGHGJCB@IFACEIFEFGHBA>FCADFHEEECF@?<C@CA@DACAAB>=<DDBA>BA?B@?=<<BA@=?AA>?<?<<<CDA<=??@?==<==>?@<@CAAC@C>==' +
  'CEFCDGDCDBFAA=A>CDDJHEEFJDC?CDCCELGIJIJDE>EDCEFLIIJGKED?GEDGFIHFGEIDA?@ADCGGHFGEGB@=BBE?EIFBCCC?>=DAA=BDB@B?@<>=BA>A>?A?@?@==<@CE>@BCCDAC>=<' +
  'BACCCHHGIEFB?=ECCBEIIGGFIDC?BFICBIIGJGIDD?DBGFDJIFIFGDB?<CHECJHGGDFA>>DEFBCFCBCBB?>=B@AB>EC@A>@==<BBC@@CA????<<<=@AB????A=?==<==BC@A@?@=>><?' +
  'AABBADA?BAC?>=@AEGCHDDCEFB@>>BEGFIGGFFIFC>D;DDKLJGHHJED@FFGJKKHEGGJED@FGEGJIFEFFGDC?DEGEGCDBCBCB@=ADFEEB@???B?=<DDCAB@B>??A>>=<CGAAFCGFDGAA>' +
  'BCB@GIHEGHLEE@<EDDDIIGGILFGA?BFDEKKGFHJFGAFEIEEJHFFGIDD@CA@CDHDDGGGCC?CDD@@HD@DCEAA?ABABDFCACAB?>=B@B@@B@>>??>>>@@?;BA?>?@????A<ACABA?@?AA@?' +
  '??DABCC@@ABA??CCFE@DEACCDB@?FCJIFIEDEEGCB?EHIKIKHFGGHGD@?AGJJKIEFGIIEA@HLKKKJFHHIGEABFILGJIEFFFGD@CEGHFFGACCDB@>DFGDDDD?B@@@>=BFGCAA@>@?@>>>' +
  'CCFCBDCCCBC@?=D>@BCGIDEHMFC?CCFCDKJFHINHE@HGGBFLHEFFKGC@FEF@=IHEEGJBC?>BB@AGDABFE@?=ECB?@FC@@AD@==BBFB?DD?@?B?><A?C@<BA>>>?====AB8=?>>?>?==>' +
  'B=@>>A@??>??=>DBCDAIDABBBA??<CCCEGGCDDFEA?ADFHGGGDEEFDB@C?DDFIFDDDHEB?ECIECFEBBCDC?>EFFGCFB?@@DB>=9BDBAAAA>>??==B>CCA@A==>?>>=B@D?=CA@A?@>>=' +
  'B7B?=GFCDFFB@?DCBCDHHDFGIEC@BBFACLJEGGJEC@@EECDLKFHGJFDA?ED<CKHDGGJEB?:ACBAIGCEEGB@?EDDAAHDCAAD@>=A@?@BDE>@@B>==CCDA@A@=@=A><=CAA>?AA=>>?>==' +
  'CBC==@>>=>>>==<A@?;A?>@???>=EFFFCHE@BCBA?>E>EEDIEBBDDBA@BCC@CIGCCDEB@??BCGDGHBCBDB@?E@GFDHDABACB??DHICCEC>B???=>B@EBB?A>???>==??B@@?@>>>>===' +
  'DCDB@?A>@>>==<=?@>@DFBCC@>===AAB=IEDGDD@@?GEDBAKEDEHHC@>C?DCAGJEFFHDA@FDECDEHFFEGC@?ECC>@FHDCDGA@>CDB?AGECACC>>>DBA@>CC@@@A>==DCCA?AC>?>@>=<' +
  'GCE?>BB>?>=?=>FDB?=@A?>??>==ECCDBCC@ABBA>>EFFHEGFDBCCB>>GFEGFHFDFEDB@>FGHFDHFEEGEDA@FHKJGFGDFDGEA@@EJKIHGDCDDC@@GGEFACF@CCCB?>BEHDEDD@B@@??>' +
  '=DEC>@@AA>?>>=E>BD@@@@?>?==<@@ABCEE?@A@>=>DCAABHFCEDE@>?FDBACJJEFGHCA@EB?@DHHDEEIAB?DFEC@GECCCE@??B>BB?EGBBBC??=<ADCACB@@@@=>>?A@AA@C@>>?>>=' +
  'EBB@?@A?=>==<=GCFA@A?C=??>=<EBIGGDBBDBA@>=BIIFFGFBDDCB@=DFIICDHCFFEAA=GHKIILEDDFECA=F9HHHJDEDDCB?=FFIEFGBBAAB@??ABEDDDCA@??>?>DDDACBB?@@>?>?';
const LENGTH = (TABLE.length / BANDS) * SLICE;

/** Seconds at which one breath ends and the next begins. Out and in take turns. */
export const cuts = [0, 8, 18, 29, 38, 47, 56, 67, 77, 88, 97, 108, 119, 128, 138, 149, 160, 170, 181, 189, 200].map((slice) => slice * SLICE);
/** Breaths a second, out and in counted together. */
export const PANTS = (cuts.length - 1) / 2 / LENGTH;

/** The panting as a wave that can go round and round, from -1 to 1. */
export function pantWave(rate, random = Math.random) {
  const n = Math.round(LENGTH * rate), wave = new Float32Array(n), noise = Float32Array.from({ length: n }, () => random() * 2 - 1), band = new Float32Array(n);
  const slices = TABLE.length / BANDS, wide = (HIGH / LOW) ** (1 / BANDS), warm = Math.min(n, Math.round(rate * 0.1));
  for (let b = 0; b < BANDS; b++) {
    const middle = LOW * wide ** (b + 0.5), w = (2 * Math.PI * middle) / rate; if (middle > rate * 0.45) break;
    const alpha = Math.sin(w) / (2 * (1 / (wide ** 0.5 - wide ** -0.5))), g = alpha / (1 + alpha), c1 = (-2 * Math.cos(w)) / (1 + alpha), c2 = (1 - alpha) / (1 + alpha);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, sum = 0;
    // Two band filters in a row. They start before the beginning, so the end joins it
    for (let i = -warm; i < n; i++) { const x = noise[(i + n) % n], y = g * (x - x2) - c1 * y1 - c2 * y2, z = g * (y - y2) - c1 * z1 - c2 * z2; x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z; if (i >= 0) { band[i] = z; sum += z * z; } }
    const even = 1 / Math.sqrt(sum / n), level = Array.from({ length: slices }, (_, s) => 10 ** ((TABLE.charCodeAt(s * BANDS + b) - 78) / 10));
    for (let i = 0; i < n; i++) { const at = (i / n) * slices, s = Math.floor(at), k = at - s; wave[i] += band[i] * even * (level[s] * (1 - k) + level[(s + 1) % slices] * k); }
  }
  let top = 0; for (const v of wave) top = Math.max(top, Math.abs(v));
  return wave.map((v) => v / top);
}
