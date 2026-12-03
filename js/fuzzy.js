/* ============================================================
   fuzzy.js — Mesin inferensi Fuzzy Mamdani
   Tahapan: Fuzzifikasi → Evaluasi Rule (MIN) → Agregasi (MAX)
            → Defuzzifikasi (Centroid) → Kategori & Ranking
   Bergantung pada knowledge.js (dimuat lebih dulu).
   ============================================================ */

/**
 * TAHAP 1 — FUZZIFIKASI.
 * Mengubah nilai tegas tiap gejala (0–100) menjadi derajat keanggotaan
 * pada himpunan ringan, sedang, dan berat.
 * @param {Object} nilaiGejala contoh: { G01: 80, G02: 0, ... }
 * @returns {Object} contoh: { G01: {ringan:0, sedang:0, berat:1}, ... }
 */
function fuzzifikasi(nilaiGejala) {
  var hasil = {};
  GEJALA.forEach(function (g) {
    var x = Number(nilaiGejala[g.kode]) || 0;
    hasil[g.kode] = {
      ringan: FUNGSI_INPUT.ringan(x),
      sedang: FUNGSI_INPUT.sedang(x),
      berat: FUNGSI_INPUT.berat(x)
    };
  });
  return hasil;
}

/**
 * TAHAP 2 — EVALUASI RULE.
 * Nilai kekuatan rule (alpha) = MIN dari derajat keanggotaan tiap antecedent
 * (operator AND = MIN).
 * @param {Object} rule satu elemen dari RULES
 * @param {Object} derajatGejala keluaran fuzzifikasi()
 * @returns {number} alpha (0..1)
 */
function evaluasiRule(rule, derajatGejala) {
  var alpha = 1;
  rule.jika.forEach(function (kondisi) {
    var kodeGejala = kondisi[0];
    var kategori = kondisi[1];
    alpha = Math.min(alpha, derajatGejala[kodeGejala][kategori]);
  });
  return alpha;
}

/**
 * TAHAP 3 — AGREGASI.
 * Untuk setiap penyakit, nilai agregasi tiap himpunan output (rendah/sedang/tinggi)
 * = MAX dari alpha semua rule yang memiliki consequent tersebut.
 * @param {Object} derajatGejala keluaran fuzzifikasi()
 * @returns {Object} contoh: { P01: {rendah:0, sedang:0.4, tinggi:0}, ... }
 */
function agregasiRule(derajatGejala) {
  var agregasi = {};
  PENYAKIT.forEach(function (p) {
    agregasi[p.kode] = { rendah: 0, sedang: 0, tinggi: 0 };
  });
  RULES.forEach(function (rule) {
    var alpha = evaluasiRule(rule, derajatGejala);
    var kodePenyakit = rule.maka[0];
    var kategoriOutput = rule.maka[1];
    agregasi[kodePenyakit][kategoriOutput] =
      Math.max(agregasi[kodePenyakit][kategoriOutput], alpha);
  });
  return agregasi;
}

/**
 * TAHAP 4 — DEFUZZIFIKASI (metode Centroid, diskret x = 0..100).
 * mu(x) = MAX( MIN(agr.rendah, rendah(x)), MIN(agr.sedang, sedang(x)),
 *              MIN(agr.tinggi, tinggi(x)) )
 * hasil = Σ(x · mu) / Σ(mu); bernilai 0 bila Σ(mu) = 0.
 * @param {{rendah:number, sedang:number, tinggi:number}} agr nilai agregasi satu penyakit
 * @returns {number} nilai tegas 0..100
 */
function defuzzifikasiCentroid(agr) {
  var pembilang = 0;
  var penyebut = 0;
  for (var x = 0; x <= 100; x++) {
    var mu = Math.max(
      Math.min(agr.rendah, FUNGSI_OUTPUT.rendah(x)),
      Math.min(agr.sedang, FUNGSI_OUTPUT.sedang(x)),
      Math.min(agr.tinggi, FUNGSI_OUTPUT.tinggi(x))
    );
    pembilang += x * mu;
    penyebut += mu;
  }
  return penyebut === 0 ? 0 : pembilang / penyebut;
}

