# Built-in music library

The seed registers these tracks (see `BUILT_IN_TRACKS` in `src/lib/wedding-defaults.ts`):

| Key              | File                   |
| ---------------- | ---------------------- |
| gentle-piano     | `gentle-piano.mp3`     |
| string-romance   | `string-romance.mp3`   |
| acoustic-morning | `acoustic-morning.mp3` |
| soft-flute       | `soft-flute.mp3`       |

**The files here are placeholders**: short synthesised loops made by
`npm run demo:music` (`scripts/generate-demo-music.mts`), so the music features can be tested.
They are original and free of licensing questions, but they are not real music.
**Replace them with proper recordings before going live**, keeping the same file names, or add
tracks from the admin panel (Music library, Super Admin only).

## Licensing

Only use music you have the right to play publicly on a website:

- Tracks you composed or commissioned, or
- Royalty-free tracks whose licence allows use on websites without attribution, or
- Creative Commons tracks (for example CC BY): put the required credit in the track's `credit` field.

Do not use commercial songs (film songs, popular artists) without a licence. Keep each file small
(128 kbps, 2–4 minutes, under ~4 MB) so it streams quickly on mobile data.
