# How am I doing?

A desktop app that longitudinally tracks and reports on a user's mood and engagement across several areas. A smarter, simpler journal.

<img width="1070" height="681" alt="image" src="https://github.com/user-attachments/assets/444f57f5-af32-495c-bb06-585e1db1146b" />


## Development

Install the frontend tooling, then start the desktop shell with:

```sh
pnpm install
pnpm tauri dev
```

The Tauri Rust crate lives in `src-tauri`, while the React frontend is built with Vite from `src/main.jsx`. The core data crate remains a separate workspace member in `crates/haid-core`; Tauri commands will depend on it as they are added.

The backend can also be exercised from the command line:

```sh
cargo run -p haid -- --vault /path/to/haid load 2026-12-13
cargo run -p haid -- --vault /path/to/haid save 2026-12-13 entry.md
cargo run -p haid -- --vault /path/to/haid cleanup
```

The vault path defaults to the current directory when `--vault` is omitted.

## Releasing

Push a version tag to build Apple Silicon and Intel DMGs and publish them as a GitHub Release:

```sh
git tag v0.1.0
git push origin v0.1.0
```

The macOS builds are unsigned, so users may need to approve the app in macOS Privacy & Security settings.
