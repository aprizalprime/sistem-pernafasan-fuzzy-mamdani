/* ============================================================
   app.js — Logika antarmuka
   Halaman dikenali lewat atribut <body data-halaman="...">.
   Data hasil dikirim lewat localStorage dengan key "hasilFuzzy".
   ============================================================ */

var KUNCI_HASIL = "hasilFuzzy";

/* ---------- Utilitas ---------- */

/** Membuat elemen dengan kelas dan teks opsional. */
function buat(tag, kelas, teks) {
  var el = document.createElement(tag);
  if (kelas) el.className = kelas;
  if (teks !== undefined && teks !== null) el.textContent = teks;
  return el;
}

/** Membuat daftar <ul> dari array teks. */
function buatDaftar(items, kelas) {
  var ul = buat("ul", kelas || null);
  (items || []).forEach(function (t) {
    ul.appendChild(buat("li", null, t));
  });
  return ul;
}

/** Format skor 0–100 menjadi satu angka desimal. */
function persenDari(nilai) {
  return (Math.round(nilai * 10) / 10).toFixed(1);
}

/** Label tingkat keparahan untuk tampilan slider. */
function tingkatDariNilai(nilai) {
  if (nilai <= 0) return { label: "Tidak ada", kelas: "lvl-0", level: "0" };
  if (nilai <= 33) return { label: "Ringan", kelas: "lvl-1", level: "1" };
  if (nilai <= 66) return { label: "Sedang", kelas: "lvl-2", level: "2" };
  return { label: "Berat", kelas: "lvl-3", level: "3" };
}

/** Format waktu ISO menjadi teks lokal Indonesia. */
function formatWaktu(iso) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  } catch (e) {
    return "";
  }
}

/** Mengambil materi edukasi penyakit bila tersedia. */
function ambilPenjelasan(kode) {
  return (typeof PENJELASAN !== "undefined" && PENJELASAN[kode]) ? PENJELASAN[kode] : null;
}

/** Mengambil tingkat urgensi penyakit bila tersedia. */
function ambilUrgensi(kode) {
  return (typeof URGENSI !== "undefined" && URGENSI[kode]) ? URGENSI[kode] : null;
}

/* ---------- Halaman skrining ---------- */

/** Membangun 18 slider gejala di skrining.html dan memasang tombol aksi. */
function inisialisasiSkrining() {
  var wadah = document.getElementById("daftar-gejala");

  GEJALA.forEach(function (g) {
    var item = document.createElement("div");
    item.className = "gejala-item";
    item.setAttribute("data-kode", g.kode);
    item.setAttribute("data-level", "0");

    var head = document.createElement("div");
    head.className = "gejala-head";

    var label = document.createElement("label");
    label.className = "gejala-label";
    label.setAttribute("for", "slider-" + g.kode);

    var kode = document.createElement("span");
    kode.className = "kode";
    kode.textContent = g.kode;

    var nama = document.createElement("span");
    nama.className = "gejala-nama";
    nama.textContent = g.nama;

    label.appendChild(kode);
    label.appendChild(nama);

    var wrap = document.createElement("div");
    wrap.className = "nilai-wrap";

    var nilai = document.createElement("span");
    nilai.className = "nilai";
    nilai.id = "nilai-" + g.kode;
    nilai.textContent = "0";

    var tingkat = document.createElement("span");
    tingkat.className = "tingkat lvl-0";
    tingkat.id = "tingkat-" + g.kode;
    tingkat.textContent = "Tidak ada";

    wrap.appendChild(nilai);
    wrap.appendChild(tingkat);

    head.appendChild(label);
    head.appendChild(wrap);

    var slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "1";
    slider.value = "0";
    slider.id = "slider-" + g.kode;
    slider.setAttribute("aria-label", g.nama + ", skala 0 sampai 100");
    slider.style.setProperty("--val", "0%");

    slider.addEventListener("input", function () {
      perbaruiItem(item, slider, nilai, tingkat);
      perbaruiProgres();
    });

    item.appendChild(head);

    if (g.keterangan) {
      item.appendChild(buat("p", "gejala-deskripsi", g.keterangan));
    }

    item.appendChild(slider);
    wadah.appendChild(item);
  });

  document.getElementById("btn-deteksi").addEventListener("click", prosesDeteksi);
  document.getElementById("btn-reset").addEventListener("click", resetSlider);
  perbaruiProgres();
}

