 = " D:\projects\titiknol-creative-starter\titiknol-creative\pdf\Laporan Ujian Tengah Semester Perancangan Produk Digital Titiknol "Creative.pdf 
 = New-Object -ComObject Shell.Application 
 = .NameSpace([System.IO.Path]::GetDirectoryName()) 
 = .ParseName([System.IO.Path]::GetFileName()) 
 = .GetDetailsOf(, 21) 
Write-Output  
