# Security

## Reporting a problem

Please don't open a public issue for a security problem. Report it in private, either way:

- On GitHub: the repository's **Security** tab, then **Report a vulnerability**.
- By mail: <me@vandervennet.art>.

Say what you found, how to reproduce it, and what someone could do with it. One person maintains NYT Games Hints, so an answer can take a few days. You will hear when it is fixed, and you are named in the fix if you want to be.

## What counts

The extension runs a script on nytimes.com pages, where you may be logged in, and shows text it fetched from word.tips. Anything that lets someone do or see what they shouldn't through that counts. That includes:

- **Text from word.tips running as code or as markup** on the NYT page or in the extension. The panel writes every value as plain text, never as HTML.
- **The extension reaching another site** than word.tips, or sending anything about you, your account or your games anywhere.
- **The NYT page reading or steering the extension** beyond what any page can see of an element that is put on it.
- **A way to make the background script fetch an address** someone else chose.

That word.tips shows the answers, or that the panel can be seen by someone looking at your screen, is what the extension is for.

## Versions

Only the latest release gets fixes. The extension does not update by itself: install the file of the newer release.

## The file is not signed

The `.xpi` on the release page is built by the [release workflow](.github/workflows/release.yml) from the tagged commit, and Mozilla has not signed it. Install it only from this repository's release page.
