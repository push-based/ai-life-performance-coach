# Troubleshooting

Find the message you see, then try the fix next to it. Messages are shortened; `…` stands for the part that changes.

## Setup and connections

| You see                                                         | Try                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `No Gemma model configured`                                     | Set `ollama.model` to a name from `ollama list`.                                                                                                                                                                                                           |
| `Ollama is not reachable`                                       | Start Ollama (`ollama serve` or the app).                                                                                                                                                                                                                  |
| `Tier 1 runs offline: the Ollama host must be http on loopback` | Askesis only talks to Ollama on your own machine. Point `ollama.host` at `127.0.0.1` or `localhost`.                                                                                                                                                       |
| `Could not start the vault server`                              | Build the workspace (`npx nx run-many -t build`). If you set `docsMcpBin`, check it points at a built `main.js`. The error includes the end of the server's log.                                                                                           |
| `unexpected response from the vault server`                     | The vault server and the coach were built from different versions. Rebuild the workspace (`npx nx run-many -t build`).                                                                                                                                     |
| Claude Code says `reasonry-keeper` failed to start              | That server serves contributor decision records via `@push-based/reasonry`. Run `npm install`, or remove `reasonry-keeper` from `.mcp.json` if you only plan. See [Setup](setup.md#5-connect-your-ai-agent-optional).                                      |
| `this vault is private: open it from your local agent…`         | The vault is in private [privacy mode](glossary.md#privacy-mode), and this agent didn't launch the server with `--local-agent`. Plan from your local agent, or switch the vault back with `privacy standard`. See [Setup](setup.md#choose-a-privacy-mode). |
| `….askesis.json … Fix or remove it before serving this vault`   | The vault's privacy setting isn't valid JSON or names an unknown mode. Fix it with `privacy standard` or `privacy private`, or delete the file to go back to standard.                                                                                     |
| A write is `refused` with `line N: the task …`                  | The agent tried to write a line that breaks the vault's task, goal or frontmatter format. Nothing was written. Ask the agent to fix the line and preview again.                                                                                            |
| `config.json: …` with a setting name                            | The file has a typo or an unknown key. The message names it.                                                                                                                                                                                               |

## Sparring and synthesizing

| You see                                                           | Try                                                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `This note needs about N tokens, but Gemma's context window is …` | Raise `ollama.contextWindow`, or spar a shorter note.                                                  |
| `only notes under 3.Resources can be sparred`                     | File the note into Resources first: `askesis file <note> 3.Resources/<topic>`.                         |
| `… is raw material: spar a concept note that quotes it instead`   | Book chapters are source material. Run `askesis synthesize` to make a concept note.                    |
| `Nothing marked in … yet`                                         | Read a chapter with `askesis read`, or bold and highlight passages in Obsidian, then synthesize again. |
| `No converted book matches …`                                     | Use a title from the list the message gives, or the book's folder.                                     |
| `The judge failed the latest round on this concept`               | Run `askesis study` on the note, then spar it and pass again before `askesis teach`.                   |
| `A concept note needs at least one core assertion`                | Keep at least one of the drafted assertions, or type your own.                                         |

## The judge

| You see                 | Try                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------- |
| A quota or server error | Try again later, or set `judge.fallbackModel`. Your sessions stay queued until judged. |
| An unknown model        | Set `judge.model` and `judge.fallbackModel` to models your key has.                    |

## Still stuck?

Small local models make mistakes. Every reply is checked and retried once, and [`ollama.checkModel`](configuration.md#settings) makes the end-of-round verdict fairer, but a sparring verdict is a first opinion. If it looks wrong, run `askesis judge` for a second one.