/** Memperbarui angka, label tingkat, dan isi track slider satu gejala. */
function perbaruiItem(item, slider, nilaiEl, tingkatEl) {
  var v = Number(slider.value) || 0;
  var t = tingkatDariNilai(v);

  nilaiEl.textContent = v;
  slider.style.setProperty("--val", v + "%");
  slider.setAttribute("aria-valuetext", v + " dari 100, " + t.label);

  tingkatEl.textContent = t.label;
  tingkatEl.className = "tingkat " + t.kelas;
  item.setAttribute("data-level", t.level);
}

/** Memperbarui indikator "Gejala terisi". */
function perbaruiProgres() {
  var terisi = 0;

  GEJALA.forEach(function (g) {
    var slider = document.getElementById("slider-" + g.kode);
    if (slider && Number(slider.value) > 0) terisi++;
  });

  var teks = document.getElementById("progress-teks");
  if (teks) teks.textContent = terisi + " / " + GEJALA.length;

  var bar = document.getElementById("progress-bar");
  if (bar) bar.style.width = (terisi / GEJALA.length) * 100 + "%";

  var track = document.getElementById("progress-track");
  if (track) track.setAttribute("aria-valuenow", String(terisi));
}

/** Membaca seluruh nilai slider menjadi objek { G01: n, ... }. */
function bacaNilaiGejala() {
  var data = {};
  GEJALA.forEach(function (g) {
    data[g.kode] = Number(document.getElementById("slider-" + g.kode).value);
  });
  return data;
}

