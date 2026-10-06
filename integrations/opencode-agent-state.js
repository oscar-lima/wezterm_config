// opencode plugin: publishes the agent state of the WezTerm tab opencode runs in.
//
// opencode 2.x loads a plugin from its default export, `{ id, setup(context) }`;
// opencode 1.x calls every exported function with `{ $, ... }` and expects a
// hook object back. Both shapes are exported so one file serves both versions.
import { spawn } from "node:child_process"

const setState = (state) =>
  new Promise((resolve) => {
    const child = spawn("wezterm-agent-state", [state], { stdio: "ignore" })
    child.on("error", () => resolve())
    child.on("exit", () => resolve())
  })

const stateForEvent = (type) => {
  if (type === "permission.asked") return "attention"
  if (type === "permission.replied") return "running"
  if (type === "session.error") return "failed"
  if (type === "session.idle") return "completed"
  return undefined
}

// opencode 2.x
export default {
  id: "wezterm-agent-state",
  async setup(context) {
    await context.tool.hook("execute.before", async () => {
      await setState("running")
    })
    const abort = new AbortController()
    const events = context.event.subscribe({ signal: abort.signal })
    ;(async () => {
      try {
        for await (const event of events) {
          const state = stateForEvent(event?.type)
          if (state) await setState(state)
        }
      } catch {
        // the subscription ends when opencode shuts the plugin down
      }
    })()
    return () => abort.abort()
  },
}

// opencode 1.x
export const WezTermAgentState = async () => ({
  "tool.execute.before": async () => {
    await setState("running")
  },
  event: async ({ event }) => {
    const state = stateForEvent(event?.type)
    if (state) await setState(state)
  },
})
