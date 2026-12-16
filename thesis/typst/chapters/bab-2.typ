#import "../template.typ": placeholder, sumber, sumber-perlu

= KAJIAN TEORI

== Panel Surya

Sel fotovoltaik (PV) atau sel surya merupakan unit dasar dari system pembangkit listrik tenaga surya yang berfungsi mengubah cahaya matahari secara langsung menjadi energi Listrik #cite(<alezzi2022photovoltaic>). Fenomena yang mendasari kerja sel ini, yaitu efek fotovoltaik, pertama kali ditemukan oleh Becquerel pada tahun 1839 saat mempelajari pengaruh Cahaya terhadap sel elektrolit #cite(<razykov2011solar>). Secara fisik, sel surya pada dasarnya adalah diode semikonduktor yang dirancang untuk menghasilkan daya dari Cahaya matahari, sehingga sel ini tergolong perangkat sambungan p-n (#emph[p-n junction)] #cite(<alezzi2022photovoltaic>).

Sambungan p-n pada sel surya tersusun atas material tipe-n yang didoping atom donor sehingga menyumbangkan electrondan material tipe-p yang didoping atom akseptor sehingga menghasilkan hole. Pada strukturnya, lapisan tipe-n dibuat lebih tipis daripada lapisan tipe -p dan diatasnya diberi lapisan antirefleksi #cite(<alezzi2022photovoltaic>). Struktur sel PV sambungan p-n tersebut dapat dilihat pada Gambar 2.1.

#figure(image("../figures/bab2/fig_01.png", width: 82%), caption: [Sel PV sambungan p-n])
#sumber[#cite(<alezzi2022photovoltaic>)]

Satu sel PV hanya menghasilkan tegangan sekitar 0,5 V sehingga tidak layak secara Tunggal untuk Sebagian besar aplikasi. Oleh karena itu, sel-sel tersebut dihubungkan secara seri untuk menaikkan tegangan dan secara parallel untuk menaikkan arus #cite(<alezzi2022photovoltaic>).

=== Efek Fotovoltaik

Efek fotovoltaik pertama kali diamati pada tahun 1839 oleh Alexandre Edmond Bacquerel, seorang fisikawan muda asal prancis, Ketika melakukan eksperimen elektrokiia dengan elektroda perak dan platina yang disinari matahari #cite(<lameirinhas2022photovoltaic>). Pada tahun 1905, einstein mengemukakan teori efek fotolistrik yang menyatakan bahwa foton harus memiliki frekuensi minimum tertentu agar dapat membebaskan electron, dan atas teori tersebut ia menerima hadiah nobel fisika tahun 1921. Selanjutnya, Russell Ohl menemukan daerah tipe-n dan tipe-p pada silikon serta efek fotolistrik pada sambungan p-n, lalu pada tahun 1940 mengembangkan sel surya silikon pertama di Bell Labs. Pada tahun 1954, Calvin Fuller mengembangkan proses doping silikon dan rekannya, Geral Pearso, membuat diode sambungan p-n dengan efisiensi sekitar 6% #cite(<lameirinhas2022photovoltaic>)

Efek fotovoltaik pada sel surya berlangsung melalui tiga tahap. Pertama, foton dengan energi lebih besar dari celah pita (Eg) diserap dan mengeksitasi electron dari pita valensi ke pita konduksi sehingga terbentuk pasangan electron-#emph[hole], sedangkan kelebihan energi foto terdisipasi sebagai panas. Kedua , electron dan #emph[hole] dipisahkan melalui sambungan, dengan #emph[hole]  mengalir keluar melalui daerah p dan elektron melalui daerah n. Ketiga, elektron melewati rangkaian luar, melakukan kerja, lalu bergabung Kembali dengan hole #cite(<alezzi2022photovoltaic>). Pemisahan pembawa muatan tersebut terjadi karena adanya medan Listrik internal yang mengarah dari sisi n ke sisi p dan hanya terdapat pada daerah transisi yang tipis di sekitar sambungan #cite(<lameirinhas2022photovoltaic>).

Pemisahan elektron dan hole menimbulkan tegangan positif dari sisi p ke sisi n. Apabila rangkaian dalam terbuka, tegangan ini muncul sebagai tegangan rangkaian terbuka (V0 c), sedangkan apabila rangkaian dihubung singkat, pembawa muatan mengalir dari n ke p melalui jalur luar dan menghasilkan arus hubung singkat (Isc). Saat sel disinari, ars yang dibangkitkan Cahaya kurang lebih sama dengan Isc, dan daya Listrik dihasilkan ketika tegangan dan arus sama-sama bernilai positif #cite(<lameirinhas2022photovoltaic>). Proses pembangkitan arus pada sel PV saat disinari ditunjukkan pada Gambar 2.2.

#figure(image("../figures/bab2/fig_02.png", width: 82%), caption: [Sel PV saat disinari])
#sumber[#cite(<alezzi2022photovoltaic>)]

=== Tipe Panel Surya

Berdasarkan material penysunnya, sel pv dikelompokkan menjadi tiga golongan, yaitu silikon Kristal, lapis tipis (thin film), dan kombinasi nanop teknologi dengan semikonduktor #cite(<ayadi2022photovoltaic>). Generasi pertama sel pv didasarkan pad alapoisan silikon Kristal yang tebal, baik monokristalin maupun polikristalin, serta gallium arsnida (GaAs) satu sambungan, yang seluruhnya merupakan sel berbasis sambungan p-n #cite(<pastuszak2022photovoltaic>). Silikon Kristal sendiri dibedakan menjadi monokristalin dan polikristalin berdasarkan jumlah Kristal yang menysun satu sel #cite(<ayadi2022photovoltaic>). Jenis-jenis sel surya beserta perkembangannya dapat dilihat pada gambar 2.3

#sumber-perlu[Sisipkan Figure 2 dari Pastuszak & Węgierek (2022)]

#emph[Gambar 2.3 Jenis-jenis sel surya dan perkembangannya (sumber: Pastuszak & Węgierek, 2022)]

Sel surya monokristali dibuat dari wafer silikon Kristal Tunggal. Balok silikonnya ditumbuhkan dari benih (seed) monokristalin berukuran kecil melalui proses Czochralski, kemudian dipotong menjadi wafer, dengan material dasar yang umumnnya berupa silikon tipe-p yang didoping boron #cite(<pastuszak2022photovoltaic>). Sebagian besar sel surya silikon komersial menggunakan wafer Kristal Tunggal yang didopin boron dengan tebal sekitar 400 µm #cite(<razykov2011solar>).

