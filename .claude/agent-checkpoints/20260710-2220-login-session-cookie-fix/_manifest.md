# Task: fix org-panel login session/cookie behavior

## User prompt (verbatim)
"@org-panel/ please fix the login behvaior, everytime i open this website its already logeged in,
i need a session and cookies like any website please proffesional and perfect durations calculated
and all, i dont want the security to be bad if its 7 days for organiezer please fix so that for
root account its very little and for other accoutns its max 3 days please and for staff PR and door
checking and stuff its 5 days only for staff , but fix the fact where if the user is the owner of
organziation, it has less session time not days"

## Agent list
- agent-1-explore-auth-map: mapped all auth/session/cookie code in org-panel + Elio — status: DONE
  (findings saved to agent-1-explore-auth-map.md by orchestrator since the Explore agent had no
  write tools)

## Outcome — DONE, see _final.md
All implementation done directly by the orchestrator (no coding subagents spawned — this required
continuous cross-file judgment, kept in the main thread per Fable's "delegate breadth, keep
judgment"). Status: fully implemented, verified live via curl against both restarted services,
memory updated (org-panel + root-elio), roadmap changelog CL80 posted.
