---
title: I Saved Half a Gig by Converting My Wallpapers to AVIF
description: My 409 wallpapers went from 641 MB to 157 MB, and I can't tell the difference. Here's why AVIF beat WebP and HEIC, and why the encoder mattered as much as the format.
pubDate: 2026-12-17T12:00:00.000Z
heroImage: ../attachments/posts/i-saved-half-a-gig-by-converting-my-wallpapers-to-avif/i-saved-half-a-gig-by-converting-my-wallpapers-to-avif.avif
areas:
  - macos
  - obsidian
---

I keep every wallpaper I've collected in my Obsidian vault. There are 409 of them, and they show up in two places: my desktop on a MacBook Pro and a Studio Display, and behind my notes in Obsidian. Over the years that folder grew to 641 MB, and it syncs between my Macs.

I converted the whole folder to AVIF. It's now 157 MB, a 76% cut, and I can't tell the difference on either screen.

The image at the top of this post is one of those wallpapers. The original was a 1.5 MB JPEG, and the AVIF in my vault is 448 KB.

## Why AVIF

I considered three modern formats: AVIF, HEIC, and WebP.

**HEIC** is Apple's format, and macOS loves it. In my tests it matched AVIF on file size. The problem is Obsidian. It runs on Chromium, and Chromium can't display HEIC, so half my wallpaper setup would break.

**WebP** works everywhere, so I tested it properly. On a sample of 40 of my wallpapers, WebP needed 33% more space than AVIF to look as good, and it never came out ahead on a single image.

WebP also limits how much color it can store. Lossy WebP only supports 8-bit color, and it always stores color at a quarter of the image's resolution (called 4:2:0 chroma subsampling). Your eyes are less sensitive to color detail than brightness, so it's usually fine, but it can make sharp edges between saturated colors, like red text on a dark background, look soft or smeared.

**AVIF** works on the desktop and in Obsidian, and it compressed the best. It also has room to grow: it supports 10- and 12-bit color, HDR, and full-resolution color. My converted wallpapers keep full-resolution color (4:4:4), which WebP can't do at all in lossy mode.

## My first attempt barely helped

macOS ships with `sips`, a built-in image tool that can write AVIF. I already had a note saying quality 95 was the sweet spot, so I ran the whole folder through it:

```sh
sips -s format avif --setProperty formatOptions 95 input.jpg --out output.avif
```

The folder went from 641 MB to 530 MB. That's 17%, nowhere near what I expected. Worse, 261 of the files got _bigger_.

Most of my wallpapers were already JPEGs, which means they're already compressed. Re-encoding them at quality 95 tells the encoder to hold on to every last detail, including the JPEG's own compression artifacts, and that costs more bytes than the JPEG used. Quality 80 got me to 265 MB, which was better, but I wanted to know if I was leaving anything on the table.

## The encoder mattered as much as the format

