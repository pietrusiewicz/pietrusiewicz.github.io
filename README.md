# pietrusiewicz.github.io

Personal site of Kacper Pietrusiewicz — portfolio, project write-ups, a Linux
knowledge base, and a catalogue of small Android apps. It is plain static HTML
served by GitHub Pages: no framework, no bundler, no server-side code.

Live site: <https://pietrusiewicz.github.io/>

## Pages

| Path | Content |
| --- | --- |
| `/` (`index.html`) | Landing page: flip card with technologies, certificates and contact details; the back previews the app catalogue |
| `/aplikacje/` | App catalogue (`index.html` plus one page per app; screenshots in `aplikacje/media/`) — **generated**, see below |
| `/pobierz/` | Direct APK download for Ascend, with install steps and a SHA-256 checksum |
| `/projekty.html` | Longer write-ups: Oracle Cloud server, Zabbix deployment, Ansible integration, zabbix-vim, Android apps |
| `/wiedza/` | Searchable encyclopedia of Linux, monitoring and backup terms |
| `/demo/zabbix/` | Browser demo of the zabbix-vim extension running against a mock Zabbix UI |
| `/dsh-session-cost/` | DeepSeek Harness plugin and desktop installer — documented in its [own README](dsh-session-cost/README.md) |

## Stack

- Hand-written HTML, CSS and vanilla JavaScript; every page carries its own
  styles in a `<style>` block. There is nothing to compile or bundle.
- `.nojekyll` turns off Jekyll processing so GitHub Pages serves the files
  byte for byte.
- Shared visual language: near-black background (`#0b0f14`), Lato, green accent
  (`#6ee7a0`), and PL/EN variants where it matters.
- Fonts come from Google Fonts. No trackers, cookies or analytics scripts.

## Local preview

```bash
cd pages-repo
python3 -m http.server 8000
# then open http://localhost:8000/
```

There is no test suite or linter in this repository; a change is verified by
loading the affected pages (also at a narrow viewport, since the layout is
responsive).

## Generated pages — do not edit by hand

Everything under `aplikacje/` is written by the Django management command
`eksportuj_aplikacje_pages` from the Beginner3D project. The directory carries a
`.wygenerowane` marker; the command refuses to clean a directory without it, and
any manual change will be overwritten on the next export.

When a new app version is released, the order is:

1. publish the release assets to GitHub Releases (repo `pietrusiewicz/apps`),
2. regenerate the catalogue:

   ```bash
   cd /opt/beginner3d
   .venv/bin/python manage.py eksportuj_aplikacje_pages \
     --katalog /opt/strony/cv/pages-repo/aplikacje
   ```

3. review `git diff` in this repository, commit, push.

Download links on the generated pages point at GitHub Releases, so a release
that was not published first renders as a 404.

## Deployment

The site is a GitHub Pages **user site**: Pages builds `main` at the repository
root and publishes it to <https://pietrusiewicz.github.io/>. There is no CI
workflow and no build step — a push is the deployment, and Pages needs roughly
one to three minutes to pick it up.

### Deploy key

Pushing from the build server over HTTPS needs a token, so this repository uses
a write-enabled **deploy key** scoped to it. `~/.ssh/config` maps the alias
`github-pietrusiewicz-io` to the private key `~/.ssh/github_pietrusiewicz_io`:

```sshconfig
Host github-pietrusiewicz-io
    HostName github.com
    User git
    IdentityFile ~/.ssh/github_pietrusiewicz_io
    IdentitiesOnly yes
```

Push with that key instead of the `origin` HTTPS URL:

```bash
git push git@github-pietrusiewicz-io:pietrusiewicz/pietrusiewicz.github.io.git main
```

(`git push pages main` works too if you add it once as a second remote.)

**On this host only:** the system-wide SSH config
`/etc/ssh/ssh_config.d/50-redhat.conf` has the wrong owner, and OpenSSH then
refuses to start (`Bad owner or permissions`). Point it at the user config
explicitly:

```bash
GIT_SSH_COMMAND="ssh -F ~/.ssh/config" \
  git push git@github-pietrusiewicz-io:pietrusiewicz/pietrusiewicz.github.io.git main
```

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `docs:`), in the imperative mood, one topic per commit.
- Keep pages self-contained: no dependency goes in unless it buys something the
  page cannot do in plain HTML/CSS/JS.
- Never commit secrets or generated build output that contains them.
