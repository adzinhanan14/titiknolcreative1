 const pdf = require('pdf-parse');
 const fs = require('fs');
 
 const data = fs.readFileSync('pdf/Laporan Ujian Tengah Semester Perancangan Produk Digital Titiknol Creative.pdf');
 pdf(data).then(result => {
     console.log(result.text);
 }).catch(console.error);
