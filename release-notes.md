# XivCode 2.0 — The Ultimate Developer Workspace ⚡

> **A fast, extensible, cross-platform desktop code editor built for professional developers.**

We are thrilled to announce **XivCode v2.5.0**!

## 🚀 What's New in v2.5.0

### 🐘 Built-in PHP & Laravel Blade Inlay Type Hints + Snippets
- **Works Out of the Box**: Inline `: Type` hints after un-annotated PHP variables, `foreach` / `@foreach` / `@forelse` loops, Blade `@props`, `@inject`, `@php(...)`, and `@php ... @endphp` blocks — covering primitives, casts, constructors, built-ins, local function/method return types, Laravel helpers, facades, and Eloquent chains (`Collection<User>`, `Builder<User>`, `?User`, `LengthAwarePaginator<User>`, `JsonResponse`). Automatically yields to live `intelephense` LSP hints when running and ignores HTML/CSS/JS/Blade comments.
- **50+ Laravel Blade Snippets & Scaffolds**: Expanded directives for Laravel 10/11/12 & Livewire 3 (`@switch`, `@class`, `@style`, `@checked`, `@selected`, `@disabled`, `@readonly`, `@required`, `@includeIf`/`When`/`Unless`/`First`, `@each`, `@fragment`, `@pushOnce`, `@pushIf`, `@prepend`, `@once`, `@verbatim`, `@session`, `@context`, `@use`, `@inject`, `@json`, `@js`, `@aware`, `@entangle`, `@persist`, `@teleport`, `x-slot`, `wire-*`) plus ready-to-use scaffolds (`b-layout`, `b-page`, `b-form`, `b-form-put`, `b-input`, `b-card`, `b-alert`, `b-table`) with live tabstops.

### 🐍 Built-in Python Inlay Type Hints + Snippets
- **Works Out of the Box**: Inline `: Type` hints after un-annotated assignments, `for` loops, and `with ... as var:` blocks in `.py` / `.pyi` files — covering primitives, containers (`list[T]`, `dict[K, V]`, `set[T]`, `tuple[...]`), comprehensions, built-ins, `json`/`re`/`os`/`datetime`/`math`/`pandas`/`numpy`/`requests`/`httpx`, method chains, `async`/`await` returns, and variable propagation. Automatically yields to live `pyright`/`pylance` LSP hints when running.
- **40+ Python Snippets**: Added typed/async functions, `@dataclass`, `Enum`, `TypedDict`, `Protocol`, `ABC`, `match`/`case`, list/dict/set comprehensions, `with open()`, JSON load/dump, `pytest` fixtures/parametrize, logging, and `argparse` CLI templates.

---

## 🚀 What's New in v2.4.0

### ⚡ Blazing-Fast Startup, Tab Switching & Typing
- **345 kB Lighter Startup JS (-91.5 kB gzipped)**: Cut `index-*.js` from `1,069.71 kB` down to `827.16 kB` (`-22.7%`), removed `beautify-*.js` (`102.60 kB`) from startup preload via async save formatting and lazy `import()` calls, and split the ~100 KB extension marketplace catalog into a lazy chunk loaded only when opening Extensions.
- **Lazy-Loaded UI & Faster First Paint**: Lazy-loaded `CommandPalette`, `QuickOpen`, secondary sidebar panels (`Extensions`, `Search`, `Debug`, `Web Toolkit`, `AI`), `SettingsView`, and `ImageViewer`, and removed the render-blocking Google Fonts `@import` plus slow `optimizeLegibility` text shaping on `.cm-editor`.
- **Instant Tab Switching**: Reused the live CodeMirror `EditorView` with a 20-state LRU cache (`view.setState`), preserving syntax trees, undo/redo history, folds, and scroll positions across tabs.
- **Butter-Smooth Editing**: Eliminated cursor/typing React re-render storms in `TabBar`, `BreadcrumbBar`, `LinkedFileBanner`, and `Editor`; scoped autocomplete sources per language; optimized `rainbowBrackets` to a single linear syntax-tree pass; cached symbol extraction; and skipped redundant diagnostics/LSP work.

### 🦀 Built-in Rust Inlay Type Hints
- **Works Out of the Box**: Displays subtle inline `: Type` hints after un-annotated `let` and `for` bindings in `.rs` files even without `rust-analyzer` running — covering primitives/suffixes, strings, `String`, `Vec<T>`, `Option<T>`, `Result<T, E>`, smart pointers, tuples, arrays, ranges, constructors, struct literals, enum variants, function & `async`/`.await` returns, method chains, turbofish, casts, references, and variable propagation.
- **Smart LSP Handoff**: Automatically hides built-in hints when a live `rust-analyzer` server is running, and prevents duplicate colons or wasted IPC calls in `lspInlayHints`.

---

## 🚀 What's New in v2.3.0