/** Mengembalikan semua slider ke 0. */
function resetSlider() {
  GEJALA.forEach(function (g) {
    var slider = document.getElementById("slider-" + g.kode);
    if (!slider) return;
    slider.value = 0;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Validasi → diagnosa → simpan ke localStorage → pindah ke hasil.html. */
function prosesDeteksi() {
  var input = bacaNilaiGejala();
  var adaGejala = Object.keys(input).some(function (k) { return input[k] > 0; });

  if (!adaGejala) {
    alert("Isi minimal satu gejala dengan nilai lebih dari 0.");
    return;
  }

  var ranking = diagnosa(input);
  var paket = {
    waktu: new Date().toISOString(),
    input: input,
    ranking: ranking
  };

  try {
    localStorage.setItem(KUNCI_HASIL, JSON.stringify(paket));
  } catch (e) {
    alert("Penyimpanan lokal tidak tersedia di browser ini. Hasil tidak dapat ditampilkan.");
    return;
  }
  window.location.href = "hasil.html";
}

/* ---------- Halaman hasil ---------- */

/** Membaca hasil dari localStorage; redirect ke skrining bila kosong/rusak. */
function bacaHasilTersimpan() {
  try {
    var mentah = localStorage.getItem(KUNCI_HASIL);
    if (!mentah) return null;
    var paket = JSON.parse(mentah);
    return paket && Array.isArray(paket.ranking) ? paket : null;
  } catch (e) {
    return null;
  }
}

/** Menampilkan kartu ringkasan indikasi terkuat. */
function renderRingkasan(paket) {
  var wadah = document.getElementById("ringkasan-hasil");
  if (!wadah) return;

  var top = paket.ranking[0];
  var ada = top && top.nilai > 0;

  var card = buat("div", "ringkasan" + (ada ? "" : " kosong"));

  card.appendChild(buat("div", "r-label", ada ? "Indikasi terkuat" : "Hasil skrining"));
  card.appendChild(buat("h2", null, ada ? top.nama : "Belum ada indikasi signifikan"));

  if (ada) {
    card.appendChild(buat("div", "r-score", persenDari(top.nilai) + "%"));

    var meta = buat("div", "r-meta");

    var badge = buat("span", "kategori " + top.kategori.toLowerCase(), top.kategori);
    meta.appendChild(badge);

    var urgensi = ambilUrgensi(top.kode);
    if (urgensi) {
      meta.appendChild(buat("span", "kategori " + urgensi.kelas, urgensi.label));
    }

    meta.appendChild(buat("span", "r-time", "Skrining " + formatWaktu(paket.waktu)));
    card.appendChild(meta);
  } else {
    var pesan = buat("p", "r-kosong-teks",
      "Kombinasi gejala yang Anda isi belum memenuhi aturan (rule base) mana pun. " +
      "Coba isi gejala yang lebih spesifik atau dengan tingkat keparahan yang sesuai.");
    card.appendChild(pesan);
  }

  wadah.appendChild(card);
}

/** Menampilkan panduan bahasa awam yang bisa dibacakan ke pasien. */
function renderPanduan(paket) {
  var wadah = document.getElementById("panduan-pasien");
  if (!wadah) return;

  var top = paket.ranking[0];
  var ada = top && top.nilai > 0;
  var penjelasan = ada ? ambilPenjelasan(top.kode) : null;

  var card = buat("section", "panduan");
  card.setAttribute("aria-label", "Panduan menjelaskan hasil ke pasien");

  var head = buat("div", "panduan-head");
  head.appendChild(buat("span", "eyebrow", "Panduan menjelaskan ke pasien"));
  if (ada) {
    var urgensi = ambilUrgensi(top.kode);
    if (urgensi) head.appendChild(buat("span", "kategori " + urgensi.kelas, urgensi.label));
  }
  card.appendChild(head);

  var teks = buat("p", "panduan-teks");

  if (ada) {
    teks.appendChild(document.createTextNode(
      "Berdasarkan penilaian gejala, keluhan yang paling menonjol mengarah ke "
    ));
    teks.appendChild(buat("strong", null, top.nama));
    teks.appendChild(document.createTextNode(" dengan tingkat keyakinan "));
    teks.appendChild(buat("strong", null, persenDari(top.nilai) + "% (" + top.kategori.toLowerCase() + ")"));
    teks.appendChild(document.createTextNode(". "));
    if (penjelasan) {
      teks.appendChild(document.createTextNode(penjelasan.ringkasPasien));
    }
    card.appendChild(teks);

    if (penjelasan) {
      var grid = buat("div", "panduan-grid");

      var kiri = buat("div", "edu-sec");
      kiri.appendChild(buat("h4", null, "Yang dianjurkan"));
      kiri.appendChild(buatDaftar(penjelasan.tindakLanjut));

      var kanan = buat("div", "edu-sec");
      kanan.appendChild(buat("h4", null, "Segera ke dokter bila"));
      kanan.appendChild(buatDaftar(penjelasan.tandaBahaya, "bahaya"));

      grid.appendChild(kiri);
      grid.appendChild(kanan);
      card.appendChild(grid);
    }
  } else {
    teks.textContent =
      "Belum ada pola gejala yang cukup kuat untuk menunjuk satu penyakit. " +
      "Ini bukan berarti tidak ada masalah; tetap pantau keluhan Anda.";
    card.appendChild(teks);

    var gridKosong = buat("div", "panduan-grid");

    var kiriKosong = buat("div", "edu-sec");
    kiriKosong.appendChild(buat("h4", null, "Yang dianjurkan"));
    kiriKosong.appendChild(buatDaftar([
      "Isi ulang gejala dengan lebih spesifik bila keluhan berlanjut",
      "Pantau suhu tubuh dan keluhan pernapasan",
      "Konsultasi ke tenaga kesehatan bila keluhan memberat"
    ]));

    var kananKosong = buat("div", "edu-sec");
    kananKosong.appendChild(buat("h4", null, "Segera ke dokter bila"));
    kananKosong.appendChild(buatDaftar([
      "Sesak napas berat",
      "Nyeri dada hebat",
      "Demam tinggi yang tidak membaik",
      "Bibir kebiruan atau penurunan kesadaran"
    ], "bahaya"));

    gridKosong.appendChild(kiriKosong);
    gridKosong.appendChild(kananKosong);
    card.appendChild(gridKosong);
  }

  card.appendChild(buat("p", "panduan-note",
    "Skor menunjukkan kecocokan pola gejala, bukan probabilitas penyakit, dan bukan diagnosis pasti. " +
    "Keputusan medis tetap dibuat oleh dokter."
  ));

  wadah.appendChild(card);
}

/** Menampilkan chip gejala yang dilaporkan pengguna. */
function renderGejalaDilaporkan(paket) {
  var wadah = document.getElementById("gejala-dilaporkan");
  if (!wadah) return;

  var input = paket.input || {};
  var daftar = [];

  GEJALA.forEach(function (g) {
    var nilai = Number(input[g.kode]) || 0;
    if (nilai > 0) {
      daftar.push({ kode: g.kode, nama: g.nama, nilai: nilai, keterangan: g.keterangan });
    }
  });

  daftar.sort(function (a, b) { return b.nilai - a.nilai; });

  var card = buat("section", "card laporan-gejala");
  card.appendChild(buat("h3", null, "Gejala yang Anda laporkan"));
  card.appendChild(buat("p", "meta",
    daftar.length + " gejala terisi, diurutkan dari yang paling berat."
  ));

  if (!daftar.length) {
    card.appendChild(buat("p", "meta", "Data gejala tidak tersimpan pada hasil ini."));
    wadah.appendChild(card);
    return;
  }

  var list = buat("div", "chip-list");

  daftar.forEach(function (g) {
    var t = tingkatDariNilai(g.nilai);
    var chip = buat("span", "chip-gejala " + t.kelas);
    chip.title = g.keterangan || g.nama;

    chip.appendChild(buat("b", null, g.kode));
    chip.appendChild(document.createTextNode(g.nama));
    chip.appendChild(buat("i", null, g.nilai + " · " + t.label));

    list.appendChild(chip);
  });

  card.appendChild(list);
  wadah.appendChild(card);
}

/** Membuat satu baris rule aktif untuk bagian rincian perhitungan. */
function buatRuleAktif(rule, namaPenyakit) {
  var item = buat("div", "rule-item");

  var head = buat("div", "rule-head");
  head.appendChild(buat("span", "rule-id", rule.id));
  head.appendChild(buat("span", "rule-alpha", "α = " + rule.alpha.toFixed(2)));
  item.appendChild(head);

  var anteseden = rule.anteseden.map(function (a) {
    return a.nama + " (" + labelKategori(a.kategori) + ", μ=" + a.derajat.toFixed(2) + ")";
  }).join(" DAN ");

  item.appendChild(buat("div", "rule-body",
    "JIKA " + anteseden + " MAKA " + namaPenyakit + " " + labelKategori(rule.kategoriOutput)
  ));

  return item;
}

/** Membuat akordeon rincian perhitungan (rule, α, agregasi, defuzzifikasi). */
function buatTeknis(item) {
  var detail = buat("details", "teknis");
  detail.appendChild(buat("summary", null, "Rincian perhitungan (rule & α)"));

  var body = buat("div", "teknis-body");
  var agr = item.agregasi || { rendah: 0, sedang: 0, tinggi: 0 };

  body.appendChild(buat("p", "teknis-agregasi",
    "Agregasi — rendah: " + agr.rendah.toFixed(2) +
    " · sedang: " + agr.sedang.toFixed(2) +
    " · tinggi: " + agr.tinggi.toFixed(2)
  ));

  if (item.aturanAktif && item.aturanAktif.length) {
    item.aturanAktif.forEach(function (rule) {
      body.appendChild(buatRuleAktif(rule, item.nama));
    });
  } else {
    body.appendChild(buat("p", "teknis-kosong",
      "Tidak ada rule yang aktif untuk penyakit ini, sehingga skornya 0."
    ));
  }

  body.appendChild(buat("p", "teknis-hasil",
    "Defuzzifikasi Centroid: " + persenDari(item.nilai)
  ));

  detail.appendChild(body);
  return detail;
}

/** Membuat akordeon penjelasan medis satu penyakit. */
function buatEdukasi(item) {
  var penjelasan = ambilPenjelasan(item.kode);

  var detail = buat("details", "edu");
  detail.appendChild(buat("summary", null, "Penjelasan & saran untuk pasien"));

  var body = buat("div", "edu-body");

  if (penjelasan) {
    body.appendChild(buat("p", "edu-definisi", penjelasan.definisi));

    var grid1 = buat("div", "edu-grid");

    var secPenyebab = buat("div", "edu-sec");
    secPenyebab.appendChild(buat("h4", null, "Penyebab umum"));
    secPenyebab.appendChild(buatDaftar(penjelasan.penyebab));

    var secGejala = buat("div", "edu-sec");
    secGejala.appendChild(buat("h4", null, "Gejala khas"));
    secGejala.appendChild(buatDaftar(penjelasan.gejalaKhas));

    grid1.appendChild(secPenyebab);
    grid1.appendChild(secGejala);
    body.appendChild(grid1);
  } else {
    body.appendChild(buat("p", "edu-definisi", "Penjelasan untuk penyakit ini belum tersedia."));
  }

  var secPendukung = buat("div", "edu-sec edu-pendukung");
  secPendukung.appendChild(buat("h4", null, "Gejala Anda yang mendukung"));

  if (item.gejalaPendukung && item.gejalaPendukung.length) {
    var chips = buat("div", "chip-list");
    item.gejalaPendukung.forEach(function (g) {
      var t = tingkatDariNilai(g.nilai);
      var chip = buat("span", "chip-gejala " + t.kelas);
      chip.appendChild(buat("b", null, g.kode));
      chip.appendChild(document.createTextNode(g.nama));
      chip.appendChild(buat("i", null, g.nilai + " · " + labelKategori(g.kategori)));
      chips.appendChild(chip);
    });
    secPendukung.appendChild(chips);
  } else {
    secPendukung.appendChild(buat("p", "meta",
      "Tidak ada gejala pendukung yang memicu aturan penyakit ini."
    ));
  }
  body.appendChild(secPendukung);

  if (penjelasan) {
    var grid2 = buat("div", "edu-grid");

    var secTindak = buat("div", "edu-sec");
    secTindak.appendChild(buat("h4", null, "Tindak lanjut"));
    secTindak.appendChild(buatDaftar(penjelasan.tindakLanjut));

    var secBahaya = buat("div", "edu-sec");
    secBahaya.appendChild(buat("h4", null, "Segera ke dokter bila"));
    secBahaya.appendChild(buatDaftar(penjelasan.tandaBahaya, "bahaya"));

    grid2.appendChild(secTindak);
    grid2.appendChild(secBahaya);
    body.appendChild(grid2);
  }

  body.appendChild(buatTeknis(item));
  detail.appendChild(body);
  return detail;
}

/** Menampilkan ranking penyakit di hasil.html. */
function inisialisasiHasil() {
  var paket = bacaHasilTersimpan();
  if (!paket) {
    window.location.href = "skrining.html";
    return;
  }

  // Segarkan rincian dari input agar hasil lama tetap punya penjelasan.
  if (paket.input) {
    var segar = {};
    diagnosa(paket.input).forEach(function (d) { segar[d.kode] = d; });

    paket.ranking = paket.ranking.map(function (item) {
      var d = segar[item.kode];
      if (!d) return item;
      item.nilai = d.nilai;
      item.kategori = d.kategori;
      item.agregasi = d.agregasi;
      item.aturanAktif = d.aturanAktif;
      item.gejalaPendukung = d.gejalaPendukung;
      return item;
    }).sort(function (a, b) { return b.nilai - a.nilai; });
  }

  renderRingkasan(paket);
  renderPanduan(paket);
  renderGejalaDilaporkan(paket);

  var wadah = document.getElementById("daftar-hasil");
  var bars = [];
  var adaIndikasi = paket.ranking.length > 0 && paket.ranking[0].nilai > 0;

  paket.ranking.forEach(function (item, indeks) {
    var persen = Math.round(item.nilai * 10) / 10;
    var kelas = item.kategori.toLowerCase();
    var utama = adaIndikasi && indeks === 0;

    var card = buat("div", "card hasil-item" + (utama ? " utama" : ""));

    var baris = buat("div", "hasil-baris");

    var kiri = buat("div", "hasil-kiri");
    kiri.appendChild(buat("span", "peringkat" + (utama ? " top" : ""), indeks + 1));
    kiri.appendChild(buat("strong", null, item.nama));

    var kanan = buat("div", "hasil-kanan");
    kanan.appendChild(buat("strong", "persen", persen.toFixed(1) + "%"));
    kanan.appendChild(buat("span", "kategori " + kelas, item.kategori));

    baris.appendChild(kiri);
    baris.appendChild(kanan);

    var wadahBar = buat("div", "bar-wadah");
    var isi = buat("div", "bar-isi");
    wadahBar.appendChild(isi);

    card.appendChild(baris);
    card.appendChild(wadahBar);
    card.appendChild(buatEdukasi(item));
    wadah.appendChild(card);

    bars.push({ elemen: isi, persen: persen });
  });

  // Animasi lebar bar setelah render
  setTimeout(function () {
    bars.forEach(function (b) { b.elemen.style.width = b.persen + "%"; });
  }, 50);

  // Cetak: buka semua akordeon agar ikut tercetak, lalu kembalikan.
  var statusDetail = [];

  window.addEventListener("beforeprint", function () {
    statusDetail = [];
    var daftar = document.querySelectorAll("details");
    for (var i = 0; i < daftar.length; i++) {
      statusDetail.push({ el: daftar[i], open: daftar[i].open });
      daftar[i].open = true;
    }
  });

  window.addEventListener("afterprint", function () {
    statusDetail.forEach(function (s) { s.el.open = s.open; });
    statusDetail = [];
  });

  var btnCetak = document.getElementById("btn-cetak");
  if (btnCetak) {
    btnCetak.addEventListener("click", function () {
      var daftar = document.querySelectorAll("details");
      for (var i = 0; i < daftar.length; i++) daftar[i].open = true;
      window.print();
    });
  }
}

// Inisialisasi sesuai halaman
document.addEventListener("DOMContentLoaded", function () {
  var halaman = document.body.getAttribute("data-halaman");
  if (halaman === "skrining") inisialisasiSkrining();
  if (halaman === "hasil") inisialisasiHasil();
});
