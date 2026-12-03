/* ============================================================
   knowledge.js — Basis pengetahuan sistem
   Berisi: data penyakit, data gejala, fungsi keanggotaan, rule base.
   Domain penyakit: Wiweka (2013).
   Variabel gejala: adaptasi Hanif et al. (2024) + gejala umum ISPA.
   Rule base: disusun berdasarkan kaidah Fuzzy Mamdani (Kusumadewi, 2003).
   ============================================================ */

/** Daftar 6 penyakit ISPA (Wiweka, 2013). */
var PENYAKIT = [
  { kode: "P01", nama: "Influenza" },
  { kode: "P02", nama: "Sinusitis" },
  { kode: "P03", nama: "Faringitis" },
  { kode: "P04", nama: "Laringitis" },
  { kode: "P05", nama: "Bronkitis" },
  { kode: "P06", nama: "Pneumonia" }
];

/** Daftar 18 gejala (input fuzzy, domain 0–100). */
var GEJALA = [
  { kode: "G01", nama: "Demam", keterangan: "Suhu tubuh terasa lebih tinggi dari biasanya." },
  { kode: "G02", nama: "Batuk", keterangan: "Batuk kering maupun berdahak yang mengganggu." },
  { kode: "G03", nama: "Pilek / hidung tersumbat", keterangan: "Hidung berair, tersumbat, atau sulit bernapas lewat hidung." },
  { kode: "G04", nama: "Sakit tenggorokan", keterangan: "Tenggorokan terasa nyeri, gatal, atau panas." },
  { kode: "G05", nama: "Nyeri saat menelan", keterangan: "Menelan makanan atau air terasa sakit." },
  { kode: "G06", nama: "Sesak napas", keterangan: "Napas terasa pendek atau lebih cepat dari biasanya." },
  { kode: "G07", nama: "Mengi (wheezing)", keterangan: "Suara napas berbunyi ngik-ngik saat mengembuskan napas." },
  { kode: "G08", nama: "Sakit kepala", keterangan: "Nyeri atau tekanan di kepala." },
  { kode: "G09", nama: "Nyeri wajah / sekitar hidung", keterangan: "Nyeri atau rasa penuh di pipi, dahi, atau sekitar hidung." },
  { kode: "G10", nama: "Hidung meler (ingus kental)", keterangan: "Ingus kental, berwarna, dan sulit keluar." },
  { kode: "G11", nama: "Suara serak", keterangan: "Suara berubah parau atau tidak sejernih biasanya." },
  { kode: "G12", nama: "Kehilangan suara", keterangan: "Suara hampir atau sama sekali tidak keluar." },
  { kode: "G13", nama: "Nyeri dada", keterangan: "Nyeri atau rasa tertekan di dada, terutama saat bernapas." },
  { kode: "G14", nama: "Produksi lendir/dahak berlebih", keterangan: "Dahak sering keluar atau terasa menumpuk di tenggorokan." },
  { kode: "G15", nama: "Kelelahan", keterangan: "Badan lemas dan mudah capek meski tidak banyak aktivitas." },
  { kode: "G16", nama: "Nyeri otot", keterangan: "Otot terasa pegal atau nyeri di beberapa bagian tubuh." },
  { kode: "G17", nama: "Nafsu makan menurun", keterangan: "Tidak berselera makan atau makan jauh lebih sedikit." },
  { kode: "G18", nama: "Menggigil", keterangan: "Badan menggigil meski sedang tidak kedinginan." }
];

/**
 * Fungsi keanggotaan segitiga.
 * @param {number} x nilai input
 * @param {number} a titik kaki kiri (mu = 0)
 * @param {number} b titik puncak (mu = 1)
 * @param {number} c titik kaki kanan (mu = 0)
 * @returns {number} derajat keanggotaan 0..1
 */
function segitiga(x, a, b, c) {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  if (x < b) return (x - a) / (b - a);
  return (c - x) / (c - b);
}

/**
 * Fungsi keanggotaan trapesium.
 * Batas domain memakai perbandingan inklusif (x < a || x > d) agar nilai
 * ekstrem 0 dan 100 tetap memiliki derajat keanggotaan 1 pada bahu.
 * @param {number} x nilai input
 * @param {number} a kaki kiri (mu = 0)
 * @param {number} b bahu kiri (mu = 1)
 * @param {number} c bahu kanan (mu = 1)
 * @param {number} d kaki kanan (mu = 0)
 * @returns {number} derajat keanggotaan 0..1
 */
