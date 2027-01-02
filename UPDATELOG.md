## What's new

### Added

- **NeoForge servers.** You can create, import and run NeoForge servers alongside Vanilla, Paper and Fabric. Tinker picks a matching NeoForge version, downloads and runs the official installer, detects existing NeoForge folders during import, launches the server with its NeoForge arguments files, and shows NeoForge in the server type picker and labels. NeoForge servers can install and update Modrinth mods just like Fabric, including compatible-version filtering in the mod version picker.
- **Automatic mod dependencies.** Installing a Modrinth mod or changing another version now installs its required dependencies too, recursively, and skips dependencies that are already installed. If anything fails during the install, newly added dependencies are rolled back so the server is left as it was.
- **Modpack export and import.** The Export .mrpack and Import .mrpack buttons on the Mods page now work. Export creates a `.mrpack` containing the installed Modrinth mods with their download links and checksums, bundles unmanaged mods under `overrides/mods/`, and saves it to your Downloads folder. Import validates the archive, checks the pack's Minecraft version and loader, verifies checksums, installs Modrinth mods with dependencies, and applies overrides. Unsafe or unsupported packs are rejected with a clear error.
- **Editable server memory and port.** Max memory and Port on the Server page can now be changed directly. Values are cleaned up and validated, then saved to `tinker.json` or `server.properties` (including `query.port`) when the field loses focus, with success and error notifications.
- **Complete Server tab settings.** Server label, MOTD, 64×64 icon upload and removal, server software loader and Minecraft version changes, Java runtime detection, difficulty, gamemode, max players, view distance, PvP, whitelist, online mode and allow flight now all work on the Server page. The read-only placeholder banner is gone, and Run Performance Test reports live CPU, memory, storage and disk stats.
- **Server reset and deletion.** The Danger zone can reset the editable `server.properties` settings to defaults while keeping worlds, mods, other settings, name, memory and port, and can permanently delete a stopped server after typing its name. Two new role permissions, Manage server settings and Delete servers, control these actions.

### Improved

- **Page-aware live cursors.** Cursor positions are anchored to the page content, so they stay aligned while scrolling or resizing, and cursors only appear on the tab they were sent from. The sidebar now shows small avatars of users on each tab using their account profile image or initial. Older Agents fall back to the previous cursor behaviour.
- **Sidebar navigation.** Server tabs stay visible when unavailable but are visibly disabled and explain that you need to connect to an Agent and select a server before opening them.
- **Users and roles in Tinker.** The user list now has a dedicated Sessions column showing active session counts or "Never", keeps roles inline, and uses compact icon buttons with tooltips for edit, reset password, revoke sessions, delete user, edit role and delete role actions.
- **Header and connection cleanup.** When the Agent is disconnected, the header now says "Not connected", hides the server switcher and no longer shows the old agent address. The disabled self-signed certificate placeholder was removed from the Connection page, and the live-cursors setting now clarifies that positions stay on the Agent and nothing goes to the cloud.
- **Tooltips and file tree polish.** Primary and icon buttons now expose native `title` tooltips, and file entries in the Files tree are indented slightly to line up under folders.
- **Deep links.** Added `com.tinkermc.dash` as an additional desktop and mobile deep-link scheme.

### Fixed

- **Signing in bug** Signing in did not work because the tinkermc deep link was not registered, this has now (hopefully) been fixed, testing it is diffucult.
