# Beginner's guide: TSX in Tinker Dash and Luau in Roblox

This guide is meant to answer two questions:

1. What is the code doing?
2. Where exactly does a new piece of code go?

It covers the Modrinth browser in this project, the TSX patterns it uses, and the most useful Roblox services and script locations. TSX and Luau are separate environments; code for one does not run in the other.

## 1. Two different coding environments

| | Tinker Dash | Roblox |
|---|---|---|
| Language | TypeScript with JSX, in `.tsx` files | Luau, Roblox's Lua-based language |
| Runs in | The app's web view (Vite/React, then Tauri) | Roblox's client and game server |
| UI is made from | React components and HTML-like JSX | Roblox Instances such as `ScreenGui`, `Frame`, and `TextButton` |
| Services | Browser APIs and Tauri plugins | Roblox engine services from `game:GetService()` |

You can use similar ideas in both, such as variables, functions, types, and events, but a Roblox `Players` service is not available in a TSX file, and a React component cannot be pasted into Roblox Studio.

## 2. Where code lives in this project

The app starts in [src/main.tsx](./src/main.tsx). That file mounts React and the app-wide providers. [src/App.tsx](./src/App.tsx) selects which page to display; it maps the Mods tab to [src/pages/Mods.tsx](./src/pages/Mods.tsx).

| If you are adding... | Put it here |
|---|---|
| A package or component import | At the top of the `.tsx` file |
| A TypeScript type or static option list | Near the top of the file, outside the component function |
| A reusable request/helper function | Outside the React component, near related types |
| State (`useState`) or effects (`useEffect`) | Inside the component function, before its `return` |
| An input, chip, menu, or card | In the JSX returned by the component, at the matching part of the page |
| A reusable visual component | Usually in its own folder under `src/ui/components/` |
| App-wide business logic or reusable hooks | Usually under `src/lib/` |

### A quick TSX placement example

Suppose you want an input to remember what the user types.

**Put the import at the top of the `.tsx` file:**

```tsx
import { useState } from "react";
```

**Put state inside the component, before its `return`:**

```tsx
function Example() {
  const [name, setName] = useState("");

  return (
    <input
      value={name}
      onChange={(event) => setName(event.currentTarget.value)}
    />
  );
}
```

Do not put a hook at the top level of the file or inside an `if` statement. Hooks belong at the top level of a React component or custom hook.

## 3. TSX essentials

### Component

A component is a function that returns UI:

```tsx
function Greeting() {
  return <h1>Hello</h1>;
}
```

Use it as JSX: `<Greeting />`. Do not call it like a regular function: `Greeting()`.

### Props

Props are inputs passed to a component:

```tsx
<ModCardModFrame name="Create" author="simibubi" />
```

The card component receives those values and displays them. Its prop definitions are in [src/ui/components/ModCardModFrame/ModCardModFrame.tsx](./src/ui/components/ModCardModFrame/ModCardModFrame.tsx).

### State

State is data that can change while the page is open:

```tsx
const [searchQuery, setSearchQuery] = useState("");
```

- `searchQuery` is the current value.
- `setSearchQuery(...)` changes it.
- React renders the component again after a state change.

Use state for values the UI needs to display or react to, such as the query, selected category, selected sort, fetched projects, and loading/error flags.

### JSX

JSX looks like HTML, but it is JavaScript/TypeScript syntax inside a component:

```tsx
<p>{project.title}</p>
```

Use `{...}` to put JavaScript expressions inside JSX. For example, `{loading ? "Loading" : "Ready"}` or `{projects.map(...)}`.

### Rendering a list

Use `.map()` to turn data into repeated components:

```tsx
{projects.map((project) => (
  <ModCardModFrame
    key={project.project_id}
    name={project.title}
  />
))}
```

`key` gives React a stable identifier for each row. Use a unique ID from the data, not the array index when a real ID is available.

### Types

A `type` describes the expected shape of data:

