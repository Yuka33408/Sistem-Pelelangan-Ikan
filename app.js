/* Pelelangan Ikan - versi statis. Port dari app.py + templates/index.html + ikan.js */
(function () {
  "use strict";
  var KEY = "lelang-ikan-data-v1";
  var FIELD = ["kode", "jenis", "nelayan", "berat", "harga_awal", "tawaran", "status"];
  var LABEL = { kode: "Kode lot", jenis: "Jenis ikan", nelayan: "Nelayan", berat: "Berat (kg)", harga_awal: "Harga awal", tawaran: "Tawaran", status: "Status" };
  var WARNA = ["#0e8f95", "#2f7fc1", "#e0674d", "#d99a1e", "#3a9d6e", "#7a64c4"];
  var STATUS = { antre: "Antre", lelang: "Berjalan", terjual: "Terjual" };
  var IMG = "img/ikan.png";
  var root = document.getElementById("root");
  var pesanEl = document.getElementById("pesan");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- DATA ----------
  var lots, nomorLot, antrean = new Queue(), riwayat = new Stack();
  var filt = { q: "", field: "kode", metode: "linear", urut: "", arah: "naik", algo: "insertion" };

  function dataAwal() {
    lots = [
      { kode: "L001", jenis: "Tongkol", nelayan: "Pak Ahmad (KM Sinar Laut)", berat: 120, harga_awal: 28000, tawaran: 28000, penawar: "-", status: "lelang" },
      { kode: "L002", jenis: "Cakalang", nelayan: "Pak Rahman (KM Bintang Timur)", berat: 85, harga_awal: 32000, tawaran: 32000, penawar: "-", status: "antre" },
      { kode: "L003", jenis: "Kakap Merah", nelayan: "Bu Siti (KM Mutiara)", berat: 40, harga_awal: 65000, tawaran: 65000, penawar: "-", status: "antre" },
      { kode: "L004", jenis: "Tuna Sirip Kuning", nelayan: "Pak Dewa (KM Samudra)", berat: 60, harga_awal: 85000, tawaran: 85000, penawar: "-", status: "antre" },
      { kode: "L005", jenis: "Teri Nasi", nelayan: "Bu Nia (KM Karang Indah)", berat: 30, harga_awal: 40000, tawaran: 44000, penawar: "CV Laut Jaya", status: "terjual" }
    ];
    nomorLot = 5;
    ["L002", "L003", "L004"].forEach(function (k) { antrean.enqueue({ kode: k }); });
  }
  function muat() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.lots)) {
        lots = s.lots; nomorLot = s.nomorLot;
        s.antrean.forEach(function (x) { antrean.enqueue(x); });
        for (var i = s.riwayat.length - 1; i >= 0; i--) { riwayat.push(s.riwayat[i]); }
        return;
      }
    } catch (e) {}
    dataAwal();
  }
  function simpan() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ lots: lots, nomorLot: nomorLot, antrean: antrean.tampil(), riwayat: riwayat.tampil() }));
    } catch (e) {}
  }

  function rp(n) { return "Rp " + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function lotAktif() {
    for (var i = 0; i < lots.length; i++) { if (lots[i].status === "lelang") { return lots[i]; } }
    return null;
  }

  function olah() {
    var hasil = lots;
    if (filt.q) {
      hasil = filt.metode === "binary" ? binarySearch(hasil, filt.field, filt.q) : linearSearch(hasil, filt.field, filt.q);
    }
    if (FIELD.indexOf(filt.urut) !== -1) {
      var turun = filt.arah === "turun";
      hasil = filt.algo === "merge" ? mergeSort(hasil, filt.urut, turun) : insertionSort(hasil, filt.urut, turun);
    }
    return hasil;
  }
  function bacaFilter(form) {
    var fd = new FormData(form), field = fd.get("field") || FIELD[0];
    filt = {
      q: String(fd.get("q") || "").trim(),
      field: FIELD.indexOf(field) !== -1 ? field : FIELD[0],
      metode: fd.get("metode") || "linear",
      urut: fd.get("urut") || "",
      arah: fd.get("arah") || "naik",
      algo: fd.get("algo") || "insertion"
    };
  }

  // ---------- NOTIFIKASI ----------
  function flash(isi, kat) {
    var p = document.createElement("div");
    p.className = "pesan " + kat;
    p.innerHTML = "<i></i>" + esc(isi);
    pesanEl.appendChild(p);
    function pergi() { p.classList.add("pergi"); setTimeout(function () { p.remove(); }, 450); }
    p.addEventListener("click", pergi);
    setTimeout(pergi, 4800);
  }

  // ---------- AKSI (pengganti route Flask) ----------
  var aksi = {
    daftar: function (kode, fd) {
      var jenis = String(fd.get("jenis") || "").trim(), nelayan = String(fd.get("nelayan") || "").trim();
      if (!jenis || !nelayan) { return flash("Jenis ikan dan nama nelayan wajib diisi.", "error"); }
      var berat = toInt(fd.get("berat")), harga = toInt(fd.get("harga_awal"));
      if (berat === null || harga === null || berat <= 0 || harga <= 0) {
        return flash("Berat dan harga awal harus angka positif.", "error");
      }
      nomorLot++;
      var k = "L" + ("00" + nomorLot).slice(-3);
      if (nomorLot > 999) { k = "L" + nomorLot; }
      lots.push({ kode: k, jenis: jenis, nelayan: nelayan, berat: berat, harga_awal: harga, tawaran: harga, penawar: "-", status: "antre" });
      antrean.enqueue({ kode: k });
      flash("Lot " + k + " (" + jenis + ") masuk antrean lelang nomor " + antrean.size() + ".", "ok");
    },
    hapus: function (kode) {
      var item = cariItem(lots, kode);
      if (item === null) { flash("Lot tidak ditemukan.", "error"); }
      else if (item.status !== "terjual") { flash("Hanya lot yang sudah terjual yang boleh dihapus dari catatan.", "error"); }
      else { lots.splice(lots.indexOf(item), 1); flash("Lot " + kode + " dihapus dari catatan.", "ok"); }
    },
    buka: function () {
      var berjalan = lotAktif();
      if (berjalan !== null) {
        return flash("Lot " + berjalan.kode + " masih berjalan. Ketuk palu dulu sebelum membuka lot berikutnya.", "error");
      }
      var depan = antrean.dequeue();
      if (depan === null) { return flash("Antrean lelang kosong.", "info"); }
      var item = cariItem(lots, depan.kode);
      if (item === null) { return flash("Lot sudah tidak ada, dilewati.", "error"); }
      item.status = "lelang";
      flash("Lelang lot " + item.kode + " (" + item.jenis + ") dibuka dari " + rp(item.harga_awal) + "/kg.", "ok");
    },
    tawar: function (kode, fd) {
      var item = cariItem(lots, kode);
      var penawar = String(fd.get("penawar") || "").trim() || "Anonim";
      var harga = toInt(fd.get("harga"));
      if (harga === null) { return flash("Harga tawaran harus angka.", "error"); }
      if (item === null) { return flash("Lot tidak ditemukan.", "error"); }
      if (item.status !== "lelang") { return flash("Lot ini sedang tidak dilelang.", "error"); }
      var pertama = item.penawar === "-";
      if (pertama && harga < item.harga_awal) {
        flash("Tawaran pertama minimal harga awal " + rp(item.harga_awal) + "/kg.", "error");
      } else if (!pertama && harga <= item.tawaran) {
        flash("Tawaran harus lebih tinggi dari " + rp(item.tawaran) + "/kg.", "error");
      } else {
        riwayat.push({ kode: kode, penawar: penawar, harga: harga, lama_harga: item.tawaran, lama_penawar: item.penawar });
        item.tawaran = harga;
        item.penawar = penawar;
        flash(penawar + " menawar " + rp(harga) + "/kg untuk lot " + kode + ".", "ok");
      }
    },
    palu: function (kode) {
      var item = cariItem(lots, kode);
      if (item === null) { flash("Lot tidak ditemukan.", "error"); }
      else if (item.status !== "lelang") { flash("Lot ini sedang tidak dilelang.", "error"); }
      else if (item.penawar === "-") { flash("Belum ada tawaran, lelang belum bisa diketok.", "error"); }
      else {
        item.status = "terjual";
        flash("Palu diketok! Lot " + kode + " terjual kepada " + item.penawar + " seharga " + rp(item.tawaran * item.berat) + ".", "ok");
      }
    },
    batal: function () {
      var atas = riwayat.peek();
      if (atas === null) { return flash("Belum ada tawaran untuk dibatalkan.", "info"); }
      var item = cariItem(lots, atas.kode);
      if (item === null) { riwayat.pop(); flash("Lotnya sudah dihapus, catatan tawaran dibuang.", "info"); }
      else if (item.status !== "lelang") { flash("Tawaran terakhir milik lot yang sudah diketok palu, tidak bisa dibatalkan.", "error"); }
      else {
        riwayat.pop();
        item.tawaran = atas.lama_harga;
        item.penawar = atas.lama_penawar;
        flash("Tawaran " + atas.penawar + " (" + rp(atas.harga) + ") dibatalkan.", "ok");
      }
    }
  };

  // ---------- TAMPILAN ----------
  function sel(c) { return c ? " selected" : ""; }
  function chk(c) { return c ? " checked" : ""; }
  function dis(c) { return c ? " disabled" : ""; }
  function radio(nama, val, cek, teks) {
    return '<label><input type="radio" name="' + nama + '" value="' + val + '"' + chk(cek) + "><span>" + teks + "</span></label>";
  }

  function render() {
    var data = olah(), aktif = lotAktif(), f = filt;
    var terjual = 0, nilaiTotal = 0;
    lots.forEach(function (l) { if (l.status === "terjual") { terjual++; nilaiTotal += l.tawaran * l.berat; } });
    var ant = [];
    antrean.tampil().forEach(function (a) { var it = cariItem(lots, a.kode); if (it) { ant.push(it); } });
    var riw = riwayat.tampil();
    var h = '<div class="tata">';

    // sidebar
    h += '<aside class="sisi"><div class="merek"><img src="' + IMG + '" alt="Ikan"></div>';
    h += '<form id="filter" class="filter" autocomplete="off"><h2>Cari lot</h2>';
    h += '<input class="fl-input" name="q" value="' + esc(f.q) + '" placeholder="Ketik jenis, nelayan, kode..." aria-label="Kata kunci">';
    h += '<label class="fl-sel"><span>Cari di kolom</span><select name="field">' + FIELD.map(function (x) { return '<option value="' + x + '"' + sel(f.field === x) + ">" + LABEL[x] + "</option>"; }).join("") + "</select></label>";
    h += '<fieldset><legend>Metode pencarian</legend><div class="pilih">';
    h += '<label><input type="radio" name="metode" value="linear"' + chk(f.metode !== "binary") + '><span><i class="tit">Linear Search<small>mengandung kata</small></i></span></label>';
    h += '<label><input type="radio" name="metode" value="binary"' + chk(f.metode === "binary") + '><span><i class="tit">Binary Search<small>cocok persis</small></i></span></label></div></fieldset>';
    h += '<fieldset><legend>Urutkan berdasarkan</legend><div class="pilih dua-kol">' + radio("urut", "", !f.urut, "Urutan asli");
    FIELD.forEach(function (x) { h += radio("urut", x, f.urut === x, LABEL[x]); });
    h += "</div></fieldset>";
    h += '<fieldset><legend>Arah</legend><div class="pilih dua-kol">' + radio("arah", "naik", f.arah !== "turun", "Naik") + radio("arah", "turun", f.arah === "turun", "Turun") + "</div></fieldset>";
    h += '<fieldset><legend>Algoritma sorting</legend><div class="pilih dua-kol">' + radio("algo", "insertion", f.algo !== "merge", "Insertion") + radio("algo", "merge", f.algo === "merge", "Merge") + "</div></fieldset>";
    h += '<div class="fl-aksi"><button class="btn terang">Terapkan</button><a class="btn pucat" href="#" data-reset>Reset</a></div></form>';
    h += '<div class="ringkas"><div><b data-hitung>' + lots.length + "</b><small>Lot</small></div><div><b data-hitung>" + ant.length + "</b><small>Antre</small></div>";
    h += "<div><b data-hitung>" + terjual + '</b><small>Terjual</small></div><div class="lebar"><b>' + rp(nilaiTotal) + "</b><small>Nilai transaksi</small></div></div>";
    h += '<button type="button" class="btn koral lebar" data-buka="dlg-daftar">+ Daftarkan lot baru</button></aside>';

    // papan lelang
    h += '<main class="utama"><section class="papan' + (aktif ? "" : " sepi") + '"><div class="laut" aria-hidden="true">';
    [["8%", "7s", "10px", "0s"], ["22%", "9s", "16px", "2s"], ["41%", "6s", "8px", "1s"], ["63%", "10s", "14px", "3s"], ["80%", "8s", "11px", "1.5s"]].forEach(function (g) {
      h += '<i class="gel" style="--x: ' + g[0] + "; --d: " + g[1] + "; --s: " + g[2] + "; --w: " + g[3] + '"></i>';
    });
    h += '<svg class="renang" viewBox="0 0 64 32"><use href="#ikan"/></svg><svg class="renang dua" viewBox="0 0 64 32"><use href="#ikan"/></svg>';
    h += '<svg class="ombak" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 30C150 0 300 60 450 30S750 0 900 30 1050 60 1200 30 1350 0 1500 30 1650 60 1800 30V60H0z"/></svg>';
    h += '<svg class="ombak b" viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 30C150 60 300 0 450 30S750 60 900 30 1050 0 1200 30 1350 60 1500 30 1650 0 1800 30V60H0z"/></svg></div>';

    if (aktif) {
      var pertama = aktif.penawar === "-";
      h += '<div class="papan-isi"><div class="lot-info"><span class="live"><i></i> Lelang berjalan</span><p class="kode">LOT ' + esc(aktif.kode) + "</p>";
      h += "<h1>" + esc(aktif.jenis) + '</h1><p class="nel">' + esc(aktif.nelayan) + "</p><dl>";
      h += "<div><dt>Berat</dt><dd>" + aktif.berat + " kg</dd></div><div><dt>Harga awal</dt><dd>" + rp(aktif.harga_awal) + "</dd></div></dl></div>";
      h += '<div class="harga"><small>Tawaran tertinggi per kg</small><div class="led" data-nilai="' + aktif.tawaran + '">' + rp(aktif.tawaran) + "</div>";
      h += '<p class="pemenang">' + (pertama ? "Belum ada tawaran. Mulai dari harga awal." : "Penawar tertinggi: <b>" + esc(aktif.penawar) + "</b>") + "</p>";
      h += '<p class="total">Nilai lot saat ini <b>' + rp(aktif.tawaran * aktif.berat) + "</b></p></div></div>";

      h += '<form data-act="tawar" data-kode="' + esc(aktif.kode) + '" class="tawar" id="form-tawar" data-sekarang="' + aktif.tawaran + '" data-berat="' + aktif.berat + '" data-pertama="' + (pertama ? 1 : 0) + '">';
      h += '<label><span>Nama penawar</span><input name="penawar" placeholder="Nama atau perusahaan"></label>';
      h += '<label><span>Harga per kg (Rp)</span><input name="harga" type="number" id="harga-tawar" min="1" required placeholder="' + (aktif.tawaran + (pertama ? 0 : 1)) + '"></label>';
      h += '<div class="tangga"><span>Naikkan</span><button type="button" data-tambah="1000">+1.000</button><button type="button" data-tambah="2500">+2.500</button><button type="button" data-tambah="5000">+5.000</button><button type="button" data-tambah="10000">+10.000</button></div>';
      h += '<p class="pratinjau" id="pratinjau"></p><div class="aksi-tawar"><button class="btn koral">Kirim tawaran</button>';
      h += '<button type="button" class="btn emas" data-buka="dlg-palu"' + dis(pertama) + '><svg viewBox="0 0 24 24" width="18" height="18"><use href="#palu"/></svg> Ketuk palu</button></div></form>';
    } else {
      h += '<div class="papan-isi kosong-isi"><div><span class="live diam"><i></i> Menunggu</span><h1>Belum ada lelang berjalan</h1><p class="nel">';
      h += ant.length ? "Lot berikutnya: <b>" + esc(ant[0].jenis) + "</b> (" + esc(ant[0].kode) + ") dari " + esc(ant[0].nelayan) + "." : "Antrean kosong. Daftarkan lot baru dari panel kiri.";
      h += '</p><form data-act="buka"><button class="btn koral"' + dis(!ant.length) + ">Buka lelang berikutnya</button></form></div></div>";
    }
    h += "</section>";

    // antrean + buku tawaran
    h += '<div class="dua"><section class="kartu dermaga"><div class="jdl-bar"><h2>Antrean Lelang</h2><span class="tag">Queue &middot; FIFO</span></div>';
    h += '<p class="ket">Lot yang datang lebih dulu dilelang lebih dulu.</p>';
    if (ant.length) {
      h += '<ol class="kapal-list">';
      ant.forEach(function (l, i) {
        h += '<li class="kapal' + (i === 0 ? " depan" : "") + '" style="--i: ' + i + '"><b class="no">' + (i + 1) + '</b><img src="' + IMG + '" alt="">';
        h += "<div><b>" + esc(l.jenis) + "</b><small>" + esc(l.kode) + " &middot; " + l.berat + " kg &middot; " + rp(l.harga_awal) + "/kg</small></div>";
        h += (i === 0 ? "<em>Giliran berikutnya</em>" : "") + "</li>";
      });
      h += "</ol>";
    } else {
      h += '<p class="kosong">Tidak ada lot yang mengantre.</p>';
    }
    h += '<form data-act="buka"><button class="btn garis lebar"' + dis(!ant.length || aktif) + ">Buka lelang berikutnya</button></form>";
    if (aktif && ant.length) { h += '<p class="catatan-kecil">Ketuk palu lot ' + esc(aktif.kode) + " dulu untuk membuka lot berikutnya.</p>"; }
    h += "</section>";

    h += '<section class="kartu buku"><div class="jdl-bar"><h2>Buku Tawaran</h2><span class="tag">Stack &middot; LIFO</span></div>';
    h += '<p class="ket">Tawaran terbaru ada di atas, dan itu yang dibatalkan lebih dulu.</p>';
    if (riw.length) {
      h += '<ol class="tumpuk">';
      riw.forEach(function (r, i) {
        h += '<li class="trx" style="--i: ' + i + '">' + (i === 0 ? '<em class="atas">Terbaru</em>' : "") + '<span class="kd">' + esc(r.kode) + "</span>";
        h += "<div><b>" + esc(r.penawar) + "</b><small>" + (r.lama_penawar === "-" ? "tawaran pembuka" : "naik " + rp(r.harga - r.lama_harga)) + "</small></div>";
        h += '<span class="hrg">' + rp(r.harga) + "</span></li>";
      });
      h += "</ol>";
    } else {
      h += '<p class="kosong">Belum ada tawaran masuk.</p>';
    }
    h += '<form data-act="batal"><button class="btn garis lebar">Batalkan tawaran terakhir (Undo)</button></form></section></div>';

    // daftar lot
    h += '<section class="kartu" id="daftar"><div class="jdl-bar"><h2>Daftar Lot <span class="jml">' + data.length + " dari " + lots.length + "</span></h2></div>";
    if (f.q || f.urut) {
      h += '<p class="catatan">';
      if (f.q) { h += "Mencari <b>&quot;" + esc(f.q) + "&quot;</b> di kolom <b>" + LABEL[f.field] + "</b> dengan <b>" + (f.metode === "binary" ? "Binary" : "Linear") + " Search</b>. "; }
      if (f.urut) { h += "Diurutkan menurut <b>" + LABEL[f.urut] + "</b> (" + (f.arah === "turun" ? "turun" : "naik") + ") dengan <b>" + (f.algo === "merge" ? "Merge" : "Insertion") + " Sort</b>. "; }
      h += '<a href="#" data-reset>Hapus filter</a></p>';
    }
    if (data.length) {
      h += '<ul class="lot-list">';
      data.forEach(function (l, i) {
        h += '<li class="lot s-' + l.status + '" style="--w: ' + WARNA[i % 6] + "; --i: " + i + '"><div class="ikon"><img src="' + IMG + '" alt=""></div>';
        h += '<div class="nama"><b>' + esc(l.jenis) + "</b><small>" + esc(l.kode) + " &middot; " + esc(l.nelayan) + "</small></div>";
        h += '<div class="ang"><small>Berat</small><b>' + l.berat + " kg</b></div><div class=\"ang\"><small>Harga awal</small><b>" + rp(l.harga_awal) + "</b></div>";
        h += '<div class="ang"><small>' + (l.status === "terjual" ? "Harga jual" : "Tawaran") + "</small><b>" + rp(l.tawaran) + "</b>" + (l.penawar !== "-" ? '<small class="pnw">' + esc(l.penawar) + "</small>" : "") + "</div>";
        h += '<span class="status">' + STATUS[l.status] + '</span><div class="aksi-lot">';
        if (l.status === "terjual") {
          h += '<form data-act="hapus" data-kode="' + esc(l.kode) + '"><button class="hapus" data-konfirm="Hapus lot ' + esc(l.kode) + ' dari catatan?" title="Hapus dari catatan" aria-label="Hapus">&times;</button></form>';
        }
        h += "</div></li>";
      });
      h += "</ul>";
    } else {
      h += '<p class="kosong besar">Tidak ada lot yang cocok dengan filter.</p>';
    }
    h += "</section></main></div>";

    // dialog
    if (aktif) {
      h += '<dialog id="dlg-palu" class="dlg"><form data-act="palu" data-kode="' + esc(aktif.kode) + '" class="dlg-isi"><div class="palu-ikon"><svg viewBox="0 0 24 24"><use href="#palu"/></svg></div>';
      h += "<h3>Ketuk palu lot " + esc(aktif.kode) + "?</h3><p>" + esc(aktif.jenis) + " seberat " + aktif.berat + " kg akan terjual kepada <b>" + esc(aktif.penawar) + "</b> seharga " + rp(aktif.tawaran) + "/kg.</p>";
      h += '<p class="besar-total">' + rp(aktif.tawaran * aktif.berat) + '</p><div class="dlg-aksi"><button type="button" class="btn garis" data-tutup>Belum</button><button class="btn emas">Ketuk palu!</button></div></form></dialog>';
    }
    h += '<dialog id="dlg-daftar" class="dlg"><form data-act="daftar" class="dlg-isi kiri"><h3>Daftarkan Lot Baru</h3><p>Lot akan masuk ke belakang antrean lelang.</p>';
    h += '<label><span>Jenis ikan</span><input name="jenis" placeholder="Contoh: Layang" required></label>';
    h += '<label><span>Nelayan / kapal</span><input name="nelayan" placeholder="Contoh: Pak Budi (KM Harapan)" required></label>';
    h += '<div class="dua-kol"><label><span>Berat (kg)</span><input name="berat" type="number" min="1" required></label><label><span>Harga awal / kg (Rp)</span><input name="harga_awal" type="number" min="1" required></label></div>';
    h += '<div class="dlg-aksi"><button type="button" class="btn garis" data-tutup>Batal</button><button class="btn koral">Daftarkan</button></div></form></dialog>';

    root.innerHTML = h;
    perbarui();
    var led = root.querySelector(".led[data-nilai]");
    if (led) { hitung(led, parseInt(led.dataset.nilai, 10), true, 250); }
    root.querySelectorAll("[data-hitung]").forEach(function (el) { hitung(el, parseInt(el.textContent, 10), false, 300); });
  }

  // ---------- INTERAKSI ----------
  function perbarui() {
    var form = document.getElementById("form-tawar"), input = document.getElementById("harga-tawar"), pr = document.getElementById("pratinjau");
    if (!form || !input || !pr) { return; }
    var sekarang = parseInt(form.dataset.sekarang, 10), berat = parseInt(form.dataset.berat, 10);
    var minimal = form.dataset.pertama === "1" ? sekarang : sekarang + 1;
    var harga = parseInt(input.value, 10);
    if (isNaN(harga)) { pr.textContent = "Minimal " + rp(minimal) + "/kg"; pr.className = "pratinjau"; return; }
    if (harga < minimal) {
      pr.textContent = "Terlalu rendah. Minimal " + rp(minimal) + "/kg";
      pr.className = "pratinjau salah";
    } else {
      pr.textContent = rp(harga) + "/kg x " + berat + " kg = " + rp(harga * berat) + " (naik " + rp(harga - sekarang) + ")";
      pr.className = "pratinjau";
    }
  }

  function hitung(el, target, awalan, tunda) {
    if (reduce || isNaN(target) || target === 0) { return; }
    var mulai = null;
    el.textContent = awalan ? rp(0) : "0";
    function langkah(t) {
      if (mulai === null) { mulai = t; }
      var p = Math.min((t - mulai) / 900, 1), v = target * (1 - Math.pow(1 - p, 3));
      el.textContent = awalan ? rp(v) : String(Math.round(v));
      if (p < 1) { requestAnimationFrame(langkah); }
    }
    setTimeout(function () { requestAnimationFrame(langkah); }, tunda);
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    var rst = t.closest("[data-reset]");
    if (rst) {
      e.preventDefault();
      filt = { q: "", field: "kode", metode: "linear", urut: "", arah: "naik", algo: "insertion" };
      render();
      return;
    }
    var tambah = t.closest("[data-tambah]"), form = document.getElementById("form-tawar"), input = document.getElementById("harga-tawar");
    if (tambah && form && input) {
      var sekarang = parseInt(form.dataset.sekarang, 10);
      var basis = Math.max(parseInt(input.value, 10) || 0, sekarang);
      input.value = basis + parseInt(tambah.dataset.tambah, 10);
      perbarui();
      input.focus();
      return;
    }
    var buka = t.closest("[data-buka]");
    if (buka) {
      var dlg = document.getElementById(buka.dataset.buka);
      if (dlg && dlg.showModal) { dlg.showModal(); var f = dlg.querySelector("input"); if (f) { f.focus(); } }
      return;
    }
    var tutup = t.closest("[data-tutup]");
    if (tutup) { tutup.closest("dialog").close(); return; }
    if (t.tagName === "DIALOG") { t.close(); return; }
    var konfirm = t.closest("[data-konfirm]");
    if (konfirm && !confirm(konfirm.dataset.konfirm)) { e.preventDefault(); }
  });

  document.addEventListener("input", function (e) {
    if (e.target.id === "harga-tawar") { perbarui(); }
  });
  document.addEventListener("change", function (e) {
    var fl = document.getElementById("filter");
    if (fl && fl.contains(e.target) && e.target.matches("input[type=radio], select")) { bacaFilter(fl); render(); }
  });

  document.addEventListener("submit", function (e) {
    var form = e.target;
    e.preventDefault();
    if (form.id === "filter") {
      bacaFilter(form);
      render();
      var d = document.getElementById("daftar");
      if (d) { d.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
      return;
    }
    var fn = aksi[form.dataset.act];
    if (fn) { fn(form.dataset.kode, new FormData(form)); }
    simpan();
    render();
  });

  muat();
  render();
})();