### 🦀 Complete Rust Language Pack
- **Smart Rust Autocomplete**: Expanded keywords, prelude types, traits, 26 standard macros (`println!`, `format!`, `vec!`, `dbg!`, `todo!`, etc.), 41 dot-method completions (`.unwrap()`, `.map()`, `.collect()`, `.iter()`, `.await`, etc.), and `#[derive(...)]` / `#[test]` attributes — strictly scoped to Rust files (and TOML completions to `.toml` files), with Laravel/HTML completions blocked from leaking into Rust (`::`, `->`, `<T>`).
- **Hover Docs & 16 Snippets**: Added hover docs and parameter hints for Rust core types, traits, macros, and methods, plus 16 idiomatic snippets (`main`, `fn`, `pfn`, `afn`, `struct`, `enum`, `trait`, `impl`, `impltrait`, `match`, `iflet`, `for`, `pln`, `test`, `tests`, `derive`).
- **Breadcrumbs, Go to Definition & Diagnostics**: Wired Rust symbol extraction into Breadcrumbs, `@` Quick Open, and `F12` (fixing `#[attributes]` being treated as Markdown headings), plus `Cargo.toml` manifest validation in the Problems panel.
- **TOML Syntax Highlighting & Cargo Targets**: Added native TOML highlighting for `Cargo.toml` / `Cargo.lock` and added `Cargo: Run`, `Check`, `Build`, `Build (Release)`, `Test`, `Clippy`, and standalone `rustc: Compile & Run` build targets.

### 🐛 `.env` & Dotfile Rename Fixes
- **Reliable Renaming for Dotfiles & Individual Files**: Fixed `file:rename` authorization for known workspaces and individually opened files (like `.env`), preserving strict symlink-escape guards.
- **Better Rename Modal & Live Language Refresh**: Replaced `alert()` with inline validation errors, fixed drive-root paths, added `Escape` close, selects full dotfile names on focus (base name for normal files), keeps renamed files visible in the tree, and refreshes syntax highlighting/comments/Emmet when a tab's extension changes.

---

## 🚀 What's New in v2.2.2

### 💻 Terminal One-Click Copy & Error Selection
- **Copy/Paste That Just Works**: `Ctrl+C` copies selected terminal text instead of sending SIGINT (and sends SIGINT normally when nothing is selected). Added `Ctrl+Shift+C`, `Ctrl+V` / `Ctrl+Shift+V`, `Ctrl+Shift+A`, and a right-click context menu (**Copy Selection**, **Copy All Output**, **Paste**, **Select All**, **Clear Terminal**).
- **One-Click Copy Everywhere**: Added **Copy** buttons with checkmark feedback to **Terminal** (copies selection or full buffered output), **Output**, **Problems** (**Copy All** + per-row copy), and **Debug Console**.
- **Selectable Error Logs & Deeper History**: Enabled drag-selection on error messages in **Output**, **Problems**, and **Debug Console**, increased terminal `scrollback` to `5000`, and turned off `rightClickSelectsWord` so right-clicking never clears a dragged selection.

### ⚡ Fixed Emmet Expanding Words into HTML Tags in Python & Other Files
- **Strictly Scoped to Markup, CSS & JSX/TSX**: Emmet no longer runs in Python, JS, TS, C/C++, Java, Go, Rust, SQL, YAML, Markdown, or other non-markup files, and automatically disables inside `<?php ... ?>`, `@php ... @endphp`, and `<script>` blocks (switching to CSS inside `<style>`).
- **Smarter HTML/JSX Guardrails**: Stops Emmet from firing inside opening tag attributes or HTML comments and avoids turning arbitrary plain words into `<word></word>` tags on autocomplete/`Tab` (while keeping standard tags, custom elements, Emmet operators, and explicit `Ctrl+E` working).

---

## 🚀 What's New in v2.2.1

### 🐛 Language- & Context-Aware Comment Toggling
- **Fixed C++ `//` Default Bug**: Comment/uncomment (`Ctrl+/` and `Ctrl+Shift+/`) now detects the exact language and embedded context instead of falling back to `//` comments.
- **Full Multi-Language Coverage**: Proper comment tokens for HTML/XML/SVG/Markdown (`<!-- -->`), Blade (`{{-- --}}`), CSS (`/* */` block-only), SCSS/LESS (`//` & `/* */`), Python/Ruby/Perl/PowerShell/Shell/YAML/TOML/Dockerfile/Makefile/`.env`/`.gitignore` (`# `), SQL/Lua/Haskell/Elm/Ada/VHDL (`-- `), INI/Assembly/Lisp/Clojure/Scheme (`; `), LaTeX/Erlang/Prolog/MATLAB (`% `), Batch (`REM `), VB (`' `), Fortran (`! `), Twig/Jinja/Handlebars/EJS/ERB, and C-family languages.
- **Embedded Context Awareness**: Inside `.php`, `.html`, and `.blade.php` files, comments automatically switch between HTML/Blade, PHP (`<?php`/`@php`), CSS (`<style>`), and JS (`<script>`).
- **Untitled, Override & Selection Fixes**: Respects manually selected document languages and shebangs, aligns multi-line comments to common indentation, and ignores trailing empty lines from `Ctrl+L` selections.

