 const fs = require('fs');
 
 const data = fs.readFileSync('pdf/Laporan Ujian Tengah Semester Perancangan Produk Digital Titiknol Creative.pdf');
 const text = data.toString('binary');
 
 // Simple extraction - look for readable text between PDF objects
 const matches = text.match(/[!-~]{4,}/g);
 if (matches) {
     console.log(matches.join('\n'));
 }
