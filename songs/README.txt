MATRAYAN BOARD — BUNDLED SONGS (HIDDEN MEDIA PLAYER)
====================================================

Any audio files placed in this folder are automatically packaged inside
MATRAYAN-BOARD-Setup-1.0.0.exe and MATRAYAN-BOARD-Portable-1.0.0.exe
and installed with the app for 100% offline playback.

Supported audio formats:
  .mp3, .m4a, .wav, .ogg, .flac, .aac, .webm, .opus

How to add songs inside the .exe:
1. Upload your audio files into this "songs/" folder on GitHub
   (up to 25 MB per file in the GitHub web uploader, or up to 100 MB via git).
   You can also put them here locally before running build-exe.bat.
2. Run the "Build Windows EXE" GitHub Action.
3. Install the new .exe — your songs are automatically installed with it!

Optional cover art:
- Put an image (.jpg, .png, or .webp) with the same name as the song
  (e.g., "My Song.mp3" + "My Song.jpg") and it will display automatically.

Optional custom titles & artist names (songs.json):
- You can add entries to songs.json in this format:
  [
    {
      "file": "song1.mp3",
      "title": "My Song Title",
      "artist": "Artist Name",
      "album": "Favorites",
      "cover": "song1.jpg"
    }
  ]
- Without songs.json, filenames formatted as "Artist - Title.mp3" are
  split automatically into Artist and Title.

How to open the Hidden Media Player inside MATRAYAN BOARD:
- Click the MATRAYAN BOARD logo in the top-left corner 5 times quickly, OR
- Press Ctrl + Shift + M on your keyboard.
- Press Esc (or click Back) to return cleanly to the normal classroom app.

Adding songs later without rebuilding:
- Open the Hidden Media Player and click "Open Songs Folder" to drop
  more audio files directly into the installed app's resources/songs/ folder.