---

## 🚀 What's New in v2.2.0

### ⚡ Blazing-Fast Startup, Typing & Rendering
- **Instant Cold Start**: Lazy-loaded heavy panes (`BottomPanel`, previews, debug toolbar) and closed modals, deferred non-critical store and extension startup to idle time, enabled `show: false` + `ready-to-show` window presentation, stopped wiping `GPUCache` on every launch, and compacted session store writes.
- **Butter-Smooth Editing**: Debounced editor content sync with immediate dirty markers, rAF-throttled cursor updates, non-blocking rainbow brackets, bounded diagnostics/color/LSP extensions, zero-`split('\n')` Minimap & Sticky Scroll, and cached Breadcrumb symbols.

### 📁 New Project & Find Menus, Project Persistence & Explorer Upgrades
- **Dedicated `Project` & `Find` Menus**: Added a full Sublime-style **Project** menu, consolidated all search/navigation commands into a new **Find** menu (including **Find in Files...**), moved line actions (`Sort`, `Deduplicate`, `Reverse`, `Trim`) to **Selection**, added **Word Wrap** (`Alt+Z`) to **View**, and wired inactive Edit/Selection commands.
- **Remembers Your Last Project Cleanly**: Reopening XivCode restores your active single- or multi-root project even when no tabs were open—without spawning an extra blank `Untitled-*.txt` tab.
- **Duplicate File, Drag-and-Drop Move & Keyboard Navigation**: Duplicate files with a locked extension badge (including `.blade.php` and dotfiles), drag files/folders within the Explorer tree with safe move guards and cross-drive support, navigate the Explorer via keyboard, and resize the sidebar freely.

### 💻 Multi-Tab Terminal, Nerd Font Icons, File Encoding & Mixed HTML + PHP
- **Fixed Terminal Toggle & Added Multi-Tab Terminals**: Closing and reopening the terminal now preserves live shell sessions cleanly, with support for multiple independent shell tabs and profile switching.
- **Nerd Font / Powerline Glyph Support**: Prioritized Nerd Font/Powerline families with `customGlyphs: true` and tightened `lineHeight` so Powerline prompts and icons render crisply.
- **Real File Encoding (`UTF-8`, `UTF-8 with BOM`, `UTF-16 LE`, `Windows 1252`)**: Added detection, **Reopen with Encoding**, and **Save with Encoding** from the Status Bar.
- **Mixed HTML + PHP Highlighting & Formatting**: Fixed syntax highlighting and formatting for `.php` and `.html` files containing PHP blocks and long trailing content.

---

## 🚀 What's New in v2.1.0

### ⚡ Blazing-Fast Project Folder Loading & Multi-Root Explorer
- **Instant Project Folder Opening & Adding**: Fixed a Chokidar v5 watcher hang where glob-style ignore patterns did not skip `node_modules` or `.git`, causing large projects to freeze when adding folders. Watcher initialization now uses a fast segment predicate and runs non-blockingly off the IPC path.
- **Multi-Root Workspace Explorer**: Adding additional folders (`File → Add Folder to Workspace...`, Project Switcher, or drag-and-drop) now reuses preloaded directory entries, displays every root folder in the Explorer sidebar, and refreshes expanded directories concurrently with O(1) Git status lookups and bounded Git command timeouts.

### 🖱️ Drag & Drop Files and Folders to the Side
- **Electron 45 Drag-and-Drop Fixed**: Migrated path extraction to Electron's `webUtils.getPathForFile` and added a single batched `fs:openDroppedPaths` IPC handler for instant multi-file and folder drops.
- **Drop onto Sidebar or Editor Side Split**: Drop folders or files onto the Explorer sidebar to open or add them to your workspace, or drag OS files, Explorer items, or tabs onto the side of the editor to open them immediately in split view.

---

## 🚀 What's New in v2.0.9

### 🪟 Windows Default File Association Protection & Legacy Cleanup
- **Never Resets Default Apps**: Removed Windows NSIS `fileAssociations` overrides from `package.json` so installing or updating XivCode never consumes file extensions (`.txt`, `.html`, `.json`, `.py`, `.ini`, `.xml`, etc.) or resets your existing Windows default file openings. Scoped macOS associations to `rank: "Alternate"`.
- **Automatic Registry Repair for Previous Releases**: Installing, upgrading to, or uninstalling **XivCode 2.0.9** automatically removes stale `"Source File"` registry entries across `HKCU`, `HKLM`, `FileExts\...\OpenWithProgids`, and `UserChoice`, restores native Windows handlers (`batfile`, `cmdfile`, `Microsoft.PowerShellScript.1`, `txtfilelegacy`/`txtfile`, `htmlfile`, `xmlfile`, `inifile`), and refreshes Windows Explorer (`SHChangeNotify`).
- **Non-Destructive "Open with XivCode" Integration**: Registers `Applications\XivCode.exe` and the right-click **Open with XivCode** Explorer menu for files, folders, and backgrounds without altering any default handler.

