# azadhashemi.com

My portfolio, as a crime scene: https://azadhashemi.com

[![Watch the trailer: rain, police cars, the crew walking out of the steam, a burning vault](.github/trailer.webp)](https://github.com/oxcl/azadhashemi.com/blob/main/.github/trailer.mp4)

<p align="center"><a href="https://github.com/oxcl/azadhashemi.com/blob/main/.github/trailer.mp4">Watch the trailer with sound</a> (70 seconds)</p>

Plain HTML, CSS and JavaScript, no framework. A small build script puts the texts into the pages, makes the resume PDFs and the blog, and a Cloudflare Worker serves the result.

```sh
npm install
npm run sample   # writes dist/ with a made-up person; `npm run build` needs my Cloudflare account
npm test
```

Blog posts are Markdown files: see [content/blog](content/blog/README.md).

## License

- **Code**: [GPL-3.0](LICENSE).
- **Not under it, all rights reserved**: my photos and likeness, the illustrations and other artwork in `assets/`, the trailer, my resume and the blog posts. Please don't reuse them.
- **Fonts**: under their own licenses, see [assets/fonts](assets/fonts/README.md) and [scripts/cv/fonts](scripts/cv/fonts/OFL.txt).
- **Logos, mascots, brand names and the music video clip** belong to their owners. They are here to show what I work with, or as a joke, and nobody named endorses this site.
