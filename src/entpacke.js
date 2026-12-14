// Kleiner gzip-Entpacker (Rückfall für Browser ohne DecompressionStream, z. B. iOS/Safari < 16.4). Eigener Code nach dem
// Verfahren aus RFC 1951/1952 (Deflate, gzip), keine Fremdbibliothek. Langsamer als der eingebaute Entpacker, reicht aber für Kachel-Daten.
const LAENGE_BASIS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LAENGE_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const ABSTAND_BASIS = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const ABSTAND_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const KL_REIHE = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

// Huffman-Tabelle aus den Code-Längen (kanonisch): zaehl[l] = Anzahl Codes der Länge l, sym = Symbole nach Länge und Wert geordnet
function baueTabelle(laengen, von, n) {
	const zaehl = new Uint16Array(16), sym = new Uint16Array(n), offs = new Uint16Array(16);
	for (let i = 0; i < n; i++) zaehl[laengen[von + i]]++;
	zaehl[0] = 0;
	for (let l = 1; l < 15; l++) offs[l + 1] = offs[l] + zaehl[l];
	for (let i = 0; i < n; i++) if (laengen[von + i]) sym[offs[laengen[von + i]]++] = i;
	return { zaehl, sym };
}

let FEST = null; // feste Huffman-Tabellen (Blocktyp 1)
function festeTabellen() {
	if (FEST) return FEST;
	const l = new Uint8Array(288 + 30);
	for (let i = 0; i < 144; i++) l[i] = 8;
	for (let i = 144; i < 256; i++) l[i] = 9;
	for (let i = 256; i < 280; i++) l[i] = 7;
	for (let i = 280; i < 288; i++) l[i] = 8;
	for (let i = 288; i < 318; i++) l[i] = 5;
	return (FEST = { lit: baueTabelle(l, 0, 288), abst: baueTabelle(l, 288, 30) });
}

// Deflate-Strom ab Byte `start` entpacken in `aus` (Uint8Array, Größe aus dem gzip-Fuß bekannt)
function inflate(b, start, aus) {
	let pos = start, bit = 0, anz = 0, op = 0;
	const lies = n => { // n Bits (niedrigstes zuerst)
		while (anz < n) { if (pos >= b.length) throw new Error('gzip: Ende der Daten'); bit |= b[pos++] << anz; anz += 8; }
		const w = bit & ((1 << n) - 1); bit >>>= n; anz -= n; return w;
	};
	const dekodiere = t => {
		let code = 0, first = 0, index = 0;
		for (let l = 1; l < 16; l++) {
			code |= lies(1);
			const z = t.zaehl[l];
			if (code - z < first) return t.sym[index + (code - first)];
			index += z; first += z; first <<= 1; code <<= 1;
		}
		throw new Error('gzip: ungültiger Code');
	};
	let letzter;
	do {
		letzter = lies(1);
		const typ = lies(2);
		if (typ === 0) { // unkomprimiert
			bit = 0; anz = 0;
			const len = b[pos] | (b[pos + 1] << 8); pos += 4;
			aus.set(b.subarray(pos, pos + len), op); op += len; pos += len;
			continue;
		}
		let lit, abst;
		if (typ === 1) ({ lit, abst } = festeTabellen());
		else if (typ === 2) {
			const nl = lies(5) + 257, nd = lies(5) + 1, nk = lies(4) + 4;
			const kl = new Uint8Array(19);
			for (let i = 0; i < nk; i++) kl[KL_REIHE[i]] = lies(3);
			const klT = baueTabelle(kl, 0, 19), l = new Uint8Array(nl + nd);
			for (let i = 0; i < nl + nd;) {
				const s = dekodiere(klT);
				if (s < 16) l[i++] = s;
				else {
					let wert = 0, wdh;
					if (s === 16) { wert = l[i - 1]; wdh = 3 + lies(2); } else if (s === 17) wdh = 3 + lies(3); else wdh = 11 + lies(7);
					while (wdh--) l[i++] = wert;
				}
			}
			lit = baueTabelle(l, 0, nl); abst = baueTabelle(l, nl, nd);
		} else throw new Error('gzip: ungültiger Block');
		for (;;) {
			const s = dekodiere(lit);
			if (s < 256) aus[op++] = s;
			else if (s === 256) break;
			else {
				const i = s - 257, len = LAENGE_BASIS[i] + lies(LAENGE_BITS[i]);
				const d = dekodiere(abst), dist = ABSTAND_BASIS[d] + lies(ABSTAND_BITS[d]);
				for (let k = 0; k < len; k++, op++) aus[op] = aus[op - dist];
			}
		}
	} while (!letzter);
	return op;
}

// gzip-Datei (Uint8Array, Kopf 1f 8b) → entpackte Bytes
export function entpackeGzip(b) {
	if (b[0] !== 0x1f || b[1] !== 0x8b || b[2] !== 8) throw new Error('gzip: kein gzip-Kopf');
	const flg = b[3];
	let p = 10;
	if (flg & 4) p += 2 + (b[p] | (b[p + 1] << 8));
	if (flg & 8) { while (b[p++]); }
	if (flg & 16) { while (b[p++]); }
	if (flg & 2) p += 2;
	const n = b.length, groesse = (b[n - 4] | (b[n - 3] << 8) | (b[n - 2] << 16) | (b[n - 1] << 24)) >>> 0; // ISIZE: Größe vor dem Packen
	const aus = new Uint8Array(groesse);
	inflate(b, p, aus);
	return aus;
}