---

## 🚀 What's New in v2.0.8

### 🪟 Windows Shell & Batch Script Execution Fix (`.bat`, `.cmd`, `.sh`, `.ps1`)
- **Native Shell/CMD Double-Click Preserved**: Removed `.bat`, `.cmd`, `.sh`, and `.ps1` from installer `fileAssociations` so executable scripts open cleanly in Command Prompt, Shell, or PowerShell instead of opening in XivCode. Right-click **Open with XivCode** remains available for editing any script.
- **Automatic Registry Repair**: Installing or uninstalling **XivCode 2.0.8** automatically removes stale `"Source File"` associations on `.bat`, `.cmd`, `.sh`, and `.ps1` left by earlier builds, restores native Windows script handlers (`batfile`, `cmdfile`, `.sh`, `Microsoft.PowerShellScript.1`), and refreshes Explorer associations (`SHChangeNotify`).
- **Updated Documentation**: Added macOS Gatekeeper (`xattr -cr`) and Windows script-handling documentation in `README.md`, `CHANGELOG.md`, and `docs/HOW_TO.md`.

---

## 🚀 What's New in v2.0.7

### 🍎 macOS Tahoe (26) & Golden Gate (27+) Compatibility
- **Universal Binary (`arm64` + `x86_64`)**: `XivCode-2.0.7.dmg` and `XivCode-2.0.7-mac.zip` now ship as true Universal macOS builds supporting both Apple Silicon and Intel Macs seamlessly.
- **Valid Code Signature on Apple Silicon / Modern macOS**: Unsigned fallback builds now apply deep ad-hoc signing (`codesign --verify --deep --strict`) instead of leaving Mach-O bundles unsigned, eliminating instant AMFI / "damaged app" blocks on macOS Tahoe & Golden Gate (`xattr -cr "/Applications/XivCode.app"` clears browser quarantine).
- **Electron `45.6.1` & Darwin Window Fixes**: Upgraded Electron runtime (`45.6.1`), isolated Windows-only GPU switches away from macOS, fixed macOS frameless window initialization (`titleBarStyle` conflict with AppKit on Tahoe/Golden Gate), added `open-file` handling, and ensured `node-pty` native helpers unpack and run reliably.

---

## 🚀 What's New in v2.0.6

### ✨ Rebrand to XivCode
- **Unified Identity**: Renamed the editor across the desktop window titlebar, Welcome view, About modal, Update notifications, Settings, NSIS installer shortcuts, Windows Explorer `"Open with XivCode"` context menu, and release artifacts (`XivCode.Setup.2.0.6.exe`, `XivCode.2.0.6.exe`, `XivCode-2.0.6.dmg`, `XivCode-2.0.6.AppImage`, `xivcode_2.0.6_amd64.deb`).
- **Seamless Upgrade Path**: The NSIS installer automatically removes legacy `"Open with Xivig Text Editor"` context-menu entries while preserving user settings, extensions, and in-place auto-updater compatibility.
- **Documentation Updated**: Refreshed `README.md`, `ABOUT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, `docs/HOW_TO.md`, `docs/AUTO_UPDATER.md`, and `docs/EXTENSION_SYSTEM_DESIGN.md` for **XivCode 2.0.6**.

### 🔐 Azure Trusted Signing Release Integration
- **SmartScreen-Ready CI Pipeline**: Added Azure Trusted Signing (`azureSignOptions`), optional OIDC (`azure/login@v2`), `TrustedSigning` PowerShell module pre-installation, and `Get-AuthenticodeSignature` verification to `.github/workflows/release.yml`, with step-by-step setup documentation in `docs/CODE_SIGNING.md`.

---

## 🚀 Improvements in v2.0.5

### 🎨 10 Fully Functional Featured Themes
- **Comprehensive Theme Suite**: 10 officially tuned themes with dedicated workbench CSS variables and CodeMirror 6 syntax highlight engines (`EditorView.theme` and `HighlightStyle`):
  1. **Dracula (Official)**: Dark purple-slate (`#282a36`) with official high-contrast Dracula tokens.
  2. **Tokyo Night**: Twilight indigo (`#1a1b26`) with soft blue and lavender accents.
  3. **Cyberpunk 2077**: Deep obsidian (`#07080f`) with high-contrast neon cyan text and hot pink borders.
  4. **One Dark Pro**: Atom-inspired balanced dark slate canvas and vibrant tokens.
  5. **Monokai Pro**: Classic Sublime Text dark charcoal with lime green accent.
  6. **Nord Frost**: Arctic north-bluish palette with ice-blue text.
  7. **Gruvbox Dark**: Warm retro brown (`#282828`) with golden yellow accents.
  8. **Catppuccin Mocha**: Soothing dark pastel palette (`#1e1e2e`) with pastel mauve highlights.
  9. **Night Owl**: Midnight navy (`#011627`) tuned for low-light coding and accessibility.
  10. **Polar Light**: Crisp daylight white (`#ffffff`) with cool slate text and sky-blue borders.