```tsx
type Project = {
  project_id: string;
  title: string;
  downloads: number;
};
```

TypeScript helps catch mismatches while you build. The Modrinth code also checks that the JSON response has the fields it expects before rendering it.

## 4. How the Modrinth browser works

The implementation is in [src/pages/Mods.tsx](./src/pages/Mods.tsx). Its flow is:

1. The input updates `searchQuery`.
2. The selected category and sort option are stored in React state too.
3. A `useEffect` watches those values. It waits briefly after text changes so it does not send a request for every keystroke.
4. `searchModrinthProjects` builds a URL for `https://api.modrinth.com/v2/search` and calls it with `fetch`.
5. The URL includes the query, sort index, page size, offset, and Modrinth facets. The `project_type:mod` facet keeps the results to mods. A selected category adds a `categories:<slug>` facet.
6. Results are stored in state and mapped to `ModCardModFrame` cards.
7. **Load more** requests the next offset and appends those results.
8. Loading, no-results, and error messages are rendered from state.

The effect uses an `AbortController` and a request ID so an older search cannot replace newer results if you type or change filters quickly.

### Where to edit the Modrinth feature

| Goal | Location in `src/pages/Mods.tsx` |
|---|---|
| Change the Modrinth result type | `ModrinthProject` near the top |
| Add/change categories or icons | `FEATURED_CATEGORY` and `MODRINTH_CATEGORIES` |
| Change sort choices | `MODRINTH_SORTS` |
| Change URL parameters or API handling | `searchModrinthProjects` |
| Add state or change when requests run | Inside `Mods`, around `useState` and `useEffect` |
| Change the search input or sort dropdown | The JSX under “Browse mods” |
| Change how category filters look/work | The `FilterChip` and category `Popover` in that same JSX |
| Change result cards | The `projects.map(...)` block |
| Change how many results load at once | `MODRINTH_PAGE_SIZE` |

For example, to add an API category:

1. Find the category's exact slug in Modrinth's category tags.
2. Add an object to `MODRINTH_CATEGORIES`, using the display label and API slug.
3. Give it `icon: null` for now, or an icon component if you already have one.

```tsx
{ label: "Example", value: "example-api-slug", icon: null },
```

The user-facing label and API slug are not always identical. In this code, **Game Mechanics** uses `game-mechanics`, and **World Generation** uses `worldgen`.

### Adding category icons later

The category type has an optional `icon` property, and every category object has an icon slot. To add one:

**Put the icon import with the other imports at the top of `Mods.tsx`:**

```tsx
import ExampleIcon from "@/ui/icons/ExampleIcon";
```

**Put the JSX value on that category object in `MODRINTH_CATEGORIES`:**

```tsx
{ label: "Example", value: "example-api-slug", icon: <ExampleIcon /> },
```

The featured Technology chip and the dropdown both read the category's `icon` field.

### Important scope note

The Modrinth browser searches the public catalog. Install finds a version compatible with the selected Fabric server and sends the Agent's `InstallMod` RPC. The server must be stopped and have a known Minecraft version. The installed-mods panel is still separate and is not yet populated from the Agent's `ListMods` RPC. `ServerGate` hides the Mods page's contents until the app has a connected Agent and selected server.

### Running and checking your TSX changes

**Run these commands from the Tinker Dash repository folder**, in the VS Code terminal:

```powershell
npm run dev
```

Vite serves the app at `http://127.0.0.1:1420/`. The Mods page may show a connection message until a Tinker Agent and server are selected.

Before calling a change finished, type-check and create a production build:

```powershell
npm run build
```

## 5. Roblox Luau: what a service is

Roblox experiences have a `DataModel` called `game`. Services are engine-provided objects for a particular job. Get them like this:

```lua
local Players = game:GetService("Players")
```

Put service variables near the top of the Script, LocalScript, or ModuleScript that uses them. Do not copy this Roblox code into a Tinker Dash `.tsx` file.

