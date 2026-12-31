# AI Faculty Fellows Network

The website at aifellowsnetwork.org, served by GitHub Pages from this branch.

- The pages are plain HTML, so people, search engines and AI tools all read the same text.
- The circuit board pictures (`board.webp`, `write.webp` and the rest) are cut from one picture made by Susan Ray. `signals.js` links the chips up on the home page as you scroll. Without it, or with motion turned off, the pages still work.
- `site.js` runs the forms, the chart and the resource filter.
- `site-config.js` holds the form service's public key and the discussion board settings.
- The poll for the first Zoom is on Doodle. The forms appear once the form service's key is set, and each one sends an email. No private address belongs in this repository.
- The survey page shows one total: the kinds of institution. Names, colleges and quotes stay out.
- The discussion board (`board.js`) opens once its Firebase settings are filled in.

Fonts: Jost and Source Sans 3, both under the SIL Open Font License.