### 🔘 Interactive 2-Row Rounded Theme Pills Bar
- **Visual Design Matching**: Features a clean 2-row rounded pill bar matching our design language.
- **One-Click Instant Preview**: Seamless theme preview and activation integrated into both **Settings** (`Ctrl+,`) and the **Welcome** screen.
- **Active State Indicators**: Distinct active glow, outline borders, and checkmark icons for currently selected themes.

### 🛠️ Theme Selection Submenu in Tools Menu
- **Top Menubar Integration**: Direct access via **Tools ➔ Theme Selection**.
- **Flyout Submenu with Indicators**: Features instant activation, live color swatches, active theme checkmarks, and one-click shortcuts to the **Theme Studio** and full theme settings.

### ⚡ Command Palette & Marketplace Enhancements
- **Quick Theme Commands**: Directly accessible via `Ctrl+Shift+P` (e.g. `Preferences: Color Theme: Gruvbox Dark`, `Preferences: Color Theme: Cyberpunk 2077`, etc.).
- **Curated Marketplace Extensions**: Registered dedicated theme packages for Gruvbox Dark, Catppuccin Mocha, Night Owl, and Polar Light.

---

## 🚀 Improvements in v2.0.4

### ⚡ Swift Language Support & Toolchain Integration
- **Swift Extension**: Complete Swift support including Lezer-based syntax highlighting, symbol parsing (`struct`, `class`, `actor`, `protocol`, `enum`, `func`, `var`/`let`), and keyword/type completions.
- **Unified Autocompletion**: Clean CodeMirror 6 autocompletion wiring avoiding facet merge conflicts in editor state.
- **Toolchain Auto-Discovery**: Automatic discovery of Swift 6.4.3 toolchain on Windows across `%LOCALAPPDATA%\Programs\Swift\Toolchains\*\usr\bin` and `%ProgramFiles%`.
- **Runtime & SDK Setup**: Automatically sets `SDKROOT` to `Windows.platform\Developer\SDKs\Windows.sdk` and prepends companion runtime DLLs (`Runtimes\6.4.3\usr\bin`) to the runner environment.
- **One-Click Runners**: Direct `swift` script runner and `swiftc -O` compiler with automatic execution of output binaries.

### 🐘 PHP & C/C++ Runners
- **PHP Auto-Detection**: Searches standard Windows PHP installations (XAMPP, Laragon, WampServer, Chocolatey, Scoop, standalone `C:\php`, and system PATH).
- **PHP Script Execution**: One-click PHP file execution in the integrated build runner.
- **C/C++ Compiler Auto-Detection**: Auto-detects standard GCC, G++, Clang, and Clang++ installations across Embarcadero Dev-Cpp, TDM-GCC, MSYS2 (`ucrt64`, `mingw64`, `clang64`), MinGW-w64, CodeBlocks, and WinGet packages.
- **C/C++ Build & Run Targets**: Multi-target compilation with `-O2`, `-Wall`, and secondary target binary execution.

### 📁 Nested Folder Creation & Scratch Files
- **Deep Nested Folder Creation**: Added recursive directory creation in file explorer, allowing paths like `src/components/modals/MyModal.tsx` or `nested/deep/folders` to be created seamlessly.
- **New Scratch File**: Added `File` &rarr; `New Scratch File...` (<kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>N</kbd>) and Command Palette action with interactive language picker and persistent buffer.

---

## 🚀 Improvements in v2.0.3

### 🖼️ Image Viewer Self-Fetch & Global Drag-and-Drop
- **Security Authorization Auto-Approval**: Fixed `file:read` security checking in the main process to auto-authorize file paths requested directly by the verified application window, fixing silent access denials on recent files, workspace files, and standalone opened files.
- **Global Drag and Drop**: Added root window drag-and-drop listener in `App.tsx` enabling instant file opening and image rendering when files are dragged directly into the editor.
- **Self-Fetching Image Content**: Added automatic background content retrieval in `ImageViewer` if document content is initially unpopulated upon tab activation.
- **Inline Vector SVG Rendering**: Implemented sanitized inline vector SVG rendering with exact dimension calculation from width, height, or `viewBox`, eliminating Chromium data URL decoding failures and ensuring razor-sharp rendering at all zoom levels.

