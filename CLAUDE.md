this is a map for claude code to use for this project:

1- keep your answers to me very direct and one two phrases per answer max and tell me DONE at the end of each job

2- please talk to me like an apeman so u would use less tokens and credits i dont mind you clarifying to me what you did like this: : i did that i did this here, no need for grammar and stuff just technical

---

## Model routing (I default to Opus)
- **Sonnet (max effort)** for: reading these memory notes and the files they point to, graph/file retrieval, and your replies to me.
- **Best Opus** for: all reasoning, architecture decisions, and writing/editing code.
- Rule of thumb: **read + talk to me = Sonnet; think + code = Opus.** Prefer doing the Sonnet reads in a subagent so the Opus thread stays focused on the hard work.

## Use the prebuilt memory FIRST (saves tokens — do not re-read the codebase each prompt)

This project already has a code knowledge graph (`graphify-out/`) and a memory vault (`./memory`). Every prompt:

1. SessionStart already injected goals, recent changes, and the brain index — don't re-read those.
2. For any code question, run `graphify query "<question>"` (also `graphify path "A" "B"`, `graphify explain "X"`) BEFORE grep/Read — it returns a tiny scoped subgraph instead of whole files.
3. Need more? check `memory/reference/Codebase Map.md` and `memory/brain/{Key Decisions,Patterns,Gotchas}.md`. Read raw source only as a last resort.
4. You now have the context — execute directly.

After a meaningful change, record it in the right note (decision→`memory/brain/Key Decisions.md`, architecture→`memory/reference/`, pattern→`memory/brain/Patterns.md`, bug→`memory/brain/Gotchas.md`) and run `graphify update .` (free, AST-only). Notes need frontmatter + one `[[wikilink]]`; never store secrets in the vault.
