#import "../template.typ": thesis, main-matter, back-matter
#show: thesis
#show: main-matter

= CONTOH HALAMAN (DUMMY)

== Latar Belakang

Halaman ini adalah contoh uji sistem untuk memastikan templat, sitasi, dan daftar pustaka terkompilasi dengan baik @alezzi2022photovoltaic[hlm. 1].

#figure(table(columns: 2, [Komponen], [Status uji], [Templat Skripsi], [Siap], [Sitasi contoh], [1 kunci]),
  caption: [Contoh tabel uji sistem]) <tab:contoh>

@tab:contoh menguji penomoran tabel per bab dan rujukan silang.

#show: back-matter
#heading(level: 2, outlined: false)[Daftar Pustaka]
#bibliography("../../../build/references.bib", title: none, style: "apa")