### 🌈 Rainbow Brackets High-Specificity & Syntax Precision
- **Syntax-Tree Bracket Token Precision**: Refined `isIgnoredSyntaxNode` to recognize exact Lezer punctuation tokens (`(`, `)`, `[`, `]`, `{`, `}`) and template string interpolations, avoiding false-positive suppression while accurately skipping brackets inside string and comment literals.
- **Full Specificity Styling**: Switched `rainbowBracketsTheme` to an explicit `EditorView.theme` and added `.cm-editor span.xivig-rainbow-bracket-*` selectors with `!important` color and font-weight values to reliably override all dark and light syntax themes.
- **Extension Compartment Deduplication**: Filtered rainbow brackets from the general extension compartment to guarantee single-instance mounting under the dedicated reactive `rainbowCompartmentRef`.

---

## 🚀 Improvements in v2.0.2

### 🖼️ Interactive Image Viewer (PNG, JPG, SVG, WebP, GIF, BMP, ICO)
- **Direct Image Rendering**: Images now render visually directly inside editor document tabs instead of binary text decoding.
- **Interactive Navigation**: Zoom in/out (`Ctrl` + `+`/`-`, mouse wheel, 100% reset, and Fit-to-Window) and mouse drag panning.
- **Metadata & Themes**: Natural pixel dimensions (`width × height px`), estimated file size, and background toggles (transparency checkerboard, dark mode, light mode).
- **SVG Dual-Mode**: Visual SVG rendering with XSS sanitization, plus seamless 1-click **[ Preview ]** / **[ Code ]** toggling to edit raw SVG XML markup in CodeMirror.

### 🌈 Rainbow Brackets & Indent Guides
- **Scoped Base Theme**: `rainbowBracketsTheme` with 6 cyclical depth colors (`red`, `orange`, `yellow`, `green`, `cyan`, `purple`) ensuring bracket colors take priority over syntax highlighting themes.
- **Dynamic Compartment**: CodeMirror state compartment responds live to `rainbowBrackets` and `rainbowIndentGuides` settings.
- **Lifecycle Activation**: Emitted `onEditorCreated` on editor mount so manifest-declared extensions activate automatically.

### 🔄 In-Place NSIS Updating & Explorer "Open With"
- **In-Place Updates**: NSIS configuration (`deleteAppDataOnUninstall: false`, `differentialPackage: true`, and `installer.nsh`) preserves user settings, extensions, and desktop shortcuts during updates without wiping the installation folder.
- **Windows Explorer Context Menu**: Registered "Open with Xivig Text Editor" for files, folders, and directory backgrounds in Windows Explorer.
- **Startup Path Routing**: Single-instance argument extraction (`extractPathFromArgv`) and IPC delivery to open files or folders passed from Explorer or terminal.

---

## 🔧 Previous Improvements in v2.0.1
- **Terminal IPC Cleanup**: Added the missing `terminal:stop` main-process IPC handler so closed terminal tabs cleanly terminate shell process trees.
- **UI & Modal Wiring**: Connected `FormattingSettingsModal` to the Tools menu and Command Palette, wired the Web Toolkit panel's Flexbox/Grid CSS Studio buttons, fixed `Ctrl+Shift+N` new-window launching in Electron, and updated Help menu branding to **X (formerly Twitter)**.
- **Explorer Context Menu & Signing**: Added Explorer blank-space context menu actions and Windows/macOS code-signing support (`docs/CODE_SIGNING.md`).
- **Documentation & Links**: Fixed broken badge anchors and cross-linked all project guides (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `docs/HOW_TO.md`, `docs/AUTO_UPDATER.md`).

---

---

## 🎯 Product Principles

- **Lightweight and Fast**: Sub-second startup, minimal idle RAM, fast file indexing, and 60fps rendering on massive source files.
- **Keyboard-First**: Comprehensive shortcuts for all operations, Sublime & VS Code multi-cursor editing, and universal Command Palette (`Ctrl+Shift+P`).
- **Beautiful and Customizable**: Elite modern UI aesthetics, custom themes, custom font ligatures, and custom accent colors.
- **Intelligent Coding Assistance**: Language Server Protocol (LSP), Debug Adapter Protocol (DAP), code actions, hover docs, and functional offline/multi-provider AI Assistant.
- **Excellent Web Development Experience**: Integrated Web Development Toolkit, Live Server with auto-reload, Live HTML preview, CSS Peek, color pickers, and Emmet abbreviation engine.
- **Secure Extension Ecosystem**: Sandboxed host isolation with 20 categories of curated extensions, manifest-driven activation, and granular permission boundaries.
- **Reliable Across Windows, macOS and Linux**: Cross-platform support with automated compiler auto-discovery (Kotlin, Java JDK, Python, GCC/MinGW).

---

## ✅ Definition of Done
Every feature delivered in 2.0 satisfies:
1. **Functional implementation**: Fully tested logic without mocks or stubs in runtime.
2. **Settings and customization**: Custom preferences where appropriate.
3. **Keyboard shortcuts**: Direct, conflict-free hotkey mappings.
4. **Command palette integration**: Searchable and runnable via `Ctrl+Shift+P`.
5. **Error handling**: Graceful fallback and clear troubleshooting guidance.
6. **Automated tests**: Thorough test coverage across unit, component, store, and IPC layers.
7. **Documentation**: Clear coverage across all manuals, guides, and release notes.