`sips` uses the AVIF encoder built into macOS. [libavif](https://github.com/AOMediaCodec/libavif) ships `avifenc`, a dedicated encoder you can install with Homebrew:

```sh
brew install libavif
```

Comparing encoders by their quality number doesn't work, because every encoder has its own scale. So I compared them by how close each result stays to the original, using ImageMagick's `magick compare -metric DSSIM`. I matched every encoder to the quality of `sips` at quality 80 and measured how big each file had to be to get there.

Across a 40-image sample, 62.2 MB of originals:

| Encoder       | Total size | vs. `sips` |
| ------------- | ---------- | ---------- |
| `avifenc`     | 23.3 MB    | −15%       |
| `sips` (AVIF) | 27.5 MB    | —          |
| WebP          | 36.5 MB    | +33%       |

Same format, same visual quality, 15% smaller files just by switching encoders. `avifenc` won on 38 of the 40 images.

## Picking a quality by eye

Numbers only get you so far, so I made the final call in Preview. I encoded one wallpaper at a range of `avifenc` quality settings and flipped between them at actual size:

| Version              | Size    |
| -------------------- | ------- |
| Original JPEG        | 4.01 MB |
| `avifenc` quality 80 | 0.84 MB |
| `avifenc` quality 70 | 0.58 MB |
| `avifenc` quality 60 | 0.42 MB |
| `avifenc` quality 50 | 0.29 MB |
| `avifenc` quality 30 | 0.12 MB |

Even quality 55 looked almost identical to the original to me. I settled on 60 to leave a little headroom. That image is a smooth illustration, though, and smooth images are the easy case for AVIF. So I checked quality 60 against six wallpapers that are harder to compress:

- Dense comic-book art with halftone dots and saturated reds
- A jungle full of leaves
- A close-up of woven fabric
- A low-light indoor photo with soft detail and grain
- Line art on a dark, starry sky
- A menu with small text

I couldn't tell any of them apart from the originals, so I went with 60.

When AVIF does lose detail, it doesn't get blocky the way JPEG does. Fine texture like grain and foliage gets smoothed out first, then smooth gradients like skies start to show bands. If you're tuning your own images, those are the spots to watch.

## Cap the resolution at your screen

My Studio Display is 5120×2880. Anything wider than that gets scaled down by macOS anyway, so storing the extra pixels is wasted space. 31 of my wallpapers were wider than 5K, so the script shrinks those to 5120 pixels wide before encoding.

## The script

`avifenc` can't resize images, so the script uses `sips` to resize (when needed) and convert to a lossless PNG, then hands that PNG to `avifenc`. It runs eight conversions at a time:

```sh
#!/usr/bin/env bash
convert() {
  local src="$1" out="$2/$(basename "${1%.*}").avif"
  local tmp=$(mktemp -d)
  local width=$(sips -g pixelWidth "$src" | awk '/pixelWidth/ {print $2}')

  if [ "$width" -gt 5120 ]; then
    sips -s format png --resampleWidth 5120 "$src" --out "$tmp/base.png" >/dev/null
  else
    sips -s format png "$src" --out "$tmp/base.png" >/dev/null
  fi

  avifenc -q 60 -s 6 "$tmp/base.png" "$out" >/dev/null
  rm -rf "$tmp"
}
export -f convert

mkdir -p wallpapers-avif
find wallpapers -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) -print0 |
  xargs -0 -P 8 -I{} bash -c 'convert "$1" wallpapers-avif' _ {}
```

It writes to a separate folder, so your originals stay untouched until you've compared the results.

I had one animated GIF in the mix, and running it through `sips` would have kept only the first frame. AVIF supports animation too, so I used `ffmpeg` to turn the frames into a format `avifenc` reads, and it kept all 96 frames:

```sh
ffmpeg -i animated.gif -pix_fmt yuv444p -f yuv4mpegpipe -strict -1 frames.y4m
avifenc -q 60 -s 6 frames.y4m animated.avif
```

## The results

| Folder               | Size   |
| -------------------- | ------ |
| Original             | 641 MB |
| `sips` quality 95    | 530 MB |
| `sips` quality 80    | 265 MB |
| `avifenc` quality 60 | 157 MB |

That's 484 MB saved. Only 2 of the 409 files came out slightly bigger as AVIF, both small JPEGs that were already heavily compressed. Together they added 57 KB, so I converted them anyway to keep the whole folder in one format.

## Swapping the files without breaking my notes

About 180 of my notes link to these wallpapers, so I couldn't just replace the folder. Every `[[wallpaper.jpg]]` link needed to become `[[wallpaper.avif]]`.

Obsidian already knows how to do this. When you rename a file inside Obsidian, it updates every link pointing to it. Instead of editing 180 notes, I used the Obsidian CLI to rename each original from `.jpg` to `.avif` through Obsidian's own API, then copied the real AVIF data over the renamed files.

```sh
obsidian eval code="(async () => {
  const files = app.vault.getFiles().filter(f =>
    f.parent?.path === 'Assets/Wallpapers' && f.extension !== 'avif')
  for (const f of files) {
    await app.fileManager.renameFile(f, 'Assets/Wallpapers/' + f.basename + '.avif')
  }
})()"
```

> [!WARNING] Gotcha
> Move your converted folder _out_ of the vault before you do this. While it was still in there, every file name existed twice, and Obsidian rewrote the links as full paths to tell them apart.

## Wrapping up

Converting to AVIF was the easy part. Two choices made the real difference: using `avifenc` instead of the encoder built into macOS, and choosing the quality by eye instead of trusting a default. Together they turned a 17% saving into a 76% one.

If you have a folder of wallpapers or photos taking up space, install libavif, run the script on a copy, and compare a few images at actual size before you commit.

If you want one of my wallpapers, including the [modern library](/wallpapers/modern-library) at the top of this post, they're all on my [wallpapers page](/wallpapers).

I'm always looking for small ways to make my Mac faster and tidier. If you want to learn more about optimizing and improving your macOS workflow, sign up below and I'll send new posts straight to your inbox.