/**
 * Menentukan kategori tingkat keyakinan dari nilai defuzzifikasi.
 * >= 75 Tinggi; >= 45 Sedang; selain itu Rendah.
 * @param {number} nilai 0..100
 * @returns {string} "Tinggi" | "Sedang" | "Rendah"
 */
function tentukanKategori(nilai) {
  if (nilai >= 75) return "Tinggi";
  if (nilai >= 45) return "Sedang";
  return "Rendah";
}

/**
 * Mengambil nama gejala dari kodenya.
 * @param {string} kode contoh: "G01"
 * @returns {string} nama gejala atau kode itu sendiri bila tidak ditemukan
 */
function namaGejala(kode) {
  for (var i = 0; i < GEJALA.length; i++) {
    if (GEJALA[i].kode === kode) return GEJALA[i].nama;
  }
  return kode;
}

/** Mengubah kategori fuzzy menjadi label berhuruf kapital di awal. */
function labelKategori(kategori) {
  return kategori.charAt(0).toUpperCase() + kategori.slice(1);
}

/**
 * Menyusun rincian yang bisa dipertanggungjawabkan untuk satu penyakit:
 * rule yang aktif beserta alpha, gejala pendukung, dan nilai agregasi.
 * @param {string} kodePenyakit contoh: "P06"
 * @param {Object} derajatGejala keluaran fuzzifikasi()
 * @param {Object} nilaiGejala nilai tegas input
 * @param {{rendah:number, sedang:number, tinggi:number}} agr agregasi penyakit
 * @returns {{agregasi:Object, aturanAktif:Array, gejalaPendukung:Array}}
 */
function rincianPenyakit(kodePenyakit, derajatGejala, nilaiGejala, agr) {
  var aturanAktif = [];

  RULES.forEach(function (rule) {
    if (rule.maka[0] !== kodePenyakit) return;
    var alpha = evaluasiRule(rule, derajatGejala);
    if (alpha <= 0) return;

    aturanAktif.push({
      id: rule.id,
      alpha: alpha,
      kategoriOutput: rule.maka[1],
      anteseden: rule.jika.map(function (kondisi) {
        return {
          kode: kondisi[0],
          nama: namaGejala(kondisi[0]),
          kategori: kondisi[1],
          derajat: derajatGejala[kondisi[0]][kondisi[1]]
        };
      })
    });
  });

  aturanAktif.sort(function (a, b) { return b.alpha - a.alpha; });

  var peta = {};
  aturanAktif.forEach(function (rule) {
    rule.anteseden.forEach(function (a) {
      if (!peta[a.kode]) {
        peta[a.kode] = {
          kode: a.kode,
          nama: a.nama,
          nilai: Number(nilaiGejala[a.kode]) || 0,
          kategori: a.kategori,
          derajat: a.derajat
        };
      }
    });
  });

  var gejalaPendukung = Object.keys(peta).map(function (k) { return peta[k]; });
  gejalaPendukung.sort(function (a, b) { return b.nilai - a.nilai; });

  return {
    agregasi: agr,
    aturanAktif: aturanAktif,
    gejalaPendukung: gejalaPendukung
  };
}

/**
 * FUNGSI UTAMA — menjalankan seluruh proses Fuzzy Mamdani.
 * @param {Object} nilaiGejala contoh: { G01: 80, G06: 75, ... } (kode tak diisi dianggap 0)
 * @returns {Array} ranking penyakit urut menurun:
 *   [{ kode, nama, nilai, kategori, agregasi, aturanAktif, gejalaPendukung }, ...]
 */
function diagnosa(nilaiGejala) {
  var derajatGejala = fuzzifikasi(nilaiGejala);
  var agregasi = agregasiRule(derajatGejala);

  var ranking = PENYAKIT.map(function (p) {
    var nilai = defuzzifikasiCentroid(agregasi[p.kode]);
    var rincian = rincianPenyakit(p.kode, derajatGejala, nilaiGejala, agregasi[p.kode]);
    return {
      kode: p.kode,
      nama: p.nama,
      nilai: nilai,
      kategori: tentukanKategori(nilai),
      agregasi: rincian.agregasi,
      aturanAktif: rincian.aturanAktif,
      gejalaPendukung: rincian.gejalaPendukung
    };
  });

  ranking.sort(function (a, b) { return b.nilai - a.nilai; });
  return ranking;
}