function trapesium(x, a, b, c, d) {
  if (x < a || x > d) return 0;
  if (x >= b && x <= c) return 1;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

/** Himpunan fuzzy INPUT (tiap gejala): ringan, sedang, berat. */
var FUNGSI_INPUT = {
  ringan: function (x) { return trapesium(x, 0, 0, 25, 50); },
  sedang: function (x) { return segitiga(x, 25, 50, 75); },
  berat:  function (x) { return trapesium(x, 50, 75, 100, 100); }
};

/** Himpunan fuzzy OUTPUT (derajat keyakinan penyakit): rendah, sedang, tinggi. */
var FUNGSI_OUTPUT = {
  rendah: function (x) { return trapesium(x, 0, 0, 25, 50); },
  sedang: function (x) { return segitiga(x, 25, 50, 75); },
  tinggi: function (x) { return trapesium(x, 50, 75, 100, 100); }
};

/**
 * RULE BASE — 25 rule.
 * Operator antecedent: AND (MIN).
 * Format: { id, jika: [[kodeGejala, kategori], ...], maka: [kodePenyakit, kategoriOutput] }
 */
var RULES = [
  // Influenza (P01)
  { id: "R01", jika: [["G01", "berat"], ["G02", "berat"]], maka: ["P01", "tinggi"] },
  { id: "R02", jika: [["G01", "sedang"], ["G15", "sedang"]], maka: ["P01", "sedang"] },
  { id: "R03", jika: [["G16", "berat"], ["G01", "sedang"]], maka: ["P01", "sedang"] },
  { id: "R04", jika: [["G03", "berat"], ["G02", "sedang"]], maka: ["P01", "sedang"] },

  // Sinusitis (P02)
  { id: "R05", jika: [["G09", "berat"], ["G10", "berat"]], maka: ["P02", "tinggi"] },
  { id: "R06", jika: [["G08", "sedang"], ["G09", "sedang"]], maka: ["P02", "sedang"] },
  { id: "R07", jika: [["G03", "berat"], ["G09", "sedang"]], maka: ["P02", "sedang"] },
  { id: "R08", jika: [["G10", "berat"], ["G01", "sedang"]], maka: ["P02", "sedang"] },

  // Faringitis (P03)
  { id: "R09", jika: [["G04", "berat"], ["G05", "berat"]], maka: ["P03", "tinggi"] },
  { id: "R10", jika: [["G04", "sedang"], ["G01", "sedang"]], maka: ["P03", "sedang"] },
  { id: "R11", jika: [["G05", "berat"], ["G01", "sedang"]], maka: ["P03", "sedang"] },
  { id: "R12", jika: [["G04", "berat"], ["G15", "sedang"]], maka: ["P03", "sedang"] },

  // Laringitis (P04)
  { id: "R13", jika: [["G11", "berat"], ["G12", "berat"]], maka: ["P04", "tinggi"] },
  { id: "R14", jika: [["G11", "sedang"], ["G04", "sedang"]], maka: ["P04", "sedang"] },
  { id: "R15", jika: [["G12", "berat"], ["G02", "sedang"]], maka: ["P04", "sedang"] },
  { id: "R16", jika: [["G11", "berat"], ["G01", "sedang"]], maka: ["P04", "sedang"] },

  // Bronkitis (P05)
  { id: "R17", jika: [["G02", "berat"], ["G14", "berat"]], maka: ["P05", "tinggi"] },
  { id: "R18", jika: [["G06", "sedang"], ["G07", "sedang"]], maka: ["P05", "sedang"] },
  { id: "R19", jika: [["G13", "sedang"], ["G02", "sedang"]], maka: ["P05", "sedang"] },
  { id: "R20", jika: [["G02", "berat"], ["G15", "sedang"]], maka: ["P05", "sedang"] },

  // Pneumonia (P06)
  { id: "R21", jika: [["G01", "berat"], ["G06", "berat"]], maka: ["P06", "tinggi"] },
  { id: "R22", jika: [["G13", "berat"], ["G06", "sedang"]], maka: ["P06", "tinggi"] },
  { id: "R23", jika: [["G18", "sedang"], ["G01", "berat"]], maka: ["P06", "sedang"] },
  { id: "R24", jika: [["G14", "berat"], ["G06", "sedang"]], maka: ["P06", "sedang"] },

  // Influenza — nafsu makan menurun (P01)
  { id: "R25", jika: [["G17", "berat"], ["G01", "sedang"]], maka: ["P01", "sedang"] }
];

/**
 * Tingkat urgensi tiap penyakit untuk ditampilkan pada hasil.
 * Ini bukan diagnosis, hanya arahan awal tindak lanjut.
 */
var URGENSI = {
  P01: { label: "Pantau di rumah", kelas: "rendah" },
  P02: { label: "Konsultasi bila berlanjut", kelas: "sedang" },
  P03: { label: "Konsultasi bila berlanjut", kelas: "sedang" },
  P04: { label: "Konsultasi bila berlanjut", kelas: "sedang" },
  P05: { label: "Konsultasi ke dokter", kelas: "sedang" },
  P06: { label: "Perlu evaluasi segera", kelas: "tinggi" }
};

/**
 * PENJELASAN — materi edukasi per penyakit untuk dibacakan ke pasien.
 * Disusun dalam bahasa awam, dilengkapi tanda bahaya (red flags).
 * Bukan pengganti diagnosis dokter.
 */
var PENJELASAN = {
  P01: {
    definisi: "Influenza (flu) adalah infeksi virus pada saluran napas atas yang umumnya membaik sendiri dalam 5–7 hari.",
    penyebab: [
      "Virus influenza, menular lewat droplet saat batuk atau bersin",
      "Kontak dengan tangan atau permukaan yang terkontaminasi",
      "Ruangan tertutup dan padat tanpa ventilasi baik"
    ],
    gejalaKhas: [
      "Demam yang muncul mendadak",
      "Batuk kering dan pilek",
      "Nyeri otot, pegal, dan mudah lelah",
      "Sakit kepala"
    ],
    tindakLanjut: [
      "Istirahat cukup dan perbanyak minum air",
      "Parasetamol sesuai aturan pakai bila demam atau nyeri",
      "Etika batuk dan sering cuci tangan",
      "Pantau kondisi 3–5 hari"
    ],
    tandaBahaya: [
      "Demam di atas 39°C lebih dari 3 hari",
      "Sesak napas atau nyeri dada",
      "Tidak mau minum atau tanda dehidrasi",
      "Bayi, lansia, ibu hamil, atau pengidap penyakit kronis"
    ],
    ringkasPasien: "Keluhan Anda paling sesuai dengan influenza, yaitu infeksi virus saluran napas atas yang biasanya membaik dengan istirahat dan cairan. Tetap pantau bila demam tinggi atau sesak muncul."
  },
  P02: {
    definisi: "Sinusitis adalah peradangan pada rongga sinus di sekitar hidung dan wajah, sering menyusul pilek.",
    penyebab: [
      "Infeksi virus atau bakteri pada sinus",
      "Alergi dan iritasi yang membuat hidung bengkak",
      "Sumbatan pada saluran keluar sinus"
    ],
    gejalaKhas: [
      "Nyeri atau rasa tertekan di wajah",
      "Hidung tersumbat dan ingus kental",
      "Sakit kepala",
      "Kadang penciuman berkurang"
    ],
    tindakLanjut: [
      "Hirup uap hangat atau kompres wajah",
      "Cuci hidung dengan larutan saline",
      "Cukupi kebutuhan cairan",
      "Hindari asap, debu, dan alergen"
    ],
    tandaBahaya: [
      "Gejala lebih dari 10 hari atau memburuk setelah sempat membaik",
      "Demam tinggi",
      "Nyeri wajah yang sangat hebat",
      "Bengkak atau kemerahan di sekitar mata, atau gangguan penglihatan"
    ],
    ringkasPasien: "Pola gejala Anda mengarah ke sinusitis, yaitu peradangan rongga sinus. Biasanya membaik dengan uap, cuci hidung saline, dan cairan. Konsultasikan bila berlangsung lebih dari 10 hari atau ada bengkak di sekitar mata."
  },
  P03: {
    definisi: "Faringitis adalah radang pada faring (tenggorokan), paling sering disebabkan virus.",
    penyebab: [
      "Infeksi virus (paling sering)",
      "Infeksi bakteri Streptococcus pada sebagian kasus",
      "Iritasi asap rokok atau udara kering"
    ],
    gejalaKhas: [
      "Sakit tenggorokan",
      "Nyeri saat menelan",
      "Demam",
      "Tenggorokan tampak merah"
    ],
    tindakLanjut: [
      "Minum air hangat dan cukup istirahat",
      "Berkumur dengan air garam hangat",
      "Pereda nyeri sesuai aturan pakai",
      "Hindari makanan pedas dan berminyak"
    ],
    tandaBahaya: [
      "Sulit menelan hingga air liur menetes",
      "Demam tinggi",
      "Muncul ruam kulit",
      "Nyeri leher hebat atau sulit membuka mulut"
    ],
    ringkasPasien: "Keluhan Anda sesuai dengan faringitis, yaitu radang tenggorokan yang umumnya karena virus. Cukupkan cairan dan istirahat. Segera periksa bila sulit menelan atau demam tinggi."
  },
  P04: {
    definisi: "Laringitis adalah radang pada pita suara (laring) yang menyebabkan suara menjadi serak.",
    penyebab: [
      "Infeksi virus saluran napas",
      "Penggunaan suara berlebihan atau berteriak",
      "Iritasi asap rokok dan polusi"
    ],
    gejalaKhas: [
      "Suara serak",
      "Kehilangan suara",
      "Batuk",
      "Tenggorokan terasa tidak nyaman"
    ],
    tindakLanjut: [
      "Istirahatkan suara, hindari berbicara keras",
      "Hindari berbisik berlebihan karena juga membebani pita suara",
      "Minum cairan hangat",
      "Hindari asap dan kafein berlebihan"
    ],
    tandaBahaya: [
      "Sesak napas atau suara napas kasar (stridor)",
      "Sulit menelan",
      "Serak menetap lebih dari 2–3 minggu",
      "Perubahan suara menetap pada perokok"
    ],
    ringkasPasien: "Gejala Anda mengarah ke laringitis, yaitu radang pita suara. Banyak istirahatkan suara dan hindari asap. Periksa bila muncul sesak atau serak menetap lebih dari 2 minggu."
  },
  P05: {
    definisi: "Bronkitis adalah radang pada saluran bronkus yang ditandai batuk berdahak.",
    penyebab: [
      "Infeksi virus (paling sering)",
      "Merokok dan paparan asap",
      "Debu, polusi, atau iritasi lingkungan"
    ],
    gejalaKhas: [
      "Batuk berdahak",
      "Mengi atau napas berbunyi",
      "Nyeri dada saat batuk",
      "Lelah dan sesak ringan"
    ],
    tindakLanjut: [
      "Perbanyak cairan untuk mengencerkan dahak",
      "Hindari rokok dan asap",
      "Istirahat cukup",
      "Hirup uap hangat bila perlu"
    ],
    tandaBahaya: [
      "Sesak napas yang memberat",
      "Demam tinggi",
      "Batuk berdarah",
      "Batuk lebih dari 3 minggu",
      "Nyeri dada hebat"
    ],
    ringkasPasien: "Keluhan Anda mengarah ke bronkitis, yaitu radang saluran napas dengan batuk berdahak. Perbanyak cairan dan hindari asap. Segera periksa bila sesak, demam tinggi, atau batuk berdarah."
  },
  P06: {
    definisi: "Pneumonia adalah infeksi pada jaringan paru (alveolus) yang dapat berlangsung serius dan perlu evaluasi medis.",
    penyebab: [
      "Bakteri, misalnya Streptococcus pneumoniae",
      "Virus saluran napas",
      "Jamur pada kondisi imun tertentu",
      "Aspirasi (masuknya makanan atau cairan ke saluran napas)"
    ],
    gejalaKhas: [
      "Demam dan menggigil",
      "Sesak napas",
      "Nyeri dada saat bernapas",
      "Batuk berdahak",
      "Lelah berat"
    ],
    tindakLanjut: [
      "Segera konsultasi ke dokter atau fasilitas kesehatan",
      "Jangan menunda pemeriksaan",
      "Istirahat dan cukupi cairan sambil menunggu",
      "Ikuti pemeriksaan lanjutan yang disarankan dokter"
    ],
    tandaBahaya: [
      "Sesak berat hingga sulit berbicara",
      "Bibir atau kuku kebiruan",
      "Nyeri dada hebat",
      "Demam tinggi disertai menggigil",
      "Penurunan kesadaran",
      "Terutama pada bayi, lansia, ibu hamil, dan daya tahan tubuh lemah"
    ],
    ringkasPasien: "Pola gejala Anda mengarah ke pneumonia, yaitu infeksi paru yang perlu dievaluasi dokter. Jangan menunda. Segera ke fasilitas kesehatan, apalagi bila sesak memberat atau bibir kebiruan."
  }
};