Roblox has many engine services and classes, and the full catalog changes over time. You do not need to memorize all of them. Learn the ones related to the feature you are building, and use the [Roblox Engine API reference](https://create.roblox.com/docs/reference/engine/classes) to find the rest.

### Common services and use cases

| Service | Common use |
|---|---|
| `Players` | Detect players joining/leaving; get a player's character |
| `Workspace` | World objects, physics, raycasts, and characters in the 3D world |
| `ReplicatedStorage` | Objects/modules intentionally shared with both client and server, such as `RemoteEvent`s |
| `ServerScriptService` | Server-only scripts and modules |
| `ServerStorage` | Server-only models/assets that clients should not receive |
| `StarterPlayer` | Templates for scripts copied to each player's character or player scripts |
| `StarterGui` | UI templates copied into each player's `PlayerGui` |
| `ReplicatedFirst` | Client content/scripts needed early while joining |
| `UserInputService` | Read keyboard, mouse, and touch input; primarily client-side |
| `ContextActionService` | Bind actions to keys/buttons and optionally create touch controls |
| `RunService` | Run work on frames/heartbeats; distinguish client from server |
| `TweenService` | Animate properties smoothly |
| `CollectionService` | Find/manage groups of objects using tags |
| `DataStoreService` | Persist player/game data between sessions; use from server code |
| `MemoryStoreService` | Temporary, expiring data shared across live servers |
| `MessagingService` | Send messages between live servers in the same experience |
| `HttpService` | Encode JSON and make server-side HTTP requests when enabled |
| `MarketplaceService` | Prompt/validate purchases and developer products |
| `TeleportService` | Teleport players between places or servers |
| `PathfindingService` | Compute routes for NPCs |
| `PhysicsService` | Configure collision groups |
| `Debris` | Clean up temporary objects after a delay |
| `Lighting` | Global lighting and atmosphere effects |
| `SoundService` | Global audio behavior and sound groups |
| `Teams` | Team objects and team assignment |
| `TextChatService` | Configure the experience's text chat system |

### The most important placement rule: server vs. client

| Roblox script type | Runs where | Common locations |
|---|---|---|
| `Script` | Server | `ServerScriptService`; sometimes inside a server-owned model |
| `LocalScript` | One player's client | `StarterPlayer > StarterPlayerScripts`, `StarterCharacterScripts`, or `StarterGui`; also some Tools |
| `ModuleScript` | Wherever a Script/LocalScript requires it | `ReplicatedStorage` for safe shared code; `ServerScriptService`/`ServerStorage` for server-only code |

Explorer paths are literal locations in Roblox Studio. For example, `StarterPlayer > StarterPlayerScripts > Controls.client.lua` means expand `StarterPlayer`, then `StarterPlayerScripts`, then create or open that LocalScript.

**Security rule:** the client is controlled by the player. A LocalScript can request an action, but the server must check whether that action is allowed. Never trust a client-provided price, reward amount, target, or permission.

## 6. Roblox examples with exact locations

### Example A: react when a player joins

**Create a `Script` at:** `ServerScriptService > PlayerJoin.server.lua`

```lua
local Players = game:GetService("Players")

Players.PlayerAdded:Connect(function(player)
    print(player.Name .. " joined")
end)
```

Why there: `PlayerAdded` is game-wide server logic. A normal `Script` in `ServerScriptService` runs on the server and is not sent to players.

### Example B: read a player's key press

**Create a `LocalScript` at:** `StarterPlayer > StarterPlayerScripts > Controls.client.lua`

```lua
local UserInputService = game:GetService("UserInputService")

UserInputService.InputBegan:Connect(function(input, gameProcessed)
    if gameProcessed then
        return
    end

    if input.KeyCode == Enum.KeyCode.F then
        print("F was pressed")
    end
end)
```

Why there: keyboard input belongs to the individual player's client. `gameProcessed` helps avoid reacting when the player was typing in a text box or using a UI control.

### Example C: ask the server to do something

**First create this object in Explorer:**

```text
ReplicatedStorage
└── RequestAction (RemoteEvent)
ServerScriptService
└── HandleAction.server.lua (Script)
StarterGui
└── GameGui (ScreenGui)
    └── ActionButton (TextButton)
StarterPlayer
└── StarterPlayerScripts
    └── AskForAction.client.lua (LocalScript)
```

**Put this in `StarterPlayer > StarterPlayerScripts > AskForAction.client.lua`:**

```lua
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local player = Players.LocalPlayer
local requestAction = ReplicatedStorage:WaitForChild("RequestAction")
local playerGui = player:WaitForChild("PlayerGui")
local gameGui = playerGui:WaitForChild("GameGui")
local button = gameGui:WaitForChild("ActionButton") :: TextButton

button.Activated:Connect(function()
    requestAction:FireServer()
end)
```

**Put this in `ServerScriptService > HandleAction.server.lua`:**

```lua
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local requestAction = ReplicatedStorage:WaitForChild("RequestAction")

requestAction.OnServerEvent:Connect(function(player)
    -- Check the player's distance, cooldown, inventory, permissions, etc.
    -- before changing anything important.
    print("Server received a request from", player.Name)
end)
```

The client sends a request; it does not decide the result. The server validates the request and changes authoritative game state.

### Example D: load saved data

**Create a `Script` at:** `ServerScriptService > LoadPlayerData.server.lua`

```lua
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local playerData = DataStoreService:GetDataStore("PlayerData_v1")

Players.PlayerAdded:Connect(function(player)
    local success, savedData = pcall(function()
        return playerData:GetAsync(tostring(player.UserId))
    end)

    if not success then
        warn("Could not load data for " .. player.Name .. ": " .. tostring(savedData))
        return
    end

    print("Loaded data for", player.Name, savedData)
end)
```

Why there: persistent data must be accessed by server code. Use a stable key such as `UserId`, handle failures, and test DataStores in a published/test experience with the appropriate Studio API access enabled. Do not put secret keys or trusted save logic in a LocalScript.

## 7. A useful way to decide where a snippet goes

Before pasting code, ask:

1. **Which runtime?** Tinker Dash TSX, Roblox server, or Roblox client?
2. **What owns the behavior?** A page/component, a shared helper, or a specific game object?
3. **Does it need UI?** Put TSX UI inside a component's `return`; put Roblox UI under `StarterGui`.
4. **Does it need authority or secrets?** Put trusted game logic on the Roblox server.
5. **Is it reusable?** Make a helper/module only when there is a real second use or the component is getting too large.
6. **What exact existing code should it sit next to?** Find the function/type/control first; do not paste a hook into the import area or JSX into a helper function.

When asking for help, include the file name and the exact behavior, for example: “In `src/pages/Mods.tsx`, add a keyboard shortcut to the search input; tell me which lines to change.” For Roblox, include the Explorer path and script type, for example: “In `ServerScriptService > Coins.server.lua`, validate a coin pickup request sent by a LocalScript.”

## 8. Suggested learning path

1. In TSX, practice a component, props, `useState`, an input, and rendering an array with `.map()`.
2. Then practice a `fetch` request with loading/error states and a `useEffect` cleanup.
3. In Roblox, practice a server `Script` reacting to `Players.PlayerAdded`.
4. Add a `LocalScript` for input or UI.
5. Connect client and server with a `RemoteEvent`, validating everything on the server.
6. Learn persistence with `DataStoreService` after the server/client boundary makes sense.

Useful references:

- [React: describing the UI](https://react.dev/learn/describing-the-ui)
- [React: state](https://react.dev/learn/state-a-components-memory)
- [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [Luau documentation](https://luau.org/)
- [Roblox scripting documentation](https://create.roblox.com/docs/scripting)
- [Roblox Engine API reference](https://create.roblox.com/docs/reference/engine/classes)
