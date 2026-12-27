import type { IsiPoster } from '~/utils/blocks'

/** Isi poster sekolah (butir PKKS 13.4, 14.4, 14.6). Nama, alamat, dan logo diambil dari Profil. */

const garis = (d: string) => `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</g>`
const MATA = '<circle cx="34" cy="42" r="5.5"/><circle cx="66" cy="42" r="5.5"/>'
const muka = (warna: string, mata: string, mulut: string, tambahan = '') =>
  `<g transform="scale(.24)"><circle cx="50" cy="50" r="46" fill="${warna}"/><g fill="#2b2b3a">${mata.includes('circle') ? MATA : ''}</g><path d="${mata.replace(/.*circle /, '')}${mulut}" fill="none" stroke="#2b2b3a" stroke-width="5" stroke-linecap="round"/>${tambahan}</g>`

/** Isi <svg viewBox="0 0 24 24">. Seluruhnya konstanta, bukan masukan pengguna. */
export const IKON_POSTER: Record<string, string> = {
  senang: muka('#ffd23f', 'circle ', 'M28 60Q50 84 72 60'),
  sedih: muka('#7db7f0', 'circle ', 'M32 72Q50 54 68 72', '<path d="M70 52c5 7 7 10 7 13a6 6 0 0 1-12 0c0-3 2-6 5-13z" fill="#2f6fc0"/>'),
  marah: muka('#f47c6c', 'circle M25 28L42 35M75 28L58 35', 'M34 70Q50 60 66 70'),
  takut: muka('#b79ae8', 'circle M26 31L40 26M74 31L60 26', 'M34 68q5-7 10 0t10 0t10 0'),
  kecewa: muka('#f5a95a', 'M28 42h12M60 42h12', 'M36 70L64 66'),
  tenang: muka('#86d1a0', 'M27 42q7 7 14 0M59 42q7 7 14 0', 'M36 62Q50 72 64 62'),
  stop: garis('<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8z"/><path d="M9 9v6M15 9v6"/>'),
  angin: garis('<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5"/>'),
  kata: garis('<path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/><path d="M9 11h8M9 14h5"/>'),
  tolong: garis('<circle cx="8" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20c0-4 3-6 6-6s6 2 6 6M15 14c4-.5 7 2 7 5"/>'),
  lari: garis('<path d="M4 12h14M12 5l7 7-7 7"/>'),
  silang: garis('<circle cx="12" cy="12" r="10"/><path d="M8 8l8 8M16 8l-8 8"/>'),
  naik: garis('<path d="M12 21V4M6 10l6-6 6 6"/>'),
  suara: garis('<path d="M4 9v6h4l6 5V4L8 9zM18 9c1.5 2 1.5 4 0 6"/>'),
  kalender: garis('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
  wajah: garis('<circle cx="12" cy="12" r="10"/><path d="M8 14c2 3 6 3 8 0M9 9h.01M15 9h.01"/>'),
  air: garis('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>'),
  baju: garis('<path d="M8 3L2 7l3 4 2-1v11h10V10l2 1 3-4-6-4c-1 3-7 3-8 0z"/>'),
  bersih: garis('<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z"/>'),
  sabun: garis('<path d="M7 11V9a5 5 0 0 1 10 0v2M5 11h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM12 4V2M9 16h6"/>'),
  rokok: garis('<path d="M2 15h15v4H2zM20 15v4M13 15v4M17 11c0-3-4-2-4-5M21 11c0-4-3-4-3-7"/>'),
  vape: garis('<rect x="8" y="9" width="8" height="13" rx="2"/><path d="M10 9V5h4v4M12 14v3"/>'),
  pil: garis('<path d="M4 13l9-9a5 5 0 0 1 7 7l-9 9a5 5 0 0 1-7-7zM8.5 8.5l7 7"/>'),
  hp: garis('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  bola: garis('<circle cx="12" cy="12" r="10"/><path d="M12 7l5 4-2 5H9l-2-5zM12 2v5M22 11l-5 0M2 11h5M9 16l-3 4M15 16l3 4"/>'),
  buku: garis('<path d="M12 6c-3-2-6-2-10-1v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1zM12 6v14"/>'),
  musik: garis('<circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M9 18V5l12-2v13"/>'),
  daun: garis('<path d="M5 21c0-10 5-17 16-18 0 11-6 16-14 14M5 21c2-5 5-8 9-11"/>'),
  meja: garis('<path d="M2 8h20M5 8v12M19 8v12M9 20a3 3 0 0 1 6 0M12 15.5v-.01"/>'),
  kaca: garis('<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M4 12h16M7 7l2 2"/>'),
  jam: garis('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
  kumpul: garis('<path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  asap: garis('<path d="M4 18c3-3 5 3 8 0s5 3 8 0M4 13c3-3 5 3 8 0s5 3 8 0M4 8c3-3 5 3 8 0s5 3 8 0"/>'),
  tas: garis('<rect x="5" y="8" width="14" height="13" rx="2"/><path d="M9 8V5a3 3 0 0 1 6 0v3M3 3l18 18"/>'),
}

export const POSTER = {
  perasaan: {
    warna: '#2f4b9b', aksen: '#ffd66b', latar: '#eaf0ff', judul: 'Semua Perasaan Itu Wajar', skala: 1.08,
    sub: 'Senang, sedih, marah, atau takut, semuanya boleh dirasakan. Yang penting, kita tahu cara menghadapinya.',
    bagian: [
      { judul: 'Hari ini kamu merasa apa?', kolom: 6, kartu: [['senang', 'Senang'], ['sedih', 'Sedih'], ['marah', 'Marah'], ['takut', 'Takut'], ['kecewa', 'Kecewa'], ['tenang', 'Tenang']] },
      { judul: 'Saat perasaanmu terasa berat', kolom: 2, mendatar: true, kartu: [
        ['stop', '1. Berhenti sejenak', 'Jangan langsung berteriak, memukul, atau membanting barang.'],
        ['angin', '2. Tarik napas', 'Hirup pelan sambil menghitung sampai 4, lalu embuskan pelan. Ulangi 5 kali.'],
        ['kata', '3. Sebutkan perasaanmu', '“Aku merasa sedih karena tidak diajak bermain.”'],
        ['tolong', '4. Minta bantuan', 'Bercerita kepada orang dewasa yang dipercaya itu tanda berani.']] },
      { judul: 'Jadi teman yang baik', kolom: 3, kartu: [
        ['wajah', 'Sapa dan ajak', 'Ajak teman yang sendirian untuk ikut bermain.'],
        ['kata', 'Dengarkan', 'Dengarkan ceritanya. Jangan menertawakan atau menyebarkannya.'],
        ['tolong', 'Laporkan', 'Jika teman diganggu atau sangat sedih, beri tahu guru.']] },
    ],
    pesan: '**Jangan dipendam.** Kalau sedih atau takut berhari-hari, susah tidur, atau tidak mau sekolah, segera ceritakan.',
  },
  tubuhku: {
    warna: '#0f6b63', aksen: '#ffcf8a', latar: '#e6f5f1', judul: 'Tubuhku Berharga, Aku Menjaganya',
    sub: 'Mengenal, merawat, dan melindungi tubuh sendiri adalah kebiasaan anak hebat.',
    bagian: [
      { judul: 'Bagian pribadi hanya milikku', teks: 'Bagian tubuh yang tertutup baju renang adalah **bagian pribadi**. Orang lain tidak boleh melihat, menyentuh, atau memotretnya. Pemeriksaan oleh petugas kesehatan dilakukan dengan didampingi orang tua.' },
      { judul: 'Kalau ada yang membuatmu tidak nyaman', kolom: 3, kartu: [
        ['silang', 'TIDAK!', 'Katakan dengan suara keras dan tegas.'],
        ['lari', 'PERGI', 'Segera menjauh ke tempat yang ramai dan aman.'],
        ['kata', 'CERITA', 'Beri tahu orang dewasa yang kamu percaya. Ini bukan salahmu.']] },
      { judul: 'Tubuhku sedang bertumbuh', kolom: 4, catatan: 'Pubertas itu wajar. Waktunya berbeda pada setiap anak, jadi jangan saling mengejek.', kartu: [
        ['naik', 'Makin tinggi', 'Badan tumbuh lebih cepat.'],
        ['suara', 'Suara berubah', 'Terutama pada anak laki-laki.'],
        ['kalender', 'Menstruasi', 'Dialami anak perempuan saat pubertas.'],
        ['wajah', 'Muncul jerawat', 'Cuci muka dengan lembut.']] },
      { judul: 'Merawat kebersihan tubuh', kolom: 2, mendatar: true, kartu: [
        ['air', 'Mandi 2 kali sehari', 'Lalu keringkan badan dengan handuk.'],
        ['baju', 'Ganti pakaian dalam', 'Setiap hari dan saat terasa lembap.'],
        ['sabun', 'Cuci tangan pakai sabun', 'Setelah dari toilet dan sebelum makan.'],
        ['bersih', 'Saat menstruasi', 'Ganti pembalut setiap 4 jam atau saat sudah penuh.']] },
    ],
  },
  tolak: {
    warna: '#8a2846', aksen: '#ffd76e', latar: '#fff0ee', judul: 'Aku Berani Bilang TIDAK', skala: 1.12,
    sub: 'Rokok, narkoba, dan gawai berlebihan bisa membuat kecanduan. Lebih mudah menolak sejak awal.',
    bagian: [
      { judul: 'Kenali bahayanya', kolom: 2, mendatar: true, kartu: [
        ['rokok', 'Rokok', 'Merusak paru-paru dan jantung. Asapnya juga berbahaya bagi orang di sekitar.'],
        ['vape', 'Rokok elektrik', 'Rasanya manis, tetapi umumnya mengandung nikotin yang membuat kecanduan.'],
        ['pil', 'Narkoba', 'Merusak otak dan masa depan. Jangan terima obat atau permen dari orang asing.'],
        ['hp', 'Gawai berlebihan', 'Mata lelah, kurang tidur, dan sulit berkonsentrasi saat belajar.']] },
      { judul: 'Cara menolak ajakan', kolom: 3, kartu: [
        ['silang', '1. Tolak', '“Tidak, terima kasih. Aku tidak mau.”'],
        ['lari', '2. Tinggalkan', 'Tidak perlu berdebat. Pergi dari tempat itu.'],
        ['kata', '3. Laporkan', 'Ceritakan kepada orang tua atau guru.']] },
      { judul: 'Lebih seru dengan kegiatan ini', kolom: 4, kartu: [['bola', 'Olahraga'], ['buku', 'Membaca'], ['musik', 'Seni dan musik'], ['daun', 'Berkebun']] },
    ],
    pesan: '**Janji pakai gawai:** ada batas waktu yang disepakati dengan orang tua, tidak dipakai saat makan, dan disimpan sebelum tidur.',
  },
  bencana: {
    warna: '#b3401b', aksen: '#ffd76e', latar: '#fff3ea', judul: 'Siaga Gempa dan Kebakaran', skala: 1.22,
    sub: 'Tetap tenang, lindungi diri, dan ikuti arahan guru.',
    bagian: [
      { judul: 'Saat gempa bumi', kolom: 2, mendatar: true, kartu: [
        ['meja', '1. Merunduk', 'Lindungi kepala dan berpegangan pada kaki meja.'],
        ['kaca', '2. Jauhi kaca dan lemari', 'Benda dapat jatuh atau pecah.'],
        ['jam', '3. Tunggu', 'Diam sampai guncangan berhenti.'],
        ['lari', '4. Keluar berbaris', 'Jangan berlari, mendorong, atau kembali.']] },
      { judul: 'Saat kebakaran', kolom: 2, mendatar: true, kartu: [
        ['suara', '1. Teriak “Kebakaran!”', 'Segera beri tahu guru.'],
        ['lari', '2. Keluar', 'Lewat jalan yang jauh dari api.'],
        ['asap', '3. Bila berasap', 'Merunduk dan tutup hidung dengan kain.'],
        ['tas', '4. Tinggalkan barang', 'Jangan kembali untuk mengambilnya.']] },
      { judul: 'Sesudah keluar', kolom: 2, mendatar: true, kartu: [
        ['kumpul', 'Ke TITIK KUMPUL', 'Jauh dari bangunan, pohon besar, dan tiang listrik.'],
        ['tolong', 'Berbaris per kelas', 'Guru menghitung semua murid.']] },
    ],
    pesan: '**Jangan masuk lagi** sebelum kepala sekolah menyatakan aman. Waspadai gempa susulan.',
  },
} satisfies Record<string, IsiPoster>