Sel surya polikristalin atau multikristalin dibuat dengan cara melelehkan silikon berkemurnian tinggi, lalu mengkristalkannya di dalam wadah (#emph[Crucible]) berukuran besar melalui proses pemadatan terarah (#emph[directional solidification]). Karena tidak ada orientasi Kristal acuan yang diterapkan dalam proses ini, material yang dihasilkan tersusun atas butiran (#emph[grain]) dengan orientasi yang berbeda-beda #cite(<pastuszak2022photovoltaic>). Proses pembuatan balok silikon monokristalin dan multikristalin ditunjukkan pada gambar 2.4.

#sumber-perlu[Sisipkan Figure 4 dari Pastuszak & Węgierek (2022)]

#emph[Gambar 2.4 (a) Proses Czochralski untuk balok monokristalin dan (b) proses pemadatan terarah untuk balok multikristalin (sumber: Pastuszak & Węgierek, 2022)]

Sel surya lapis tipis merupakan generasi kedua sel PV yang dikembangkan sebagai alternatif berbiaya lebih rendah dari silikon Kristal dan memiliki sifat mekanis  yang mendukung penggunaan fleksibel #cite(<pastuszak2022photovoltaic>). Panel lapis tipis dibuat dari silikon amorf (a-Si), kombinasi silikon amorf dan mikrokristalin, senyawa CIS/CIGS, cadmium telurida (CdTe), dan material sejenis #cite(<ayadi2022photovoltaic>). Pada sel lapis tipis berbasis a-Si, lapisan penyerap Cahaya hanya setebal sekitar 10 µm dan umumnya dideposisikan dengan metode #emph[plasma-enhanced chemical vapour deposition] (PECVD) pada suhu sekitar 150-300 °C #cite(<pastuszak2022photovoltaic>)

=== Faktor yang Memengaruhi Kinerja Panel Surya

Kinerja modul PV bergantung pada kondisi lingkungan tempa modul tersebut beroperasi, terutama iradiasi dan suhu sel #cite(<kurtz2000outdoor>). Daya keluaran sel surya diperngaruhi oleh banyak factor masukan, seperti efek bayangan, material PV yang digunakan, suhu , intensitas radiasi yang diterima, resistansi parasitik, kondisi cuaca, desain sel surya (misalnya p-i-n atau heterojunction ganda), Tingkat doping, serta sifat dan kualitas material #cite(<alezzi2022photovoltaic>)

Daya keluaran sel surya menignkat siring dengan meningkatnya intensitas radiasi matahari #cite(<alezzi2022photovoltaic>). Dalam pemodelan sel surya, arus hubung singkat diasumsikan memiliki hubunga linear dengan iradiasi, yaitu Isc(G) = (G/Gref) · Isc,ref, sedangkan tegangan rangkaian terbuka memiliki ketergantungan logaritmik terhadap iradiasi #cite(<lameirinhas2022photovoltaic>). Pengaruh intensitas radiasi dan suhu terhadap karakteristik P-V sel surya ditunjukkan pada Gambar 2.6.

#sumber-perlu[Sisipkan Figure 9 dari Al-Ezzi & Ansari (2022)]

#emph[Gambar 2.6 (a) Pengaruh intensitas radiasi terhadap karakteristik P–V sel surya GaAs sambungan tunggal, (b) pengaruh suhu terhadap kurva P–V sel PV GaAs sambungan tunggal pada kondisi AM 1.5 (sumber: Al-Ezzi & Ansari, 2022)]

Kompromi paling serius dala kondisi acuan standar adalah pemberian rating sel atau modul PV pada suhu 25 °C, padahal modul umumnnya beroperasi pada suhu 40 – 70 °C dalam kondisi langit cerah #cite(<emery1999rating>). Kenaikan suhu menyebabkan tegangan rangakaian terbuka dan factor pengisian menurun secara signifikan karena elektron yang tereksitasi secara termal mulai mendominasi sifat listrik semikonduktor, sedangakan arus hubung singkat hanya meningkat sedikit #cite(<skoplaki2009temperature>)

Karena arus fotogenerasi sebanding dengan iradiasi yang datan dan sebagian besar berhubungan secara linear, sel yang tertutup bayangan sepenuhnya tidak menghasilkan arus, sedangkan sel yang tertutup sebagian menghasilkan arus sebanding dengan persentase bagian sel yang tidak tertutup. Sebagai contoh, sel dengan bayangan 35% hanya menghasilkan 65% dari arus yang mungkin dihasilkan. Pada rangkaian seri, tegangan yang dihasilkan merupakan jumlah tegang seluruh sel, tetapi arusnya mengikuti arus yang terkecil #cite(<lameirinhas2022photovoltaic>). Selain itu, permasalahan yang palking umum pada sel PV adalah kehilangan daya yang drastis akibat kotoran (soiling) pada modul surya di daerah gurun, karena debu menghalangin sinar matahari. Lokasi pemasangan juga menjadi tantangan karena perbedaan radiasi dan suhu antarmusim memengaruhi efisiensi daya #cite(<alezzi2022photovoltaic>). Panel PV yang tertutup bayangan sebagian ditunjukkan pada Gambar 2.7.

#sumber-perlu[Sisipkan Figure 18 dari Marques Lameirinhas et al. (2022)]

#emph[Gambar 2.7 Skema panel fotovoltaik yang tertutup bayangan sebagian (sumber: Marques Lameirinhas et al., 2022)]

== Sistem Pendingin

=== Pendingin Pasif

Teknologi pendinginnan panel PV mencakup sistem aktif dan pasif yang dibedakan berdasarkan kebutuhan energinya. Sistem pendingin pasif memanfaatkan konveksi alami atau konduksi untuk membuat kelebihan panas dari panel PV tanpa mengonsumsi energi tambahan, shingga menjadi solusi yang hemat biaya dan hemat energi #cite(<xu2024novel>). Strategi pendinginan pasif menekan kenaikan suhu PV dengan meningkatkan pelepasan panas atu menyangga beban termal tanpa masukan energi eksternal maupun sumber daya habis pakai selam beroperasi. Berbeda dengan pendinginan aktif, emtode pasif mengandalkan jalu perpndahan panas yang menguntukan dan gaya penggerak dari lingkungan, bukan kendali yang diberikan dari luar #cite(<jin2026engineering>).

Berdaskarn mekanisme fisis dominannya, pendinginan PV pasif daapat dikelompokkan menjadi struktur yang memperkuat konveksi alami, penyangga termal berbasis kalor laten menggunakan material berubah fasa (phase change material/PCM), perpindahan panas berbantuan perubahan fasa melalui pipa kalor (heat pipe) pasif, serta pendigninan yan digerakkan oleh linkungan, seperti pendinginan radiatif, berbasis sorpsi, atau berbantuan penguapan. Pada pendingain konveksi alami, panas yang dihasilkan modul PV memanaskan udara di sekitarnya sehingga timbul aliran apung (#emph[buoyancy]) ke atas di sepanjang pemrukaan belakang modul. Intervensi struktural seperti #emph[vortex generator],  #emph[heat sink] bersirip, braket pemasangan yang dioptimalkan, dan saluran udara berbantuan cerobong digunakan untuk memperkuat aliran tersebut. Karena aliran udaranya bertahan denagn sendirinya akibat perbedaan suhu dan gravitasi, proses pendinginan berlangsung tanpa masukan energi tambahan #cite(<jin2026engineering>). Strategi desain strukturan pendingainan konveksi alami ditunjukkan pada Gambar 2.8

#sumber-perlu[Sisipkan Figure 5 dari Jin et al. (2026), halaman 8]

#emph[Gambar 2.9 Strategi desain struktural pendinginan pasif berbasis konveksi alami (sumber: Jin et al., 2026)]

Pendinginan pasif berbasis perubahan fasa menekan kenaikan suhu PV dengan memanfaatkan efek kalor laten selama transisi fasa material atau proses penguapan, contohnya pendinginan PCM, perpindahan panas berbantuan #emph[heat pipe], dan pendinginan yang digerakkan oleh penguapan air. PCM mengatur suhu PV dengan menyerap kelebihan panas selama transisi padat ke cair dan melepaskannya pada perode yang lebih dingin, sehingga puncak suhu dan tekanan siklus termal pada sel PV dapat ditekan. #emph[Heat pipe] memindahkan panas melalui siklus penguapan-pengembungan internal tanpa daya tambahan, sedangkan pendinginan berbasis penguapan memanfaatkan kalor laten penguapan air yang tinggi untuk membuat panas dari modul PV secaa pasif tanpa masukan energi eksternal #cite(<jin2026engineering>).

#sumber-perlu[Sisipkan Figure 6 dari Jin et al. (2026), halaman 9]

#emph[Gambar 2.10 Strategi pendinginan pasif berbasis perubahan fasa untuk modul PV (sumber: Jin et al., 2026)]

Pendinginan pasif yang digerakkan oleh lingkungan mengatur suhu operasi PV dengan memanfaatkan penyerap panas (#emph[heat sink]) eksternal dari lingkungan atau potensial termodinamika, misalnya pertukaran radiasi gelombang Panjang dengan langit yang dingin, siklus adsorpsi-desorpsi uap air yang dipengaruhi kelembapan udara, dan kontak termal langsung dengan badan air yang besar. Pendingingan radiative melepaskan panas secara pasif dengan memancarakan radiasi termal melalui jendela treansparansi inframerah atmosfer (8-13 um), tempat penyerapan oleh gas-gas atmosfer sangat kecil. Secara umum, pendinginan pasif memiliki konsumsi daya parasitik nol, kebutuhan operasi dan perawatan yang menimal, serta keandalan jangak Panjang yang tinggi, tetap efektivitasnya peka terhadap kondisi iklim, tata letak pemasangan, dan variasi beban termal terhadap waktu #cite(<jin2026engineering>).

=== Pendingin Aktif

Sistem pendingin aktif memerlukan kerja untuk menggerakkan fluida menuju panel PV, misalnya kipas untuk sirkulasi udara dan pompa untuk sikulasi air pada panel guna membuang panas #cite(<xu2024novel>). Strategi pendinginan aktif bertujuan meningkatkan pembuangan panas dari modul fotovoltaik melalui proses yang digerakkan secara eksternal, sehingga pengaturan suhu dapat dilakukan secara kuat dan terkendali. Dengan mengintensifkan konveksi atau memanfaatkan perpindahan panas perubahan fasa, pendinginan aktif dapat menekan suhu sel yang berlebih serta mengurangi ketidakseragaman termal pada kondisi iradiasi dan suhu lingkungan yang tinggi. Pendinginan aktif menggunakan proses yang digerakkan dari luar, seperti udara paksa, sirkulasi cairan, dan semprotan/evaporative. Namun, penerapa system pendingin aktif menimbulkan konsekuensi tambahan berupa konsumsi daya bantu, kompleksitas sistem yang meningkat, serta kebutuhan operasi dan perawatan (O&M) yang lebih tinggi #cite(<jin2026engineering>).

Pendinginan udara paksa (#emph[forced air cooling]) meningkatkan perpindahan panas konveksi dari modul PV dengan mengalirkan udara secara aktif melintasi permukaan belakang modul, sehingga hambatan lapisan batas termal berkurang dan pelepasan panas berlangsung lebih cepat. Pada sistem ini, satu atau beberapa kipas digunakan untuk menghasilkan aliran udara di sepanjang sisi belakang modul PV, baik melalui ventilasi saluran terbuka maupun konfigurasi saluran (#emph[duct]) tertutup. Efektivitas pendinginannya sangat dipengaruhi oleh kecepatan aliran udara, geometri saluran, dan jarak antarmodul #cite(<jin2026engineering>)

#sumber-perlu[Sisipkan Figure 3 dari Jin et al. (2026), halaman 5]

#emph[Gambar 2.11 Konfigurasi pendinginan udara paksa pada modul PV (sumber: Jin et al., 2026)]

Pendinginan sirkulasi cairan (#emph[liquid circulation cooling]) memanfaatkan kapasitas kalor jenis air yang tinggi untuk menyerap dan memindahkan panas dari modul PV. Pada konfigurasi umumnya, pendinginan cairan diterapkan melalui sistem sirkuit tertutup, termasuk pendinginan imersi sissi belakang, (#emph[cold plate]), dan #emph[heat sink] mikrokanal, yang memungkinkan pengambilan panas secara efisien dari permukaan belakang PV sekaligus menjaga suhu operasi tetap relatif stabil #cite(<jin2026engineering>).

Pendinginan semprotan dan lapisan air (#emph[spray and water film cooling]) menggabungkan pendinginan evaporatif dengan perpindahan panas konveksi, sehingga suhu permukaan PV dapat diturunkan secara cepat dan efektif. Dengan mengalirkan air secara berselang atu terus-menerus dalam bentuk butiran halus atau lapisan tipis, pendekatan ini memanfaatkan kalor laten penguapan untuk mengambil energi termal dalam jumlah besar #cite(<jin2026engineering>). Selain mampu membuatn panas dalam jumlah yang memadai, semprotan air juga berfungsi sebagai elemen pembersih mandiri (#emph[self-cleaning]) yang dapat mengatasi salah satu masalah utama dalam pemanfaatan teknologi PV, yaitu akumulasi debu pada permukaan depan panel #cite(<nizetic2016water>).

#sumber-perlu[Sisipkan Figure 4 dari Jin et al. (2026), halaman 7]

#emph[Gambar 2.12 Konfigurasi pendinginan sirkulasi cairan dan semprotan/lapisan air pada modul PV (sumber: Jin et al., 2026)]

== Aliran Air

=== Bilangan Reynolds Film

Pada kondensor uap, kolom dinding basa, evaporator film cair, dan banyak peralatan industri lainnya, cairan mengalir turun di sepanjang dinding pada dalam bentuk lapisan tipis yang disebut film cairan jatuh (#emph[falling liquid film]). Pada tahun 1923, Nusselt menerbitkan analisis teoretis untuk film laminar yang bebas gelombang, dan sebagian besar penelitian hidrodinamika film cairan jatuh selanjutnya dilakukan terhadap hubungan antar ketebalan film rata-rata dengan bilangan Reynolds film #cite(<ishigai1972hydrodynamics>).

#sumber-perlu[Sisipkan Fig. 4(a) dari Mudawar & Houpt (1993), halaman 3441]

#emph[Gambar 2.13 Koordinat dan geometri film cairan jatuh pada permukaan datar (sumber: Mudawar & Houpt, 1993)]

Dalam praktik rekayasa, film cairan jatuh umumnya dikelompokkan ke dalam beberapa rezim aliran hanya berdaarkan bilangan Reynolds film #cite(<mudawar1993mass>), yang dinyatakan sebagai berikut.

$ "Re" = (4 Gamma) / mu $

Dengan Re adalah bilangan Reynolds film, Γ adalah laju aliran massa per satuan lebar film untuk film datar (kg/m·s), dan μ adalah viskositas dinamik cairan (kg/m·s) #cite(<mudawar1993mass>).

Bilangan Reynolds film juga dapat dinyatakan sebagai Re = Q/ν, dengan Q adalah laju aliran volumetrik per satuan lebar pelat dan v adalah viskositas kinematik. Pada klasifikasi awal rezim aliran, aliran laminar didefinisikan sebagai aliran yang ketebalan film rata-ratanya sama dengan ketebalan hasil analisis Nusselt, δNu. Untuk aliran pada pelat datar vertical, δNu dinyatakan sebagai

$ delta_"Nu" = ((3 nu^2) / g)^(1/3) "Re"^(1/3) $

, dengan g adalah percepatan gravitasi #cite(<ishigai1972hydrodynamics>).

Berdasarkan definisi Re = 4Γ/μ, salah satu pengelompokan yang umum diterima adalah aliran laminar untuk Re \< 33, laminar bergelombang (wavy laminar) untuk 33 \< Re \< 1600, dan turbulen untuk Re \> 1600. Pengelompokkan ini memberikan pendekatan yang cukup baik dalam banuak kasus, meskipun rezim aliran tidak semata-mata ditentukan. Oleh bilangan Reynolds #cite(<mudawar1993mass>). Berdasarkan definisi Re = Q/v, aliran film cairan jatuh vertikal diklasifikasikan menjadi lima rezim, yaitu aliran laminar murni, daerah transisi pertama, aliran bergelombang stabil, daerah transisi kedua (75 ≤ Re ≤ 400), dan aliran turbulen penuh (Re ≥ 400) #cite(<ishigai1972hydrodynamics>).

#sumber-perlu[Sisipkan Fig. 6 dari Ishigai et al. (1972), halaman 597]

#emph[Gambar 2.14 Ketebalan film maksimum terhadap bilangan Reynolds film untuk air (sumber: Ishigai et al., 1972)]

=== Aliran Laminar

Pada klasifikasi rezim aliran yang diusulkan dalam literatur, aliran laminra didefinisikan sebagai daerah aliran yang ketebalan film rata-ratanya sesuai dengan Solusi laminar Nusselt. Klasifikasi tersebut kemudian dimodifikasi dengan membagi aliran laminar menjadi aliran laminar murni dan laminar semu, di mana pada laminar semu terdapat Gerakan gelombang pada permukaan film. Aliran laminar murni (#emph[purely laminar flow]) adalah rezim aliran yang tidak memiliki Gerakan gelombang pada permukaan film cairan, sehingga dapat dianalisis menggunakan teori laminar Nusselt #cite(<ishigai1972hydrodynamics>).

Distribusi kecepatan berbentuk parabola di dalam aliran film diperoleh dengan menyelesaikan persamaan Navier-Stokes, dan berdasarkan prinsip kekekalan massa serta definisi bilangan Reynolds film (Re = 4Γ/μ), hubungan antara ketebalan film dan bilangan Reynolds dapat diperoleh

$ U_z (y) = (rho g delta^2) / (2 mu) [ (2 y) / delta - (y / delta)^2 ] $

$ delta = (3 / 4)^(1/3) "Re"^(1/3) (nu^2 / g)^(1/3) $

dengan Uz(y) adalah kecepatan aliran film pada jarak y dari dinding, ρ adalah massa jenis cairan, g adalah percepatan gravitasi, δ adalah ketebalan film, μ adalah visositas dinamik Γ adalah laju massa linear (kg/m.s), dan v adalah viskositas film (m2/s) #cite(<yu2014experimental>). Film laminar yang telah berkembang penuh tidak mengalam percepatan karena tegangan geser viskos menyeimbangkan gaya berat, dan penurunan solusi ini mengasumsikan aliran tunak serta kondisi tanpa slip (no slip) pada dinding #cite(<mudawar1993mass>).

#sumber-perlu[Sisipkan Fig. 7(a) dari Mudawar & Houpt (1993), halaman 3443]

#emph[Gambar 2.15 Profil kecepatan film laminar dalam koordinat Kartesius tak berdimensi (sumber: Mudawar & Houpt, 1993)]

=== Aliran Turbulen

Dalam berbagai sistem termal seperti kondensor, evaporator, kolom distilasi dan reaktor, film cairan jatu biasanya berupa lapisan tipis yang bergerak karena gravitasi, gesekan pada antarmukanya sangat kecil, dalirannya berada dalam kondisi turbulen. Model Nusselt hanya tepat digunakan untuk film laminar yang halus pada bilangan Reynolds sangat rendah (Re = 4Γ/μ \< 33), padahal system termal di lapangan justru dioperasikan pada bilangan Reynolds tinggi untuk memperoleh laju perpindahan panas yang besar. Oleh karen itu, film dengan bilangan Reynolds tinggi harus dimodelkan dengan memperhitungkan fluktuasi turbulen di sepanjang ketebalan film, yaitu melalui difusivitas eddy momentum (εm) dan difusivitas eddy panas (εh). Berdasarkan pengelompokkan yang digunakan, film dikategorikan laminar halus pada Re \< 30, laminar bergelombang pada 30 \< Re \< 1800, dan turbulen pada Re \> 1800 #cite(<mascarenhas2013a>).

$ tau = rho (nu + epsilon_m) (partial macron(u)) / (partial y) = mu (1 + epsilon_m / nu) (partial macron(u)) / (partial y) $

dengan τ adalah tegangan geser, ρ adalah massa jenis, v adalah viskositas kinematik, μ adalah viskositas dinamik, εm adalah difusivitas eddy momentum, ū adlaga kecepatan rata- rat, dan y adalah jarak dari dinding. Pada rezim turbulen penuh, aliran film sepenuhnya dikendalikan oleh turbulensi aliran geser, dah hukum endingnya mendekati hukum dinding pada lapisan batas turbulen #cite(<ishigai1972hydrodynamics>).

Menentukan profil difusivitas eddy pada film turbulen jauh lebih sulit dibandingkan aliran cairan internal maupun eksternal pada umumnya. Hal ini disebabkan oleh tiga factor, yaitu teredamnya eddy turbulen di antarmuka akibat tegangan permukaan, sulitnya menentukan karekteristik transisi aliran film, dan rumitnya pengaruh gelombang antarmuka terhadap eddy turbulen #cite(<mascarenhas2013a>). turbulensi teredam sepenuhnya di antarmuka dan mencapat nilai maksimum diantara keduanya #cite(<mascarenhas2013a>) #cite(<kharangate2015computational>). Profil difusivitas eddy pada film jatuh turbulen ditunjukkan pada Gambar 2.17.

#sumber-perlu[Sisipkan Fig. 8 dari Kharangate et al. (2015), halaman 59]

#emph[Gambar 2.17 Profil difusivitas eddy pada film jatuh turbulen untuk berbagai bilangan Reynolds dan Prandtl (sumber: Kharangate et al., 2015)]

Pada film turbulen dengan bilangan Reynolds tinggi, struktur gelombangnya berbeda secara mendasar dibandingkan apda bilangan Reynolds rendah dan menengah. Film didominasi oleh gelombang Panjang yang sangat dipengaruhi eoleh turbulensi di dalam film, bergerak jauh lebih cepat daripada kecepatan rata-rata film, dan amplitudonya bertambah seiring kenaikan bilangan Reynolds. Gelombang antarmuak memperkuat proses perpindahan pada film karena memperluas bidang antamuka, menipiskan ketebalan rata-rata film, dan memperkuat turbulensi #cite(<mascarenhas2013b>). Ketika bilangan reynolds semakin besar, gelombang menjadi semakin acak sementara lapisan dasar film semakin tebal #cite(<mascarenhas2013a>).

Film jatuh bebas banyak dimanfaatkan di industri kimia, farmasi, dan pembangkit listrik karena mampu menghasilkan koefisien perpindahan panas yang tinggi dengan memanfaatkan gravitasi sebagai penggeark cairan #cite(<kharangate2015computational>). Kinerja perpindahan panas yang baik tersebut diperoleh melalui tiga mekanisme, yaitu kecilnya hambatan konduksi pada film tipis, pemanfaatan eddy turbulen pada laju aliran cairan yang tinggi, serta pencampuran tambahan yang dihasilkan oleh gelombang antarmuka #cite(<mascarenhas2013b>). Pada film air yang mengalir di atas pelat datar, titik transisi ketiga menandai perubahan aliran film dari semi-turbulen menjadi turbulen penuh #cite(<yu2014experimental>)

== Daya Bersih

=== Daya Kotor, Daya Parasitik, dan Daya Bersih

Daya keluaran kotor (gross output power) merupakan daya listrik yang dibangkitkan modul fotovoltaik dari hasil perkalian tegangan dan arus pada titik kerja maksimum, sedangkan efisiensi listrik kotornya menyatakan rasio daya keluaran tersebut terhadap daya radiasi matahari yang datang pada luas permukaan modul #cite(<raad2026enhancing>) #cite(<uzorka2026experimental>)

Pada sistem pendinginan aktif berbasis air, pompa sirkulasi dan rangkaian elektronik pengendali memerlukan suplai listrik eksternal agar fluida dapat mengalir. Konsumsi energi tambahan ini bersifat parasitik (parasitic energy consumption) yang memangkas sebagian peningkatan keluaran listrik dari penurunan suhu panel, sehingga evaluasi kinerja pendinginan aktif perlu meninjau daya dan efisiensi bersihnya, bukan hanya daya keluaran kotornya #cite(<mah2019investigating>) #cite(<raad2026enhancing>)

Daya bersih (#emph[net electrical power]) didefinisikan sebagai selisih antara daya listrik maksimum yang dihasilkan panel surya dan daya yang dikonsumsi sistem pendingin. Untuk modul PV yang didinginkan dengan pompa sirkulasi, daya bersih dan efisiensi listrik bersih dirumuskan sebagai berikut :

$ P_"net" = P_"mpp" - P_"aux" $

$ eta_"net" = (P_"mpp" - P_"aux") / (G_"POA" dot A) $

Dengan Pmpp adalah daya maksimum teukur panel (W), Paux adalah daya tambahan yang diserap sistem pendingin termasuk rugi motor, pengendali dan jalur sirkulasi (W), GPOA adalah adalah iradiasi pada bidang panel (W/m²), dan Aadalah luas permukaan panel (m²). Pada modul tanpa pendingin maupun sistem pendinginan pasif, konsumsi daya tambahan bernilai nol (Paux=0) sehingga daya bersihnya sama dengan daya kotornya #cite(<uzorka2026experimental>). Formulasi sejalan juga digunakan Zhao et al. (2022) yang menuliskan daya bersih sistem PV berpendingin sebagai Pnet=PPV-Pc, dengan Pcmenyatakan konsumsi daya sistem pendingin

=== Konsumsi Daya Pompa dan Kelayakan Pendinginan

Kebutuhan daya pompa sirkulasi untuk mengangkat dan mengalirkan air pendingin ditentukan oleh laju aliran massa air, percepatan gravitasi, tinggi angkat (#emph[head]), serta efisiensi pompa. Konsumsi daya dan energi pompa dituliskan sebagai berikut.

$ P_"pump" = (dot(m)_w g H) / eta_"pump" $

$ E_"pump" = P_"pump" Delta t $

dengan mw adalah laju aliran massa air (kg/s), gadalah percepatan gravitasi (m/s²), H adalah ketinggian pengangkatan air oleh pompa (m), ηpump adalah efisiensi pompa, dan Δt adalah durasi operasi pompa #cite(<erdogan2024experimental>).

Kenaikan debit air memperbesar kapasitas pembuangan panas sehingga suhu sel PV turun dan daya keluaran kotornya naik, namun hubungan antara penurunan suhu modul dan laju aliran bersifat nonlinier sehingga melewati batas tertentu penambahan debit tidak lagi menurunkan suhu secara berarti #cite(<kristi2025energy>) #cite(<mah2019investigating>). Pada pengujian lapisan air permukaan depan untuk modul 260 W di iklim tropis pada iradiasi 1150 W/m², tambahan daya mencapai 32 W pada debit 6 L/menit dan hanya bertambah menjadi 32,4 W saat debit dinaikkan ke 20 L/menit, sehingga peningkatan debit lebih lanjut justru menjadi beban bagi sistem #cite(<mah2019investigating>). Ketika debit diperbesar, daya listrik yang diserap sistem pendingin terus bertambah sementara laju kenaikan daya keluaran PV makin melandai, sehingga daya bersih mencapai nilai puncak pada suatu laju aliran optimum (optimal flow rate) #cite(<zhao2022performance>)

#sumber-perlu[Sisipkan Fig. 5 dari Zhao et al. (2022), halaman 9]

#emph[Gambar 2.X2 Variasi daya keluaran PV, konsumsi daya pendinginan, dan daya bersih terhadap laju aliran air pada (a) pendinginan semprot dan (b) pendinginan sirkulasi air (sumber: Zhao et al., 2022)]

Pengaturan operasi pompa menjadi cara utama untuk menjaga agar pendinginan tetap menguntungkan secara energi bersih. Pemutusan aliran secara diskret berbasis ambang suhu 45 °C pada debit 8 L/menit memangkas konsumsi energi pompa sebesar 86,7% dan menaikkan peningkatan energi bersih dari 5,5% menjadi 10,0% dibandingkan sistem aliran kontinu pada debit optimumnya (6 L/menit) #cite(<mah2019performance>). Pengaturan tegangan pompa secara bertahap menggunakan PWM juga meningkatkan energi bersih menjadi +36,83 Wh (+9,94%) dengan debit rata-rata 2,17 L/menit, lebih hemat air dan energi daripada mode kontinu maupun sakelar dua posisi #cite(<kristi2025energy>). Pembatasan operasi pompa agar hanya aktif pada periode beban termal atau iradiasi tinggi dinilai mampu mempertahankan manfaat pendinginan sambil menekan konsumsi daya parasitik #cite(<raad2026enhancing>) #cite(<uzorka2026experimental>).

== Sistem Kendali

Sistem kendali memegang pernan penting dalam kehidupan modern dan dijumpai pada berbagai bidang, seperti pengaturan tegangan listrik di rumah, pengaturan suhu oleh pendingin ruangan, lampu otomatis, dan pengaturan ketinggian air di dalam tangki. Dalam bentuk yang paling sederhana, sistem kendali tersusu atas tiga komponen utama, yaitu masukan, proses, dan keluaran; masukan yang diberikan harus sesuai agar sistem dapat mengolahnya dan menghasilkan keluaran atau tanggapan yang dikehendaki. Secara umum, sistem kendali dibagi menjadi dua jenis utama, yaitu sistem kendali loop terbuka dan sistem kendali loop tertutup #cite(<zakaria2023simple>).

Pada sistem pendingin PV, besaran yang biasanya dikendalikan antara lain suhu PV, laju aliran air, dan laju aliran udara. Dari sudut pandang kendali, sistem pendingin PV terhubung dengan aktuator, misalnya pompa, blower, atau katup kendali, dan tujuan utama pengendali adalah menjaga agar simpangan suhu terhadap titik operasinya sekecil mungkin serta mencapai suhu operasi yang diinginkan pada kondisi STC. Rancangan kendali yang dikembangkan para peneliti untuk sistem pendingin PV pada dasarnya dapat dikelompokkan ke dalam dua skema, yaitu kendali loop terbuka dan kendali loop tertutup #cite(<edaris2024review>).

#sumber-perlu[Sisipkan Fig. 1 dari Edaris et al. (2024), halaman 195]

#emph[Gambar 2.17 Skema kendali pada sistem kendali pendingin PV (sumber: Edaris et al., 2024)]

=== Sistem Kendali Loop Terbuka

Sistem kendali loop terbuka ditandai oleh tidak adanya umpan balik, sehingga keluaran sistem sama sekali tidak memengaruhi aksi kendali. Contohnya adalah pedal gas kendaraan: ketika pedal ditekan, kendaraan bertambah cepat sebanding dengan besar gaya yang diberikan pada pedal tanpa ada pengukuran kecepatan yang dikembalikan ke pengendali #cite(<zakaria2023simple>).

Kendali loop terbuka banyak digunakan oleh peneliti dan perekayasa, termasuk untuk mengendalikan suhu PV pada sistem pendingin. Skema ini disukai karena mudah diterapkan dan ditangani, serta tidak memerlukan sensor tambahan untuk mengukur suhu sehingga biayanya lebih hemat. Kelemahan utamanya adalah kepekaannya terhadap gangguan dari luar apabila sistem dioperasikan di luar ruangan. Pada pendinginan PV/T, kendali loop terbuka diterapkan pada sistem aliran air, aliran udara, dan heat pipe #cite(<edaris2024review>).

#sumber-perlu[Sisipkan Fig. 2 dari Edaris et al. (2024), halaman 195]

#emph[Gambar 2.18 Diagram blok strategi kendali loop terbuka pada sistem kendali pendingin PV (sumber: Edaris et al., 2024)]

Teknik aliran air telah banyak dimanfaatkan sebagai kendali umpan maju (feed-forward) untuk menurunkan suhu PV. Pendinginan aktif dengan air ini umumnya digerakkan oleh pompa sentrifugal yang menyedot air melalui pipa atau kolektor; pada salah satu penelitian yang ditinjau, laju aliran air bahkan dibuat konstan dan diatur secara manual melalui alat ukur aliran yang terpasang #cite(<edaris2024review>). Sejumlah sistem pendingin PV, seperti pendinginan semprot berdenyut dan pendinginan lapisan air, juga tergolong sistem loop terbuka karena tidak memiliki umpan balik suhu untuk mengoptimalkan aliran air #cite(<abdulrahim2024modeling>). Sebagian besar peneliti pendinginan PV lebih memilih strategi loop terbuka, padahal strategi ini umumnya terpengaruh oleh gangguan luar seperti angin #cite(<edaris2024review>).

=== Sistem Kendali Loop Tertutup

Sistem kendali loop tertutup adalah sistem yang aksi kendalinya dipengaruhi oleh keluaran atau tanggapan sistem itu sendiri, sehingga sistem ini juga dikenal sebagai sistem kendali otomatis atau sistem kendali umpan balik. Contohnya adalah pendingin ruangan yang memakai sensor suhu untuk memantau kondisi ruangan secara langsung: ketika suhu sudah melewati batas yang ditetapkan, pendingin ruangan berhenti bekerja, dan ketika suhu kembali naik, pendingin ruangan menyala lagi agar suhu yang diinginkan tercapai #cite(<zakaria2023simple>).

Penerapan kendali loop tertutup pada pengaturan laju aliran air dapat dilihat pada sistem yang terdiri atas mikrokontroler, pompa air DC sebagai aktuator, dan sensor laju aliran air. Sensor membaca laju aliran dan mengirimkan jumlah pulsa ke pengendali, lalu jumlah pulsa tersebut dikonversi menjadi laju aliran menggunakan faktor kalibrasi. Error kendali dihitung sebagai selisih antara set point dan keluaran terukur, e(k) = r(k) − y(k), kemudian algoritma kendali menghasilkan keluaran 0–100% yang menyatakan persentase tegangan maksimum pompa. Keluaran tersebut diubah oleh mikrokontroler menjadi sinyal PWM dan dikirim ke aktuator yang terdiri atas driver motor dan pompa air #cite(<sitompul2024implementation>).

#figure(image("../figures/bab2/fig_03.png", width: 85%), caption: [Loop kendali tertutup sistem pengatur laju aliran air])
#sumber[#cite(<sitompul2024implementation>)]

Pada pendinginan air aktif untuk modul PV, sistem kendali loop tertutup berbasis pengendali PID dengan umpan balik suhu dikembangkan untuk mengatur suhu sel PV melalui aliran air. Pendekatan pendinginan berbasis pengendali ini menghasilkan daya keluaran yang sebanding dengan metode aliran bebas (free flow), tetapi dengan konsumsi air yang jauh lebih rendah #cite(<abdulrahim2024modeling>).

=== Kendali PID

Pengendali porposional-integral-derivatif (PID) lazim dipakai untuk tugas regulasi pada berbagai aplikasi. PID merupakan pengendali linear yang menghitung keluaran kendali (u) dari tiga hal, yaitu besar, jumlah (akumulasi), dan perubahan error kendali (e), yakni selisih antara nilai acuan atau set point (r) dengan keluaran proses yang terukur (y) #cite(<sitompul2024implementation>). Pada sistem kendali pendingin PV, pengendali P, PI, dan ON-OFF tergolong kendali klasik yang rancangannya sederhana dan memberikan tanggapan yang efektif untuk sistem orde rendah yang stabil, sedangkan teknik kecerdasan buatan seperti logika fuzzy, jaringan saraf tiruan, dan metaheuristik umumnya dipakai untuk melengkapi pengendali PID #cite(<edaris2024review>)

Agar dapat diterapkan secara digital pada mikrokontroler, pengendali PID perlu dinyatakan dalam bentuk diskret, yang diperoleh dengan mendiskretkan persamaan waktu kontinunya menggunakan pendekatan Euler atau pendekatan trapezium. Dengan demikian, PID diskret memiliki empat parameter yang harus ditala, yaitu penguatan proposional, penguatan integral, penguatan derivative, dan waktu sampling. Salah satu bentuk hukum kendali PID diskret yang digunakan untuk mengatur laju aliran pompa pada kolektor PV/T dituliskan sebagai berikut

$ u(k) = K_p dot e(k) + K_i dot sum_(j=0)^k e(j) dot Delta t + K_d dot (e(k) - e(k-1)) / (Delta t) $

dengan k adalah Langkah kendali diskret saat ini, j adalah indeks penjumlahan dari Langkah 0 hingga k, e(j) adalah error suhu pada Langkah ke-j, dan Δt adalah interval kendali, sehingga suku kedua menyatakan akumulasi error atau suku integral (Rittiphet et al., 2026

Pad pendinginan air aktif modul PV, pengedali PID mengeluarkan sinyal kendali berdasarkan error saat ini beserta integral dan turunannya, lalu sinyal tersebut mengatur aliran air pada sistem pendingin sehingga suhu panel PV ikut terkendali. Masing-masing parameter Kp, Ki, dan Kd memberikan pengaruh yang khas terhadap waktu naik (#emph[rise time)], lewatan maksimum (#emph[overshoot]), #emph[settling time], dan #emph[steady-state error] pada sistem loop tertutup. Ketiga parameter tersebut saling bergantung, sehingga mengubah salah satunya dapat memengaruhi perilaku parameter lainnya #cite(<abdulrahim2024modeling>)

#figure(image("../figures/bab2/fig_04.png", width: 80%), caption: [Strategi penalaan pengendali PID pada sistem pendingin PV])
#sumber[#cite(<abdulrahim2024modeling>)]

=== Pulse Width Modulation (PWM)

Pulse Width Modulation (PWM) adalah teknik mengatur lebar pulsa sinyal di dalam satu periode sehingga diperoleh tegangan rata-rata yang berbeda-beda. Teknik ini memungkinkan sinyal yang bersifat analog dihasilkan dari perangkat digital dan pada mikrokontroler umumnya dimanfaatkan untuk mengatur kecepatan motor DC, menggerakkan motor servo, serta mengatur terang nyala LED. Pada motor DC, PWM diterapkan dengan memberikan deretan pulsa hidup (on) dan mati (off) kepada motor, lalu mengubah duty cycle pulsa tersebut sementara frekuensinya dijaga tetap. Semakin lama pulsa berada pada keadaan pada keadaan hidup, semakin besar tegangan rata-rata yang sampai ke terminal motor, semakin kuat fluks magnet pada kumparan jangkar, dan semakin cepat motor berputar #cite(<adejumo2019development>).

Sinyal PWM bebentuk gelombang kotak yang duty cycle-nya dapat diubah untuk menghasilkan tegangan keluaran yang bervariasi, yaitu nilai rata-rata dari gelombang tersebut. Satu periode sinyal merupakan jumlah waktu hidup dan waktu mati, sedangkan duty cycle menyatakan perbandingan lebar pulsa positif terhadap total periodenya, sehingga tegangan keluaran sebanding dengan duty cycle dikalikan tegangan masukan. Pada PWM digital, kehalusan perubahan ditentukan oleh resolusinya; resolusi 8 bit memberikan 28 = 256 variasi nilai, yaitu 0-255, yang mewakili duty cycle 0-100% #cite(<lubis2022implementasi>)

$ T_"total" = T_"on" + T_"off" $

$ D = (T_"on" / T_"total") times 100% $

$ V_"out" = D times V_"in" $

$ "Nilai PWM" = D times 255 quad ("resolusi 8 bit") $

dengan T\_on adalah lama sinyal pada keadaan hidup, T\_off adalah lama sinyal ada keadaan mati, D adalah duty cycle, Vin adalah tegangan masukan, dan Vout adalah tegangan keluaran rata-rata. Sebagai contoh, dengan tegangan masukan 12 V, duty cycle 35% menghasilkan teganan keluaran 4,2 V dan duty cycle 75% menghasilkan 9 V #cite(<lubis2022implementasi>).

#figure(
  grid(columns: 1, gutter: 6pt,
    image("../figures/bab2/fig_05.png", width: 55%),
    image("../figures/bab2/fig_06.png", width: 55%),
  ),
  caption: [Sinyal PWM dengan duty cycle (a) 35% dan (b) 75%],
)
#sumber[#cite(<lubis2022implementasi>)]

== Prakiraan Cuaca dan API Open-Meteo

Sistem pendingin aktif panel surya generasi awal umumnya mengandalkan mikrokontroler tunggal yang menyalakan pompa berdasarkan ambang suhu tetap. Pendekatan ambang statis mengabaikan hubungan dinamis antara iradiasi matahari, inersia termal panel, konsumsi daya pompa, dan perubahan cuaca yang berlangsung cepat, sehingga pompa berisiko tetap bekerja saat cuaca mendung atau menjelang hujan ketika pendinginan alami sudah berlangsung #cite(<novak2026energy>). Pada instalasi skala kecil atau rumah tangga, biaya dan konsumsi energi operasi yang mengabaikan perubahan cuaca mendadak dapat melampaui tambahan daya yang dihasilkan panel #cite(<novak2023energy>)

Lintasan awan pada iklim tropis menimbulkan fluktuasi iradiasi yang cepat dan acak, dengan laju perubahan iradiasi pada tingkat susunan panel mencapai 10 hingga 100 kW/s. Pengendali umpan balik murni seperti PID baru bereaksi setelah gangguan iradiasi mengubah suhu terukur, sehingga timbul jeda tanggapan sebelum laju aliran pompa menyesuaikan kondisi baru #cite(<rittiphet2026energy>) #cite(<korkua2026perfect>). Penambahan informasi kondisi dan prakiraan cuaca ke dalam logika keputusan membantu pengendali menilai apakah penyalaan pompa layak secara energi sebelum gangguan cuaca memengaruhi suhu modul #cite(<novak2023energy>) #cite(<korkua2026perfect>).

Novak & Landkamer (2026) menguji logika kendali berbasis kondisi cuaca pada arsitektur pendingin aktif PV berbasis IoT dan mikrokontroler ESP32. Lapisan kendali menggabungkan pembacaan suhu panel, kondisi air pendingin, dan estimasi tren cuaca jangka pendek untuk memutuskan penyalaan pompa, sehingga menghasilkan kenaikan energi harian sebesar 7,38% dengan rasio pengembalian energi bersih positif sebesar 1,07 pada hari beriradiasi tinggi #cite(<novak2026energy>).

#sumber-perlu[Sisipkan Fig. 2 dari Novak & Landkamer (2026), halaman 3]

#emph[Gambar 2.X3 Rancangan sistem pendingin aktif panel PV yang memadukan pengukuran suhu panel, iradiasi, dan pemantauan kondisi cuaca (sumber: Novak & Landkamer, 2026)]

=== API Open-Meteo dan Iradiasi Bidang Miring (Global Tilted Irradiance)

Layanan application programming interface (API) cuaca gratis menyediakan data prakiraan meteorologi untuk koordinat tertentu dengan biaya penerapan rendah tanpa memerlukan jaringan sensor lapangan yang padat atau produk prediksi cuaca numerik (numerical weather prediction/NWP) berbayar. Dalam audit terhadap delapan layanan data cuaca gratis (tujuh layanan prakiraan dan satu arsip pengamatan) yang responsnya diambil dalam format JSON, Cenky et al. (2026) menemukan bahwa hanya dua layanan prakiraan yang menyediakan data iradiasi matahari jam-jaman yang dapat dipakai, salah satunya Open-Meteo melalui endpoint api.open-meteo.com/v1/forecast tanpa memerlukan kunci API (API key). Open-Meteo menyediakan kumpulan variabel iradiasi berupa shortwave\_radiation, direct\_radiation, diffuse\_radiation, direct\_normal\_irradiance, dan global\_tilted\_irradiance #cite(<cenky2026from>)

Open-Meteo mendistribusikan keluaran dari beberapa pusat model prediksi cuaca numerik seperti ICON, ECMWF-IFS, dan GFS, lalu memilih gabungannya secara otomatis sesuai wilayah dan rentang waktu prakiraan #cite(<cenky2026from>). Karena resolusi grid asli penyedia API cuaca gratis jauh lebih kasar daripada dimensi satu susunan panel surya, titik-titik koordinat yang berjarak beberapa puluh meter menerima nilai prakiraan iradiasi siang hari yang identik. Sumber galat terbesar pada prakiraan iradiasi berasal dari tutupan awan; pada evaluasi periode musim semi hingga awal musim panas terhadap referensi satelit CAMS, prakiraan GHI per jam Open-Meteo mencatat RMSE sebesar 121 W/m² (turun menjadi 84,0 W/m² pada rentang data yang mencakup musim dingin), dengan MAE energi PV harian sebesar 10–11% atau sekitar 13% bila bulan musim dingin ikut dihitung #cite(<cenky2026from>). Alur pemrosesan data prakiraan dari layanan API cuaca gratis menuju estimasi daya PV diperlihatkan pada Gambar 2.X4.

#sumber-perlu[Sisipkan Figure 1 dari Cenky et al. (2026), halaman 5]

#emph[Gambar 2.X4 Alur pemrosesan prakiraan cuaca dari API gratis menuju perhitungan daya panel PV (sumber: Cenky et al., 2026)]

Stasiun radiometri umumnya mencatat iradiasi horizontal global (#emph[global horizontal irradiance]/GHI), padahal modul PV dipasang pada sudut kemiringan tertentu sehingga menerima iradiasi pada bidang panel atau #emph[global tilted irradiance] (GTI), yang juga disebut #emph[plane-of-array] (POA) irradiance #cite(<rynoson2025evaluation>). Untuk memperoleh GTI dari GHI, radiasi horizontal terlebih dahulu dipisahkan (#emph[separation] atau #emph[decomposition]) menjadi fraksi difus (#emph[diffuse horizontal irradiance]/DHI) dan fraksi langsung (#emph[beam horizontal irradiance]/BHI atau #emph[direct normal irradiance]/DNI), kemudian diproyeksikan ke permukaan miring melalui model transposisi #cite(<rynoson2025evaluation>) #cite(<cenky2026from>).

Pada model transposisi langit isotropik (Liu-Jordan) yang digunakan Rittiphet et al. (2026), iradiasi bidang miring Gtilt dihitung dari gabungan komponen langsung, difus langit, dan pantulan permukaan tanah sebagai berikut.

$ G_"tilt" = "BHI" dot R_b + "DHI" ((1 + cos beta_t) / 2) + G_h rho ((1 - cos beta_t) / 2) $

dengan BHI = Gh − DHI adalah komponen langsung horizontal, DHI = df·Gh adalah komponen difus horizontal, Rb adalah faktor geometri sudut datang terhadap sudut zenit, βt adalah sudut kemiringan panel, dan ρ adalah albedo permukaan tanah #cite(<rittiphet2026energy>). Untuk memperhitungkan distribusi radiasi difus yang tidak seragam di kubah langit, sejumlah penelitian juga menerapkan model transposisi anisotropik seperti Hay & Davies dan Perez1990 yang melibatkan faktor transposisi difus terhadap sudut kemiringan bidang #cite(<rynoson2025evaluation>) #cite(<cenky2026from>).

== Instrumen

=== Mikrokontroler ESP32

ESP32 merupakan mikrokontroler buatan Espressif Systems yang ditujukan untuk aplikasi Internet of Things (IoT), sistem tertanam, dan perangkat pintar. Mikrokontroler ini adalah generasi lanjutan dari ESP8266 dengan kemampuan yang lebih canggih dan fleksibel, serta telah dilengkapi modul Wi-Fi dan Bluetooth di dalamnya sehingga cocok untuk perangkat yang membutuhkan komunikasi nirkabel. Sebagai platform pengembangan IoT yang bertenaga sekaligus berbiaya rendah, ESP32 memiliki empat ciri utama, yaitu prosesor dua inti (dual-core), konektivitas Wi-Fi dan Bluetooth terintegrasi, jumlah pin masukan/keluaran serbaguna (GPIO) yang banyak, dan konsumsi daya yang rendah #cite(<hercog2023design>)

#sumber-perlu[Sisipkan Gambar 2 dari Mahdafiqi et al. (2026), halaman 41]

#emph[Gambar 2.22 Modul mikrokontroler ESP32 (sumber: Mahdafiqi et al., 2026)]

Inti pemrosesan ESP32 adalah mikroprosesor Tensilica Xtensa LX6 dua inti yang memberikan daya olah lebih tinggi, mendukung multitasking, dan memungkinkan tugas-tugas kompleks dijalankan secara efisien. Antarmuka Wi-Fi yang tertanam mendukung protokol 802.11 b/g/n, sedangkan konektivitas Bluetooth tersedia dalam mode Bluetooth Classic dan Bluetooth Low Energy (BLE). Pin GPIO-nya memudahkan penyambungan dan pengendalian sensor maupun perangkat eksternal, serta mendukung berbagai antarmuka, antara lain SPI, I2C, UART, dan PWM. Untuk menekan konsumsi daya, ESP32 juga menyediakan mode tidur (sleep mode) dan fitur manajemen daya sehingga sesuai untuk perangkat bertenaga baterai atau yang sumber energinya terbatas #cite(<hercog2023design>). Prosesor 32-bit tersebut dapat bekerja hingga frekuensi 240 MHz, dan periferal masukan/keluaran ESP32 yang dapat diprogram memerlukan catu daya 3,3 V.

ESP32 dapat diprogram menggunakan berbagai kerangka pengembangan; bahasa yang paling umum dipakai adalah C++ melalui Arduino IDE atau PlatformIO, sedangkan ESP-IDF (Espressif IoT Development Framework) menyediakan pustaka dan perangkat yang dikhususkan untuk ESP32. Dalam penerapannya, catu daya perlu diperhatikan; pada sistem tertanam yang memperoleh energi dari modul fotovoltaik 12 V, ESP32 beserta sensor dan baterai tidak dapat menerima tegangan tersebut secara langsung sehingga digunakan regulator tegangan LM317T untuk menyediakan 5 V bagi rangkaian elektronik #cite(<lisboa2025design>). ESP32 juga dipilih pada perangkat sensor surya karena konsumsi dayanya rendah ketika berada dalam mode deep sleep, tetapi kinerjanya tinggi ketika aktif #cite(<stoica2025open>).

=== INA228

INA228 adalah sensor arus presisi buatan Texas Instruments yang bekerja sebagai pemantau daya digital 20-bit berbasis resistor shunt, sehingga mampu mengukur arus yang ditarik suatu beban dengan resolusi tinggi. Prinsip kerjanya adalah pengukuran arus secara tidak langsung melalui beda tegangan pada resistor shunt bernilai sangat kecil yang dipasang seri dengan beban. Sesuai hukum Ohm, beda tegangan pada shunt sebanding dengan arus yang mengalir, sehingga arus dapat dihitung dari tegangan shunt dan nilai resistansinya. Selain tegangan shunt, INA228 juga mengukur tegangan bus, yaitu tegangan pada sisi beban terhadap ground, sehingga daya listrik dapat diperoleh dari hasil kali tegangan dan arus. Hubungan tersebut dituliskan sebagai berikut.

$ I = V_"shunt" / R_"shunt" $

$ P = V times I $

I adalah arus (A), Vshunt adalah beda tegangan pada resistor shunt (V), Rshunt adalah resistansi shunt (Ω), P adalah daya listrik (W), dan V adalah tegangan (V). Persamaan daya tersebut juga digunakan pada sistem pemantauan baterai surya berbasis ESP32 untuk menghitung daya dari hasil pengukuran tegangan dan arus #cite(<bachri2026real>)

INA228 memiliki pengubah sinyal analog ke digital (ADC) beresolusi tinggi sehingga perubahan arus dan tegangan yang sangat kecil pun dapat terbaca. Meskipun chip ini hanya membutuhkan catu daya bertegangan rendah, sensor ini tetap dapat mengukur rangkaian bertegangan jauh lebih tinggi dan dapat dipasang di sisi positif maupun sisi negatif beban. Selain itu, INA228 dilengkapi sensor suhu internal, dan hasil pengukurannya dapat dirata-ratakan untuk mengurangi gangguan (derau). Data pengukuran dikirim ke mikrokontroler melalui I2C, yaitu jalur komunikasi yang hanya menggunakan dua kabel, satu untuk data (SDA) dan satu untuk sinyal detak (SCL) #cite(<ti2022ina228>). Diagram blok fungsional INA228 diperlihatkan pada Gambar 2.24.

#sumber-perlu[Sisipkan Functional Block Diagram (Subbab 7.2) dari Texas Instruments (2022), halaman 12]

#emph[Gambar 2.24 Diagram blok fungsional INA228 (sumber: Texas Instruments, 2022)]

Agar hasil pembacaan dapat langsung dinyatakan dalam satuan ampere dan watt, INA228 perlu dikalibrasi terlebih dahulu dengan memasukkan nilai resistansi shunt dan perkiraan arus maksimum ke dalam pengaturan sensor. Setelah itu, perhitungan daya dan energi dilakukan otomatis di dalam chip sehingga tidak memperlambat proses pengukuran.

Dalam penerapannya, INA228 dapat dihubungkan langsung dengan mikrokontroler ESP32 untuk akuisisi data. Pada pengukuran konsumsi daya sebuah perangkat elektronik, INA228 dipasang pada jalur catu daya perangkat tersebut, kemudian ESP32 mencuplik arusnya dengan laju 1 kHz dan mengirimkan datanya ke komputer, sehingga lonjakan arus yang sangat singkat ikut terekam dan konsumsi daya rata-rata maupun arus puncak dapat dikarakterisasi #cite(<valdestirado2025enhanced>). INA228 termasuk keluarga pemantau daya INA buatan Texas Instruments yang prinsip pengukurannya serupa dengan INA219. Pada sistem pemantauan baterai surya, INA219 yang dihubungkan ke ESP32 melalui I2C untuk mengukur tegangan bus dan arus shunt menghasilkan akurasi rata-rata 99,69% untuk tegangan, 99,32% untuk arus, dan 99,49% untuk daya dibandingkan alat ukur acuan #cite(<bachri2026real>).

=== DS18B20

DS18B20 adalah sensor suhu digital yang populer dan andal, serta banyak digunakan untuk mengukur suhu dengan akurasi tinggi pada rentang −55 °C hingga +125 °C Berbeda dengan sensor analog yang keluarannya masih berupa tegangan, DS18B20 langsung mengirimkan hasil pengukuran suhu dalam bentuk data digital bersatuan derajat Celsius. Resolusi pembacaannya dapat diatur dari 9 hingga 12 bit; semakin tinggi resolusi, semakin kecil perubahan suhu yang dapat terbaca, tetapi waktu yang dibutuhkan untuk satu kali pengukuran juga semakin lama. Pada rentang −10 °C hingga +85 °C, yang mencakup suhu kerja panel surya, akurasinya mencapai ±0,5 °C.

DS18B20 berkomunikasi dengan mikrokontroler melalui jalur 1-Wire, yaitu komunikasi yang hanya membutuhkan satu jalur data selain jalur daya dan ground #cite(<mahdafiqia2026pengaturan>). Setiap sensor memiliki kode serial 64-bit yang unik dan tersimpan di dalam chip, sehingga beberapa sensor dapat dipasang bersama pada satu jalur data yang sama dan dibaca satu per satu oleh mikrokontroler. Sensor ini bekerja dengan catu daya 3,0–5,5 V, dan bahkan dapat beroperasi hanya dengan dua kabel (data dan ground) melalui mode daya parasit, yaitu ketika sensor mengambil daya langsung dari jalur data.

#sumber-perlu[Gambar DS18B20]

=== XY-3606

XY-3606 adalah modul konverter DC-DC jenis penurun tegangan (step-down atau buck converter), yaitu rangkaian yang mengubah tegangan searah yang lebih tinggi menjadi tegangan searah yang lebih rendah dan stabil. Modul ini menerima tegangan masukan dalam rentang yang lebar, sekitar 9–36 V, dan menghasilkan keluaran tetap sekitar 5 V. Karena itu, modul ini banyak dipakai untuk menyalakan perangkat bertegangan 5 V, seperti mikrokontroler dan perangkat USB, dari sumber 12 V atau 24 V. Modul ini hanya dapat menurunkan tegangan, sehingga tegangan keluarannya tidak pernah lebih tinggi daripada tegangan masukannya.

Cara kerja #emph[buck converter] berbeda dengan regulator linear. Regulator linear menurunkan tegangan dengan membuang kelebihan energinya sebagai panas, sedangkan #emph[buck converter] menyalakan dan mematikan sebuah saklar elektronik secara sangat cepat. Energi yang lewat saat saklar menyala disimpan sementara oleh induktor, lalu diratakan oleh kapasitor sehingga keluarannya berupa tegangan DC yang halus. Besar tegangan keluaran ditentukan oleh perbandingan lamanya saklar menyala terhadap satu periode, yaitu prinsip #emph[duty cycle] yang sama dengan PWM pada subbab sebelumnya. Rangkaian kendali di dalam modul terus memantau tegangan keluaran dan menyesuaikan #emph[duty cycle] tersebut, sehingga keluaran tetap berada di sekitar 5 V walaupun tegangan masukan atau beban berubah. Dengan cara ini, energi yang terbuang jauh lebih sedikit dan modul tidak cepat panas.

XY-3606 menggunakan skema penyearahan sinkron (synchronous rectification), yaitu memakai transistor sebagai pengganti dioda pada jalur arus saat saklar utama padam. Transistor yang sedang menyala memiliki hambatan yang sangat kecil, sehingga rugi daya pada bagian ini lebih rendah dibandingkan bila menggunakan dioda. Selain terminal masukan dan keluaran, modul ini juga dilengkapi port USB dengan fitur pengisian cepat. Kemampuan arus keluarannya bergantung pada tegangan masukan: semakin tinggi tegangan masukan, semakin kecil arus maksimum yang dapat diberikan. Pada masukan 12–24 V, modul ini mampu menyuplai arus hingga sekitar 6 A, jauh di atas kebutuhan rangkaian kendali pada penelitian ini.

=== MOSFET IRLZ44N

MOSFET (Metal Oxide Semiconductor Field Effect Transistor) adalah komponen semikonduktor yang dapat bekerja sebagai saklar elektronik. MOSFET memiliki tiga kaki, yaitu gate, drain, dan source, dan aliran arus dari drain ke source diatur oleh tegangan yang diberikan pada gate. IRLZ44N merupakan MOSFET daya kanal-N generasi kelima keluaran Infineon yang dirancang memiliki hambatan yang sangat rendah saat menyala, mampu berpindah keadaan dengan cepat, dan memiliki konstruksi yang kokoh, sehingga efisien dan andal untuk berbagai aplikasi #cite(<infineon2026irlz44n>)

#figure(
  grid(columns: 2, gutter: 12pt,
    image("../figures/bab2/fig_07.png", width: 55%),
    image("../figures/bab2/fig_08.png", width: 60%),
  ),
  caption: [Kemasan TO-220 dan diagram pin MOSFET IRLZ44N],
)
#sumber[#cite(<infineon2026irlz44n>)]

Cara kerja MOSFET sebagai saklar cukup sederhana. Ketika tegangan pada gate terhadap source melebihi suatu batas yang disebut tegangan ambang, terbentuk jalur penghantar antara drain dan source sehingga arus dapat mengalir ke beban. Ketika tegangan gate dihilangkan, jalur tersebut tertutup dan arus terhenti. Karena dikendalikan oleh tegangan, gate hampir tidak menarik arus sehingga dapat digerakkan langsung oleh pin mikrokontroler. IRLZ44N termasuk MOSFET logic level, yaitu MOSFET yang dapat dikendalikan dengan tegangan gate rendah seperti sinyal logika mikrokontroler, berbeda dengan MOSFET biasa yang umumnya memerlukan tegangan gate lebih tinggi. Tegangan ambangnya berada pada kisaran 1–2 V #cite(<infineon2026irlz44n>)

IRLZ44N mampu mengalirkan arus hingga puluhan ampere dan menahan tegangan hingga 55 V, jauh di atas kebutuhan pompa DC kecil. Hambatannya saat menyala sangat kecil, sehingga hanya sedikit energi yang berubah menjadi panas pada komponen ini. MOSFET ini dikemas dalam kemasan TO-220 yang umum dipakai pada aplikasi komersial dan industri, dapat dipasangi pendingin (heatsink), dan dapat bekerja hingga suhu 175 °C. Di dalamnya juga terdapat dioda bawaan (body diode) di antara drain dan source #cite(<infineon2026irlz44n>)

#figure(image("../figures/bab2/fig_09.png", width: 52%), caption: [Spesifikasi utama MOSFET IRLZ44N])
#sumber[#cite(<infineon2026irlz44n>)]

=== Waterflow Sensor YF-S401

YF-S401 adalah sensor aliran air berukuran kecil yang digunakan untuk mengukur debit, yaitu banyaknya air yang mengalir setiap satuan waktu. Sensor ini tersusun atas tiga bagian utama: badan berbahan PVC, rotor (kincir kecil) yang berada di jalur aliran air, dan sensor efek Hall. Ketika air mengalir melewati sensor, rotor ikut berputar, dan kecepatan putarannya berubah sesuai besar kecilnya aliran. Sensor efek Hall kemudian mendeteksi putaran rotor tersebut dan mengubahnya menjadi sinyal pulsa listrik. Sensor ini umumnya digunakan pada pemanas air, dispenser air otomatis, dan mesin kopi.

Sinyal keluaran YF-S401 berupa pulsa kotak, dan jumlah pulsa setiap detiknya (frekuensi) sebanding dengan debit air. Hubungan keduanya dinyatakan sebagai F = 98 × Q, dengan F adalah frekuensi pulsa dalam hertz (Hz) dan Q adalah debit dalam liter per menit (L/menit), dengan kesalahan sekitar ±2%. Sebagai contoh, aliran sebesar 1 L/menit akan menghasilkan sekitar 98 pulsa setiap detik. Dengan menghitung jumlah pulsa yang masuk dalam selang waktu tertentu, mikrokontroler dapat menghitung debit air menggunakan Q = F / 98. Sensor ini dirancang untuk rentang debit sekitar 1–5 L/menit.

Sensor YF-S401 memiliki tiga kabel, yaitu merah untuk tegangan positif, hitam untuk ground, dan kuning sebagai keluaran sinyal pulsa. Sensor bekerja pada tegangan DC 5–24 V dengan arus yang sangat kecil, dan ketika dicatu 5 V, tegangan pulsa keluarannya mendekati 5 V. Ukurannya ringkas dan ringan, porosnya terbuat dari baja tahan karat sehingga tahan aus, dan dilengkapi cincin perapat agar tidak bocor. Agar pembacaannya baik, sensor perlu dipasang tegak dengan kemiringan tidak lebih dari 5°, dijauhkan dari benturan dan bahan kimia korosif, serta digunakan untuk cairan bersuhu tidak lebih dari 120 °C. Bentuk fisik sensor YF-S401 diperlihatkan pada Gambar 2.28.

#sumber-perlu[Gambar sensor YF-S401]

=== Pompa DC

Pompa DC adalah pompa air yang digerakkan oleh motor listrik arus searah (#emph[direct current]), yaitu arus listrik yang mengalir hanya dalam satu arah. Sumber arus searah ini dapat berasal dari adaptor AC/DC maupun dari baterai, dan sebagian besar pompa DC cukup dihubungkan dengan dua kabel, yaitu kutub positif dan kutub negatif. Berdasarkan jenis motornya, pompa DC dibedakan menjadi pompa dengan motor bersikat (#emph[brushed]) yang sederhana dan murah, serta pompa dengan motor tanpa sikat (#emph[brushless DC]/BLDC) yang lebih maju dan berumur lebih panjang karena tidak memiliki sikat yang dapat aus. Pompa DC berukuran kecil banyak digunakan untuk sirkulasi air, sistem pendingin, dan irigasi.

Pompa DC mini umumnya bekerja dengan prinsip sentrifugal. Motor yang dikedapkan dari air memutar sebuah impeler, yaitu baling-baling dengan sudu-sudu melengkung yang terpasang pada poros motor. Ketika impeler berputar, air di bagian tengah terlempar ke arah tepi. Impeler tersebut berada di dalam rumah pompa berbentuk spiral menyerupai cangkang siput (#emph[volute]); saat air bergerak melalui ruang spiral yang makin melebar, kecepatannya menurun dan tekanannya meningkat. Air bertekanan kemudian keluar melalui saluran keluaran menuju selang, sementara di saluran masuk terbentuk daerah bertekanan rendah yang menarik air baru ke dalam pompa. Proses ini menghasilkan aliran yang terus-menerus selama motor berputar.

Debit pompa sentrifugal tidak selalu tetap, karena debit akan berkurang ketika ketinggian air yang harus diangkat bertambah. Pompa sentrifugal juga umumnya tidak dapat menyedot air sendiri, sehingga harus direndam atau dipasang di bawah permukaan air. Pompa celup (submersible) tidak memiliki masalah ini karena seluruh badannya berada di dalam air. Selain itu, pompa tidak boleh dijalankan dalam keadaan kering, karena tanpa air sebagai pelumas dan pendingin, rotor yang berputar cepat akan memanas dan dapat merusak pompa.

=== Dioda Schottky 1N5819

Dioda Schottky (#emph[Schottky barrier diode]) adalah komponen elektronik dua kaki yang terbentuk dari sambungan antara logam dan semikonduktor tipe-n atau tipe-p. Berbeda dengan dioda biasa yang tersusun dari sambungan semikonduktor tipe-p dan tipe-n, dioda Schottky termasuk perangkat unipolar. Sifat menyearahkannya dijelaskan melalui teori emisi termionik, yaitu perpindahan pembawa muatan melewati penghalang (#emph[barrier]) yang terbentuk pada bidang batas logam dan semikonduktor. Dioda Schottky dikenal memiliki kecepatan pensaklaran yang tinggi dan tegangan jatuh maju yang rendah, sehingga banyak digunakan sebagai penyearah daya, dioda penjepit (#emph[clamp]), gerbang logika, hingga sel surya #cite(<dibartolomeo2025metal>)

1N5819 merupakan anggota seri dioda Schottky 1N5817–1N5819 yang dibuat dengan prinsip penghalang Schottky pada dioda daya berbahan logam–silikon berpenampang luas, menggunakan logam penghalang krom. Dioda ini memiliki tegangan jatuh maju yang sangat rendah, rugi daya kecil, dan efisiensi tinggi, serta mampu menahan tegangan balik hingga 40 V dengan arus rata-rata 1 A. Arus pada dioda Schottky dihantarkan oleh pembawa muatan mayoritas, sehingga hampir tidak ada muatan yang tersimpan dan dioda ini tidak mengalami gejala pemulihan maju maupun balik seperti dioda sambungan biasa. Karena itu, 1N5819 dapat bekerja dengan baik pada frekuensi tinggi dan cocok digunakan sebagai penyearah pada inverter tegangan rendah berfrekuensi tinggi, dioda #emph[freewheeling], dan dioda pelindung polaritas. Secara fisik, 1N5819 dikemas dalam badan epoksi dengan dua kaki aksial, dan kaki katodanya ditandai dengan pita/garis pada badan dioda #cite(<onsemi20211n5817>)

#sumber-perlu[Gambar 1N5819]

Keunggulan dioda Schottky juga terlihat bila dibandingkan dengan dioda bawaan (body diode) pada MOSFET. Dioda bawaan tersebut memang dapat menghantarkan arus balik saat MOSFET padam, tetapi menimbulkan rugi daya akibat pemulihan balik (reverse recovery) serta lonjakan tegangan yang dapat merusak komponen. Sebaliknya, dioda Schottky hampir tidak memiliki rugi pemulihan balik dan umumnya memiliki tegangan ambang yang lebih rendah daripada dioda bawaan MOSFET, sehingga penambahannya dapat menurunkan rugi daya rangkaian pensaklaran #cite(<bououd2024mitigating>)

== Perangkat Lunak

=== Arduino IDE dan PlatformIO

Arduino IDE adalah perangkat lunak open-source yang dipakai untuk menulis, mengompilasi, dan mengunggah kode program ke papan mikrokontroler lewat kabel USB. Di dalamnya sudah tersedia #emph[code editor], #emph[board manager] untuk menambahkan papan seperti ESP32, library manager untuk memasang pustaka sensor, serta serial monitor untuk melihat keluaran data dan melacak kesalahan program #cite(<hercog2023design>). Dukungan papan berbiaya rendah dengan #emph[bootloader] bawaan, dokumentasi yang terbuka, dan banyaknya library komunitas membuat ekosistem Arduino banyak dipakai untuk merancang prototipe pengukuran dan kendali aktuator #cite(<nguyen2018labonachip>) #cite(<switalski2025evolution>).

Untuk proyek yang lebih besar dan memakai banyak #emph[library] tambahan, pengembang mikrokontroler kini banyak beralih ke editor terbuka berbasis ekstensi seperti Visual Studio Code (VS Code) #cite(<switalski2025evolution>). PlatformIO adalah ekstensi #emph[open-source] di VS Code yang mendukung berbagai jenis mikrokontroler, termasuk ESP32, serta mengatur #emph[library] dan perangkat kompilasi (#emph[toolchain]) secara otomatis per proyek, baik dengan kerangka Arduino maupun ESP-IDF. Dibandingkan IDE konvensional, VS Code berjalan lebih ringan di komputer dan memudahkan pengelolaan kode #emph[firmware] yang tersusun secara modular #cite(<switalski2025evolution>) #cite(<hercog2023design>). Perkembangan IDE untuk pemrograman mikrokontroler hingga VS Code dan PlatformIO diperlihatkan pada Gambar 2.39.

#sumber-perlu[Sisipkan Figure 8 dari Świtalski & Górecki (2025), halaman 9]

#emph[Gambar 2.39 Perkembangan IDE untuk pemrograman sistem tertanam berdasarkan tingkat popularitas relatif (sumber: Świtalski & Górecki, 2025)]

Baik Arduino IDE maupun PlatformIO memprogram ESP32 menggunakan bahasa C/C++ yang berjalan di atas FreeRTOS dan mendukung penuh seluruh periferal ESP32 lewat pustaka resmi Espressif #cite(<hercog2023design>). Dalam pengujian lima algoritma pengolahan data dan sinyal (CRC-32, SHA-256, FFT, filter FIR, dan filter IIR) pada ESP32, Plauska et al. (2023) menunjukkan bahwa program C/C++ memiliki waktu eksekusi tercepat pada sebagian besar ukuran data dan ribuan kali lebih cepat dibandingkan MicroPython. Kinerja tersebut berpadu dengan tersedianya #emph[library] komunikasi Wi-Fi, HTTP, dan MQTT untuk pembacaan sensor berkala dan kendali umpan balik #cite(<he2024open>) #cite(<plauska2023performance>).

=== InfluxDB

#emph[Time-series database] (TSDB) adalah jenis #emph[database] yang dirancang khusus untuk menyimpan data pengukuran yang berurutan menurut waktu (#emph[timestamp]), dengan jumlah penulisan data yang tinggi dan jarang diubah lagi setelah tersimpan #cite(<grzesik2020comparative>). InfluxDB merupakan TSDB #emph[open-source] yang ditulis menggunakan bahasa Go dan berjalan mandiri tanpa bergantung pada #emph[database] lain, sehingga cukup dipasang sebagai satu program tunggal di berbagai sistem operasi #cite(<manowska2023mqtt>). Setiap data yang masuk ke InfluxDB terdiri atas #emph[timestamp], nilai pengukuran, dan label (#emph[tag]) berbentuk pasangan kunci-nilai agar pencarian serta penyaringan data sensor berlangsung cepat #cite(<mostafa2022scits>) #cite(<grzesik2020comparative>)

Untuk menyimpan data secara efisien, InfluxDB memakai mesin penyimpanan #emph[Time-Structured Merge Tree] (TSM Tree) yang terinspirasi dari struktur #emph[Log-Structured Merge] (LSM) Tree. Data yang baru masuk dicatat terlebih dahulu ke #emph[Write-Ahead Log] (WAL) dan disalin ke #emph[cache] bersama indeks di memori, kemudian dipadatkan ke media penyimpanan dalam potongan waktu (#emph[shard]) yang bersifat tetap sesuai aturan penyimpanan data. InfluxDB memadatkan data sesuai tipenya, antara lain dengan metode ZigZag untuk bilangan bulat, algoritma Gorilla untuk bilangan desimal, #emph[simple8b] untuk indeks waktu, #emph[bit packing] untuk nilai boolean, dan #emph[snappy] untuk teks, sehingga pemakaian RAM tetap rendah saat data terus bertambah. InfluxDB juga menyediakan fungsi perhitungan rata-rata per rentang waktu (#emph[time bucketing]), kueri otomatis berkala, dan aturan lama simpan data (#emph[retention policy]) #cite(<mostafa2022scits>) #cite(<grzesik2020comparative>)

Pada pengujian beban data eksperimen ilmiah oleh Mostafa et al. (2022), InfluxDB mampu menulis hingga sekitar 790.000 data per detik dengan pemakaian memori di bawah 20%, sedangkan PostgreSQL melambat saat ukuran indeksnya membesar dan membutuhkan waktu rata-rata 13.445,95 ms untuk meringkas data 24 jam per jam, jauh lebih lama dibandingkan InfluxDB yang hanya memerlukan 647,9 ms. Pada pengujian di komputer mini Raspberry Pi, Grzesik & Mrozek (2020) mencatat waktu baca rata-rata InfluxDB sebesar 24 ms dan menilai TSDB lebih tepat dipakai ketika sistem membutuhkan pengelompokan waktu serta pengaturan masa simpan data. Pada sistem pemantauan panel surya berpompa air, Gimeno-Sales et al. (2020) menyimpan data iradiasi, suhu, tegangan, arus, daya, dan debit air ke InfluxDB lengkap dengan fitur ekspor ke CSV dan Excel, sedangkan Mimouni et al. (2026) memakainya sebagai penyimpan data lokal pada sistem pemantauan PV berbasis ESP32. Arsitektur sistem pemantauan panel surya berbasis ESP32, InfluxDB, dan Grafana diperlihatkan pada Gambar 2.40.

#sumber-perlu[Sisipkan Figure 1 dari Mimouni et al. (2026), halaman 7]

#emph[Gambar 2.40 Arsitektur sistem edge-IoT pemantauan panel fotovoltaik berbasis ESP32, database deret waktu InfluxDB, dan visualisasi Grafana (sumber: Mimouni et al., 2026)]

=== Grafana

Grafana adalah perangkat lunak #emph[open-source] untuk menampilkan data dari berbagai #emph[database] dalam bentuk grafik deret waktu, angka pembacaan terkini, tabel, dan #emph[dashboard] interaktif melalui #emph[browser] web. Perangkat lunak ini terhubung langsung ke banyak sumber data seperti InfluxDB, MariaDB, PostgreSQL, dan Prometheus, baik yang berjalan di server lokal maupun di layanan #emph[cloud]. Karena ringan dan mendukung banyak sistem operasi, server Grafana dapat dijalankan di komputer Windows, Linux, maupun Raspberry Pi. Pengguna cukup membuka #emph[browser] di komputer atau ponsel lalu masuk memakai alamat IP, #emph[port] server, serta #emph[username] dan #emph[password] tanpa perlu memasang aplikasi tambahan #cite(<manowska2023mqtt>) #cite(<calderon2024implementation>). Diagram blok cara pengguna mengakses #emph[dashboard] Grafana dan sumber datanya diperlihatkan pada Gambar 2.41.

#sumber-perlu[Sisipkan Figure 1 dari Calderón et al. (2024), halaman 5]

#emph[Gambar 2.41 Diagram blok akses pengguna ke dashboard Grafana dan sumber data (sumber: Calderón et al., 2024)]

Melalui tampilan #emph[dashboard], pengguna dapat memilih rentang waktu tertentu untuk melihat kondisi #emph[real-time], perubahan jangka pendek, maupun data historis, lalu memperbesar panel grafik yang ingin diamati lebih rinci. Grafana juga dapat menghitung ringkasan statistik seperti rata-rata, median, dan simpangan baku, serta menyediakan tombol unduh agar data bisa diolah lagi di perangkat lunak lain. Penyusunan panel grafik dilakukan lewat menu pengaturan antarmuka maupun editor #emph[query] yang mendukung penulisan rumus perhitungan langsung dari data yang diambil. Grafana turut dilengkapi fitur peringatan (#emph[alert]) ketika suatu nilai melewati batas tertentu, pengaturan hak akses pengguna, serta berbagai #emph[plugin] gratis dari komunitas untuk tampilan tambahan seperti histogram dan #emph[heatmap] #cite(<calderon2024implementation>).