---

## 🚀 What's New in v2.0.0

### 📂 File Menu Workspace Lifecycle
- **Open Workspace from File...**: Opens native file dialog for `.code-workspace` and `.xivig-workspace` multi-root JSON projects. Resolves relative directories, loads primary folder file tree, and stores workspace state.
- **Open Recent > Flyout Submenu**: Instant access to recent `.code-workspace` projects, individual files, `More...` (`Ctrl+R`), and `Clear Recently Opened`.
- **Add Folder to Workspace...**: Dynamically appends project directories into a unified multi-root session.
- **Save Workspace As...**: Saves active workspace configuration to standard VS Code compatible JSON.
- **Duplicate Workspace**: Creates an untitled duplicate workspace session.

### 🎨 Elite Modern & Professional Editor Interface
- Polished, distraction-free interface with glassmorphic dark styling, improved tab bar contrast, and streamlined status bar.
- Re-architected Tools menu housing **Emmet Abbreviation Expander** (`Ctrl+Alt+E`) and **Color Picker / Inspector** (`Ctrl+Alt+C`).
- Updated Help menu featuring modern **X** branding (formerly Twitter).

### 🤖 Fully Functional AI Coding Assistant
- Multi-provider support (Google Gemini, OpenAI, Anthropic Claude, Ollama, LM Studio) and an offline rule/heuristic fallback engine.
- Context-aware code explanations, bug fixing, test suite generation, and inline prompt insertion (`Ctrl+I`).

### 🧩 20-Category Curated Extension Ecosystem
Comprehensive built-in suite covering 20 development disciplines:
- Web Development, JavaScript/TypeScript, React, Laravel/PHP, Database, API Development, Docker & DevOps, Python, Java, C/C++, Rust, Android & Kotlin, Markdown & Documentation, Remote Development, Themes & UI, Testing, Security & Auditing, and Developer Productivity.

### ⚙️ Zero-Config Compiler Auto-Discovery & Execution
- Automatic Windows detection for **Kotlin compiler** (`kotlinc.bat` in Android Studio / IntelliJ IDEA), **Java JDK** (`C:\Program Files\Java\jdk-*` / JBR), MinGW, and Python.
- Seamless one-click compile & run via `Ctrl+Shift+B` or `F7`.

### ⚡ Line Duplication & Multi-Cursor Velocity
- Prioritized `Ctrl+Shift+D` shortcut for line duplication down and inline selection duplication.
- Conflict-free activity bar keymap with `F5` designated for Run & Debug.

---

# Xivig Text Editor v1.0.0 — Official Launch ⚡

> **⚡ Ultra-fast, keyboard-first desktop code editor built for pure velocity — Sublime-grade multi-cursor workflows, instant live web feedback, and pixel-perfect developer tooling.**

We are thrilled to announce the official **Release 1.0** of **Xivig Text Editor**!

---

## 🚀 What's New in v1.0.0

### ⚡ Sublime-Grade Multi-Cursor & Line Editing
- **Multi-Cursor Engine**: `Ctrl+D` (select next occurrence), `Alt+F3` or `Ctrl+Alt+G` (select all occurrences), `Ctrl+Shift+L` (split into lines).
- **Column / Box Selection**: `Shift+Alt+Drag` creates columnar rectangular selections for multi-row edits.
- **Line Editing**: Duplicate line down (`Shift+Alt+Down` or `Ctrl+Shift+D`), move line up/down (`Alt+Up` / `Alt+Down`), delete line (`Ctrl+Shift+K`), and join lines (`Ctrl+J`).
- **Gutter Bookmarks**: Toggle visual bookmarks with `Ctrl+F2`, cycle with `F2` / `Shift+F2`, and clear all with `Ctrl+Shift+F2`.
- **Code Folding**: Fold/unfold blocks with `Ctrl+Shift+[` / `Ctrl+Shift+]` or fold/unfold all with `Ctrl+Alt+[` / `Ctrl+Alt+]`.

### 🔤 Programming Font Ligatures
- **Contextual Coding Ligatures**: Seamless rendering of programming symbols like `=>`, `===`, `!=`, `<=`, `>=`, and `<!--`.
- **Pre-configured Fonts**: Bundled with `Fira Code`, `JetBrains Mono`, `Cascadia Code`, and `Consolas`.
- **Toggle on the Fly**: Toggle ligatures anytime in Settings (`Ctrl+,`), `View -> Toggle Font Ligatures`, or the Command Palette (`Ctrl+Shift+P`).

### 💬 Multi-Language Block & Line Comments
- **Smart Block Comment (`Ctrl+Shift+/` or `Alt+Shift+A`)**:
  - Automatically wraps selected text or inserts empty block comments with centered cursor:
    - **HTML / XML / SVG / Vue**: `<!-- ... -->`
    - **JavaScript / TypeScript / CSS / C / C++ / Rust / Go / SQL**: `/* ... */`
    - **Python**: `""" ... """`
  - Seamlessly unwraps already-commented blocks when toggled again.
