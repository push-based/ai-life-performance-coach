# @ai-coach/vault-adapter-view

**Serves the graph view in your browser**, on `127.0.0.1` only. `createVaultViewServer(vault)` turns a `Vault` into these pages:

- `/`: the graph of your notes. Click a note to read it, and mark, highlight and summarise in place.
- `/plans`: your goals beside your effort over time.
- `/climb`: the climb page with its drawing board.

All pages (`/`, `/plans`, and `/climb`, including the structure drawing board) are served from the Angular app built by [`apps/vault-view`](../../../apps/vault-view/README.md) via Nx build dependency. Writes from a page need the token the server put into that page.

Start it with `npm run coach -- view`.

## Tests

```sh
npx nx test @ai-coach/vault-adapter-view
```

This checks that the pages load nothing from off the machine. The server itself is tested over real HTTP in [`vault-view-server`](../../../apps/vault-view-server/README.md#tests).
