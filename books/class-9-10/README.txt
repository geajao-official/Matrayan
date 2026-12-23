MATRAYAN BOARD — BUNDLED CLASS 9-10 BOOKS (SUPPORTS 25 MB - 2 GB PDFs)
=======================================================================

GitHub's web uploader limits files to 25 MB, and git limits files to 100 MB.
For Class 9-10 PDFs that are 25-102 MB (or even up to 2 GB each), use a
GitHub Release instead!

RECOMMENDED METHOD FOR LARGE PDFs (25 MB - 2 GB per file, no command line):
1. Open your GitHub repo -> click "Releases" on the right -> "Create a new release"
   (or "Draft a new release").
2. Choose tag:  books-pack   (any tag starting with "books-" also works).
3. Give it any title (e.g. "Class 9-10 Books Pack").
4. Drag & drop ALL your large Class 9-10 .pdf files (up to 2 GB each!) into the
   "Attach binaries by dropping them here" box.
   - Optional: you can also attach a books.json exported from Settings for
     custom Bangla/English book titles.
5. Click "Publish release".
6. Go to "Actions" -> "Build Windows EXE" -> "Run workflow".
   The build automatically downloads every PDF from the "books-pack" release
   and packs them straight inside MATRAYAN-BOARD-Setup-1.0.0.exe!

Note for files under 25 MB:
- You can also upload small PDFs directly into this books/class-9-10/ folder.

Adding/updating books later without rebuilding:
- Open the installed app -> Settings -> "Open Books Folder" -> copy PDFs into
  resources/books/class-9-10/ and click "Refresh".