- **Smart Line Comment (`Ctrl+/`)**: Toggles single-line comments across all selected lines.

### 🎨 Code Beautifier & Right Context Menu
- **Code Beautifier (`Ctrl+Alt+B`)**: Format full documents or active selections in HTML, CSS, SCSS, JavaScript, TypeScript, and JSON using `js-beautify`.
- **Comprehensive Right Context Menu**: Available in both File Explorer and the Editor pane:
  - *Format Document (`Ctrl+Alt+B`)*
  - *Toggle Line Comment (`Ctrl+/`)*
  - *Toggle Block Comment (`Ctrl+Shift+/`)*
  - *Edit to Right, Open / Run, Open in New Window*
  - *Copy Name, Copy Path, Copy Relative Path, Duplicate, Rename, Delete, Reveal in File Explorer*

### 🚀 Emmet 2.0 & Lorem Ipsum Generator
- **Emmet 2.0 Abbreviation Engine**: Type abbreviations and press `Tab` (`div.container>header+main>ul>li*3>a`, `c#fff`, `m0-auto`).
- **Wrap with Abbreviation (`Ctrl+Alt+W`)**: Wrap any selection inside custom abbreviation structures.
- **Lorem Ipsum Modal & Snippets (`Ctrl+Alt+L`)**: Configurable placeholder text modal (paragraphs, sentences, words, lists) plus direct inline expansions (`lorem`, `lorem10`, `p>lorem25`, `ul>li*3>lorem5`).

### 🌈 CSS Color Picker & Inline Swatches
- **Inline Color Swatches**: Real-time color boxes beside HEX, RGB, RGBA, and HSL values in CSS and HTML with smooth hover magnification.
- **Quick Edit Color Picker (`Ctrl+Alt+C`)**: Interactive 2D color picker modal supporting HEX, RGBA, and HSLA formats.

### 🌐 Live Server & Real-Time Previews
- **Built-in Live Server**: One-click zero-config development server on `http://localhost:5500` with instant live-reload on save.
- **Dual Live Previews**:
  - **Live Web Preview (`Ctrl+K V`)**: Side-by-side interactive web preview for HTML/CSS/JS.
  - **Markdown Live Preview (`Ctrl+Shift+V`)**: GitHub Flavored Markdown with synchronized scrolling and syntax highlighting.

### 💻 Integrated Terminal & Quick Open
- **xterm.js Integrated Terminal (`Ctrl+\``)**: Fast, native terminal running PowerShell/cmd on Windows, or bash/zsh on Linux/macOS.
- **Command Palette (`Ctrl+Shift+P` / `F1`)**: Search and execute every command in Xivig.
- **Quick Open (`Ctrl+P`)**: Fuzzy-find files across your workspace instantly.
- **Symbol Navigator (`Ctrl+R`)**: Jump to functions, classes, and IDs in the active document.

---

## 📦 Binary Assets Included

| Platform | File | Type |
|---|---|---|
| **Windows** | `Xivig Text Editor Setup 1.0.0.exe` | NSIS Full Windows Installer |
| **Windows** | `Xivig Text Editor 1.0.0.exe` | Standalone Portable Executable |
| **macOS** | `Xivig-Text-Editor-1.0.0-mac.zip` | Native macOS `.app` Application Bundle |
| **macOS** | `Xivig-Text-Editor-1.0.0-mac-x64.zip` | macOS x64 Application Archive |
| **Linux** | `Xivig-Text-Editor-1.0.0-linux-x64.tar.gz` | Universal Linux x64 Tarball |
| **Linux** | `Xivig-Text-Editor-1.0.0-linux-x64.zip` | Universal Linux x64 Zip Archive |

### 🍎 macOS Installation Guide:
1. Download `Xivig-Text-Editor-1.0.0-mac.zip` (or `Xivig-Text-Editor-1.0.0-mac-x64.zip`).
2. Double-click to extract the archive to obtain `Xivig Text Editor.app`.
3. Move `Xivig Text Editor.app` into your macOS `/Applications` directory.
4. On first launch, if macOS Gatekeeper displays an unsigned developer alert, Right-Click (or Control-Click) the application and click **Open**, or remove quarantine via Terminal:
   ```bash
   xattr -cr "/Applications/Xivig Text Editor.app"
   ```

---

## 📄 Release Information & Credits
- **Application Name**: Xivig Text Editor
- **Release Version**: 1.0 (Build 1.0.0)
- **Release Credits**: **Bandhu**
- **Documentation & Source**: [https://github.com/xivig/xivig-text-editor](https://github.com/xivig/xivig-text-editor)
- **Copyright**: Copyright © 2026 Xivig. All rights reserved.
