 import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/+esm';
 import fs from 'fs';
 
 pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';
 
 const data = fs.readFileSync('pdf/Laporan Ujian Tengah Semester Perancangan Produk Digital Titiknol Creative.pdf');
 const uint8Array = new Uint8Array(data);
 
 const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;
 let fullText = '';
 
 for (let i = 1; i <= pdf.numPages; i++) {
     const page = await pdf.getPage(i);
     const content = await page.getTextContent();
     const pageText = content.items.map(item => item.str).join(' ');
     fullText += `--- PAGE ${i} ---\n${pageText}\n\n`;
 }
 
 console.log(fullText);
