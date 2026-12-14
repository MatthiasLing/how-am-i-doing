# How am I doing?

A desktop app that longitudinally tracks and reports on a user's mood and engagement across several areas. A smarter, simpler journal.

## Development

Install the frontend tooling, then start the desktop shell with:

```sh
npm install
npm run tauri dev
```

The Tauri Rust crate lives in `src-tauri`, while the initial static frontend entry point is `src/index.html`. The core data crate remains a separate workspace member in `crates/haid-core`; Tauri commands will depend on it as they are added.
