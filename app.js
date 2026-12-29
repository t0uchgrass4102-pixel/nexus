/* Nexus — frontend application (vanilla JS, no build step, no external dependencies). */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const LS = {
    session: "portal.session.v2",
    apiBase: "portal.apiBase.v2",
    keys: "portal.aiKeys.v2",
    settings: "portal.settings.v2",
    favorites: "portal.favorites.v2",
    recents: "portal.recents.v2",
    customProxies: "portal.customProxies.v2",
    activeProxy: "portal.activeProxy.v2",
    customSounds: "portal.customSounds.v2",
    customQuiz: "portal.customQuiz.v2",
    health: "portal.health.v2",
    usage: "portal.usage.v2",
    generatedCodes: "portal.generatedCodes.v2",
    broadcastSeen: "portal.broadcastSeen.v2",
    guestPreview: "portal.guestPreview.v2",
    musicQueue: "portal.music.queue.v2",
    musicPlaylists: "portal.music.playlists.v2",
    musicFavorites: "portal.music.favorites.v2",
    musicCache: "portal.music.cache.v2",
    sim: "portal.sim.v1",
    aiCatalog: "portal.aiCatalog.v4",
    panicKey: "nexusPanicKey",
    perf: "portal.perf.v1",
    catalogCache: "portal.catalog.cache.v1",
    aiDcUrl: "portal.aiDcUrl",
    aiDcKey: "portal.aiDcKey",
    accent: "portal.accent.v1",
    soundboardCache: "portal.soundboard.cache.v4",
    msgInbox: "portal.msg.inbox.v1",
    msgThreads: "portal.msg.threads.v1",
    coreStatus: "portal.coreStatus.v1",
    notes: "portal.notes.v1",
    focus: "portal.focus.v1",
    browserClean: "portal.browserClean.v1",
    shortcuts: "portal.shortcuts.v1",
    gameData: "portal.games.v1",
    theme: "portal.theme.v1",
    layout: "portal.layout.v1",
    movieProgress: "portal.movies.progress.v1"
  };

  const MUSIC_STORE = {
    bookmarks: "portal.music.favorites.v2"
  };

  const FALLBACK_TIERS = {
    admin: { label: "Admin", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: true },
    guest: { label: "Guest", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false },
    B: { label: "B-Tier", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false },
    C: { label: "C-Tier", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false },
    F: { label: "F-Tier Preview", aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false }
  };

  const ROUTE_TITLES = {
    home: "Home", newtab: "New Tab", recents: "Recents", favorites: "Favorites", calls: "Calls", messages: "Messages", friends: "Friends", soundboard: "Soundboard", "whats-new": "What's New",
    games: "Games", portals: "Game Portals", cloud: "Cloud & Sandbox", movies: "Movies",
    social: "Social & Media", youtube: "YouTube", tiktok: "TikTok",
    music: "Music", chromebook: "Simulations",
    notes: "Notes & Planner",
    quiz: "Quiz & Study Tools", proxies: "Web Proxies", ai: "Multi-AI Hub", devtools: "Dev Tools", ps5: "PS5 Port", roblox: "Roblox", trust: "How Nexus Works"
  };

  const ROUTE_ICONS = {
    home: "home", newtab: "plus", recents: "clock", favorites: "star", calls: "mic", messages: "message-circle", friends: "users", soundboard: "volume-2", "whats-new": "sparkles",
    games: "gamepad", portals: "layout-grid", cloud: "cloud", movies: "film",
    social: "share-2", youtube: "play", tiktok: "music",
    music: "headphones", chromebook: "laptop",
    notes: "clipboard",
    quiz: "book-open", proxies: "globe", ai: "bot", devtools: "terminal", ps5: "gamepad", roblox: "box", trust: "shield"
  };

  /* ---------- Keyboard shortcuts (one shared list: the key handlers and the Shortcuts dialog both read it) ---------- */

  const SHORTCUT_GROUPS = [
    {
      id: "navigation",
      title: "Navigation",
      items: [
        {
          id: "palette",
          label: "Open Quick Search",
          detail: "Jump to any page, tool, game, sound or setting.",
          keys: { default: ["Ctrl", "K"], chromeos: ["Ctrl", "K"] },
          note: "⌘K also works on a Mac.",
          matches: (event) => /^k$/i.test(String(event.key || "")) && (event.metaKey || event.ctrlKey) && !event.altKey
        },
        {
          id: "tab-switch",
          label: "Switch to a tab",
          detail: "Jumps to that tab in the tab strip when it is open (tabs are counted from the left).",
          keys: { default: ["Alt", "1–9"], chromeos: ["Alt", "Shift", "1–6"] },
          note: "ChromeOS keeps Alt+1–9 for its own shelf, so Chromebooks use Alt+Shift instead.",
          matches: (event) => isChromebookDevice()
            ? (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && /^Digit[1-6]$/.test(event.code || ""))
            : (event.altKey && !event.ctrlKey && !event.metaKey && /^[1-9]$/.test(String(event.key || ""))),
          tabIndex: (event) => isChromebookDevice()
            ? Number((/^Digit([1-6])$/.exec(event.code || "") || [])[1] || 0)
            : Number(event.key)
        },
        {
          id: "tab-new",
          label: "Open a new tab",
          detail: "Starts a new tab in the tab strip.",
          keys: { default: ["Ctrl", "Alt", "T"], chromeos: ["Alt", "Shift", "T"] },
          note: "ChromeOS keeps Ctrl+Alt+T for crosh, so Chromebooks use Alt+Shift+T.",
          matches: (event) => isChromebookDevice()
            ? (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && (event.code === "KeyT" || String(event.key || "").toLowerCase() === "t"))
            : (event.ctrlKey && event.altKey && !event.metaKey && String(event.key || "").toLowerCase() === "t")
        }
      ]
    },
    {
      id: "escape",
      title: "Escape & the panic key",
      items: [
        {
          id: "escape-fullscreen",
          label: "Leave Nexus full screen",
          detail: "Exits Nexus's own full-screen view. When the browser itself is full screen, Esc leaves the browser instead.",
          keys: { default: ["Esc"], chromeos: ["Esc"] },
          note: "Depends on the browser: iOS and some browsers do not always pass Esc to the page."
        },
        {
          id: "escape-close",
          label: "Close what is open",
          detail: "Closes Quick Search, a dialog, the AI drawer, the workspace menu, search suggestions, the sidebar on small screens, or Chromebook simulation overlays — whichever is open first.",
          keys: { default: ["Esc"], chromeos: ["Esc"] }
        },
        {
          id: "panic",
          label: "Show the panic page",
          detail: "Covers Nexus with a plain Classroom page straight away. Esc or clicking a fake link brings Nexus back.",
          keys: {
            default: () => [state.settings.panicKey || "Ctrl+Shift+X"],
            chromeos: () => [state.settings.panicKey || "Ctrl+Shift+X", "Alt+X"]
          },
          note: "Uses the panic key you set in Tab Cloak / Panic Mode. On a Chromebook, Alt+X always works too.",
          matches: (event) => panicKeyMatches(event)
        },
        {
          id: "panic-escape",
          label: "Leave the panic page",
          detail: "Restores Nexus from the Classroom panic page.",
          keys: { default: ["Esc"], chromeos: ["Esc"] }
        }
      ]
    },
    {
      id: "fields",
      title: "Lists & text boxes",
      items: [
        {
          id: "palette-keys",
          label: "Quick Search results",
          detail: "Moves through matches; Enter opens the highlighted one.",
          keys: { default: ["↑", "↓", "Enter"], chromeos: ["↑", "↓", "Enter"] }
        },
        {
          id: "home-search",
          label: "Home search suggestions",
          detail: "Moves through suggestions; Enter opens the highlighted result.",
          keys: { default: ["↑", "↓", "Enter"], chromeos: ["↑", "↓", "Enter"] }
        },
        {
          id: "ai-send",
          label: "Send an AI message",
          detail: "Sends from any Multi-AI box. Shift+Enter adds a new line instead.",
          keys: { default: ["Enter"], chromeos: ["Enter"] }
        },
        {
          id: "search-submit",
          label: "Start a search or open an address",
          detail: "Runs the search in YouTube and TikTok, and opens the address in the Web Proxies bar.",
          keys: { default: ["Enter"], chromeos: ["Enter"] }
        },
        {
          id: "card-open",
          label: "Open a focused card or sound",
          detail: "Opens the focused game, movie, sound or flashcard.",
          keys: { default: ["Enter", "Space"], chromeos: ["Enter", "Space"] }
        },
        {
          id: "sim-unlock",
          label: "Unlock the Chromebook simulation",
          detail: "Unlocks the simulated Chromebook on the Simulations page.",
          keys: { default: ["Enter"], chromeos: ["Enter"] }
        }
      ]
    }
  ];

  function shortcutPlatform() {
    return isChromebookDevice() ? "chromeos" : "default";
  }
  function shortcutById(id) {
    for (const group of SHORTCUT_GROUPS) {
      const found = group.items.find(item => item.id === id);
      if (found) return found;
    }
    return null;
  }
  function shortcutKeys(def) {
    if (!def || !def.keys) return [];
    const value = def.keys[shortcutPlatform()];
    const raw = typeof value === "function" ? value() : value;
    return Array.isArray(raw) ? raw : [];
  }
  function shortcutKeysHtml(def) {
    return shortcutKeys(def).map(key => `<kbd>${esc(key)}</kbd>`).join("");
  }
  function shortcutInlineHint(ids) {
    return ids.map(id => {
      const def = shortcutById(id);
      if (!def) return "";
      return `<span class="shortcut-inline"><span class="shortcut-inline-keys">${shortcutKeysHtml(def)}</span> ${esc(def.label)}</span>`;
    }).filter(Boolean).join(", ");
  }

  const ACCENT_THEMES = {
    orange: { label: "Orange (default)" },
    blue: { label: "Blue" },
    green: { label: "Green" },
    purple: { label: "Purple" },
    pink: { label: "Pink" }
  };
  function accentKey() {
    try {
      const saved = localStorage.getItem(LS.accent);
      return ACCENT_THEMES[saved] ? saved : "orange";
    } catch { return "orange"; }
  }
  function applyAccentTheme(key) {
    const value = ACCENT_THEMES[key] ? key : "orange";
    try { document.documentElement.dataset.accent = value; } catch {}
    return value;
  }
  function themeKey() {
    try { const saved = localStorage.getItem(LS.theme); return saved === "dark" ? "dark" : "light"; } catch { return "light"; }
  }
  function applyThemeMode(key) {
    const value = key === "dark" ? "dark" : "light";
    try { document.documentElement.dataset.theme = value; } catch {}
    try { localStorage.setItem(LS.theme, value); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", value === "dark" ? "#0b0f17" : "#ffffff");
    return value;
  }
  function layoutKey() {
    try { const saved = localStorage.getItem(LS.layout); return saved === "compact" ? "compact" : "classic"; } catch { return "classic"; }
  }
  function applyLayoutMode(key) {
    const value = key === "compact" ? "compact" : "classic";
    try { document.documentElement.dataset.layout = value; } catch {}
    try { localStorage.setItem(LS.layout, value); } catch {}
    return value;
  }
  const DEFAULT_SHORTCUTS = [
    { label: "YouTube", icon: "play", url: "https://www.youtube.com/" },
    { label: "Discord", icon: "message-circle", url: "https://discord.com/app" },
    { label: "Google", icon: "search", url: "https://www.google.com/" },
    { label: "Spotify", icon: "headphones", url: "https://open.spotify.com/" },
    { label: "Instagram", icon: "camera", url: "https://www.instagram.com/" },
    { label: "Games", icon: "gamepad", url: "route:games" },
    { label: "Music", icon: "music", url: "route:music" }
  ];

  const DISGUISES = {
    docs: { label: "Google Docs", title: "Google Docs", color: "#1a73e8", letter: "D", decoy: "https://docs.google.com/document/u/0/" },
    drive: { label: "Google Drive", title: "My Drive - Google Drive", color: "#34a853", letter: "G", decoy: "https://drive.google.com/drive/my-drive" },
    calculator: { label: "Calculator", title: "Calculator", color: "#374151", letter: "=", decoy: "https://www.google.com/search?q=calculator" },
    wikipedia: { label: "Wikipedia", title: "Wikipedia", color: "#111827", letter: "W", decoy: "https://en.wikipedia.org/wiki/Main_Page" },
    slides: { label: "Google Slides", title: "Untitled presentation - Google Slides", color: "#f9ab00", letter: "S", decoy: "https://docs.google.com/presentation/u/0/" },
    classroom: { label: "Google Classroom", title: "Classroom", color: "#34a853", letter: "C", decoy: "https://classroom.google.com/" },
    school: { label: "Princeton ISD", title: "Princeton ISD", color: "#1a73e8", letter: "P", decoy: "https://drive.google.com/drive/home" },
    ixl: { label: "IXL", title: "IXL | Math, Language Arts, Science, Social Studies, and Spanish", color: "#7ac143", letter: "I", decoy: "https://www.ixl.com/" },
    khan: { label: "Khan Academy", title: "Khan Academy", color: "#14bf96", letter: "K", decoy: "https://www.khanacademy.org/" },
    newtab: { label: "New Tab", title: "New Tab", color: "#e8eaed", letter: "N", decoy: "https://www.google.com/" }
  };

  const SEARCH_ENGINES = {
    bing: { label: "Bing", url: q => `https://www.bing.com/search?q=${encodeURIComponent(q)}` },
    google: { label: "Google", url: q => `https://www.google.com/search?q=${encodeURIComponent(q)}` },
    duckduckgo: { label: "DuckDuckGo", url: q => `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}` },
    startpage: { label: "Startpage", url: q => `https://www.startpage.com/sp/search?query=${encodeURIComponent(q)}` },
    brave: { label: "Brave Search", url: q => `https://search.brave.com/search?q=${encodeURIComponent(q)}` },
    ecosia: { label: "Ecosia", url: q => `https://www.ecosia.org/search?q=${encodeURIComponent(q)}` }
  };

  function searchEngineKey() {
    const key = String((state.settings && state.settings.searchEngine) || "duckduckgo");
    return SEARCH_ENGINES[key] ? key : "duckduckgo";
  }
  function searchEngineUrl(query) {
    return SEARCH_ENGINES[searchEngineKey()].url(String(query || "").trim());
  }

  const DISGUISE_LOGOS = {
    docs: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M14.727 6.727H14V0H4.91c-.905 0-1.637.732-1.637 1.636v20.728c0 .904.732 1.636 1.636 1.636h14.182c.904 0 1.636-.732 1.636-1.636V6.727h-6zm-.545 10.455H7.09v-1.364h7.09v1.364zm2.727-3.273H7.091v-1.364h9.818v1.364zm0-3.273H7.091V9.273h9.818v1.363zM14.727 6h6l-6-6v6z"/></svg>`,
    drive: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFBA00" d="M12.01 1.485c-2.082 0-3.754.02-3.743.047.01.02 1.708 3.001 3.774 6.62l3.76 6.574h3.76c2.081 0 3.753-.02 3.742-.047-.005-.02-1.708-3.001-3.775-6.62l-3.76-6.574z"/><path fill="#00AC47" d="M7.25 3.215a789.828 789.861 0 0 0-3.63 6.319L0 15.868l1.89 3.298 1.885 3.297 3.62-6.335 3.618-6.33-1.88-3.287C8.1 4.704 7.255 3.22 7.25 3.214z"/><path fill="#2684FC" d="M9.509 15.868l-.203.348c-.114.198-.96 1.672-1.88 3.287a423.93 423.948 0 0 1-1.698 2.97c-.01.026 3.24.042 7.222.042h7.244l1.796-3.157c.992-1.734 1.85-3.23 1.906-3.323l.104-.167h-7.249z"/></svg>`,
    slides: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FBBC04" d="M16.09 15.273H7.91v-4.637h8.18v4.637zm1.728-8.523h2.91v15.614c0 .904-.733 1.636-1.637 1.636H4.909a1.636 1.636 0 0 1-1.636-1.636V1.636C3.273.732 4.005 0 4.909 0h9.068v6.75h3.841zm-.363 2.523H6.545v7.363h10.91V9.273zm-2.728-5.979V6h6.001l-6-6v3.294z"/></svg>`,
    classroom: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#0F9D58" d="M1.6367 1.6367C.7322 1.6367 0 2.369 0 3.2734v17.4532c0 .9045.7322 1.6367 1.6367 1.6367h20.7266c.9045 0 1.6367-.7322 1.6367-1.6367V3.2734c0-.9045-.7322-1.6367-1.6367-1.6367H1.6367zm.545 2.1817h19.6367v16.3632h-2.7266v-1.0898h-4.9102v1.0898h-12V3.8184zM12 8.1816c-.9046 0-1.6367.7322-1.6367 1.6368 0 .9045.7321 1.6367 1.6367 1.6367.9046 0 1.6367-.7322 1.6367-1.6367 0-.9046-.7321-1.6368-1.6367-1.6368zm-4.3633 1.9102c-.6773 0-1.2285.5493-1.2285 1.2266 0 .6772.5512 1.2265 1.2285 1.2265.6773 0 1.2266-.5493 1.2266-1.2265 0-.6773-.5493-1.2266-1.2266-1.2266zm8.7266 0c-.6773 0-1.2266.5493-1.2266 1.2266 0 .6772.5493 1.2265 1.2266 1.2265.6773 0 1.2285-.5493 1.2285-1.2265 0-.6773-.5512-1.2266-1.2285-1.2266zM12 12.5449c-1.179 0-2.4128.4012-3.1484 1.0059-.384-.1198-.8043-.1875-1.2149-.1875-1.3136 0-2.7285.695-2.7285 1.5586v.8965h14.1836v-.8965c0-.8637-1.4149-1.5586-2.7285-1.5586-.4106 0-.831.0677-1.2149.1875-.7356-.6047-1.9694-1.0059-3.1484-1.0059Z"/></svg>`,
    calculator: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="8" y="4" width="48" height="56" rx="9" fill="#3c4043"/><rect x="14" y="10" width="36" height="14" rx="3" fill="#e8eaed"/><rect x="14" y="30" width="10" height="8" rx="2" fill="#9aa0a6"/><rect x="27" y="30" width="10" height="8" rx="2" fill="#9aa0a6"/><rect x="40" y="30" width="10" height="8" rx="2" fill="#f9ab00"/><rect x="14" y="42" width="10" height="8" rx="2" fill="#9aa0a6"/><rect x="27" y="42" width="10" height="8" rx="2" fill="#9aa0a6"/><rect x="40" y="42" width="10" height="8" rx="2" fill="#f9ab00"/></svg>`,
    wikipedia: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#fff"/><path fill="#000000" d="M12.09 13.119c-.936 1.932-2.217 4.548-2.853 5.728-.616 1.074-1.127.931-1.532.029-1.406-3.321-4.293-9.144-5.651-12.409-.251-.601-.441-.987-.619-1.139-.181-.15-.554-.24-1.122-.271C.103 5.033 0 4.982 0 4.898v-.455l.052-.045c.924-.005 5.401 0 5.401 0l.051.045v.434c0 .119-.075.176-.225.176l-.564.031c-.485.029-.727.164-.727.436 0 .135.053.33.166.601 1.082 2.646 4.818 10.521 4.818 10.521l.136.046 2.411-4.81-.482-1.067-1.658-3.264s-.318-.654-.428-.872c-.728-1.443-.712-1.518-1.447-1.617-.207-.023-.313-.05-.313-.149v-.468l.06-.045h4.292l.113.037v.451c0 .105-.076.15-.227.15l-.308.047c-.792.061-.661.381-.136 1.422l1.582 3.252 1.758-3.504c.293-.64.233-.801.111-.947-.07-.084-.305-.22-.812-.24l-.201-.021c-.052 0-.098-.015-.145-.051-.045-.031-.067-.076-.067-.129v-.427l.061-.045c1.247-.008 4.043 0 4.043 0l.059.045v.436c0 .121-.059.178-.193.178-.646.03-.782.095-1.023.439-.12.186-.375.589-.646 1.039l-2.301 4.273-.065.135 2.792 5.712.17.048 4.396-10.438c.154-.422.129-.722-.064-.895-.197-.172-.346-.273-.857-.295l-.42-.016c-.061 0-.105-.014-.152-.045-.043-.029-.072-.075-.072-.119v-.436l.059-.045h4.961l.041.045v.437c0 .119-.074.18-.209.18-.648.03-1.127.18-1.443.421-.314.255-.557.616-.736 1.067 0 0-4.043 9.258-5.426 12.339-.525 1.007-1.053.917-1.503-.031-.571-1.171-1.773-3.786-2.646-5.71l.053-.036z"/></svg>`,
    khan: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#14BF96" d="M21.724 4.973L13.418.328a3.214 3.214 0 0 0-2.828 0L2.276 4.973A3.05 3.05 0 0 0 .862 7.371v9.256a3.05 3.05 0 0 0 1.414 2.4l8.306 4.645a3.214 3.214 0 0 0 2.828 0l8.314-4.645a3.05 3.05 0 0 0 1.414-2.4V7.373a3.05 3.05 0 0 0-1.414-2.4zM12 4.921a2.571 2.571 0 1 1 .001 5.143A2.571 2.571 0 0 1 12 4.92zm3.094 13.627a9.119 9.119 0 0 1-3.103.549 8.972 8.972 0 0 1-3.076-.55 8.493 8.493 0 0 1-5.486-7.987v-.857c4.646.017 8.074 3.823 8.074 8.51v.198h.926v-.197c0-4.688 3.445-8.51 8.056-8.51.026.29.043.582.086.856a8.502 8.502 0 0 1-5.477 7.988z"/></svg>`,
    newtab: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#fff"/><path fill="#EA4335" d="M12 0C8.21 0 4.831 1.757 2.632 4.501l3.953 6.848A5.454 5.454 0 0 1 12 6.545h10.691A12 12 0 0 0 12 0z"/><path fill="#34A853" d="M1.931 5.47A11.943 11.943 0 0 0 0 12c0 6.012 4.42 10.991 10.189 11.864l3.953-6.847a5.45 5.45 0 0 1-6.865-2.29z"/><path fill="#FBBC05" d="M15.273 7.636a5.446 5.446 0 0 1 1.45 7.09l.002.001h-.002l-5.344 9.257c.206.01.413.016.621.016 6.627 0 12-5.373 12-12 0-1.54-.29-3.011-.818-4.364z"/><circle cx="12" cy="12" r="4.364" fill="#4285F4"/></svg>`,
    school: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 71.37"><path d="M29.12,42.19h-.02c-3.89,4.43-.02,6.54-.02,6.54.14.07.28.13.44.19-.6-2.34-.68-4.61-.41-6.73" fill="#fff"/><path d="M54.49,47.95c-3.04,2.07-6.61,8.96-6.61,8.96l-1.84-.02c1.2-2.64,1.96-4.81,2.42-6.61-.47.16-.73.23-.73.23-3.67,1.25-7.39,1.9-10.7,1.95,3.48,5.19,9.81,6.11,9.81,6.11,8.91,1.2,15.66-3.67,19.29-7.21-7.49-4.07-11.65-3.41-11.65-3.41" fill="#fff"/><path d="M83.35,28.79s5.86-14.59-7.57-24.59c0,0-21.51-14.15-33.53,9.48,0,0-8.61-8.59-19.22-1.93-9.08,5.7-7.57,13.41-6.75,17.26,0,0-17.13,5.03-16.25,23.26.65,13.58,13.77,17.67,18.88,18.74,1.12.24,2.26.35,3.4.35h56.22c1.1,0,2.21-.11,3.29-.32,5.14-1.04,18.43-5.12,18.18-19.55-.31-17.87-16.65-22.71-16.65-22.71M46.43,61.5c-11.38-.13-15.42-8.67-15.42-8.67-.23-.45-.43-.9-.62-1.35-3.12-1.16-4.97-3.36-4.54-6.63.44-3.31,4.15-6.54,4.15-6.54,2.16-6.7,7.03-11.27,7.03-11.27,0,0,4.09-4.36,8.54-6.59l7.75,1.2c-17.56,7.14-18.46,21.94-18.46,21.94-.11,2.23.16,4.13.69,5.75,1.31-.09,2.26-.24,2.26-.24,4.34-.66,8.07-1.84,11.24-3.22-.11-2.91-1.44-3.64-1.44-3.64,0,0-1.6-1.82-8.14-2.88l.63-.87s3.24.72,6.9.02c3.99-.77,7.64-3.49,11.69-9.07l1.96-.08c-3.98,5.28-4.25,9.26-3.59,11.89,3.96-2.95,5.84-5.54,5.84-5.54,7.14-9.99-2.78-8.47-2.78-8.47l2.99-3.53c15.18,3.29,1.25,17,1.25,17-1.61,1.66-3.4,3.09-5.19,4.3.26.27,2.89,2.99,7.94,5.41,1.33-1.41,2.03-2.43,2.03-2.43l1.99.36c-11.86,14.25-24.7,13.18-24.7,13.18M51.82,33.03c-.07,1.67-1.45,3.02-3.12,3.06-1.85.04-3.34-1.49-3.26-3.34.07-1.67,1.45-3.02,3.12-3.06,1.85-.04,3.34,1.49,3.26,3.34" fill="#35ACCF" fill-rule="evenodd"/></svg>`,
    ixl: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96"><image width="96" height="96" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAFxklEQVR4AezQQREAAAQAQSX076CTHDTw9dmbS7BRnccGBAgQIECAAAECZEAPQIAAzZkAAQIECBAgQIAACRAgQIAAAQIESMuuPQBJkkQBAM3sta3ePtu2bSN4FzgrdGbw7NDZ9q133IUedK/Htj2L/Fnqq99R692uv+6Z24w/LuWLrJ+ag0C7DzT5t0L2S5FvbDre7EkT0eNFZI4oOJQU+YeIvJBR8UjcsSjPZxttsPpSkR/a/lIyemi3FqpaGqxOC9ZsjMolwcaM4Pq8kNx8pHvHI82On/cO0LCf1/BfivgvhTuLbYAc2WqUPyiyGKgBoXFSKBwKjrH7wpTnM5veAn3i9hcBjUudd2Xysn95+TxegeF97/4S8IAt7zjabPti7wAFfnYJiuktCI3MTii+C400Nzh+ThYcI8zkqksd2Zz84ayeNIjMAGUHl5UaM3TmAXk6GJ0ZCCe3OV4ZZbZ9fqCAsNhQB6uv2WzkH0yEA0bFw0mezBF1EDsZwju8IBIYm1sQfi79h3ek4e/lNgenABAWa/0aWHG2yKYaYc318Tt7bicel8W3eTo+QJ5OaxqHxC8hNYHQaCAPoicmjDglRA6D/GOsfmUHqaf+NVBHgeoL5NJgNC/xshJoKQuExbF60yDvcJFDNsrmUHijbXRsBd31h4jM8lJPMiDMOCV/88bFXKhe29kZkNWaCkBeyv5dRIIQphmpTOQEjOpn3DzmpbP1hbDsFN/TEUjj7emsbhFf7+kMDiAsZuuXoE8HhZqMhDbObP8Wda0BWXgTNkCVEXB5f87IgXDA0xlEQGjU+BZo44lGmLaWnWZtKDLc1BNmlLPwsFWXmjVPSX0kavoCtaUWEBaj5ln3yUi1VRlG9HCRO5V0fA4T0ZPs9avtrnkopbLB14I8o4oHQQmQ3heNeVWlvJJ5h1s9izFhtX0xuIHiDsiSu4CYU4ijp8hMs/3HeKK41RaDGsibiKy5JtHxsz3XEfpkb1Y1ZIDQCOpgxbk+PTcpT40xm97daorT+jlQgT5LXSBvdLP8TFD3pAWNNRvewGsNRSAssuy+3W9EKhOR6fa6FdsBfTEEgHDmaTS9C+oEn5r4VDIgV15ibygZgkBm29egjdvTHKQxHE+uudqRjUMKyOpZiIteBB3SixZmsuQex+zddaBPUxHIGtCg4GgIEwfTtMNco4qHnbiVAPpsEAO5UwG35xKow/yrrWCQxkoKE+HhRu2LeIuOX1IP6KfCiT/7A9lGi1x1OVDGh1jDUe4KmSy9izqexFPGuHW2u/4GZf8CDdsbQI61VpbcTZlb4QHZzB0BxO0NOFaKHiuyySu2uUFYfQnoo6RGmc1/uX+AMJIDOXHHqHwMlGGEeTkTOUyuOt+G2o393WegTaLkLOmGynoyeU9WwNS51JMCqSON5o9sC2yrnxL7EMhxK1n3ivtAqENZk84NWT2LttweMSofpTS9jUuurHIe78vmps+aWQDyZ0HsOIgd4xv7tgUZzR+DOhYUWq5Vx5pN72+zxeoYXV7y8jXSeXcmL/mHVy3gAwonrCuSYt8BOWb796BPgTC5ty6733HMHST4fg3yD/NT9nZWy+ehUd1Cvs7fiBT7CMhx3xTIC0EONcXKlRfYsnnnLfF90CZQtn3K5qFR2T+8YbG3ep+KQHZ/BApOoHZACoO8w3A7LGmRpfd6yYgAVDEPd8eaEvs/Uk8xIGt9May8SGRRdYQ63mz+mDCSasX9H4UIhJ9L/+UtS72/7lMg+kjasTdUyjU3og5t4Rl73IqHqDOV3jSRG8QrE4DQ6F9819rSuNh3QB4BDchxDKPpAxmZK/PnyIKgf+TNwdQjqugLbUbl4zJ/7vaXMtyIBnu0YFXaVv8fVL0UP/dpeIDcjcif7QN0sPwPgP5r545pAAAAEIb5d40Hrh1dUFABAAIECBAgQAIECNAdIECAAAECBEhuAv0oAgIECBAgQIAMUA4IECAbZanZZ+LCzt0AAAAASUVORK5CYII="/></svg>`
  };

  const PANIC_PRESETS = {
    classroom: {
      title: "Classroom", brand: "Classroom", heading: "Classes", sub: "Upcoming",
      logo: "classroom",
      favicon: "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#ffffff" stroke="#dadce0" stroke-width="2"/><rect x="17" y="12" width="30" height="40" rx="3" fill="#34a853"/><rect x="23" y="22" width="18" height="3" rx="1.5" fill="#ffffff"/><rect x="23" y="30" width="18" height="3" rx="1.5" fill="#ffffff"/><rect x="23" y="38" width="11" height="3" rx="1.5" fill="#ffffff"/></svg>`),
      rows: [
        { name: "Algebra II", meta: "Assignment • Due tomorrow, 11:59 PM" },
        { name: "English 10", meta: "Reading guide • Due Friday" },
        { name: "Chemistry", meta: "Lab report • Due Thursday" },
        { name: "World History", meta: "Chapter 12 notes • Posted today" },
        { name: "Computer Science", meta: "Practice set • Due next week" }
      ]
    },
    docs: {
      title: "Google Docs", brand: "Docs", heading: "Recent documents", sub: "Owned by me",
      favicon: disguiseFavicon("docs"), logo: "docs", rowLogo: "docs", classLink: "https://classroom.google.com/",
      rows: [
        { name: "Untitled document", meta: "Opened today • Owned by me" },
        { name: "Essay draft", meta: "Opened yesterday • Owned by me" },
        { name: "Class notes", meta: "Opened Monday • Owned by me" },
        { name: "Lab write-up", meta: "Opened last week • Owned by me" }
      ]
    },
    khan: {
      title: "Khan Academy", brand: "Khan Academy", heading: "Assignments", sub: "Due soon",
      favicon: disguiseFavicon("khan"), logo: "khan",
      rows: [
        { name: "Quadratic equations", meta: "Practice • Due tomorrow" },
        { name: "Cell structure", meta: "Video + quiz • Due Friday" },
        { name: "Reading comprehension", meta: "Assignment • Due Monday" },
        { name: "Intro to programming", meta: "Practice • No due date" }
      ]
    },
    newtab: {
      title: "New Tab", brand: "Chrome", heading: "Shortcuts", sub: "",
      favicon: disguiseFavicon("newtab"), logo: "newtab",
      rows: [
        { name: "Search", meta: "Type a word or web address" },
        { name: "School portal", meta: "Quick link" },
        { name: "Calendar", meta: "Quick link" },
        { name: "Email", meta: "Quick link" }
      ]
    },
    school: {
      title: "Princeton ISD", brand: "", heading: "Princeton ISD", sub: "Shared drive",
      favicon: disguiseFavicon("school"), logo: "school", rowFolder: true,
      rows: [
        { name: "English 10", meta: "Folder • Updated today" },
        { name: "Chemistry", meta: "Folder • Updated yesterday" },
        { name: "World History", meta: "Folder • Updated Monday" },
        { name: "Counselor", meta: "Folder • Updated last week" }
      ]
    },
    ixl: {
      title: "IXL | Math, Language Arts, Science, Social Studies, and Spanish", brand: "IXL", heading: "IXL", sub: "Learning",
      favicon: disguiseFavicon("ixl"), logo: "ixl",
      rows: [
        { name: "Math", meta: "Skills • Recommendations" },
        { name: "Language arts", meta: "Skills • Recommendations" },
        { name: "Science", meta: "Skills • Recommendations" },
        { name: "Social studies", meta: "Skills • Recommendations" }
      ]
    }
  };

  const SEARCH_SUGGESTIONS = ["lofi hip hop radio", "MrBeast latest", "FNAF gameplay", "learn JavaScript"];
  const CLIENT_KEYS = ["gemini", "hf", "pollinations", "llm7", "freebuff"];
  const DEV_EMAILS = ["mymythosss@gmail.com", "rb386401@princetonisd.net", "sj320624@princetonisd.net", "t0uchgrass.4102@gmail.com"];

  const state = {
    catalog: null,
    catalogLoadedAt: 0,
    catalogSource: "",
    workerHealth: { ok: false, latencyMs: null, data: null, checkedAt: 0 },
    apiBase: "",
    token: "",
    proxyToken: "",
    user: null,
    keys: { gemini: "", hf: "", pollinations: "", llm7: "", freebuff: "" },
    settings: {
      disguise: "docs", cloakPreset: "docs", cloakMethod: "off",
      cloakCustomTitle: "", cloakCustomFavicon: "", cloakSafeUrl: "https://www.google.com/",
      panicKey: "Ctrl+Shift+X", panicUrl: "https://www.google.com/",
      autoBlank: false, autoHealth: true, musicMini: true, cloakAlways: true, searchEngine: "duckduckgo",
      theme: "light", layout: "classic", homeStyle: "nexus"
    },
    customProxies: [],
    activeProxyId: "primary",
    health: { date: "", results: {}, lastCheckedAt: 0, checking: false, history: [], workerOnline: false, workerLatency: null },
    favorites: new Set(),
    recents: [],
    actionsById: new Map(),
    actionList: [],
    knownIcons: new Set(),
    defaultFavicon: "",
    disguiseApplied: false,
    currentRoute: "home",
    currentParams: new URLSearchParams(),
    heartbeatTimer: null,
    devtoolsTimer: null,
    ai: {
      model: "fast", messages: [], busy: false, drawerOpen: false, draft: "",
      pendingImage: "", pendingName: "", lastRequest: null, typingLabel: "", cooldownUntil: 0,
      voice: { active: false, rec: null, input: null, base: "" }
    },
    screen: { stream: null, active: false },
    aiFileInput: null,
    usage: { date: "", launches: 0, proxyOpens: 0 },
    soundboard: { query: "", activeQuery: "", results: [], resultPage: 0, resultHasMore: false, pages: {}, loading: false, loadingMore: false, error: "", items: [], volume: 0.8, custom: [], customLoaded: false, category: "All", playingId: "", audioCtx: null, noiseBuffer: null, activeAudios: new Set(), playTimer: null },
    customSounds: [],
    customQuiz: [],
    quiz: { tab: "trivia", session: null, flashIndex: 0, flashFlipped: false, flashOrder: [] },
    yt: { query: "", mode: "embed", videoId: null, currentUrl: "", results: [], source: "", loading: false, error: "", mirrorId: "", paramApplied: "" },
    tiktok: { query: "", mode: "embed", id: null, profile: "", currentUrl: "", info: null, loading: false, error: "", consumedLaunch: "", consumedProxy: "", pendingAuto: false, results: [], searchQuery: "", resultsLoading: false, resultsError: "", resultsNext: null },
    browser: { input: "", currentUrl: "", proxyUrl: "", stack: [], index: -1, pendingUrl: "", pendingDirect: false, nodeId: "", clean: false },
    proxySearch: { query: "", lucky: false, loading: false, error: "", source: "", results: [], active: false, seq: 0 },
    movies: { query: "", genre: "", items: [], loading: false, error: "", searched: false, page: 1, hasMore: false, total: 0, current: null, playLoading: false, playError: "", pending: "", pendingTitle: "", pendingYear: "", watchFallback: null, resumeAt: 0, resumeKey: "", resumedFrom: 0, popular: { rows: [], loading: false, error: "" } },
    roblox: { query: "", sort: "top-trending", items: [], loading: false, error: "", searched: false, nextToken: "", source: "" },
    arcadeRoom: { code: "", playerId: "", game: "", seat: 0, room: null, timer: null, polling: false, error: "", bridge: null, onUpdate: null },
    tabs: { list: [], activeId: "", ready: false, pending: null },
    panic: { active: false, preset: "", previousTitle: "", previousFavicon: "" },
    view: { route: "home", params: new URLSearchParams() },
    search: { query: "", results: [], open: false, activeIndex: -1 },
    palette: { open: false, query: "", results: [], activeIndex: 0 },
    proxyModal: null,
    devtools: { data: null, loading: false, busy: false, lastCodes: [], inspector: "none", lastLoadedAt: 0, codeTier: "B", lobbyReports: [], lobbyReportsLoaded: false, lobbyReportsLoading: false, lobbyReportsError: "" },
    generatedCodes: [],
    broadcast: null,
    seenBroadcast: "",
    guestCooldownUntil: 0,
    pendingGateUrl: "",
    notesList: [], notesQuery: "", notesColor: "All",
    focus: {
      phase: "focus", running: false, endsAt: 0, remaining: 25 * 60,
      focusMin: 25, breakMin: 5, sessions: 0, date: "", sound: true
    },
    apiLog: [],
    clientLog: [],
    modal: null,
    modalFromGate: false,
    userAction: null,
    guestPreview: null,
    call: { phase: "idle", id: "", email: "", incoming: null, pc: null, localStream: null, remoteAudio: null, muted: false, startedAt: 0, pollTimer: null, ringTimer: null, watchTimer: null },
    calls: { history: [], loading: false, error: "", loadedAt: 0 },
    friends: { data: null, loading: false, error: "", loadedAt: 0, timer: null, busy: false },
    lobby: { tab: "direct", room: "general", rooms: [], messages: [], since: 0, loaded: false, loading: false, refreshing: false, error: "", sending: false, kv: true, pollTimer: null, ownIds: new Set(), cooldownUntil: 0 },
    reader: { open: false, target: "", url: "", loading: false, error: "", title: "", site: "", text: "", minutes: 0, images: [], fontSize: 1, dark: false, speaking: false, paused: false, cooldownUntil: 0, tutor: { busy: false, kind: "", answer: "", error: "", model: "", provider: "", cooldownUntil: 0, cooldownKind: "" } },
    coreStatus: { at: 0, items: null, checking: false },
    gamesFilter: { q: "", category: "All" },
    aiDc: { url: "", email: "", token: "", user: null, socket: null, status: "idle", error: "", directory: [], connecting: null, pendingIce: [], ice: null, panelEmail: "", panelMessages: [], panelLoading: false, panelSending: false, panelError: "", panelCooldownUntil: 0 },
    gateCheck: null,
    gateCheckPending: false,
    gateCheckTimer: null,
    gateCheckSeq: 0,
    music: {
      tab: "search", query: "", results: [], loading: false, error: "", searched: false,
      counts: { audius: 0, archive: 0 },
      detailsFor: "", details: null, detailsLoading: false, detailsError: "", lyricsOpen: false, similar: [],
      newPlaylistName: ""
    },
    player: {
      current: null, queue: [], index: -1, playing: false, loading: false, error: "",
      currentTime: 0, duration: 0, volume: 0.9, muted: false, shuffle: false, repeat: "off",
      queueOpen: false, restoredTime: 0
    },
    musicPlaylists: [],
    musicFavorites: [],
    musicCache: {},
    aiCatalog: [],
    aiCatalogAt: 0,
    aiCatalogLoading: false,
    sim: {
      device: "chromeos", zoom: 100, sizes: {}, tabs: ["home"], active: 0,
      launcher: false, panel: false, locked: false
    },
    shortcuts: [],
    gameData: { favorites: [], saves: {}, syncState: "device", syncAt: 0, syncing: false, pushTimer: null },
    achromaGames: { loaded: false, loading: false, error: "", items: [], visible: 60, tab: "cloud", query: "", source: "all", favOnly: false },
    cloudGame: { open: false, id: "", name: "", url: "", proxy: false, manualProxy: false, autoProxy: false, probe: null },
    moviePlay: { open: false, itemId: "", title: "", providerId: "", season: 1, episode: 1, item: null, tried: [], lastUrl: "", lastSource: "", reuseCount: 0, audioFxCapable: false, audioFxOff: false },
    movieProgress: { entries: {} },
    achromaMovies: {
      type: "movie", mode: "home", loaded: false, loading: false, error: "",
      hero: [], top10: [], rows: [], query: "", results: [], searchLoading: false, searchError: "", genre: ""
    }
  };

  const dom = {};
  const musicAudio = (typeof Audio !== "undefined") ? new Audio() : null;
  if (musicAudio) musicAudio.preload = "metadata";

  /* ---------- Basic utilities ---------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function attr(value) { return esc(value).replace(/\n/g, " "); }
  function clamp(value, max = 300) { return String(value == null ? "" : value).slice(0, max); }
  function safeJson(text, fallback = null) { try { return JSON.parse(text); } catch { return fallback; } }
  function lsGet(key, fallback) { try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; } }
  function lsSet(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  function lsRemove(key) { try { localStorage.removeItem(key); } catch {} }
  function ssGet(key, fallback) { try { const raw = sessionStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; } }
  function ssSet(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {} }
  function ssAdopt(key) {
    // Keys and generated codes belong to this tab session only: move any old localStorage copy into sessionStorage once and drop it.
    try {
      const legacy = localStorage.getItem(key);
      if (legacy == null) return;
      if (sessionStorage.getItem(key) == null) sessionStorage.setItem(key, legacy);
      localStorage.removeItem(key);
    } catch {}
  }
  function localDay(ms = Date.now()) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function dayNumber(ms = Date.now()) {
    const d = new Date(ms);
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 86400000);
  }
  function nextUtcMidnight(ms = Date.now()) {
    const d = new Date(ms);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  }
  function formatRelative(ms) {
    if (!ms) return "—";
    const diff = Date.now() - Number(ms);
    if (diff < 0) return "just now";
    const sec = Math.floor(diff / 1000);
    if (sec < 45) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    return `${Math.floor(hr / 24)}d ago`;
  }
  function formatClock(ms) {
    try { return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
  }
  function formatDateTime(ms) {
    try { return new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch { return "—"; }
  }
  function formatMs(ms) {
    if (ms == null || !Number.isFinite(Number(ms))) return "—";
    return `${Math.round(Number(ms))} ms`;
  }
  function formatDuration(totalSeconds) {
    const n = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  function looksLikeUrl(value) {
    const text = String(value || "").trim();
    if (!text || /\s/.test(text)) return false;
    return /^https?:\/\/[^\s]+$/i.test(text) || /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test(text);
  }
  function normalizeUrl(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    if (/^https?:\/\//i.test(text)) return text;
    return `https://${text}`;
  }
  function hostLabel(value) {
    try { const u = new URL(value); return u.hostname.replace(/^www\./, ""); } catch { return clamp(value, 40); }
  }
  function icon(name, cls = "icon") {
    const safe = state.knownIcons.has(name) ? name : "layout-grid";
    return `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#i-${safe}"></use></svg>`;
  }
  function tierClass(tier) {
    if (tier === "admin") return "tier-admin";
    if (tier === "guest") return "tier-guest";
    if (tier === "B") return "tier-b";
    if (tier === "C") return "tier-c";
    return "tier-f";
  }
  function tierBadge(tier, label) {
    const text = label || (tier === "admin" ? "Admin" : tierDefinition(tier).label || tier || "—");
    return `<span class="tier-badge ${tierClass(tier)}">${esc(text)}</span>`;
  }
  function tierDefinition(tier) {
    const cat = state.catalog && state.catalog.tiers;
    const table = cat && typeof cat === "object" ? cat : FALLBACK_TIERS;
    const key = tier === "admin" ? "admin" : (tier === "guest" ? "guest" : String(tier || "").toUpperCase());
    const found = table[key] || FALLBACK_TIERS[key];
    if (found) return found;
    if (tier === "guest") return FALLBACK_TIERS.guest;
    return { label: key || "Preview", aiDaily: 0, proxyDaily: 0, launchDaily: 0, devtools: false };
  }
  function isAdminUser() { return Boolean(state.user && state.user.isAdmin); }
  function canUseAI() { return Boolean(state.user && !state.user.localPreview); }
  function getUserTier() { return state.user ? state.user.tier : "F"; }
  function getUserEmail() { return state.user ? state.user.email : ""; }
  function entryLimit(kind) {
    const def = tierDefinition(getUserTier());
    return kind === "ai" ? def.aiDaily : (kind === "proxy" ? def.proxyDaily : def.launchDaily);
  }
  function currentRoute() { return state.currentRoute || "home"; }
  function currentParams() { return state.currentParams || new URLSearchParams(); }

  /* ---------- Local state ---------- */

  function loadLocalState() {
    state.apiBase = String(lsGet(LS.apiBase, "") || "").replace(/\/+$/, "");
    const meta = $('meta[name="portal-api-base"]');
    if (meta && meta.content && !state.apiBase) state.apiBase = meta.content.trim().replace(/\/+$/, "");
    ssAdopt(LS.keys);
    const savedKeys = ssGet(LS.keys, {});
    CLIENT_KEYS.forEach(k => { state.keys[k] = typeof savedKeys[k] === "string" ? savedKeys[k] : ""; });
    const savedSettings = lsGet(LS.settings, {});
    const validPreset = (savedSettings.cloakPreset && (DISGUISES[savedSettings.cloakPreset] || savedSettings.cloakPreset === "custom")) ? savedSettings.cloakPreset : (DISGUISES[savedSettings.disguise] ? savedSettings.disguise : "docs");
    const validMethod = ["off", "tab", "blank"].includes(savedSettings.cloakMethod) ? savedSettings.cloakMethod : "off";
    state.settings = {
      disguise: savedSettings.disguise && DISGUISES[savedSettings.disguise] ? savedSettings.disguise : (DISGUISES[validPreset] ? validPreset : "docs"),
      cloakPreset: validPreset,
      cloakMethod: validMethod,
      cloakCustomTitle: typeof savedSettings.cloakCustomTitle === "string" ? clamp(savedSettings.cloakCustomTitle, 80) : "",
      cloakCustomFavicon: typeof savedSettings.cloakCustomFavicon === "string" ? clamp(savedSettings.cloakCustomFavicon, 500) : "",
      cloakSafeUrl: typeof savedSettings.cloakSafeUrl === "string" && /^https?:\/\//i.test(savedSettings.cloakSafeUrl) ? savedSettings.cloakSafeUrl : "https://www.google.com/",
      panicKey: (() => {
        let stored = "";
        try { stored = String(localStorage.getItem(LS.panicKey) || "").trim(); } catch {}
        const fromSettings = typeof savedSettings.panicKey === "string" ? savedSettings.panicKey.trim() : "";
        const raw = stored || fromSettings;
        if (!raw || raw === "~") return "Ctrl+Shift+X";
        return clamp(raw, 40);
      })(),
      panicUrl: typeof savedSettings.panicUrl === "string" && /^https?:\/\//i.test(savedSettings.panicUrl) ? savedSettings.panicUrl : "https://www.google.com/",
      autoBlank: Boolean(savedSettings.autoBlank),
      autoHealth: savedSettings.autoHealth !== false,
      musicMini: savedSettings.musicMini !== false,
      movieCleanAudio: savedSettings.movieCleanAudio !== false,
      moviePictureBoost: savedSettings.moviePictureBoost !== false,
      cloakAlways: savedSettings.cloakAlways !== false,
      searchEngine: SEARCH_ENGINES[savedSettings.searchEngine] ? savedSettings.searchEngine : "duckduckgo",
      theme: savedSettings.theme === "dark" ? "dark" : "light",
      layout: savedSettings.layout === "compact" ? "compact" : "classic",
      homeStyle: savedSettings.homeStyle === "classroom" ? "classroom" : "nexus"
    };
    const savedFav = lsGet(LS.favorites, []);
    state.favorites = new Set(Array.isArray(savedFav) ? savedFav.filter(x => typeof x === "string") : []);
    const savedRecents = lsGet(LS.recents, []);
    state.recents = Array.isArray(savedRecents) ? savedRecents.filter(r => r && typeof r === "object" && r.title).slice(0, 50) : [];
    const savedCustomProxy = lsGet(LS.customProxies, []);
    state.customProxies = Array.isArray(savedCustomProxy) ? savedCustomProxy.filter(p => p && typeof p.id === "string" && typeof p.base === "string").slice(0, 20) : [];
    try { state.activeProxyId = localStorage.getItem(LS.activeProxy) || "primary"; } catch { state.activeProxyId = "primary"; }
    const savedHealth = lsGet(LS.health, {});
    state.health = {
      date: savedHealth.date || "",
      results: savedHealth.results && typeof savedHealth.results === "object" ? savedHealth.results : {},
      lastCheckedAt: Number(savedHealth.lastCheckedAt || 0),
      checking: false,
      history: Array.isArray(savedHealth.history) ? savedHealth.history.slice(-40) : [],
      workerOnline: false,
      workerLatency: null
    };
    const savedUsage = lsGet(LS.usage, {});
    state.usage = {
      date: savedUsage.date || "",
      launches: Number(savedUsage.launches || 0),
      proxyOpens: Number(savedUsage.proxyOpens || 0)
    };
    ensureTodayUsage();
    const savedSounds = lsGet(LS.customSounds, []);
    state.customSounds = Array.isArray(savedSounds) ? savedSounds.filter(s => s && s.id && s.url && s.name).slice(-40) : [];
    const savedQuiz = lsGet(LS.customQuiz, []);
    state.customQuiz = Array.isArray(savedQuiz) ? savedQuiz.filter(s => s && s.id && s.type && s.title).slice(-30) : [];
    ssAdopt(LS.generatedCodes);
    const savedCodes = ssGet(LS.generatedCodes, []);
    state.generatedCodes = Array.isArray(savedCodes) ? savedCodes.filter(c => c && c.code).slice(0, 30) : [];
    try { state.seenBroadcast = localStorage.getItem(LS.broadcastSeen) || ""; } catch { state.seenBroadcast = ""; }
    try { state.token = localStorage.getItem(LS.session) || ""; } catch { state.token = ""; }
    if (!state.token) {
      try { state.token = sessionStorage.getItem(LS.session) || ""; } catch { state.token = ""; }
    }
    const savedPreview = lsGet(LS.guestPreview, null);
    state.guestPreview = savedPreview && typeof savedPreview.adminToken === "string" && savedPreview.adminToken
      && typeof savedPreview.email === "string" && savedPreview.email
      && savedPreview.adminUser && typeof savedPreview.adminUser === "object"
      ? {
          email: String(savedPreview.email),
          adminToken: savedPreview.adminToken,
          adminProxyToken: typeof savedPreview.adminProxyToken === "string" ? savedPreview.adminProxyToken : "",
          adminUser: savedPreview.adminUser,
          at: Number(savedPreview.at || 0)
        }
      : null;
    loadMusicState();
    loadSimState();
    loadNotesState();
    loadFocusState();
    loadMovieProgress();
    state.browser.clean = lsGet(LS.browserClean, false) === true;
    loadShortcutsState();
    loadGameDataState();
    loadAiCatalogCache();
    const savedCore = lsGet(LS.coreStatus, null);
    if (savedCore && typeof savedCore === "object" && savedCore.items && savedCore.at) {
      state.coreStatus = { at: Number(savedCore.at) || 0, items: savedCore.items, checking: false };
    }
    try { if (state.settings.panicKey) localStorage.setItem(LS.panicKey, state.settings.panicKey); } catch {}
  }

  function loadAiCatalogCache() {
    const saved = lsGet(LS.aiCatalog, null);
    if (!saved || typeof saved !== "object" || !Array.isArray(saved.models)) return;
    const age = Date.now() - Number(saved.at || 0);
    if (age > 12 * 60 * 60 * 1000) return;
    state.aiCatalog = saved.models.filter(m => m && typeof m.id === "string" && typeof m.name === "string").slice(0, 400);
    state.aiCatalogAt = Number(saved.at || 0);
  }

  function saveSettings() {
    lsSet(LS.settings, state.settings);
    try { if (state.settings.panicKey) localStorage.setItem(LS.panicKey, state.settings.panicKey); } catch {}
  }
  function saveKeys() { ssSet(LS.keys, state.keys); }
  function saveFavorites() { lsSet(LS.favorites, [...state.favorites]); }
  function saveRecents() { lsSet(LS.recents, state.recents.slice(0, 50)); }
  function saveHealth() {
    lsSet(LS.health, {
      date: state.health.date, results: state.health.results,
      lastCheckedAt: state.health.lastCheckedAt, history: state.health.history.slice(-40)
    });
    updateTopbarStatus();
  }
  function ensureTodayUsage() {
    const today = localDay();
    if (state.usage.date !== today) {
      state.usage = { date: today, launches: 0, proxyOpens: 0 };
      lsSet(LS.usage, state.usage);
    }
  }
  function saveUsage() { ensureTodayUsage(); lsSet(LS.usage, state.usage); }
  function saveActiveProxy() { try { localStorage.setItem(LS.activeProxy, state.activeProxyId); } catch {} }
  function saveCustomSounds() { lsSet(LS.customSounds, state.customSounds); }
  function saveCustomQuiz() { lsSet(LS.customQuiz, state.customQuiz); }
  function saveGeneratedCodes() { ssSet(LS.generatedCodes, state.generatedCodes.slice(0, 30)); }

  /* ---------- Client logging (Dev Tools inspector) ---------- */

  function logClient(level, message) {
    const entry = { at: Date.now(), level: level || "info", message: clamp(message, 500) };
    state.clientLog.unshift(entry);
    if (state.clientLog.length > 100) state.clientLog.length = 100;
    if (state.devtools.inspector === "console") refreshInspectorPanels();
  }
  function logApi(entry) {
    state.apiLog.unshift(entry);
    if (state.apiLog.length > 80) state.apiLog.length = 80;
    if (state.devtools.inspector === "network") refreshInspectorPanels();
  }

  /* ---------- Toasts / modal shell / clipboard ---------- */

  function toast(message, type = "info", duration = 3400) {
    if (!dom.toastRegion) return;
    const iconName = type === "success" ? "check-circle" : (type === "error" || type === "warn" ? "alert-triangle" : "info");
    const node = document.createElement("div");
    node.className = `toast is-${type}`;
    node.setAttribute("role", type === "error" ? "alert" : "status");
    node.innerHTML = `${icon(iconName)}<span>${esc(message)}</span><button type="button" aria-label="Dismiss notification">${icon("x", "icon icon-sm")}</button>`;
    node.querySelector("button").addEventListener("click", () => node.remove());
    while (dom.toastRegion.children.length >= 4) dom.toastRegion.firstElementChild.remove();
    dom.toastRegion.appendChild(node);
    setTimeout(() => { if (node.isConnected) node.remove(); }, Math.max(1600, duration));
  }

  function openModal(innerHtml, options = {}) {
    state.modal = { type: options.type || "generic", fromGate: Boolean(options.fromGate) };
    state.modalFromGate = Boolean(options.fromGate);
    dom.modalRoot.innerHTML = `<div class="modal ${options.size === "wide" ? "modal-wide" : ""} ${options.size === "xl" ? "modal-xl" : ""}" role="dialog" aria-modal="true" aria-label="${attr(options.label || "Dialog")}">${innerHtml}</div>`;
    dom.modalRoot.hidden = false;
    if (dom.modalRoot.dataset.fsActive === "1") ensureFullscreenExit(dom.modalRoot);
    document.body.classList.add("no-scroll");
    const focusTarget = dom.modalRoot.querySelector("[autofocus], input:not([type=hidden]), textarea, select, button");
    if (focusTarget) setTimeout(() => { try { focusTarget.focus(); } catch {} }, 30);
  }

  function closeModal() {
    if (!dom.modalRoot) return;
    if (dom.modalRoot.dataset.fsActive === "1") exitFullscreenElement(dom.modalRoot);
    dom.modalRoot.hidden = true;
    dom.modalRoot.innerHTML = "";
    if (!state.palette.open) document.body.classList.remove("no-scroll");
    state.modal = null;
    state.modalFromGate = false;
  }

  function modalShell({ title, subtitle = "", body = "", footer = "", iconName = "", size = "wide", label = "" }) {
    return `
      <div class="modal-head">
        <div class="modal-head-main">
          <h2>${iconName ? `${icon(iconName)} ` : ""}${esc(title)}</h2>
          ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
        </div>
        <button type="button" class="icon-btn" data-fs-action="modal" aria-label="Full screen dialog" title="Full screen">${icon("maximize")}</button>
        <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">${icon("x")}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ""}`;
  }

  async function copyText(text, successMessage = "Copied to clipboard") {
    const value = String(text == null ? "" : text);
    if (!value) return;
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(value);
      else {
        const ta = document.createElement("textarea");
        ta.value = value; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
      }
      toast(successMessage, "success", 1800);
    } catch {
      toast("Clipboard was blocked by the browser. Select and copy manually.", "warn");
    }
  }


  /* ---------- Network helpers ---------- */

  function apiUrl(path) {
    const base = String(state.apiBase || "").replace(/\/+$/, "");
    const suffix = String(path || "").startsWith("/") ? path : `/${path}`;
    try {
      // Same origin can serve /api/* itself (the Worker also serves the app): skip the cross-origin hop.
      if (base && new URL(base, window.location.href).origin === window.location.origin) return suffix;
    } catch {}
    return `${base}${suffix}`;
  }

  const DEVICE_ID_KEY = "nexus.device";
  let deviceIdMemo = "";
  function deviceId() {
    if (deviceIdMemo) return deviceIdMemo;
    let stored = "";
    try { stored = localStorage.getItem(DEVICE_ID_KEY) || ""; } catch { stored = ""; }
    if (/^[A-Za-z0-9_-]{8,64}$/.test(stored)) {
      deviceIdMemo = stored;
      return stored;
    }
    let id = "";
    try {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < bytes.length; i += 1) id += bytes[i].toString(16).padStart(2, "0");
    } catch {}
    if (!/^[0-9a-f]{32}$/i.test(id)) {
      id = "";
      for (let i = 0; i < 32; i += 1) id += Math.floor(Math.random() * 16).toString(16);
    }
    deviceIdMemo = id;
    try { localStorage.setItem(DEVICE_ID_KEY, id); } catch {}
    return id;
  }
  function isWorkerApiUrl(url) {
    const raw = String(url || "");
    if (!raw) return false;
    let base = "";
    try { base = String(apiUrl("") || ""); } catch { return false; }
    const baseNoSlash = base.replace(/\/+$/, "");
    if (!baseNoSlash) return raw.startsWith("/");
    return raw === baseNoSlash || raw.startsWith(`${baseNoSlash}/`);
  }
  function withDeviceHeader(url, headersInit) {
    const headers = new Headers(headersInit || {});
    if (isWorkerApiUrl(url) && !headers.has("X-Nexus-Device")) headers.set("X-Nexus-Device", deviceId());
    return headers;
  }

  function afterPaint(fn) {
    const run = () => { try { fn(); } catch {} };
    if (typeof requestIdleCallback === "function") {
      try { requestIdleCallback(run, { timeout: 1500 }); return; } catch {}
    }
    setTimeout(run, 180);
  }

  function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers = withDeviceHeader(url, options.headers);
    return fetch(url, { ...options, headers, signal: controller.signal }).finally(() => clearTimeout(timer));
  }

  async function apiFetch(path, options = {}) {
    const method = String(options.method || "GET").toUpperCase();
    const url = /^https?:\/\//i.test(path) ? path : apiUrl(path);
    const headers = new Headers(options.headers || {});
    if (isWorkerApiUrl(url) && !headers.has("X-Nexus-Device")) headers.set("X-Nexus-Device", deviceId());
    const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
    if (options.body !== undefined && !isForm && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (state.token && !options.noAuth) headers.set("Authorization", `Bearer ${state.token}`);
    if (!options.noKeys) {
      CLIENT_KEYS.forEach(k => {
        const value = state.keys[k];
        if (!value) return;
        const header = { gemini: "X-Portal-Gemini", hf: "X-Portal-HF", pollinations: "X-Portal-Pollinations", llm7: "X-Portal-LLM7", freebuff: "X-Portal-Freebuff" }[k];
        if (header) headers.set(header, value);
      });
    }
    let body = options.body;
    if (body !== undefined && body !== null && typeof body === "object" && !isForm) body = JSON.stringify(body);
    const timeoutMs = Number(options.timeoutMs) || 8000;
    const started = performance.now();
    let response;
    try {
      response = await fetchWithTimeout(url, {
        method, headers, body,
        cache: options.cache || "no-store",
        redirect: options.redirect || "follow"
      }, timeoutMs);
    } catch (err) {
      const ms = Math.round(performance.now() - started);
      const timedOut = err && err.name === "AbortError";
      const result = {
        ok: false, status: 0, ms, networkError: true,
        data: { ok: false, code: timedOut ? "TIMEOUT" : "NETWORK_ERROR", error: timedOut ? "The request timed out." : "Could not reach the Worker. Check the API Base URL and your connection." }
      };
      logApi({ at: Date.now(), method, path: path.split("?")[0], status: 0, ms, ok: false });
      if (!options.quiet) logClient(timedOut ? "warn" : "error", `${method} ${path.split("?")[0]} — ${result.data.error}`);
      return result;
    }
    const ms = Math.round(performance.now() - started);
    let raw = "";
    try { raw = await response.text(); } catch {}
    const data = safeJson(raw, null) || { ok: response.ok, text: clamp(raw, 600) };
    const result = {
      ok: response.ok && data.ok !== false, status: response.status, data, headers: response.headers, ms
    };
    logApi({ at: Date.now(), method, path: path.split("?")[0], status: response.status, ms, ok: result.ok });
    if (!options.quiet) {
      if (!result.ok) logClient("warn", `${method} ${path.split("?")[0]} → ${response.status} ${data.code || ""}`);
      else logClient("ok", `${method} ${path.split("?")[0]} → ${response.status} (${ms} ms)`);
    }
    if (!options.skipAuthHandling && state.token && (response.status === 401 || (response.status === 403 && ["BLACKLISTED", "GUEST_REVOKED"].includes(data.code)))) {
      const message = data.code === "BLACKLISTED"
        ? "Your access was revoked by an admin."
        : (data.code === "GUEST_REVOKED" ? "Your Guest access was removed by a Dev." : "Your session expired. Please sign in again.");
      setTimeout(() => handleSessionLost(message), 0);
    }
    return result;
  }

  /* ---------- Cool-down helpers (server 429 COOLDOWN responses) ---------- */

  function coolDownSec(res) {
    if (!res || res.status !== 429 || !res.data || res.data.code !== "COOLDOWN") return 0;
    let sec = Number(res.data.retryAfter);
    if (!Number.isFinite(sec) || sec <= 0) {
      try {
        const header = res.headers && typeof res.headers.get === "function" ? res.headers.get("Retry-After") : "";
        sec = Number(header);
      } catch { sec = NaN; }
    }
    if (!Number.isFinite(sec) || sec <= 0) sec = 2;
    return Math.min(60, Math.max(1, Math.ceil(sec)));
  }

  const cooldownTimers = new Map();
  function runCooldownCountdown(key, seconds, onTick) {
    const prev = cooldownTimers.get(key);
    if (prev) clearInterval(prev);
    let remaining = Math.min(60, Math.max(1, Math.ceil(Number(seconds) || 2)));
    try { onTick(remaining); } catch {}
    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        cooldownTimers.delete(key);
        try { onTick(0); } catch {}
        return;
      }
      try { onTick(remaining); } catch {}
    }, 1000);
    cooldownTimers.set(key, timer);
  }

  /* ---------- Fallback catalog ---------- */

  function minimalCatalog() {
    return {
      version: "offline",
      updated: localDay(),
      site: {
        name: "Nexus",
        badge: "Auto-Updated Daily • Free • All-in-One Media, Proxy & Multi-AI Hub",
        tagline: "One clean workspace for media, games, study tools, web proxies, and multi-AI help."
      },
      tiers: FALLBACK_TIERS,
      proxies: [],
      games: { items: [], trendingPool: [] },
      portals: { items: [] },
      movies: { featured: [] },
      social: { items: [] },
      cloud: { items: [] },
      soundboard: { categories: ["All"], sounds: [] },
      quiz: { trivia: [], flashcards: [] },
      youtube: { playerBase: "https://www.youtube-nocookie.com/embed/", referrerPolicy: "strict-origin-when-cross-origin", searchApis: { invidious: [], piped: [] }, mirrors: [] },
      tiktok: { playerBase: "https://www.tiktok.com/player/v1/", embedBase: "https://www.tiktok.com/embed/v2/", watchBase: "https://www.tiktok.com/video/", apiBase: "https://www.tikwm.com/api/?url=", mirrors: [] },
      ai: {
        models: [
          { id: "fast", name: "Fast General AI", kind: "text", icon: "zap", description: "Quick answers and summaries." },
          { id: "vision", name: "Vision & Screenshot Pro", kind: "vision", icon: "eye", description: "Reads screenshots and images." },
          { id: "reasoning", name: "Homework & Study Helper", kind: "text", icon: "graduation-cap", description: "Step-by-step study help." },
          { id: "coding", name: "Coding Assistant", kind: "text", icon: "code", description: "Writes and debugs code." },
          { id: "image", name: "Image Generator", kind: "image", icon: "image", description: "Creates an image from a prompt." }
        ]
      },
      music: { featured: [] },
      changelog: []
    };
  }

  function normalizeCatalog(data) {
    if (!data || typeof data !== "object" || !data.site || !data.tiers) return null;
    const base = minimalCatalog();
    const merged = {
      ...base, ...data,
      site: { ...base.site, ...(data.site || {}) },
      tiers: { ...FALLBACK_TIERS, ...(data.tiers || {}) },
      proxies: Array.isArray(data.proxies) ? data.proxies.filter(Boolean) : [],
      games: { items: Array.isArray(data.games?.items) ? data.games.items : [], trendingPool: Array.isArray(data.games?.trendingPool) ? data.games.trendingPool : [] },
      portals: { items: Array.isArray(data.portals?.items) ? data.portals.items : [] },
      movies: {
        featured: Array.isArray(data.movies?.featured) ? data.movies.featured : [],
        curated: Array.isArray(data.movies?.curated) ? data.movies.curated.filter(m => m && m.archiveId) : [],
        featuredOld: Array.isArray(data.movies?.featured_old) ? data.movies.featured_old : []
      },
      arcade: Array.isArray(data.arcade) ? data.arcade : [],
      social: { items: Array.isArray(data.social?.items) ? data.social.items : [] },
      cloud: { items: Array.isArray(data.cloud?.items) ? data.cloud.items : [] },
      soundboard: {
        categories: Array.isArray(data.soundboard?.categories) ? data.soundboard.categories : ["All"],
        sounds: Array.isArray(data.soundboard?.sounds) ? data.soundboard.sounds : []
      },
      quiz: {
        trivia: Array.isArray(data.quiz?.trivia) ? data.quiz.trivia : [],
        flashcards: Array.isArray(data.quiz?.flashcards) ? data.quiz.flashcards : []
      },
      youtube: { ...base.youtube, ...(data.youtube || {}), searchApis: { invidious: Array.isArray(data.youtube?.searchApis?.invidious) ? data.youtube.searchApis.invidious : [], piped: Array.isArray(data.youtube?.searchApis?.piped) ? data.youtube.searchApis.piped : [] }, mirrors: Array.isArray(data.youtube?.mirrors) ? data.youtube.mirrors : [] },
      tiktok: { ...base.tiktok, ...(data.tiktok || {}), apiBases: Array.isArray(data.tiktok?.apiBases) ? data.tiktok.apiBases.filter(b => typeof b === "string" && /^https:\/\//i.test(b)) : [], mirrors: Array.isArray(data.tiktok?.mirrors) ? data.tiktok.mirrors : [] },
      ai: { models: Array.isArray(data.ai?.models) && data.ai.models.length ? data.ai.models : base.ai.models },
      music: { featured: Array.isArray(data.music?.featured) ? data.music.featured : [] },
      changelog: Array.isArray(data.changelog) ? data.changelog : []
    };
    return merged;
  }

  function mergeHealthResults(results) {
    if (!Array.isArray(results)) return;
    let changed = false;
    for (const item of results) {
      if (!item || !item.id) continue;
      const current = state.health.results[item.id];
      if (!current || Number(item.checkedAt || 0) > Number(current.checkedAt || 0)) {
        state.health.results[item.id] = item;
        changed = true;
      }
    }
    if (changed) saveHealth();
  }

  function catalogVersionScore(version) {
    return String(version || "").split(/[^0-9]+/).filter(Boolean).slice(0, 4)
      .map(n => Math.min(999, Number(n) || 0))
      .reduce((acc, n) => acc * 1000 + n, 0);
  }
  async function loadCatalog(options = {}) {
    const preferLocal = Boolean(options.preferLocal);
    const errors = [];
    const tryFetch = async (url, source) => {
      const res = await fetchWithTimeout(url, { cache: "no-store", headers: { "Accept": "application/json" } }, 9000);
      if (!res.ok) throw new Error(`${source} returned ${res.status}`);
      const data = await res.json();
      const normalized = normalizeCatalog(data);
      if (!normalized) throw new Error(`${source} returned an invalid catalog`);
      try { localStorage.setItem(LS.catalogCache, JSON.stringify(data)); } catch {}
      return { data: normalized, raw: data, source };
    };
    const workerLoader = async () => {
      const result = await tryFetch(apiUrl("/api/daily-feed"), "worker");
      if (result.raw.health) {
        mergeHealthResults(result.raw.health.results);
        if (result.raw.health.checkedAt) state.health.lastCheckedAt = Math.max(state.health.lastCheckedAt, Number(result.raw.health.checkedAt) || 0);
      }
      return result;
    };
    const localLoader = async () => {
      try { return await tryFetch(`${apiUrl("/nx/catalog.json")}?v=${Date.now()}`, "worker-file"); }
      catch (err) { return tryFetch(`./catalog.json?v=${Date.now()}`, "local"); }
    };
    // Try both the Worker daily feed and this site's catalog.json, and keep the newer version.
    // (A Worker that has not been redeployed still serves an older bundled catalog.)
    const loaders = preferLocal ? [localLoader, workerLoader] : [workerLoader, localLoader];
    const settled = await Promise.allSettled(loaders.map(loader => loader()));
    let best = null;
    for (const item of settled) {
      if (item.status === "fulfilled" && item.value && item.value.data) {
        const score = catalogVersionScore(item.value.data.version);
        const bestScore = best ? catalogVersionScore(best.data.version) : -1;
        if (!best || score > bestScore || (score === bestScore && item.value.source === "local")) best = item.value;
      } else {
        errors.push(item.reason && item.reason.message || "catalog failed");
      }
    }
    if (best) {
      state.catalog = best.data;
      state.catalogSource = best.source;
      state.catalogLoadedAt = Date.now();
      rebuildActionIndex();
      logClient("ok", `Catalog loaded from ${best.source} (v${best.data.version || "?"})`);
      return true;
    }
    if (state.catalog && state.catalogSource === "cache") {
      logClient("warn", `Catalog refresh failed (${errors[0] || "unknown"}). Keeping the cached catalog.`);
      return false;
    }
    state.catalog = minimalCatalog();
    state.catalogSource = "fallback";
    state.catalogLoadedAt = Date.now();
    rebuildActionIndex();
    logClient("warn", `Catalog could not load (${errors[0] || "unknown"}). Using the minimal shell.`);
    return false;
  }

  /* ---------- Action registry, daily picks, recents, favorites ---------- */

  function addAction(action) {
    if (!action || !action.id) return;
    const normalized = {
      id: String(action.id),
      title: clamp(action.title || "Untitled", 140),
      subtitle: clamp(action.subtitle || "", 180),
      icon: action.icon || "grid",
      group: action.group || "Portal",
      kind: action.kind || "route",
      route: action.route || "",
      url: action.url || "",
      open: action.open || "proxy",
      keywords: String(action.keywords || "").toLowerCase(),
      soundId: action.soundId || "",
      aiModel: action.aiModel || "",
      songKey: action.songKey || "",
      movieId: action.movieId || ""
    };
    state.actionList.push(normalized);
    state.actionsById.set(normalized.id, normalized);
  }

  function addNavAction(route, subtitle, group = "Portal", iconName = "") {
    if (route === "devtools" && !isAdminUser()) return;
    addAction({
      id: `nav:${route}`, title: ROUTE_TITLES[route] || route, subtitle,
      icon: iconName || ROUTE_ICONS[route] || "grid", group, kind: "route", route,
      keywords: `${route} ${ROUTE_TITLES[route] || ""} ${subtitle}`
    });
  }

  function rebuildActionIndex() {
    state.actionList = [];
    state.actionsById = new Map();
    addNavAction("home", "Dashboard and quick launch", "Main", "home");
    addNavAction("recents", "Recently opened tools", "Main", "clock");
    addNavAction("favorites", "Starred quick links", "Main", "star");
    addNavAction("calls", "Call history and dialer", "Main", "mic");
    addNavAction("messages", "Message other Nexus users", "Main", "message-circle");
    addNavAction("friends", "Friends, requests, and online presence", "Main", "users");
    addNavAction("soundboard", "Real soundboard sounds", "Entertainment", "volume-2");
    addNavAction("whats-new", "Daily changelog and update status", "Main", "sparkles");
    addNavAction("games", "All games", "Entertainment", "gamepad");
    // Game portals and Cloud & Sandbox now live inside the one Games page.
    // Meme Soundboard removed (2.5.7)
    addNavAction("social", "Social apps and media launchers", "Apps & Tools", "share-2");
    addNavAction("youtube", "Search and embed YouTube without Error 153", "Apps & Tools", "play");
    addNavAction("tiktok", "TikTok embeds, proxy, and mirror modes", "Apps & Tools", "music");
    addNavAction("music", "Full-song music player, queue, playlists, and favorites", "Apps & Tools", "headphones");
    addNavAction("chromebook", "Simulate a Chromebook, Windows, Mac, iPad, Android, iPhone, Linux, Steam Deck, or Switch screen", "Apps & Tools", "laptop");
    addNavAction("notes", "Notes and homework planner that work offline", "Apps & Tools", "clipboard");
    addNavAction("quiz", "Solo trivia, flashcard trainer, focus timer, and study tools", "Apps & Tools", "book-open");
    addNavAction("proxies", "Proxy manager and sandbox browser", "Apps & Tools", "globe");
    addNavAction("ai", "Multi-AI assistant with screenshots", "Apps & Tools", "bot");
    addNavAction("devtools", "Admin users, codes, broadcast, and diagnostics", "Dev Tools", "terminal");
    const cat = state.catalog || minimalCatalog();

    (cat.games?.items || []).forEach(item => addAction({
      id: `game:${item.id}`, title: item.title, subtitle: item.subtitle, icon: item.icon || "gamepad",
      group: "Arcade Games", kind: item.route ? "route" : "url", route: item.route || "", url: item.url || "",
      open: item.open || "proxy", keywords: `${item.keywords || ""} game arcade`
    }));
    (cat.games?.trendingPool || []).forEach(item => addAction({
      id: `trending-game:${item.id}`, title: item.title, subtitle: item.subtitle, icon: item.icon || "trending-up",
      group: "Daily Featured Games", kind: item.route ? "route" : "url", route: item.route || "", url: item.url || "",
      open: item.open || "proxy", keywords: `${item.keywords || ""} daily featured trending game`
    }));
    (cat.portals?.items || []).forEach(item => addAction({
      id: `portal:${item.id}`, title: item.title, subtitle: item.subtitle, icon: item.icon || "layout-grid",
      group: "Game Portals & Classroom", kind: item.route ? "route" : "url", route: item.route || "", url: item.url || "",
      open: item.open || "proxy", keywords: `${item.keywords || ""} game portal classroom`
    }));
    (cat.movies?.featured || []).forEach(item => addAction({
      id: `movie:${item.id}`, title: item.title, subtitle: `${item.year ? `${item.year} • ` : ""}Full film`, icon: "film",
      group: "Movies", kind: "movie", movieId: item.id,
      keywords: `${item.title || ""} ${item.year || ""} ${item.description || ""} movie film full movie xies movies`
    }));
    (cat.social?.items || []).forEach(item => addAction({
      id: `social:${item.id}`, title: item.title, subtitle: item.subtitle, icon: item.icon || "share-2",
      group: "Cloud & Social Apps", kind: item.route ? "route" : "url", route: item.route || "", url: item.url || "",
      open: item.open || "proxy", keywords: `${item.keywords || ""} social app`
    }));
    (cat.cloud?.items || []).forEach(item => addAction({
      id: `cloud:${item.id}`, title: item.title, subtitle: item.subtitle, icon: item.icon || "cloud",
      group: "Cloud & Sandbox", kind: item.route ? "route" : "url", route: item.route || "", url: item.url || "",
      open: item.open || "proxy", keywords: `${item.keywords || ""} cloud gaming sandbox`
    }));
    (cat.soundboard?.sounds || []).forEach(item => addAction({
      id: `sound:${item.id}`, title: item.name, subtitle: `${item.category || "Sound"} • tap to play`, icon: item.icon || "volume-2",
      group: "Meme Soundboard", kind: "sound", soundId: item.id, keywords: `${item.id} ${item.name} ${item.category || ""} meme soundboard sound ${item.description || ""}`
    }));
    (cat.ai?.models || []).forEach(item => addAction({
      id: `ai:${item.id}`, title: item.name, subtitle: item.description || item.short || "Multi-AI model", icon: item.icon || "sparkles",
      group: "Multi-AI Hub", kind: "ai", aiModel: item.id, keywords: `${item.id} ai assistant model ${item.name} ${item.description || ""}`
    }));
    (cat.music?.featured || []).forEach(item => {
      const song = normalizeMusicSong(item);
      if (!song) return;
      addAction({
        id: `music:${musicKey(song)}`, title: `${song.title} — ${song.artist || musicSourceLabel(song.source)}`,
        subtitle: `Featured full song • ${musicSourceLabel(song.source)}`, icon: "headphones", group: "Music",
        kind: "music", songKey: musicKey(song),
        keywords: `${song.title} ${song.artist || ""} ${song.album || ""} music song full song featured ${musicSourceLabel(song.source)}`
      });
    });
    state.actionList.sort((a, b) => {
      const order = ["Main", "Entertainment", "Arcade Games", "Daily Featured Games", "Game Portals & Classroom", "Movies", "Cloud & Social Apps", "Cloud & Sandbox", "Meme Soundboard", "Apps & Tools", "Music", "Multi-AI Hub", "Dev Tools"];
      const diff = order.indexOf(a.group) - order.indexOf(b.group);
      return diff || a.title.localeCompare(b.title);
    });
  }

  function dailyPick(pool) {
    if (!Array.isArray(pool) || !pool.length) return null;
    return pool[((dayNumber() % pool.length) + pool.length) % pool.length];
  }
  function dailyFeaturedGame() { return dailyPick(state.catalog?.games?.trendingPool || []); }

  function searchActions(query, limit = 30) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return state.actionList.slice(0, limit);
    const tokens = q.split(/\s+/).filter(Boolean);
    const scored = [];
    for (const action of state.actionList) {
      const title = action.title.toLowerCase();
      const haystack = `${title} ${action.subtitle.toLowerCase()} ${action.group.toLowerCase()} ${action.keywords}`;
      let score = 0;
      if (title === q) score += 100;
      else if (title.startsWith(q)) score += 60;
      else if (title.includes(q)) score += 40;
      if (action.keywords.includes(q)) score += 22;
      let matchedAll = true;
      for (const token of tokens) {
        if (haystack.includes(token)) score += 8;
        else matchedAll = false;
      }
      if (!matchedAll && score === 0) continue;
      if (score > 0 || haystack.includes(q)) scored.push({ action, score });
    }
    scored.sort((a, b) => b.score - a.score || a.action.title.localeCompare(b.action.title));
    return scored.slice(0, limit).map(x => x.action);
  }

  function searchScoreMatchIds(ids) { return ids; }

  function pushRecent(entry) {
    if (!entry || !entry.id || !entry.title) return;
    const clean = {
      id: String(entry.id), actionId: entry.actionId ? String(entry.actionId) : "",
      kind: entry.kind || "", videoId: entry.videoId || "", url: entry.url || "",
      title: clamp(entry.title, 140), subtitle: clamp(entry.subtitle || "", 160),
      icon: entry.icon || "clock", at: Date.now()
    };
    state.recents = [clean, ...state.recents.filter(r => r.id !== clean.id)].slice(0, 50);
    saveRecents();
  }
  function addRecentAction(action) {
    if (!action || action.kind === "route" && action.group === "Main") return;
    pushRecent({ id: `action:${action.id}`, actionId: action.id, title: action.title, subtitle: action.subtitle, icon: action.icon });
  }
  function addBrowserRecent(url, nodeName) {
    pushRecent({ id: `browser:${url}`, kind: "browser", url, title: hostLabel(url), subtitle: `Proxied page${nodeName ? ` via ${nodeName}` : ""}`, icon: "globe" });
  }
  function addYouTubeRecent(info) {
    if (!info || !info.id) return;
    pushRecent({ id: `youtube:${info.id}`, kind: "youtube", videoId: info.id, url: info.url || `https://www.youtube.com/watch?v=${info.id}`, title: info.title || "YouTube video", subtitle: info.author || "YouTube", icon: "play" });
  }
  function addTikTokRecent(info) {
    if (!info || !info.id) return;
    pushRecent({ id: `tiktok:${info.id}`, kind: "tiktok", url: info.watchUrl || info.url || "", title: info.title || "TikTok video", subtitle: info.author || "TikTok", icon: "music" });
  }

  function isFavorite(id) { return state.favorites.has(id); }
  function toggleFavorite(id) {
    if (!state.actionsById.has(id)) return;
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      toast("Removed from favorites", "info", 1800);
    } else {
      state.favorites.add(id);
      toast("Added to favorites", "success", 1800);
    }
    saveFavorites();
    $$("[data-fav-id]").forEach(btn => {
      if (btn.dataset.favId !== id) return;
      const on = state.favorites.has(id);
      btn.classList.toggle("is-fav", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.setAttribute("aria-label", on ? "Remove from favorites" : "Add to favorites");
      btn.innerHTML = icon("star", "icon");
      const row = btn.closest(".quick-row");
      if (row) row.classList.toggle("is-fav", on);
    });
    if (currentRoute() === "favorites") renderRoute({ preserveScroll: true });
    if (state.palette.open) renderPaletteResults();
  }

  /* ---------- Tier limits, launch counters, upgrade modal ---------- */

  function getUsageToday() {
    ensureTodayUsage();
    return state.usage;
  }

  function openUpgradeModal(title, message) {
    openModal(modalShell({
      title, subtitle: "Tier limits", iconName: "crown", size: "",
      body: `<div class="notice is-warn">${icon("alert-triangle")}<div>${esc(message)}</div></div>
        <p class="field-help mt-3">Your email: <span class="inline-code">${esc(getUserEmail() || "not signed in")}</span>. B-Tier stays active until an admin stops (blacklists) it, and C-Tier is only for today. Ask a Dev email for a code.</p>`,
      footer: `<button type="button" class="btn" data-copy="${attr(getUserEmail())}">${icon("copy")} Copy my email</button><button type="button" class="btn btn-primary" data-modal-close>Got it</button>`
    }), { type: "upgrade" });
  }

  function consumeLaunch(kind = "launch") {
    ensureTodayUsage();
    const def = tierDefinition(getUserTier());
    const usage = state.usage;
    const totalLimit = def.launchDaily;
    if (totalLimit != null && usage.launches >= totalLimit) {
      openUpgradeModal("Daily launch limit reached", `${def.label || "Preview"} plans include ${totalLimit} external launches per day. You have used all ${totalLimit} today. The counter resets at local midnight.`);
      return false;
    }
    if (kind === "proxy") {
      const proxyLimit = def.proxyDaily;
      if (proxyLimit != null && usage.proxyOpens >= proxyLimit) {
        openUpgradeModal("Daily proxy limit reached", `${def.label || "Preview"} plans include ${proxyLimit} proxied pages per day. The proxy page counter resets at 00:00 UTC.`);
        return false;
      }
    }
    if (totalLimit != null) usage.launches += 1;
    if (kind === "proxy") usage.proxyOpens += 1;
    saveUsage();
    return true;
  }

  function consumeProxyOpen() {
    ensureTodayUsage();
    const def = tierDefinition(getUserTier());
    const limit = def.proxyDaily;
    if (limit != null && state.usage.proxyOpens >= limit) {
      openUpgradeModal("Daily proxy limit reached", `${def.label || "Preview"} plans include ${limit} proxied pages per day. The proxy page counter resets at 00:00 UTC.`);
      return false;
    }
    if (limit != null) {
      state.usage.proxyOpens += 1;
      saveUsage();
    }
    return true;
  }

  /* ---------- Proxy nodes, health, and URL building ---------- */

  function isTikTokTarget(target) { try { return new URL(target).hostname.toLowerCase().endsWith("tiktok.com"); } catch { return false; } }

  function getProxyNodes() {
    const fromCatalog = Array.isArray(state.catalog?.proxies) ? state.catalog.proxies : [];
    const custom = state.customProxies.map(p => ({ ...p, custom: true, subtitle: p.subtitle || "Custom proxy URL", type: "custom" }));
    const seen = new Set();
    return [...fromCatalog, ...custom].filter(node => {
      if (!node || !node.id || seen.has(node.id)) return false;
      seen.add(node.id);
      return true;
    });
  }
  function getNodeHealth(id) { return state.health.results[`proxy:${id}`] || null; }
  function nodeStatus(id) {
    const h = getNodeHealth(id);
    if (!h) return "unknown";
    return h.ok ? "alive" : "dead";
  }
  function proxyStatusInfo() {
    const results = [];
    for (const [id, result] of Object.entries(state.health.results || {})) {
      if (result && id.startsWith("proxy:")) results.push(result);
    }
    if (!results.length) {
      return { status: "checking", label: "Checking…", tone: "is-idle", detail: state.health.checking ? "Checking proxy health…" : "No proxy health data yet" };
    }
    const up = results.filter(r => r && r.ok).length;
    if (up > 0) {
      return { status: "online", label: "Proxy online", tone: "", detail: `${up} of ${results.length} proxy node${results.length === 1 ? "" : "s"} responding` };
    }
    return { status: "issue", label: "Proxy issue", tone: "is-down", detail: "No proxy node is responding" };
  }
  function nodeRank(node) {
    const status = nodeStatus(node.id);
    return status === "alive" ? 0 : (status === "unknown" ? 1 : 2);
  }
  function sortProxyNodes(nodes = getProxyNodes()) {
    return [...nodes].sort((a, b) => {
      const diff = nodeRank(a) - nodeRank(b);
      if (diff) return diff;
      const la = getNodeHealth(a.id)?.latencyMs;
      const lb = getNodeHealth(b.id)?.latencyMs;
      const va = Number.isFinite(Number(la)) ? Number(la) : Number.MAX_SAFE_INTEGER;
      const vb = Number.isFinite(Number(lb)) ? Number(lb) : Number.MAX_SAFE_INTEGER;
      return va - vb || String(a.name).localeCompare(String(b.name));
    });
  }
  function getActiveProxyNode() {
    const nodes = getProxyNodes();
    return nodes.find(n => n.id === state.activeProxyId) || nodes[0] || null;
  }
  function autoPickProxyIfNeeded() {
    const nodes = getProxyNodes();
    if (!nodes.length) return false;
    const active = nodes.find(n => n.id === state.activeProxyId);
    if (active && nodeStatus(active.id) !== "dead") return false;
    const replacement = sortProxyNodes(nodes).find(n => nodeStatus(n.id) !== "dead");
    if (!replacement) return false;
    state.activeProxyId = replacement.id;
    saveActiveProxy();
    return true;
  }
  function nodeLatencyLabel(node) {
    const h = getNodeHealth(node.id);
    if (state.health.checking && !h) return { text: "Checking…", cls: "is-checking" };
    if (!h) return { text: "Ping", cls: "is-checking" };
    if (!h.ok) return { text: "Offline", cls: "is-down" };
    const ms = Math.round(Number(h.latencyMs) || 0);
    return { text: `${ms} ms`, cls: ms > 1500 ? "is-slow" : "" };
  }
  function proxyLatencyBadge(node) {
    const info = nodeLatencyLabel(node);
    return `<span class="proxy-latency ${info.cls}">${esc(info.text)}</span>`;
  }

  function customProxyTestUrl(node) {
    const target = "https://example.com/";
    const base = String(node.base || "");
    if (!base) return "";
    if (base.includes("{url}")) return base.replaceAll("{url}", encodeURIComponent(target));
    if (base.includes("{raw}")) return base.replaceAll("{raw}", target);
    if (/[?&]url=$/i.test(base)) return `${base}${encodeURIComponent(target)}`;
    const separator = base.includes("?") ? (/[?&]$/.test(base) ? "" : "&") : "?";
    return `${base}${separator}url=${encodeURIComponent(target)}`;
  }

  function buildProxyUrlFor(target, node, options = {}) {
    if (!node) return "";
    const cleanTarget = normalizeUrl(target);
    if (!cleanTarget) return "";
    if (node.builtin) {
      if (!state.proxyToken) return "";
      const wantedUa = options && (options.ua === "desktop" || options.ua === "mobile") ? options.ua : "";
      const ua = wantedUa || (isTikTokTarget(cleanTarget) ? "mobile" : "desktop");
      return `${apiUrl("/api/proxy")}?url=${encodeURIComponent(cleanTarget)}&pt=${encodeURIComponent(state.proxyToken)}&ua=${ua}`;
    }
    const base = String(node.base || "").trim();
    if (!base) return "";
    if (base.includes("{url}")) return base.replaceAll("{url}", encodeURIComponent(cleanTarget));
    if (base.includes("{raw}")) return base.replaceAll("{raw}", cleanTarget);
    if (/[?&]url=$/i.test(base)) return `${base}${encodeURIComponent(cleanTarget)}`;
    const separator = base.includes("?") ? (/[?&]$/.test(base) ? "" : "&") : "?";
    return `${base}${separator}url=${encodeURIComponent(cleanTarget)}`;
  }

  function getProxyUrl(target, options = {}) {
    const nodes = sortProxyNodes(getProxyNodes());
    const preferred = options.nodeId ? nodes.find(n => n.id === options.nodeId) : null;
    const active = preferred || nodes.find(n => n.id === state.activeProxyId) || nodes[0] || null;
    let built = active ? buildProxyUrlFor(target, active, options) : "";
    let usedNode = built ? active : null;
    if (!built) {
      for (const fallbackNode of nodes) {
        if (active && fallbackNode.id === active.id) continue;
        if (!options.includeDead && nodeStatus(fallbackNode.id) === "dead") continue;
        built = buildProxyUrlFor(target, fallbackNode, options);
        if (built) { usedNode = fallbackNode; break; }
      }
    }
    if (!built) return { url: normalizeUrl(target), node: null, direct: true };
    return { url: built, node: usedNode, direct: false };
  }

  async function probeProxyNode(node) {
    const started = performance.now();
    let url = "";
    if (node.builtin) url = apiUrl("/api/health");
    else if (node.healthUrl) url = node.healthUrl;
    else url = customProxyTestUrl(node);
    if (!url) return { ok: false, status: 0, latencyMs: 0, checkedAt: Date.now(), source: "client", error: "no_url" };
    try {
      const res = await fetchWithTimeout(url, { cache: "no-store", headers: { "Accept": "*/*" } }, 4000);
      const latencyMs = Math.round(performance.now() - started);
      let ok = res.ok;
      if (node.builtin && res.ok) {
        try {
          const data = await res.clone().json();
          ok = Boolean(data && data.ok);
        } catch { ok = false; }
      }
      try { if (res.body) await res.body.cancel(); } catch {}
      return { ok, status: res.status, latencyMs, checkedAt: Date.now(), source: "client" };
    } catch {
      return { ok: false, status: 0, latencyMs: Math.round(performance.now() - started), checkedAt: Date.now(), source: "client", error: "network" };
    }
  }

  let healthRefreshPromise = null;
  async function refreshHealth(options = {}) {
    if (healthRefreshPromise) return healthRefreshPromise;
    const force = Boolean(options.force);
    state.health.checking = true;
    updateTopbarStatus();
    const rerender = options.silent !== true && ["home", "proxies", "whats-new"].includes(currentRoute());
    if (rerender) renderRoute({ preserveScroll: true });
    healthRefreshPromise = (async () => {
      try {
        const nodes = getProxyNodes();
        await Promise.all(nodes.map(async node => {
          const result = await probeProxyNode(node);
          state.health.results[`proxy:${node.id}`] = result;
        }));
        if (state.token && state.user && !state.user.localPreview) {
          const res = await apiFetch(`/api/healthcheck${force && isAdminUser() ? "?force=1" : ""}`, { timeoutMs: 32000, quiet: true });
          if (res.ok && res.data && res.data.health) {
            mergeHealthResults(res.data.health.results || []);
          }
        }
        state.health.checking = false;
        state.health.date = localDay();
        state.health.lastCheckedAt = Date.now();
        const active = getActiveProxyNode();
        const activeHealth = active ? getNodeHealth(active.id) : null;
        if (activeHealth) {
          state.health.history.push({ at: Date.now(), nodeId: active.id, latencyMs: Number(activeHealth.latencyMs) || 0, ok: Boolean(activeHealth.ok) });
          if (state.health.history.length > 40) state.health.history = state.health.history.slice(-40);
        }
        const switched = autoPickProxyIfNeeded();
        saveHealth();
        if (switched) {
          const replacement = getActiveProxyNode();
          if (replacement) toast(`Active proxy switched to ${replacement.name}`, "info", 2800);
        }
        if (["home", "proxies", "whats-new"].includes(currentRoute())) renderRoute({ preserveScroll: true });
        if (currentRoute() === "devtools" && state.devtools.data) refreshDevToolsDynamic();
      } catch (err) {
        state.health.checking = false;
        updateTopbarStatus();
        logClient("warn", `Health refresh failed: ${err && err.message || err}`);
        if (["home", "proxies", "whats-new"].includes(currentRoute())) renderRoute({ preserveScroll: true });
      } finally {
        healthRefreshPromise = null;
      }
    })();
    return healthRefreshPromise;
  }

  function maybeDailyHealthCheck() {
    const stale = !state.health.lastCheckedAt || (Date.now() - state.health.lastCheckedAt > 12 * 60 * 60 * 1000);
    autoPickProxyIfNeeded();
    if (state.settings.autoHealth && (state.health.date !== localDay() || stale)) {
      setTimeout(() => refreshHealth({ silent: true }), 120);
    }
  }

  function setActiveProxy(id, options = {}) {
    const node = getProxyNodes().find(n => n.id === id);
    if (!node) return;
    const changed = state.activeProxyId !== id;
    state.activeProxyId = id;
    saveActiveProxy();
    if (options.closeModal !== false && state.modal && state.modal.type === "proxyPicker") closeModal();
    if (changed) {
      logClient("info", `Active proxy set to ${node.name}`);
      if (!options.silent) toast(`Switched proxy node to ${node.name}`, "success", 2200);
    }
    if (currentRoute() === "proxies" && state.browser.currentUrl) {
      reloadBrowserWithActiveProxy();
    }
    if (["home", "proxies"].includes(currentRoute())) renderRoute({ preserveScroll: true });
  }


  /* ---------- Session, gate, and Worker connectivity ---------- */

  function clearStoredSession() {
    try { localStorage.removeItem(LS.session); } catch {}
    try { sessionStorage.removeItem(LS.session); } catch {}
  }

  function mergeUser(user) {
    if (!user || !user.email) return null;
    const tier = ["admin", "B", "C", "F", "guest"].includes(user.tier) ? user.tier : "F";
    const def = tierDefinition(tier);
    return {
      ...user,
      tier,
      tierLabel: user.tierLabel || def.label || tier,
      isAdmin: tier === "admin",
      limits: {
        aiDaily: def.aiDaily == null ? null : def.aiDaily,
        proxyDaily: def.proxyDaily == null ? null : def.proxyDaily,
        launchDaily: def.launchDaily == null ? null : def.launchDaily,
        devtools: Boolean(def.devtools)
      }
    };
  }

  function applySession(data, options = {}) {
    if (data.token) state.token = data.token;
    if (data.proxyToken) state.proxyToken = data.proxyToken;
    if (data.user) state.user = mergeUser(data.user);
    if (data.token && options.persist !== false) {
      try { localStorage.setItem(LS.session, state.token); } catch {}
    }
  }

  function stopDevToolsPolling() {
    if (state.devtoolsTimer) { clearInterval(state.devtoolsTimer); state.devtoolsTimer = null; }
  }

  /* ---------- Guest Mode preview (Dev Tools → park Dev, browse as a Guest) ---------- */

  function guestPreviewActive() {
    return Boolean(state.guestPreview && state.user && state.user.tier === "guest" && !state.user.localPreview);
  }
  function saveGuestPreview() { lsSet(LS.guestPreview, state.guestPreview); }
  function clearGuestPreview() {
    state.guestPreview = null;
    lsRemove(LS.guestPreview);
    renderGuestPreviewBar();
  }
  function renderGuestPreviewBar() {
    const host = dom.guestPreviewSlot;
    if (!host) return;
    if (!guestPreviewActive()) { host.innerHTML = ""; return; }
    host.innerHTML = `<div class="guest-preview-bar" role="status">
        ${icon("eye")}
        <div class="guest-preview-text"><strong>Guest Mode</strong><span>Previewing as ${esc(state.guestPreview.email)} — they can now sign in with just this email, no code. Your Dev session is parked.</span></div>
        <button type="button" class="btn btn-sm" data-guest-preview-action="exit">${icon("rotate-ccw")} Return to Dev</button>
      </div>`;
  }

  function handleSessionLost(message) {
    if (!state.token && !state.user) return;
    if (musicAudio) { try { musicAudio.pause(); } catch {} }
    state.player.playing = false;
    state.player.loading = false;
    if (guestPreviewActive()) {
      exitDevGuestMode({ message: message || "The Guest session ended." });
      return;
    }
    state.guestPreview = null;
    lsRemove(LS.guestPreview);
    stopHeartbeat();
    stopDevToolsPolling();
    stopAllSounds(true);
    resetGameDataSync();
    closeCloudGameOverlay(true);
    closeMoviePlayOverlay(true);
    closeAIDrawer();
    closePalette();
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    clearStoredSession();
    state.token = "";
    state.proxyToken = "";
    state.user = null;
    state.ai.messages = [];
    state.ai.busy = false;
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    state.ai.draft = "";
    state.ai.lastRequest = null;
    state.devtools.data = null;
    state.devtools.lastCodes = [];
    state.broadcast = null;
    state.screen.stop?.();
    stopScreenShare(false);
    try { sessionStorage.removeItem("nexus.guestUnlockSeen"); } catch {}
    state.browser.currentUrl = "";
    state.browser.proxyUrl = "";
    state.browser.stack = [];
    state.browser.index = -1;
    logClient("warn", `Session ended: ${message}`);
    showGate(message || "Please sign in again.");
  }

  function updateGateConnection() {
    if (!dom.gateHint || !dom.gatePreviewBtn) return;
    if (state.guestCooldownUntil && state.guestCooldownUntil > Date.now()) return;
    const health = state.workerHealth;
    if (health.ok) {
      dom.gatePreviewBtn.hidden = true;
      const setup = Boolean(health.data && health.data.setupMode);
      if (setup) {
        dom.gateHint.hidden = false;
        dom.gateHint.innerHTML = `<strong>First-time setup detected.</strong> Add your Dev emails to <code>ADMIN_EMAILS</code> in <code>wrangler.toml</code>. Dev emails skip the access code and are the only accounts with Admin / Dev Tools.`;
      } else {
        dom.gateHint.hidden = true;
        dom.gateHint.textContent = "";
      }
    } else {
      dom.gateHint.hidden = false;
      const where = state.apiBase || window.location.origin;
      dom.gateHint.innerHTML = `<strong>Worker not reachable.</strong> Could not reach <code>${esc(where)}</code>. Your school network may block <code>workers.dev</code>. Add your Worker URL with <strong>Connection settings</strong>, or use the local F-Tier preview — Instant Play games and Quiz work without the API.`;
      dom.gatePreviewBtn.hidden = false;
    }
  }

  async function checkWorkerHealth() {
    const started = performance.now();
    try {
      const res = await fetchWithTimeout(apiUrl("/api/health"), { cache: "no-store", headers: { "Accept": "application/json" } }, 6500);
      const ms = Math.round(performance.now() - started);
      const raw = await res.text();
      const data = safeJson(raw, null);
      const ok = Boolean(res.ok && data && data.ok);
      state.workerHealth = { ok, latencyMs: ms, data: ok ? data : null, checkedAt: Date.now() };
      state.health.workerOnline = ok;
      state.health.workerLatency = ms;
      state.health.results["proxy:primary"] = { ok, status: res.status, latencyMs: ms, checkedAt: Date.now(), source: "worker-health" };
      if (ok) logClient("ok", `Worker health OK (${ms} ms)`);
      else logClient("warn", `Worker health failed (HTTP ${res.status})`);
    } catch {
      state.workerHealth = { ok: false, latencyMs: null, data: null, checkedAt: Date.now() };
      state.health.workerOnline = false;
      state.health.workerLatency = null;
      state.health.results["proxy:primary"] = { ok: false, status: 0, latencyMs: 0, checkedAt: Date.now(), source: "worker-health" };
      logClient("warn", "Worker health check failed to connect");
    }
    saveHealth();
    updateGateConnection();
    return state.workerHealth;
  }

  function showGate(message = "") {
    if (dom.app) dom.app.hidden = true;
    const guestBar = document.getElementById("guestBarSlot");
    if (guestBar) { guestBar.hidden = true; guestBar.innerHTML = ""; }
    if (dom.gate) dom.gate.hidden = false;
    document.body.classList.remove("no-scroll");
    if (dom.loginError) {
      if (message) { dom.loginError.textContent = message; dom.loginError.hidden = false; }
      else { dom.loginError.textContent = ""; dom.loginError.hidden = true; }
    }
    if (dom.loginSubmit) { dom.loginSubmit.classList.remove("is-loading"); dom.loginSubmit.disabled = false; }
    resetGateCheck();
    resetGateCodeField();
    scheduleGateCheck();
    updateGateConnection();
    renderMiniPlayer();
    renderFocusMini();
  }

  function hideGate() {
    if (dom.gate) dom.gate.hidden = true;
    if (dom.app) dom.app.hidden = false;
  }

  function showLoginError(message) {
    if (!dom.loginError) return;
    dom.loginError.textContent = message || "Sign-in failed.";
    dom.loginError.hidden = false;
  }

  function canonicalEmailKey(value) {
    const e = String(value || "").trim().toLowerCase();
    const at = e.indexOf("@");
    if (at < 1) return e;
    let local = e.slice(0, at);
    let domain = e.slice(at + 1);
    if (domain === "googlemail.com") domain = "gmail.com";
    if (domain === "gmail.com") local = local.split("+")[0].replace(/\./g, "");
    return `${local}@${domain}`;
  }
  function isKnownDevEmail(value) {
    const key = canonicalEmailKey(value);
    if (!key || key.indexOf("@") < 1) return false;
    return DEV_EMAILS.some(email => canonicalEmailKey(email) === key);
  }
  function resetGateCheck() {
    state.gateCheck = null;
    state.gateCheckPending = false;
    state.gateCheckSeq += 1;
    if (state.gateCheckTimer) { clearTimeout(state.gateCheckTimer); state.gateCheckTimer = null; }
  }

  function scheduleGateCheck() {
    if (!dom.loginEmail) return;
    const email = dom.loginEmail.value.trim();
    if (state.gateCheckTimer) { clearTimeout(state.gateCheckTimer); state.gateCheckTimer = null; }
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!valid || isKnownDevEmail(email)) {
      state.gateCheck = null;
      state.gateCheckPending = false;
      state.gateCheckSeq += 1;
      syncGateDevHint();
      return;
    }
    const seq = ++state.gateCheckSeq;
    state.gateCheckPending = true;
    state.gateCheck = null;
    syncGateDevHint();
    state.gateCheckTimer = setTimeout(async () => {
      state.gateCheckTimer = null;
      if (seq !== state.gateCheckSeq) return;
      const res = await apiFetch("/api/auth/guest-check", {
        method: "POST", body: { email }, noAuth: true, noKeys: true, skipAuthHandling: true, quiet: true, timeoutMs: 8000
      });
      if (seq !== state.gateCheckSeq) return;
      state.gateCheckPending = false;
      state.gateCheck = res.ok && res.data && res.data.ok
        ? { email: email.toLowerCase(), dev: Boolean(res.data.dev), guest: Boolean(res.data.guest), override: res.data.override || "", blocked: res.data.blocked || "" }
        : null;
      syncGateDevHint();
    }, 350);
  }

  function syncGateDevHint() {
    const hint = dom.loginDevHint || $("#loginDevHint");
    if (!hint) return;
    const email = dom.loginEmail ? dom.loginEmail.value.trim() : "";
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const check = valid && state.gateCheck && state.gateCheck.email === email.toLowerCase() ? state.gateCheck : null;
    const dev = isKnownDevEmail(email) || Boolean(check && check.dev);
    const guest = !dev && Boolean(check && check.guest);
    const override = !dev && !guest && check ? check.override || "" : "";
    const blocked = !dev && !guest && !override && check ? check.blocked || "" : "";
    const code = dom.loginCode ? dom.loginCode.value.trim() : "";
    let message = "";
    let tone = "";
    let label = "Continue";
    if (dev) {
      tone = "is-guest";
      label = "Continue to Nexus";
      message = "Dev email detected — no access code needed. Press Continue to Nexus.";
    } else if (guest) {
      tone = "is-guest";
      label = "Continue as Guest";
      message = "Added in Guest Mode — no access code needed. Press Continue as Guest.";
    } else if (override) {
      tone = "is-guest";
      message = `${tierDefinition(override).label || override} override — no access code needed. Press Continue.`;
    } else if (valid && check) {
      if (blocked === "blacklisted") { tone = "is-warn"; message = "This email is blacklisted — ask a Dev to restore it."; }
      else if (blocked === "whitelist") { tone = "is-warn"; message = "Whitelist-only mode is on — this email needs to be whitelisted first."; }
      else if (!code) { tone = "is-warn"; message = "This email needs a B, C, or F code — or ask a Dev to add it in Guest Mode."; }
    }
    if (code && !dev) message = "";
    hint.hidden = !message;
    hint.classList.toggle("is-guest", tone === "is-guest");
    hint.classList.toggle("is-warn", tone === "is-warn");
    hint.textContent = message;
    if (dom.loginForm) dom.loginForm.classList.toggle("is-dev-email", dev);
    const labelEl = dom.loginSubmit ? dom.loginSubmit.querySelector(".btn-label") : null;
    if (labelEl) labelEl.textContent = label;
  }

  function resetGateCodeField() {
    if (dom.loginCode) { dom.loginCode.value = ""; dom.loginCode.type = "password"; }
    if (dom.toggleCodeVisibility) dom.toggleCodeVisibility.textContent = "Show";
    syncGateDevHint();
  }

  async function handleLoginSubmit(event) {
    if (event) event.preventDefault();
    if (!dom.loginForm || dom.loginSubmit.classList.contains("is-loading")) return;
    const email = dom.loginEmail.value.trim();
    const code = dom.loginCode.value.trim();
    if (!email) { showLoginError("Enter your email address."); return; }
    dom.loginError.hidden = true;
    dom.loginSubmit.classList.add("is-loading");
    dom.loginSubmit.disabled = true;
    let res;
    try {
      res = await apiFetch("/api/auth/login", {
        method: "POST", body: { email, code }, skipAuthHandling: true, noAuth: true, noKeys: true, timeoutMs: 18000, quiet: true
      });
    } finally {
      dom.loginSubmit.classList.remove("is-loading");
      dom.loginSubmit.disabled = false;
    }
    if (!res || !res.ok || !res.data || !res.data.ok) {
      const cooldownWait = coolDownSec(res);
      const message = cooldownWait
        ? ((res && res.data && res.data.error) || `Slow down a moment. Try again in ${cooldownWait}s.`)
        : (res && res.data && res.data.error ? res.data.error : (res && res.networkError ? "Could not reach the Worker. Check Connection settings or use local preview." : "Sign-in failed."));
      showLoginError(message);
      if (res && res.data && res.data.code === "CODE_REQUIRED" && dom.loginCode) setTimeout(() => { try { dom.loginCode.focus(); } catch {} }, 30);
      logClient("warn", `Sign-in failed: ${message}`);
      return;
    }
    try { localStorage.setItem(LS.session, res.data.token); } catch {}
    applySession(res.data);
    dom.loginCode.value = "";
    logClient("ok", `Signed in as ${state.user.email}`);
    const loaded = await loadCatalog();
    await enterApp({ catalogLoaded: loaded });
  }

  async function enterLocalPreview() {
    hideGatePreviewLoading(true);
    const loaded = await loadCatalog({ preferLocal: true });
    state.token = "";
    state.proxyToken = "";
    state.user = mergeUser({
      email: "demo@local.preview", tier: "F", tierLabel: "F-Tier Preview", isAdmin: false, localPreview: true,
      limits: { aiDaily: null, proxyDaily: null, launchDaily: null, devtools: false }
    });
    const nodes = getProxyNodes();
    if (state.activeProxyId === "primary" || !nodes.some(n => n.id === state.activeProxyId)) {
      const backup = nodes.find(n => n.id === "backup");
      if (backup) state.activeProxyId = backup.id;
    }
    rebuildActionIndex();
    hideGatePreviewLoading(false);
    await enterApp({ catalogLoaded: loaded });
    toast("Local preview: F-Tier demo, no Worker, unlimited launches and proxy pages. Connect a Worker for AI and full sign-in.", "info", 5600);
  }

  function hideGatePreviewLoading(loading) {
    if (!dom.gatePreviewBtn) return;
    dom.gatePreviewBtn.disabled = loading;
    dom.gatePreviewBtn.textContent = loading ? "Opening preview…" : "Open local preview";
  }

  async function bootAuth() {
    const health = await checkWorkerHealth();
    if (health.ok && state.token) {
      const res = await apiFetch("/api/auth/me", { skipAuthHandling: true, timeoutMs: 12000, quiet: true });
      if (res.ok && res.data && res.data.ok) {
        applySession(res.data);
        logClient("ok", `Session restored for ${state.user.email}`);
        const loaded = await loadCatalog();
        await enterApp({ catalogLoaded: loaded });
        return;
      }
      if (!res.networkError) {
        clearStoredSession();
        state.token = "";
        state.proxyToken = "";
        state.user = null;
        showGate(res.data && res.data.code === "BLACKLISTED" ? "Your access was revoked by an admin." : "Your session expired. Please sign in again.");
        return;
      }
      showGate("Could not verify your saved session. Check your connection and try again.");
      return;
    }
    showGate("");
  }

  /* ---------- Heartbeat, tier changes, and broadcasts ---------- */

  function receiveBroadcast(broadcast) {
    if (!broadcast || !broadcast.message) {
      state.broadcast = null;
      renderBroadcast();
      return;
    }
    if (broadcast.expiresAt && broadcast.expiresAt <= Date.now()) {
      state.broadcast = null;
      renderBroadcast();
      return;
    }
    if (state.seenBroadcast && state.seenBroadcast === broadcast.id) {
      state.broadcast = null;
      renderBroadcast();
      return;
    }
    if (state.broadcast && state.broadcast.id === broadcast.id) {
      state.broadcast = broadcast;
      renderBroadcast();
      return;
    }
    state.broadcast = broadcast;
    renderBroadcast();
    const tone = broadcast.tone === "warning" ? "warn" : (broadcast.tone === "success" ? "success" : "info");
    toast(`Admin announcement: ${clamp(broadcast.message, 140)}`, tone, 5200);
    logClient("info", `Broadcast received: ${clamp(broadcast.message, 140)}`);
  }

  function renderBroadcast() {
    if (!dom.broadcastSlot) return;
    const b = state.broadcast;
    if (!b || !b.message || (b.expiresAt && b.expiresAt <= Date.now()) || (state.seenBroadcast && state.seenBroadcast === b.id)) {
      dom.broadcastSlot.innerHTML = "";
      return;
    }
    const toneClass = b.tone === "warning" ? "is-warning" : (b.tone === "success" ? "is-success" : "");
    const iconName = b.tone === "warning" ? "alert-triangle" : (b.tone === "success" ? "check-circle" : "megaphone");
    dom.broadcastSlot.innerHTML = `
      <div class="broadcast-banner ${toneClass}" role="status">
        ${icon(iconName)}
        <div class="broadcast-body"><strong>Admin announcement</strong> · ${esc(b.message)}<span class="broadcast-time">${esc(formatRelative(b.createdAt || Date.now()))}</span></div>
        <button type="button" class="broadcast-close" data-broadcast-dismiss aria-label="Dismiss announcement">${icon("x", "icon icon-sm")}</button>
      </div>`;
  }

  function dismissBroadcast() {
    if (!state.broadcast) return;
    state.seenBroadcast = state.broadcast.id || "";
    try { if (state.seenBroadcast) localStorage.setItem(LS.broadcastSeen, state.seenBroadcast); } catch {}
    state.broadcast = null;
    renderBroadcast();
  }

  function applyRemoteTier(tier, tierLabel) {
    if (!state.user || state.user.localPreview) return;
    if (!["admin", "B", "C", "F", "guest"].includes(tier) || state.user.tier === tier) return;
    const wasAdmin = isAdminUser();
    state.user = mergeUser({ ...state.user, tier, tierLabel: tierLabel || tierDefinition(tier).label });
    rebuildActionIndex();
    renderSidebar();
    renderWorkspace();
    logClient("info", `Tier updated remotely to ${state.user.tierLabel}`);
    if (wasAdmin && !isAdminUser() && currentRoute() === "devtools") {
      toast("Admin access changed. Dev Tools are now hidden.", "warn");
      navigate("home");
      return;
    }
    if (currentRoute() === "ai" || state.ai.drawerOpen) renderAIPanels();
    if (currentRoute() === "home") renderRoute({ preserveScroll: true });
    toast(`Your access tier is now ${state.user.tierLabel}`, "info", 3200);
  }

  function startHeartbeat() {
    stopHeartbeat();
    if (!state.token || !state.user || state.user.localPreview) return;
    const tick = async () => {
      if (!state.token || !state.user || state.user.localPreview || document.hidden) return;
      const res = await apiFetch("/api/heartbeat", {
        method: "POST",
        body: { section: currentRoute(), state: document.hidden ? "idle" : "online" },
        timeoutMs: 10000, quiet: true
      });
      if (res.ok && res.data && res.data.ok) {
        if (res.data.proxyToken) state.proxyToken = res.data.proxyToken;
        if (res.data.tier) applyRemoteTier(res.data.tier, res.data.tierLabel);
        receiveBroadcast(res.data.broadcast || null);
        receiveWorkerIncomingCall(res.data.incomingCall || null);
      }
    };
    tick();
    state.heartbeatTimer = setInterval(tick, 60000);
  }

  function stopHeartbeat() {
    if (state.heartbeatTimer) { clearInterval(state.heartbeatTimer); state.heartbeatTimer = null; }
  }

  function signOut(reason = "", options = {}) {
    resetPageTabs();
    if (!options.skipRemote && state.token) {
      apiFetch("/api/auth/logout", { method: "POST", timeoutMs: 6000, skipAuthHandling: true, quiet: true });
    }
    if (musicAudio) { try { musicAudio.pause(); } catch {} }
    state.player.playing = false;
    state.player.loading = false;
    saveMusicQueue();
    stopHeartbeat();
    stopCallWatch();
    if (state.call.phase !== "idle" || state.call.incoming) nexusCallEnd(true);
    aiDcDisconnect();
    stopDevToolsPolling();
    stopAllSounds(true);
    resetGameDataSync();
    closeCloudGameOverlay(true);
    closeMoviePlayOverlay(true);
    closeAIDrawer();
    closePalette();
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    clearStoredSession();
    state.guestPreview = null;
    lsRemove(LS.guestPreview);
    state.token = "";
    state.proxyToken = "";
    state.user = null;
    state.ai.messages = [];
    state.ai.busy = false;
    state.ai.draft = "";
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    state.ai.lastRequest = null;
    state.devtools.data = null;
    state.devtools.lastCodes = [];
    state.broadcast = null;
    state.screen.stop?.();
    stopScreenShare(false);
    try { sessionStorage.removeItem("nexus.guestUnlockSeen"); } catch {}
    state.browser.currentUrl = "";
    state.browser.proxyUrl = "";
    state.browser.stack = [];
    state.browser.index = -1;
    closeSidebar();
    logClient("info", "Signed out");
    showGate(reason || "");
  }
  /* ---------- Disguise and about:blank wrapper ---------- */

  function disguiseFavicon(key) {
    if (DISGUISE_LOGOS[key]) return `data:image/svg+xml,${encodeURIComponent(DISGUISE_LOGOS[key])}`;
    const d = DISGUISES[key] || DISGUISES.docs;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${d.color}"/><text x="32" y="44" font-family="Arial,Helvetica,sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="#ffffff">${d.letter}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  function getActiveDisguise() {
    const preset = state.settings.cloakPreset || state.settings.disguise || "docs";
    const safeUrl = /^https?:\/\//i.test(state.settings.cloakSafeUrl || "") ? state.settings.cloakSafeUrl : "https://www.google.com/";
    if (preset === "custom") {
      return {
        label: "Custom", title: (state.settings.cloakCustomTitle || "").trim() || "Google Docs",
        favicon: (state.settings.cloakCustomFavicon || "").trim() || disguiseFavicon("docs"), decoy: safeUrl, custom: true
      };
    }
    const d = DISGUISES[preset] || DISGUISES.docs;
    return { label: d.label, title: d.title, favicon: disguiseFavicon(DISGUISES[preset] ? preset : "docs"), decoy: safeUrl, custom: false };
  }

  function applyTabDisguise(key) {
    if (key && (DISGUISES[key] || key === "custom")) {
      state.settings.cloakPreset = key;
      state.settings.cloakMethod = "tab";
      saveSettings();
    }
    const d = getActiveDisguise();
    document.title = d.title;
    if (dom.appFavicon) dom.appFavicon.href = d.favicon;
    state.disguiseApplied = true;
    return d;
  }

  function restoreTabDisguise() {
    state.disguiseApplied = false;
    const route = currentRoute();
    document.title = route === "home" ? "Nexus" : `${ROUTE_TITLES[route] || "Portal"} — Nexus`;
    if (dom.appFavicon) dom.appFavicon.href = state.defaultFavicon;
  }

  function openPortalInAboutBlank(options = {}) {
    const route = options.route || "";
    const params = options.params || null;
    let portalUrl;
    try {
      portalUrl = new URL(window.location.href);
      portalUrl.searchParams.set("in_blank", "1");
      if (route) portalUrl.hash = buildHash(route, params || {});
      else if (!portalUrl.hash) portalUrl.hash = window.location.hash || "#/home";
    } catch {
      toast("Could not build the about:blank URL.", "error");
      return false;
    }
    const disguise = getActiveDisguise();
    const title = disguise.title;
    const favicon = disguise.favicon;
    let win;
    try { win = window.open("about:blank", "_blank"); } catch { win = null; }
    if (!win) {
      if (!options.auto) toast("Popup blocked. Allow popups for Nexus, then try again.", "warn", 4200);
      return false;
    }
    const wrapper = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><link rel="icon" href="${attr(favicon)}"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}iframe{border:0;width:100%;height:100%;display:block}iframe:focus{outline:none}</style></head><body><iframe src="${attr(portalUrl.href)}" title="${attr(title)}" allow="fullscreen; autoplay; encrypted-media; picture-in-picture; clipboard-read; clipboard-write; display-capture; microphone; camera; web-share; geolocation" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
    try {
      win.document.open();
      win.document.write(wrapper);
      win.document.close();
      try { win.document.title = title; } catch {}
      if (!options.auto) { try { win.focus(); } catch {} }
    } catch {
      try { win.location.href = portalUrl.href; } catch {}
    }
    logClient("info", `Opened cloaked about:blank tab for ${route || currentRoute()}`);
    if (options.redirectOriginal) {
      const decoy = disguise.decoy;
      setTimeout(() => {
        try {
          if (window.top && window.top !== window) window.top.location.href = decoy;
          else window.location.href = decoy;
        } catch {
          try { window.location.href = decoy; } catch {}
        }
      }, 420);
    }
    return true;
  }

  function handleAutoCloakOnBoot() {
    if (!state.settings.autoBlank) return;
    try { if (window.top !== window.self) return; } catch { return; }
    const url = new URL(window.location.href);
    if (url.searchParams.get("cloak") !== "1" || url.searchParams.get("in_blank") === "1") return;
    let already = false;
    try { already = sessionStorage.getItem("portal.autoBlankDone") === "1"; if (!already) sessionStorage.setItem("portal.autoBlankDone", "1"); } catch {}
    if (already) return;
    setTimeout(() => {
      openPortalInAboutBlank({ redirectOriginal: true, auto: true });
    }, 380);
  }

  async function enterApp(options = {}) {
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    hideGate();
    dom.app.hidden = false;
    if (!state.catalog || options.forceCatalog || state.catalogSource === "fallback") {
      await loadCatalog({ preferLocal: Boolean(state.user && state.user.localPreview) });
    }
    if (state.user && state.user.localPreview) {
      const nodes = getProxyNodes();
      if (state.activeProxyId === "primary" || !nodes.some(n => n.id === state.activeProxyId)) {
        const backup = nodes.find(n => n.id === "backup");
        if (backup) state.activeProxyId = backup.id;
      }
      rebuildActionIndex();
    }
    renderWorkspace();
    renderSidebar();
    renderGuestBar();
    updateTopbarStatus();
    loadAiCatalog();
    if (!window.location.hash || window.location.hash === "#" || window.location.hash === "#/") {
      try { history.replaceState(null, "", "#/home"); } catch { window.location.hash = "#/home"; }
    }
    initArcade();
    initPageTabs();
    handleRouteChange();
    if (state.pendingGateUrl) {
      const gateTarget = state.pendingGateUrl;
      state.pendingGateUrl = "";
      setTimeout(() => { openInNexusBrowser(gateTarget); }, 150);
    }
    // Non-critical setup runs after the first paint, never in front of it.
    afterPaint(() => {
      startHeartbeat();
      startCallWatch();
      aiDcConnect();
      maybeDailyHealthCheck();
      syncMusicRestore();
      playDevUnlockAnimation();
      playGuestUnlockAnimation();
      handleAutoCloakOnBoot();
      consumeProxyContinue();
      if (state.user && state.token && !state.user.localPreview) syncGameDataFromAccount();
    });
    if (state.catalogSource === "cache") {
      const shownVersion = state.catalog ? state.catalog.version : "";
      afterPaint(async () => {
        const ok = await loadCatalog({ preferLocal: Boolean(state.user && state.user.localPreview) });
        if (!ok || !state.user) return;
        if (state.catalog && state.catalog.version !== shownVersion) {
          try {
            rebuildActionIndex();
            renderSidebar();
            if (["home", "games", "portals", "cloud", "social", "soundboard", "quiz", "newtab"].includes(state.currentRoute)) renderRoute({ preserveScroll: true });
          } catch {}
        }
      });
    }
  }

  function consumeProxyContinue() {
    let cont = "";
    try {
      const here = new URL(window.location.href);
      cont = here.searchParams.get("proxy_continue") || "";
      if (!cont) return;
      here.searchParams.delete("proxy_continue");
      history.replaceState(null, "", here.pathname + (here.search || "") + (here.hash || "#/home"));
    } catch { return; }
    if (!state.proxyToken) return;
    const target = normalizeUrl(cont);
    if (!/^https?:\/\//i.test(target)) return;
    setTimeout(() => { openInNexusBrowser(target); }, 60);
  }

  function playDevUnlockAnimation() {
    if (!state.user || !state.user.isAdmin || state.user.localPreview) return;
    try {
      if (sessionStorage.getItem("nexus.devUnlockSeen") === "1") return;
      sessionStorage.setItem("nexus.devUnlockSeen", "1");
    } catch {}
    const overlay = document.createElement("div");
    overlay.className = "dev-unlock";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", "Dev access granted");
    overlay.innerHTML = `<div class="dev-unlock-card">
      <div class="dev-unlock-mark"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9Z" fill="#fff"/></svg></div>
      <div class="dev-unlock-kicker">Nexus • Dev Access</div>
      <div class="dev-unlock-title">Access granted.</div>
      <div class="dev-unlock-email">${esc(state.user.email)}</div>
      <div class="dev-unlock-bar"><span></span></div>
    </div>`;
    document.body.appendChild(overlay);
    const remove = () => { if (overlay.isConnected) overlay.remove(); };
    overlay.addEventListener("click", remove);
    overlay.addEventListener("animationend", event => { if (event.animationName === "devUnlockOut") remove(); });
    setTimeout(remove, 2900);
  }

  function playGuestUnlockAnimation() {
    if (!state.user || state.user.tier !== "guest" || state.user.localPreview) return;
    try {
      if (sessionStorage.getItem("nexus.guestUnlockSeen") === "1") return;
      sessionStorage.setItem("nexus.guestUnlockSeen", "1");
    } catch {}
    const overlay = document.createElement("div");
    overlay.className = "guest-unlock";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", "Guest access granted");
    overlay.innerHTML = `<div class="guest-unlock-bg" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="guest-unlock-card">
        <div class="guest-unlock-mark">${icon("sparkles")}</div>
        <div class="guest-unlock-kicker">Nexus • Guest Access</div>
        <div class="guest-unlock-title">Welcome in.</div>
        <div class="guest-unlock-email">${esc(state.user.email)}</div>
        <div class="guest-unlock-tag">Email-only guest pass • tap to continue</div>
        <div class="guest-unlock-bar"><span></span></div>
      </div>`;
    document.body.appendChild(overlay);
    const remove = () => { if (overlay.isConnected) overlay.remove(); };
    overlay.addEventListener("click", remove);
    overlay.addEventListener("animationend", event => { if (event.animationName === "guestUnlockOut") remove(); });
    setTimeout(remove, 3200);
  }

  /* ---------- Sidebar and navigation ---------- */

  function navGroups() {
    const groups = [
      { label: "Main", items: [
        { route: "home", label: "Home", icon: "home" },
        { route: "recents", label: "Recents", icon: "clock" },
        { route: "favorites", label: "Favorites", icon: "star" },
        { route: "calls", label: "Calls", icon: "mic" },
        { route: "messages", label: "Messages", icon: "message-circle" },
        { route: "friends", label: "Friends", icon: "users" },
        { cloak: true, label: "Internet Cloak", icon: "layers" },
        { route: "trust", label: "How It Works", icon: "shield" },
        { route: "whats-new", label: "What's New", icon: "sparkles", badge: "New", badgeClass: "nav-badge" }
      ]},
      { label: "Entertainment", items: [
        { route: "games", label: "Games", icon: "gamepad" },
        { route: "movies", label: "Movies", icon: "film" },
        { route: "soundboard", label: "Soundboard", icon: "volume-2" }
      ]},
      { label: "Apps & Tools", items: [
        { route: "social", label: "Social & Media", icon: "share-2", subs: [
          { route: "youtube", label: "YouTube", icon: "play" },
          { route: "tiktok", label: "TikTok", icon: "music" },
          { route: "roblox", label: "Roblox", icon: "box" }
        ]},
        { route: "notes", label: "Notes & Planner", icon: "clipboard" },
        { route: "quiz", label: "Quiz & Study Tools", icon: "book-open" },
        { route: "music", label: "Music", icon: "headphones" },
        { route: "chromebook", label: "Simulations", icon: "laptop" },
        { route: "proxies", label: "Web Proxies", icon: "globe" },
        { route: "ai", label: "Multi-AI Hub", icon: "bot", lockedWhenPreview: true }
      ]}
    ];
    if (isAdminUser()) {
      groups.push({ label: "Admin", items: [
        { route: "devtools", label: "Dev Tools", icon: "terminal", badge: "Admin", badgeClass: "nav-badge nav-badge-dev" }
      ]});
    }
    return groups;
  }

  function navItemHtml(item) {
    if (item.cloak) {
      return `<button type="button" class="nav-item" data-browser-action="cloak" title="Open Internet Cloak — full-window browser">
        ${icon(item.icon)}<span class="nav-text">${esc(item.label)}</span><span class="nav-chevron">${icon("chevron-right")}</span>
      </button>`;
    }
    const active = state.currentRoute === item.route || (item.route === "social" && ["youtube", "tiktok"].includes(state.currentRoute));
    const locked = item.lockedWhenPreview && !canUseAI();
    const missedCalls = item.route === "calls" ? missedCallCount() : 0;
    const end = item.badge
      ? `<span class="nav-badge ${item.badgeClass || ""}">${esc(item.badge)}</span>`
      : (missedCalls ? `<span class="nav-badge nav-badge-calls" title="Missed calls">${missedCalls}</span>`
      : (locked ? `<span class="nav-lock" title="Locked on F-Tier Preview">${icon("lock")}</span>` : `<span class="nav-chevron">${icon("chevron-right")}</span>`));
    return `<button type="button" class="nav-item ${active ? "is-active" : ""}" data-route="${attr(item.route)}" ${active ? 'aria-current="page"' : ""}>
      ${icon(item.icon)}<span class="nav-text">${esc(item.label)}</span>${end}
    </button>`;
  }

  function renderSidebar() {
    const groups = navGroups();
    dom.sidebarNav.innerHTML = groups.map(group => `
      <div class="nav-group">
        <div class="nav-label">${esc(group.label)}</div>
        ${group.items.map(item => `
          ${navItemHtml(item)}
          ${Array.isArray(item.subs) ? `<div class="nav-sublinks">${item.subs.map(sub => `
            <button type="button" class="nav-sublink ${state.currentRoute === sub.route ? "is-active" : ""}" data-route="${attr(sub.route)}" ${state.currentRoute === sub.route ? 'aria-current="page"' : ""}>${icon(sub.icon)}${esc(sub.label)}</button>
          `).join("")}</div>` : ""}
        `).join("")}
      </div>`).join("");
    dom.sidebarBottom.innerHTML = `
      <button type="button" class="nav-item" data-action="settings">${icon("settings")}<span class="nav-text">Settings</span><span class="nav-chevron">${icon("chevron-right")}</span></button>
      <button type="button" class="nav-item" data-action="blank-launcher">${icon("external-link")}<span class="nav-text">about:blank Launcher</span><span class="nav-chevron">${icon("chevron-right")}</span></button>
      <button type="button" class="nav-item" data-action="cloak">${icon("shield")}<span class="nav-text">Tab Cloak / Panic Mode</span><span class="nav-chevron">${icon("chevron-right")}</span></button>
      <button type="button" class="nav-item" data-action="shortcuts">${icon("keyboard")}<span class="nav-text">Keyboard Shortcuts</span><span class="nav-chevron">${icon("chevron-right")}</span></button>
      <button type="button" class="nav-item is-danger" data-action="signout">${icon("log-out")}<span class="nav-text">Sign Out</span><span class="nav-chevron">${icon("chevron-right")}</span></button>`;
    updateActiveNav();
  }

  function updateActiveNav() {
    if (!dom.sidebarNav) return;
    $$("[data-route]", dom.sidebarNav).forEach(btn => {
      const route = btn.dataset.route;
      const active = route === state.currentRoute || (route === "social" && ["youtube", "tiktok"].includes(state.currentRoute));
      btn.classList.toggle("is-active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
  }

  function renderWorkspace() {
    const u = state.user;
    if (!u) return;
    const statusLine = u.localPreview ? "Local preview • no Worker" : (u.tier === "admin" ? "Owner • Dev Tools enabled" : (u.tier === "guest" ? "Guest • email-only access" : (u.tier === "B" ? "B-Tier • until blacklisted" : (u.tier === "C" ? "C-Tier • today only" : (u.tier === "F" ? "F-Tier • preview" : "Unlimited access")))));
    dom.workspaceEmail.textContent = u.email;
    dom.workspaceEmail.title = u.email;
    dom.workspaceTier.innerHTML = `${tierBadge(u.tier, u.tierLabel)}<span class="truncate">${esc(statusLine)}</span>`;
    dom.workspaceMenuEmail.textContent = u.email;
    dom.workspaceMenuTier.innerHTML = `${esc(u.tierLabel || tierDefinition(u.tier).label || u.tier)}${u.overridden ? " • override" : ""}${u.localPreview ? " • local" : ""}`;
    dom.workspaceAvatar.textContent = String(u.email || "P").slice(0, 1).toUpperCase();
    renderGuestPreviewBar();
  }

  function updateTopbarStatus() {
    if (!dom.statusBadge || !dom.statusText) return;
    const info = proxyStatusInfo();
    dom.statusText.textContent = info.label;
    const dot = dom.statusBadge.querySelector(".status-dot");
    if (dot) dot.className = `status-dot ${info.tone}`.trim();
    dom.statusBadge.title = `${info.detail}. Open Web Proxies for the full status.`;
    dom.statusBadge.setAttribute("aria-label", `${info.label} — open Web Proxies`);
  }

  function updateStopSoundsButton() {
    if (!dom.stopSoundsTop) return;
    const playing = Boolean(state.soundboard.playingId || state.soundboard.activeAudios.size);
    dom.stopSoundsTop.classList.toggle("is-playing", playing);
    dom.stopSoundsTop.title = playing ? "Stop all sounds" : "Stop all sounds (nothing playing)";
  }

  function toggleSidebar(open) {
    if (!dom.sidebar) return;
    const show = open == null ? !dom.sidebar.classList.contains("is-open") : Boolean(open);
    dom.sidebar.classList.toggle("is-open", show);
    if (dom.sidebarScrim) dom.sidebarScrim.hidden = !show;
    if (show) document.body.classList.add("no-scroll");
    else if (!state.palette.open && (!dom.modalRoot || dom.modalRoot.hidden)) document.body.classList.remove("no-scroll");
  }
  function closeSidebar() { toggleSidebar(false); }

  function parseHash() {
    const raw = window.location.hash.replace(/^#\/?/, "");
    const qIndex = raw.indexOf("?");
    const routeRaw = (qIndex >= 0 ? raw.slice(0, qIndex) : raw).replace(/\/+$/, "").toLowerCase();
    const query = qIndex >= 0 ? raw.slice(qIndex + 1) : "";
    const route = ROUTE_TITLES[routeRaw] ? routeRaw : "home";
    return { route, params: new URLSearchParams(query) };
  }

  function buildHash(route, params = {}) {
    const usp = params instanceof URLSearchParams ? params : new URLSearchParams();
    if (!(params instanceof URLSearchParams) && params && typeof params === "object") {
      Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") usp.set(k, String(v)); });
    }
    const query = usp.toString();
    return `#/${route || "home"}${query ? `?${query}` : ""}`;
  }

  function navigate(route, params = {}) {
    if (!ROUTE_TITLES[route]) route = "home";
    const hash = buildHash(route, params);
    if (window.location.hash === hash) {
      state.currentRoute = route;
      state.currentParams = params instanceof URLSearchParams ? new URLSearchParams(params) : new URLSearchParams(buildHash(route, params).split("?")[1] || "");
      state.view = { route, params: state.currentParams };
      closeSidebar();
      renderRoute({ applyParams: true });
    } else {
      window.location.hash = hash;
    }
  }

  function handleRouteChange() {
    const parsed = parseHash();
    state.currentRoute = parsed.route;
    state.currentParams = parsed.params;
    state.view = { route: parsed.route, params: parsed.params };
    tabRouteArrived(parsed.route);
    closeSidebar();
    closeSearchPanel();
    if (!state.user) return;
    const title = ROUTE_TITLES[parsed.route] || "Portal";
    dom.topbarTitle.textContent = title;
    if (!state.disguiseApplied) document.title = parsed.route === "home" ? "Nexus" : `${title} — Nexus`;
    updateActiveNav();
    renderRoute({ applyParams: true });
  }

  function updateTopbarScroll() {
    if (dom.topbar) dom.topbar.classList.toggle("is-scrolled", window.scrollY > 6);
  }


  /* ---------- Route parameter handling and router ---------- */

  function applyRouteParams(route, params) {
    if (route === "youtube") {
      const urlParam = params.get("url") || "";
      const v = params.get("v") || (urlParam ? extractYouTubeId(urlParam) : "");
      if (v) {
        const id = extractYouTubeId(v) || v;
        if (/^[A-Za-z0-9_-]{11}$/.test(id) && state.yt.paramApplied !== id) {
          if (!consumeLaunch("launch")) {
            state.yt.paramApplied = id;
            state.yt.videoId = null;
            state.yt.currentUrl = "";
            state.yt.error = "Daily launch limit reached. B-Tier has unlimited launches.";
            return;
          }
          state.yt.paramApplied = id;
          state.yt.videoId = id;
          state.yt.currentUrl = `https://www.youtube.com/watch?v=${id}`;
          state.yt.mode = "embed";
          state.yt.error = "";
          state.yt.results = [];
          state.yt.loading = false;
          addYouTubeRecent({ id, title: "YouTube video", author: "YouTube", url: state.yt.currentUrl });
        }
      }
      const mode = params.get("mode");
      if (["embed", "proxy", "mirror", "blank"].includes(mode)) state.yt.mode = mode;
      const q = params.get("q");
      if (q) {
        const clean = clamp(q.trim(), 120);
        if (clean) {
          state.yt.query = clean;
          state.yt.autoSearch = clean;
          if (!v) {
            state.yt.videoId = null;
            state.yt.currentUrl = "";
            state.yt.mode = "embed";
            state.yt.error = "";
            state.yt.loading = false;
          }
        }
      }
      return;
    }
    if (route === "tiktok") {
      const urlParam = params.get("url") || "";
      const idParam = params.get("id") || "";
      const q = params.get("q") || "";
      const mode = params.get("mode") || "";
      if (!urlParam && !idParam && !q && !mode) {
        if (state.tiktok.paramKey !== "landing") {
          state.tiktok.paramKey = "landing";
          state.tiktok.error = "";
          state.tiktok.info = null;
          state.tiktok.loading = false;
          state.tiktok.id = null;
          state.tiktok.profile = "";
          clearTikTokSearchState();
          state.tiktok.query = "";
          state.tiktok.currentUrl = "";
          state.tiktok.mode = "embed";
          state.tiktok.consumedLaunch = "";
          state.tiktok.consumedProxy = "";
          state.tiktok.pendingAuto = false;
        }
        return;
      }
      const key = JSON.stringify([urlParam, idParam, q, mode]);
      if ((urlParam || idParam || q) && state.tiktok.paramKey !== key) {
        state.tiktok.paramKey = key;
        state.tiktok.error = "";
        state.tiktok.info = null;
        state.tiktok.loading = false;
        state.tiktok.profile = "";
        clearTikTokSearchState();
        state.tiktok.consumedLaunch = "";
        state.tiktok.consumedProxy = "";
        state.tiktok.pendingAuto = false;
        if (q) {
          state.tiktok.query = clamp(q.trim(), 120);
          state.tiktok.currentUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(state.tiktok.query)}`;
          state.tiktok.id = null;
          state.tiktok.mode = "proxy";
        } else if (urlParam) {
          state.tiktok.query = urlParam;
          state.tiktok.currentUrl = normalizeUrl(urlParam);
          state.tiktok.id = extractTikTokId(urlParam);
          state.tiktok.profile = state.tiktok.id ? "" : ttProfileName(state.tiktok.currentUrl);
          state.tiktok.mode = (state.tiktok.id || state.tiktok.profile) ? "embed" : "proxy";
        } else if (idParam) {
          state.tiktok.id = /^\d{8,25}$/.test(idParam) ? idParam : null;
          state.tiktok.query = state.tiktok.id ? `https://www.tiktok.com/video/${state.tiktok.id}` : "";
          state.tiktok.currentUrl = state.tiktok.query;
          state.tiktok.mode = state.tiktok.id ? "embed" : "proxy";
        }
        if (["embed", "proxy", "mirror", "blank"].includes(mode)) state.tiktok.mode = mode;
        state.tiktok.pendingAuto = true;
      }
      return;
    }
    if (route === "proxies") {
      const urlParam = params.get("url");
      if (urlParam) {
        const norm = normalizeUrl(urlParam);
        if (norm && state.browser.pendingUrl !== norm) state.browser.pendingUrl = norm;
      }
    }
  }

  function renderRoute(options = {}) {
    if (!dom.view || !state.user) return;
    const route = state.currentRoute;
    const params = state.currentParams;
    if (state.lastRenderedRoute && state.lastRenderedRoute !== route) stopReaderSpeech();
    state.lastRenderedRoute = route;
    const previousScroll = options.preserveScroll ? window.scrollY : null;
    cleanupFullscreenIn(dom.view);
    if (route !== "devtools") stopDevToolsPolling();
    if (route !== "games") { stopArcadeGame(); if (state.cloudGame.open) closeCloudGameOverlay(true); }
    if (route !== "movies" && state.moviePlay.open) closeMoviePlayOverlay(true);
    if (route !== "soundboard") stopSoundboardAudio();
    if (route !== "friends") stopFriendsPolling();
    if (route !== "messages") stopLobbyPolling();
    if (route !== "tiktok") stopTikTokWatches();
    if (options.applyParams) applyRouteParams(route, params);

    if (!state.catalog) {
      dom.view.innerHTML = `<div class="empty-state">${icon("loader", "icon spinner")}<h3>Loading the portal catalog…</h3><p>Checking the Worker feed and local catalog.</p></div>`;
      setTimeout(async () => { await loadCatalog(); if (state.user) renderRoute(options); }, 40);
      return;
    }

    if (navigator.onLine === false && ARCADE_ONLINE_ROUTES.indexOf(route) !== -1) {
      dom.view.innerHTML = offlineViewHtml(route);
      decorateFullscreenTargets(dom.view);
      renderMiniPlayer();
      renderFocusMini();
      return;
    }
    if (route === "home") dom.view.innerHTML = homeViewHtml();
    else if (route === "newtab") dom.view.innerHTML = newTabStartHtml();
    else if (route === "recents") dom.view.innerHTML = recentsViewHtml();
    else if (route === "favorites") dom.view.innerHTML = favoritesViewHtml();
    else if (route === "calls") dom.view.innerHTML = callsViewHtml();
    else if (route === "messages") dom.view.innerHTML = messagesViewHtml();
    else if (route === "friends") dom.view.innerHTML = friendsViewHtml();
    else if (route === "soundboard") dom.view.innerHTML = soundboardPageHtml();
    else if (route === "whats-new") dom.view.innerHTML = whatsNewViewHtml();
    else if (route === "games") dom.view.innerHTML = gamesViewHtml();
    else if (route === "portals") dom.view.innerHTML = portalsViewHtml();
    else if (route === "cloud") dom.view.innerHTML = cloudViewHtml();
    else if (route === "movies") dom.view.innerHTML = moviesViewHtml();
    else if (route === "social") dom.view.innerHTML = socialViewHtml();
    else if (route === "notes") dom.view.innerHTML = notesViewHtml();
    else if (route === "quiz") dom.view.innerHTML = quizViewHtml();
    else if (route === "proxies") dom.view.innerHTML = proxiesViewHtml();
    else if (route === "youtube") dom.view.innerHTML = youtubeViewHtml();
    else if (route === "tiktok") dom.view.innerHTML = tiktokViewHtml();
    else if (route === "music") dom.view.innerHTML = musicViewHtml();
    else if (route === "chromebook") dom.view.innerHTML = simViewHtml();
    else if (route === "roblox") dom.view.innerHTML = robloxViewHtml();
    else if (route === "trust") dom.view.innerHTML = trustViewHtml();
    else if (route === "ai") dom.view.innerHTML = aiFullViewHtml();
    else if (route === "devtools") dom.view.innerHTML = isAdminUser() ? devToolsViewHtml() : unauthorizedViewHtml();
    else if (route === "ps5") dom.view.innerHTML = ps5PortViewHtml();
    else dom.view.innerHTML = homeViewHtml();
    decorateFullscreenTargets(dom.view);
    if (route === "calls") { markCallsSeen(); loadCallHistory(); }
    if (route === "messages") {
      renderMessagesPage();
      if (state.lobby.tab === "lobby" && state.lobby.loaded) refreshLobbyMessages({ silent: true });
    }
    if (route === "friends") loadFriends();
    if (route === "soundboard") initSoundboardPage();
    if (route === "roblox") initRobloxPage();
    if (route === "games") { updateArcadeRoomUi(); ensureAchromaGamesLoaded(); }
    if (route === "home") setTimeout(() => { ensureCoreStatusFresh(); updateHomeCoreStatus(); }, 0);
    if (route === "whats-new") setTimeout(injectWhatsNewTools, 0);

    if (route === "youtube" && state.yt.autoSearch != null) {
      const q = state.yt.autoSearch;
      state.yt.autoSearch = null;
      runYouTubeSearch(q);
    }
    if (route === "tiktok" && state.tiktok.pendingAuto) {
      state.tiktok.pendingAuto = false;
      processTikTokEntry();
    }
    if (route === "tiktok") setTimeout(tiktokWatchdog, 0);
    if (route === "proxies" && state.browser.pendingUrl) {
      const pending = state.browser.pendingUrl;
      const pendingDirect = Boolean(state.browser.pendingDirect);
      state.browser.pendingUrl = "";
      state.browser.pendingDirect = false;
      setTimeout(() => openBrowserWithUrl(pending, { skipNavigate: true, direct: pendingDirect }), 0);
    }
    if (route === "movies") {
      if (state.movies.pending) {
        const pendingMovie = state.movies.pending;
        state.movies.pending = "";
        setTimeout(() => playMovie(pendingMovie), 0);
      } else if (state.movies.pendingTitle) {
        const pendingTitle = state.movies.pendingTitle;
        const pendingYear = state.movies.pendingYear;
        state.movies.pendingTitle = "";
        state.movies.pendingYear = "";
        setTimeout(() => playMovieByTitle(pendingTitle, pendingYear), 0);
      } else {
        bindMoviePlayer();
      }
      if (!state.movies.popular.rows.length && !state.movies.popular.loading) setTimeout(() => loadMoviePopular(), 0);
      if (!state.achromaMovies.loaded && !state.achromaMovies.loading) setTimeout(() => loadAchromaMovies(), 0);
    }
    if (route === "devtools" && isAdminUser()) {
      if (!state.devtools.data && !state.devtools.loading) loadAdminOverview();
      if (!state.devtools.lobbyReportsLoaded && !state.devtools.lobbyReportsLoading) loadLobbyReports();
      else renderLobbyReports();
      startDevToolsPolling();
      refreshDevToolsDynamic();
    }
    if (route === "chromebook") setTimeout(() => { fitSimulation(); bindSimFrameEvents(); }, 0);
    renderMiniPlayer();
    renderFocusMini();
    if (previousScroll != null) window.scrollTo(0, previousScroll);
  }

  /* ---------- Shared row/card helpers ---------- */

  function quickRow(actionId, options = {}) {
    const action = state.actionsById.get(actionId);
    if (!action) return "";
    const fav = isFavorite(actionId);
    const title = options.title || action.title;
    const subtitle = options.sub || action.subtitle;
    return `<div class="quick-row ${fav ? "is-fav" : ""} ${options.active ? "is-active" : ""}" role="button" tabindex="0" data-open-item="${attr(actionId)}" aria-label="${attr(title)}">
      <span class="row-icon">${icon(options.icon || action.icon)}</span>
      <span class="row-text">
        <span class="row-title">${esc(title)}</span>
        ${subtitle ? `<span class="row-sub">${esc(subtitle)}</span>` : ""}
      </span>
      <span class="row-end">
        <button type="button" class="fav-btn ${fav ? "is-fav" : ""}" data-fav-id="${attr(actionId)}" aria-label="${fav ? "Remove from favorites" : "Add to favorites"}" aria-pressed="${fav ? "true" : "false"}" title="${fav ? "Remove from favorites" : "Add to favorites"}">${icon("star")}</button>
        <span class="row-chevron">${icon("chevron-right")}</span>
      </span>
    </div>`;
  }

  function quickCardHead(title, iconName, moreRoute) {
    return `<div class="quick-card-head">
      <span class="head-icon">${icon(iconName)}</span>
      <h2>${esc(title)}</h2>
      <button type="button" class="quick-card-more" data-route="${attr(moreRoute)}" aria-label="Open ${attr(title)}">${icon("more-horizontal")}</button>
    </div>`;
  }

  function nodeSelectorHtml() {
    const node = getActiveProxyNode();
    if (!node) return `<button type="button" class="node-select" data-action="proxy-menu" aria-label="Choose proxy node">${icon("wifi")}<span class="node-name">No proxy</span>${icon("chevron-down")}</button>`;
    const status = nodeStatus(node.id);
    const latency = nodeLatencyLabel(node);
    const dotClass = status === "dead" ? "is-down" : (status === "unknown" ? "is-warn" : "");
    return `<button type="button" class="node-select" data-action="proxy-menu" aria-label="Choose proxy node. Active: ${attr(node.name)}" title="Active proxy node">
      <span class="status-dot ${dotClass}"></span>
      <span class="node-name">${esc(node.name)}</span>
      <span class="node-ms">${esc(latency.text)}</span>
      ${icon("chevron-down")}
    </button>`;
  }

  function proxyNodeRow(node, options = {}) {
    const active = node.id === state.activeProxyId;
    const status = nodeStatus(node.id);
    const check = active ? `<span class="proxy-latency" style="background:#ecfdf5;color:#047857">${icon("check", "icon icon-sm")}Active</span>` : "";
    return `<div class="quick-row ${active ? "is-active" : ""}" role="button" tabindex="0" data-proxy-action="select" data-proxy-id="${attr(node.id)}" aria-label="Use proxy node ${attr(node.name)}">
      <span class="row-icon">${active ? icon("check") : icon(node.builtin ? "server" : "globe-2")}</span>
      <span class="row-text">
        <span class="row-title">${esc(node.name)}</span>
        <span class="row-sub">${esc(node.subtitle || node.base || (status === "dead" ? "Offline" : "Custom proxy"))}</span>
      </span>
      <span class="row-end">
        ${options.showDelete && node.custom ? `<button type="button" class="icon-btn" data-proxy-action="delete" data-proxy-id="${attr(node.id)}" aria-label="Remove custom proxy ${attr(node.name)}" title="Remove custom proxy">${icon("trash-2", "icon icon-sm")}</button>` : ""}
        ${proxyLatencyBadge(node)}
        ${check}
      </span>
    </div>`;
  }

  function visibleHomeProxyNodes() {
    const nodes = sortProxyNodes(getProxyNodes());
    const nonDead = nodes.filter(n => nodeStatus(n.id) !== "dead");
    return nonDead.length ? nonDead : nodes;
  }

  function homeBadgeText() {
    return state.catalog?.site?.badge || "Auto-Updated Daily • Free • All-in-One Media, Proxy & Multi-AI Hub";
  }

  /* ---------- Charts ---------- */

  function lineChartSvg(samples, unit = "ms") {
    const width = 320, height = 78, padX = 8, padTop = 8, padBottom = 16;
    const grid = [20, 40, 60].map(y => `<line class="chart-grid-line" x1="0" y1="${y}" x2="${width}" y2="${y}"/>`).join("");
    const nums = Array.isArray(samples) ? samples.map(Number).filter(Number.isFinite) : [];
    if (!nums.length) {
      return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="No latency samples yet">${grid}<text x="${width / 2}" y="44" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="system-ui, sans-serif">No samples yet</text></svg>`;
    }
    const max = Math.max(100, ...nums) * 1.15;
    const min = Math.min(0, ...nums);
    const usableW = width - padX * 2, usableH = height - padTop - padBottom;
    const points = nums.map((n, i) => {
      const x = padX + (nums.length === 1 ? usableW / 2 : (i / (nums.length - 1)) * usableW);
      const y = padTop + usableH - ((n - min) / (max - min || 1)) * usableH;
      return [x, y];
    });
    const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const area = `${line} L${points[points.length - 1][0].toFixed(1)} ${height - padBottom} L${points[0][0].toFixed(1)} ${height - padBottom} Z`;
    const last = points[points.length - 1];
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Recent latency trend in ${esc(unit)}">
      <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#60a5fa" stop-opacity=".34"/><stop offset="1" stop-color="#60a5fa" stop-opacity="0"/></linearGradient></defs>
      ${grid}
      <path class="chart-area" d="${area}"/>
      <path class="chart-line" d="${line}"/>
      <circle class="chart-dot" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3"/>
    </svg>`;
  }

  function barChartSvg(items) {
    const width = 320, height = 78, padBottom = 16, padTop = 8;
    const list = (items || []).filter(i => i && Number(i.value) > 0).slice(0, 8);
    const grid = [20, 40, 60].map(y => `<line class="chart-grid-line" x1="0" y1="${y}" x2="${width}" y2="${y}"/>`).join("");
    if (!list.length) return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Catalog coverage chart">${grid}<text x="${width / 2}" y="44" text-anchor="middle" fill="#9ca3af" font-size="10" font-family="system-ui, sans-serif">Nothing loaded yet</text></svg>`;
    const max = Math.max(...list.map(i => Number(i.value) || 1));
    const gap = 8, barW = Math.min(28, (width - gap * (list.length + 1)) / list.length);
    const totalW = barW * list.length + gap * (list.length - 1);
    const startX = (width - totalW) / 2;
    const bars = list.map((item, i) => {
      const h = Math.max(4, ((Number(item.value) || 0) / max) * (height - padTop - padBottom));
      const x = startX + i * (barW + gap);
      const y = height - padBottom - h;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="#93c5fd"><title>${esc(item.label)}: ${esc(item.value)}</title></rect>`;
    }).join("");
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Catalog coverage by section">${grid}${bars}</svg>`;
  }

  /* ---------- Home ---------- */

  function openCloak(url) {
    const clean = normalizeUrl(url || "");
    const suffix = clean ? `#${encodeURIComponent(clean)}` : "";
    let href = apiUrl("/cloak") + suffix;
    try {
      const cloakUrl = new URL(href, window.location.href);
      cloakUrl.searchParams.set("se", searchEngineKey());
      if (cloakUrl.origin !== window.location.origin && state.proxyToken) {
        cloakUrl.searchParams.set("pt", state.proxyToken);
      }
      href = cloakUrl.toString();
    } catch {}
    try {
      const win = window.open(href, "_blank", "noopener");
      if (win) return true;
    } catch {}
    try { window.location.href = href; } catch {}
    return true;
  }
  function openHomeProxy(raw) {
    const text = String(raw || "").trim();
    if (!text) return;
    if (/^https?:\/\//i.test(text)) { openInNexusBrowser(text); return; }
    if (/^[a-z0-9-]+(\.[a-z]{2,})(\/[^\s]*)?$/i.test(text) && !/\s/.test(text)) { openInNexusBrowser(`https://${text}`); return; }
    openInNexusBrowser(searchEngineUrl(text));
  }
  function homeToolTilesHtml() {
    const tools = [
      { route: "games", label: "Games", icon: "gamepad" },
      { route: "portals", label: "Portals", icon: "layout-grid" },
      
      { route: "music", label: "Music", icon: "headphones" },
      { route: "soundboard", label: "Soundboard", icon: "volume-2" },
      { route: "messages", label: "Messages", icon: "message-circle" },
      { route: "youtube", label: "YouTube", icon: "play" },
      { route: "tiktok", label: "TikTok", icon: "music" },
      { route: "roblox", label: "Roblox", icon: "box" },
      { route: "chromebook", label: "Simulations", icon: "laptop" },
      { route: "cloud", label: "Cloud", icon: "cloud" },
      
      { route: "notes", label: "Notes & Planner", icon: "clipboard" },
      { route: "quiz", label: "Quiz & Study", icon: "book-open" },
      { route: "social", label: "Social", icon: "share-2" },
      { route: "proxies", label: "Proxy Browser", icon: "globe" },
      { route: "ai", label: "Multi-AI Hub", icon: "bot" },
      { route: "recents", label: "Recents", icon: "clock" },
      { route: "favorites", label: "Favorites", icon: "star" },
      { route: "whats-new", label: "What's New", icon: "sparkles" },
      { route: "ps5", label: "PS5 Port", icon: "gamepad" },
      { route: "devtools", label: "Dev Tools", icon: "terminal", adminOnly: true }
    ];
    return tools
      .filter(t => !t.adminOnly || isAdminUser())
      .map(t => `<button type="button" class="home-tool" data-route="${attr(t.route)}">${icon(t.icon)}<span>${esc(t.label)}</span></button>`)
      .join("");
  }
  function trustViewHtml() {
    return `${pageHeadHtml("How Nexus Works", "A short, plain explanation of what Nexus does with a link, what it does not do, and where its limits are.", `<button type="button" class="btn btn-primary" data-route="home">${icon("home")} Try a link</button>`, "shield")}
      <div class="trust-grid">
        <section class="card" aria-label="What Nexus does with a link">
          <div class="card-title">${icon("check-circle")} What Nexus does with a link</div>
          <ul class="trust-list">
            <li><strong>You paste a link.</strong> Use the Home box, the Web Proxies page, or Internet Cloak.</li>
            <li><strong>Nexus fetches the page for you.</strong> Your browser asks the Nexus Worker for the public page, and the Worker fetches it from the site.</li>
            <li><strong>Sites see Nexus instead of you.</strong> The site sees the Worker's connection, not your own address. Your network can still see that you use Nexus.</li>
            <li><strong>Links stay inside Nexus.</strong> Links, forms, stylesheets, scripts and images are rewritten so they stay routed through the Nexus proxy instead of opening on their own.</li>
            <li><strong>Follows redirects safely.</strong> Redirects are followed, and the final address is checked for private or unsafe targets before the page is rewritten.</li>
            <li><strong>Blocks private and unsafe addresses.</strong> localhost, 127.x, 10.x, 172.16–31.x, 192.168.x, 169.254.x, ::1, fc00::/7, fe80::/10, file://, data: and cloud metadata addresses are refused before Nexus connects.</li>
            <li><strong>Keeps browser history on this device.</strong> Recents, favorites, playlists, the queue, cloaks and proxy nodes stay in this browser's storage.</li>
          </ul>
        </section>
        <section class="card" aria-label="What Nexus does not do">
          <div class="card-title">${icon("x-circle")} What Nexus does not do</div>
          <ul class="trust-list">
            <li><strong>It is not a VPN.</strong> Your request still goes through the Nexus Worker, and your network can see that you use Nexus. Proxied sites see Cloudflare's connection, not your own address.</li>
            <li><strong>It does not manage your accounts or take payments for you.</strong> Sites keep their own cookies in a private per-user jar inside the Worker so pages and sessions work better, but do not enter sensitive passwords or payment details. For important accounts and payments, use the original site.</li>
            <li><strong>It does not do bulk scraping.</strong> Use it for normal public pages, not bulk downloads, automated scraping or large files.</li>
            <li><strong>It does not keep your browsing history on the server.</strong> Recents, favorites and playlists live in this browser only; the Worker does not build a profile of what you read.</li>
            <li><strong>It does not add ads or tracking.</strong> Nexus puts no ad slots or third-party tracking scripts on its own pages.</li>
            <li><strong>It does not fix every site.</strong> Pages that need many background requests, video streaming, cross-site logins or bot checks can look broken. Use the original site if a page does not work.</li>
            <li><strong>It does not run site code on the Worker.</strong> Scripts run in your browser as usual; the Worker only passes the page and its files through.</li>
          </ul>
        </section>
        <section class="card card-quiet" aria-label="Honest limits">
          <div class="card-title">${icon("info")} Honest limits</div>
          <p class="trust-note">For public pages only. Do not enter passwords or payment details. This is not a VPN.</p>
          <p class="field-help mt-2">Free proxy pages and free AI are best-effort and rate-limited. Some sites block proxies or need accounts. Proxy pages and AI are unlimited on every tier including Guest; daily health checks run from the Worker cron.</p>
        </section>
      </div>`;
  }
  function homeViewHtml() {
    if (state.settings && state.settings.homeStyle === "classroom") return classroomHomeHtml();
    const activeNode = getActiveProxyNode();
    const activeLatency = activeNode ? nodeLatencyLabel(activeNode) : null;
    const proxyNote = activeNode
      ? `${icon("check-circle", "icon icon-sm")}<span><strong>${esc(activeNode.name)}</strong>${activeLatency && activeLatency.cls !== "is-checking" ? ` • ${esc(activeLatency.text)}` : ""}</span>`
      : `<span>No proxy node yet — add one in Web Proxies.</span>`;
    const canAI = canUseAI();
    const aiHint = canAI
      ? `Free AIs • 0 credits • ${esc(currentAIModel().name)}`
      : "Multi-AI is locked on F-Tier Preview";
    const aiSuggestions = [
      { label: "Explain a tricky idea", prompt: "Explain a tricky idea to me like I'm learning it for the first time. Ask me what topic I want to start with.", icon: "zap" },
      { label: "Help with homework", prompt: "Help me solve a homework problem step by step. Ask me to paste the problem first.", icon: "graduation-cap" },
      { label: "Debug my code", prompt: "Review or debug my code. Ask me to paste the code and tell you what it should do.", icon: "code" }
    ].map(s => `<button type="button" class="chip" data-ai-action="suggestion" data-prompt="${attr(s.prompt)}" data-model="fast">${icon(s.icon, "icon icon-sm")}${esc(s.label)}</button>`).join("");
    return `
      ${shortcutBarHtml()}
      <section class="home-hero" aria-label="Open a page through the proxy">
        <div class="hero-pill"><span class="status-dot"></span><span>${esc(homeBadgeText())}</span></div>
        <h1 class="hero-title">Open the web, or ask Nexus AI.</h1>
        <p class="hero-sub">Paste a public web address to open it through the Nexus proxy, or ask the free AI. Everything opens inside Nexus.</p>
        <form class="home-proxy-box" data-home-form="proxy" autocomplete="off">
          <div class="home-proxy-row">
            <span class="home-proxy-icon">${icon("globe")}</span>
            <input id="homeProxyInput" class="home-proxy-input" type="text" inputmode="url" enterkeyhint="go" spellcheck="false" autocapitalize="off" placeholder="Paste a web address, like wikipedia.org" aria-label="Open a web address through the proxy">
            <button type="submit" class="btn btn-primary">${icon("arrow-right")} Open</button>
          </div>
          <div class="home-proxy-foot">
            <span class="home-proxy-node">${proxyNote}</span>
            <span class="cluster">
              <button type="button" class="text-btn" data-route="proxies">${icon("globe", "icon icon-sm")} Web Proxies</button>
              <button type="button" class="text-btn" data-browser-action="cloak">${icon("layers", "icon icon-sm")} Internet Cloak</button>
            </span>
          </div>
          <p class="field-help">For public pages only. Do not enter passwords or payment details. This is not a VPN.</p>
        </form>
      </section>

      <section class="card home-core-card" id="homeCoreStatus" aria-label="Core status">${coreStatusHtml()}</section>

      <section class="card home-instant-card" aria-label="Instant Play">
        <div class="card-title">${icon("zap")} Instant Play — no sign-up <span class="spacer"></span><button type="button" class="text-btn" data-route="games">All games</button></div>
        <div class="chip-row home-instant-row">${arcadeListView().slice(0, 8).map(g => `<button type="button" class="chip" data-home-arcade="${attr(g.id)}">${icon(g.icon || "gamepad", "icon icon-sm")} ${esc(g.title)}</button>`).join("")}</div>
        <p class="field-help">Tap a game and it starts right away — even as a Guest. No download, no sign-up.</p>
      </section>

      <section class="card home-ai-card" aria-label="Ask Nexus AI">
        <div class="home-ai-head">
          <div class="card-title">${icon("sparkles")} Ask Nexus AI</div>
          <span class="badge badge-green">${esc(aiHint)}</span>
        </div>
        ${canAI ? `
          <form class="home-ai-form" data-home-form="ai" autocomplete="off">
            <textarea id="homeAiInput" class="textarea home-ai-input" rows="3" maxlength="4000" placeholder="Ask a question, or describe an image you want to make…" aria-label="Ask Nexus AI"></textarea>
            <div class="home-ai-foot"><div class="chip-row">${aiSuggestions}</div><div class="cluster"><button type="button" class="btn" data-ai-action="mic-home" aria-pressed="false" title="Speak to Nexus AI — voice typing">${icon("mic")} <span class="ai-mic-label">Voice</span></button><button type="submit" class="btn btn-primary">${icon("send")} Ask</button></div></div>
          </form>` : `<p class="field-help">Open <button type="button" class="text-btn" data-route="ai">Multi-AI Hub</button> for details.</p>`}
      </section>

      <section class="home-tools" aria-label="All Nexus tools">
        <div class="row-between home-tools-head">
          <div><h2>More tools</h2><p class="small muted">Every other page is one tap away.</p></div>
          <button type="button" class="btn btn-sm" data-route="whats-new">${icon("sparkles", "icon icon-sm")} What's New</button>
        </div>
        <div class="home-tools-grid">${homeToolTilesHtml()}</div>
        <div class="home-trust-row"><button type="button" class="btn" data-route="trust">${icon("shield")} How Nexus works — what it does and does not do</button></div>
      </section>`;
  }


  /* ---------- Simple shared views ---------- */

  function pageHeadHtml(title, subtitle, actions = "", iconName = "") {
    const fullBtn = `<button type="button" class="btn" data-fs-action="page" title="Full screen this page">${icon("maximize")} Full screen</button>`;
    return `<div class="page-head">
      <div><div class="eyebrow">${iconName ? `${icon(iconName)} ` : ""}Nexus</div><h1>${esc(title)}</h1>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}</div>
      <div class="page-head-actions">${actions}${fullBtn}</div>
    </div>`;
  }

  function unauthorizedViewHtml() {
    return `<div class="empty-state" style="min-height:58vh">${icon("lock")}<h3>Dev Tools are for Dev emails</h3><p>Dev Tools are only for the four Dev (owner) email accounts. B, C, and F access codes never unlock Dev Tools.</p><button type="button" class="btn btn-primary" data-route="home">Back to Home</button></div>`;
  }

  function toolCardHtml(actionId, options = {}) {
    const action = state.actionsById.get(actionId);
    if (!action) return "";
    let reason = "Open in a new tab";
    let reasonIcon = "external-link";
    if (action.kind === "route") { reason = "Open in Nexus"; reasonIcon = "arrow-right"; }
    if (action.kind === "sound") { reason = "Tap to play"; reasonIcon = "volume-2"; }
    if (action.kind === "ai") { reason = canUseAI() ? "Open Multi-AI" : "Preview • locked"; reasonIcon = canUseAI() ? "sparkles" : "lock"; }
    if (options.reason) { reason = options.reason; if (options.reasonIcon) reasonIcon = options.reasonIcon; }
    return `<button type="button" class="tool-card ${options.featured ? "is-featured" : ""}" data-open-item="${attr(actionId)}">
      <span class="tool-icon">${icon(action.icon)}</span>
      <span class="tool-title">${esc(action.title)}</span>
      ${action.subtitle ? `<span class="tool-sub">${esc(action.subtitle)}</span>` : ""}
      <span class="tool-reason">${icon(reasonIcon, "icon icon-sm")}${esc(reason)}</span>
    </button>`;
  }

  function recentsViewHtml() {
    const rows = state.recents.map((r, index) => `
      <div class="recent-row" role="button" tabindex="0" data-open-recent="${index}" aria-label="Open ${attr(r.title)}">
        <span class="row-icon">${icon(r.icon || "clock")}</span>
        <span class="row-text"><span class="row-title">${esc(r.title)}</span><span class="row-sub">${esc(r.subtitle || "Recently opened")}</span></span>
        <time datetime="${new Date(r.at || Date.now()).toISOString()}">${esc(formatRelative(r.at))}</time>
        <span class="row-end">${icon("chevron-right")}</span>
      </div>`).join("");
    return `
      ${pageHeadHtml("Recents", "Everything you have opened lately, newest first. Stored only in this browser.", `<button type="button" class="btn" data-action="clear-recents" ${state.recents.length ? "" : "disabled"}>${icon("trash-2")} Clear recents</button>`, "clock")}
      ${state.recents.length ? `<div class="card"><div class="recent-list">${rows}</div></div>` : `<div class="empty-state">${icon("clock")}<h3>Nothing here yet</h3><p>Open a game, movie platform, sound, video, or AI model and it will show up here for a quick return trip.</p><button type="button" class="btn btn-primary" data-route="home">Explore Home</button></div>`}`;
  }

  function favoritesViewHtml() {
    const ids = [...state.favorites].filter(id => state.actionsById.has(id));
    const rows = ids.map(id => quickRow(id)).join("");
    return `
      ${pageHeadHtml("Favorites", "Starred tools and shortcuts. Tap the star on any quick row to add or remove it.", `<button type="button" class="btn" data-route="home">${icon("plus")} Find more</button>`, "star")}
      ${ids.length ? `<div class="card"><div class="quick-list">${rows}</div></div>` : `<div class="empty-state">${icon("star")}<h3>No favorites yet</h3><p>Hover a quick row on Home or browse Search, then click the outline star to pin it here.</p><button type="button" class="btn btn-primary" data-route="home">Browse Home</button></div>`}`;
  }

  function dateParts(value) {
    const text = String(value || "");
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return { day: "•", month: "NEWS" };
    const d = new Date(`${text}T00:00:00Z`);
    const month = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    return { day: match[3], month };
  }

  function whatsNewViewHtml() {
    const cat = state.catalog;
    const updatedToday = state.catalogLoadedAt && localDay(state.catalogLoadedAt) === localDay();
    const nextRefresh = nextUtcMidnight();
    const hoursLeft = Math.max(0, Math.ceil((nextRefresh - Date.now()) / 3600000));
    const changelog = Array.isArray(cat.changelog) ? cat.changelog : [];
    const items = changelog.map(entry => {
      const parts = dateParts(entry.date);
      const bullets = Array.isArray(entry.items) ? entry.items.map(item => `<li>${esc(item)}</li>`).join("") : "";
      return `<article class="changelog-item">
        <div class="changelog-date"><strong>${esc(parts.day)}</strong><span>${esc(parts.month)}</span></div>
        <div class="changelog-body"><h3>${esc(entry.title || "Portal update")}</h3>${bullets ? `<ul>${bullets}</ul>` : (entry.description ? `<p>${esc(entry.description)}</p>` : "")}</div>
      </article>`;
    }).join("");
    return `
      ${pageHeadHtml("What's New", "The daily changelog, catalog freshness, and health-check status in one place.", `<button type="button" class="btn" data-action="refresh-health">${icon("refresh-cw")} Check health now</button>${isAdminUser() ? `<button type="button" class="btn" data-route="devtools">${icon("terminal")} Open Dev Tools</button>` : ""}`, "sparkles")}
      <div class="card">
        <div class="row-between" style="flex-wrap:wrap;align-items:flex-start">
          <div><div class="card-title" style="margin-bottom:6px">${icon("sparkles")} Daily update status</div><p class="small muted">Catalog version <span class="inline-code">${esc(cat.version || "1.0.0")}</span> • Source <span class="inline-code">${esc(state.catalogSource || "unknown")}</span> • Loaded ${esc(formatDateTime(state.catalogLoadedAt))}</p></div>
          <span class="badge ${updatedToday ? "badge-green" : "badge-yellow"}">${updatedToday ? "Updated Today" : "Refresh pending"}</span>
        </div>
        <div class="divider"></div>
        <div class="stat-grid">
          <div class="stat-card"><div class="stat-label">Catalog loaded</div><div class="stat-value is-small">${esc(formatClock(state.catalogLoadedAt))}</div><div class="stat-sub">${esc(formatRelative(state.catalogLoadedAt))}</div></div>
          <div class="stat-card"><div class="stat-label">Next daily cron</div><div class="stat-value is-small">in ~${hoursLeft}h</div><div class="stat-sub">${esc(new Date(nextRefresh).toISOString().slice(11, 16))} UTC • proxy + mirror probes</div></div>
          <div class="stat-card"><div class="stat-label">Healthy sources</div><div class="stat-value is-small">${Object.values(state.health.results).filter(r => r && r.ok).length} / ${Object.keys(state.health.results).length || 0}</div><div class="stat-sub">Client + Worker checks combined</div></div>
          <div class="stat-card"><div class="stat-label">Worker API</div><div class="stat-value is-small">${state.workerHealth.ok ? `${Math.round(state.workerHealth.latencyMs || 0)} ms` : "Offline"}</div><div class="stat-sub">${esc(state.catalogSource === "worker" ? "Daily feed cached at edge" : "Using local catalog")}</div></div>
        </div>
      </div>
      <div class="changelog-list mt-4">${items || `<div class="empty-state">${icon("inbox")}<h3>No changelog entries yet</h3><p>The daily catalog is still loading its update notes.</p></div>`}</div>`;
  }

  function arcadeListView() {
    const list = Array.isArray(state.catalog?.arcade) ? state.catalog.arcade.filter(g => g && g.id) : [];
    if (list.length) return list;
    return [
      { id: "2048", title: "2048", blurb: "Slide tiles and reach 2048.", controls: "Arrows / WASD or swipe", icon: "layout-grid" },
      { id: "snake", title: "Snake", blurb: "Eat, grow, don't bite yourself.", controls: "Arrows / WASD or swipe", icon: "activity" },
      { id: "breakout", title: "Breakout", blurb: "Clear every brick with the paddle.", controls: "Arrows or drag the paddle", icon: "box" },
      { id: "flappy", title: "Flappy Jet", blurb: "Tap to fly through the gaps.", controls: "Space or tap", icon: "send" },
      { id: "memory", title: "Memory Match", blurb: "Find every pair of cards.", controls: "Tap cards", icon: "layers" },
      { id: "tictactoe", title: "Tic-Tac-Toe", blurb: "Beat the computer or a friend.", controls: "Tap a square", icon: "x" },
      { id: "connect4", title: "Connect Four", blurb: "Four in a row wins.", controls: "Tap a column", icon: "circle" },
      { id: "minesweeper", title: "Minesweeper", blurb: "Clear the 9×9 board, mind the mines.", controls: "Tap to clear · Flag mode", icon: "alert-triangle" },
      { id: "pong", title: "Pong", blurb: "Paddle duel against the computer.", controls: "Arrows / drag the paddle", icon: "target" },
      { id: "blockstack", title: "Block Stack", blurb: "Stack falling blocks without gaps.", controls: "Tap or Space to drop", icon: "layers" },
      { id: "checkers", title: "Checkers", blurb: "Classic board game against the computer.", controls: "Tap a piece and a square", icon: "circle" },
      { id: "simon", title: "Simon", blurb: "Repeat the growing colour pattern.", controls: "Tap the colour pads", icon: "radio" },
      { id: "sudoku", title: "Sudoku", blurb: "Fill the grid with digits 1–9.", controls: "Tap a cell and a number", icon: "hash" },
      { id: "wordguess", title: "Word Guess", blurb: "Guess the hidden five-letter word.", controls: "Type a word and press Enter", icon: "help-circle" }
    ];
  }
  const GAME_CATEGORIES = ["All", "Action", "Puzzle", "2-player", "Retro", "Sandbox", "Sports", "Strategy", "Racing", "Other"];
  function onlineGameEntries() {
    const cat = state.catalog || {};
    const items = Array.isArray(cat.games?.items) ? cat.games.items : [];
    const pool = Array.isArray(cat.games?.trendingPool) ? cat.games.trendingPool : [];
    const norm = (i, prefix) => ({
      id: `${prefix}${i.id}`, title: i.title || "", subtitle: i.subtitle || "", keywords: i.keywords || "",
      category: GAME_CATEGORIES.includes(i.category) && i.category !== "All" ? i.category : "Other"
    });
    return [...items.map(i => norm(i, "game:")), ...pool.map(i => norm(i, "trending-game:"))];
  }
  function onlineGamesGridHtml() {
    const all = onlineGameEntries();
    if (!all.length) return `<div class="empty-state">${icon("gamepad")}<h3>No games in the catalog</h3><p>Add entries to <span class="inline-code">catalog.json</span> and redeploy to refresh this launch grid.</p></div>`;
    const q = String(state.gamesFilter.q || "").trim().toLowerCase();
    const category = state.gamesFilter.category || "All";
    const list = all.filter(g => (category === "All" || g.category === category) && (!q || `${g.title} ${g.subtitle} ${g.keywords}`.toLowerCase().includes(q)));
    if (!list.length) return `<div class="empty-state">${icon("search")}<h3>No games match</h3><p>Try another word, or pick a different category chip above.</p></div>`;
    const featured = dailyFeaturedGame();
    const featuredId = featured ? `trending-game:${featured.id}` : "";
    return list.map(g => toolCardHtml(g.id, { featured: g.id === featuredId })).join("");
  }
  function updateOnlineGamesGrid() {
    const host = document.getElementById("onlineGamesGrid");
    if (host) host.innerHTML = onlineGamesGridHtml();
    const chips = document.getElementById("gamesCategoryChips");
    if (chips) chips.querySelectorAll("[data-games-category]").forEach(b => b.classList.toggle("is-active", b.dataset.gamesCategory === state.gamesFilter.category));
  }
  function gamesViewHtml() {
    const arcade = arcadeListView();
    const featured = dailyFeaturedGame();
    const actionId = featured ? `trending-game:${featured.id}` : "";
    const ag = state.achromaGames;
    const tab = ag.tab === "cloud" ? "cloud" : "local";
    return `
      ${pageHeadHtml("Games", "All of Nexus's games in one place — real games from their real sites, laid out in one grid. Cloud & Sandbox has its own button below.", `<button type="button" class="btn" data-route="cloud">${icon("cloud")} Cloud &amp; Sandbox</button><button type="button" class="btn" data-route="portals">${icon("layout-grid")} Game portals</button>`, "gamepad")}
      <section class="card mt-2" id="gameLibrary" aria-label="Nexus Game Library">
        <div class="card-title">${icon("gamepad")} Nexus Game Library <span class="spacer"></span><span class="badge" data-game-sync>${esc(gameSaveStatusLabel())}</span></div>
        <p class="field-help">Real games from their real sites, opening inside Nexus's player. Tap a game to launch it. Favorites and game saves sync to your account when you sign in; signed out, they stay on this device.</p>
        <div id="gameLibCloud" class="game-lib-pane">
          <div class="input-group mt-2">
            <input class="field" id="gamesSearchInput" type="search" placeholder="Search Nexus games…" aria-label="Search Nexus games" value="${attr(state.gamesFilter.q)}" autocomplete="off">
            <button type="button" class="btn" data-games-clear>${icon("x")} Clear</button>
          </div>
          <div class="chip-row mt-2" id="gamesCategoryChips" role="group" aria-label="Game categories">
            ${GAME_CATEGORIES.map(cat => `<button type="button" class="chip ${state.gamesFilter.category === cat ? "is-active" : ""}" data-games-category="${attr(cat)}">${esc(cat)}</button>`).join("")}
          </div>
          <div class="tool-grid mt-2" id="onlineGamesGrid">${onlineGamesGridHtml()}</div>
        </div>
      </section>
      <section class="card mt-4" id="arcadeRoomCard" aria-label="Online two-player rooms">
        <div class="card-title">${icon("users")} Play online with a friend <span class="spacer"></span><span class="badge">Two-player rooms</span></div>
        <p class="field-help">Create a room for Tic-Tac-Toe or Connect Four, share the 5-letter code, and your friend joins here. Turns, scores and rematch stay in sync; if the connection drops, the board keeps your moves and tells you when it reconnects.</p>
        <div class="cluster mt-2">
          <select class="select" id="arcadeRoomGame" aria-label="Room game" style="max-width:170px"><option value="tictactoe">Tic-Tac-Toe</option><option value="connect4">Connect Four</option></select>
          <button type="button" class="btn btn-primary" data-room-action="create">${icon("plus")} Create room</button>
          <input class="field" id="arcadeRoomCodeInput" maxlength="6" placeholder="Room code" aria-label="Room code" style="max-width:140px;text-transform:uppercase">
          <button type="button" class="btn" data-room-action="join">${icon("users")} Join room</button>
        </div>
        <div id="arcadeStage" class="arcade-stage" hidden></div>
        <div id="arcadeRoomStatus" class="field-help mt-2">${esc(roomStatusLine())}</div>
      </section>
      <section class="card mt-4" id="emulatorDirectory" aria-label="Emulator directory">
        <div class="card-title">${icon("monitor")} Emulator directory <span class="spacer"></span><span class="badge">Runs in the browser</span></div>
        <p class="field-help">Free web emulators and classic-game libraries that run right in your browser. Each opens in the Nexus browser; Nexus does not host ROMs.</p>
        <div class="link-row mt-2">${EMULATOR_LINKS.map(link => `<button type="button" class="btn btn-sm" data-open-url="${attr(link.url)}">${icon("external-link", "icon icon-sm")} ${esc(link.label)}</button>`).join("")}</div>
      </section>`;
  }

  function portalsViewHtml() {
    const ids = (state.catalog.portals?.items || []).map(i => `portal:${i.id}`);
    return `
      ${pageHeadHtml("Game Portals & Classroom", "CrazyGames, Blooket, Gimkit, Kahoot, and a local Solo Trivia & Flashcard Trainer. Classroom portals may ask you to sign in.", `<button type="button" class="btn btn-primary" data-route="quiz">${icon("book-open")} Study trainer</button>`, "layout-grid")}
      <div class="notice is-info">${icon("info")}<div><strong>Classroom tip:</strong> Blooket, Gimkit, and Kahoot open inside the built-in proxy browser so you stay on Nexus — tap <strong>Full screen</strong> for the biggest view. The Solo Trivia &amp; Flashcard Trainer runs entirely in this browser.</div></div>
      <div class="tool-grid mt-4">${ids.map(id => toolCardHtml(id)).join("") || `<div class="empty-state">${icon("layout-grid")}<h3>No portals loaded</h3><p>Add portal launch cards in <span class="inline-code">catalog.json</span>.</p></div>`}</div>`;
  }

  function cloudViewHtml() {
    const ids = (state.catalog.cloud?.items || []).map(i => `cloud:${i.id}`);
    return `
      ${pageHeadHtml("Cloud & Sandbox", "Cloud gaming launch pages and lightweight browser sandboxes. Services may require their own free accounts and queue times.", `<button type="button" class="btn" data-route="proxies">${icon("globe")} Open browser sandbox</button>`, "cloud")}
      <div class="notice">${icon("info")}<div>Cloud gaming services stream from their own servers inside the built-in proxy browser. Tap <strong>Full screen</strong> for the biggest view, or use Direct if a page refuses the proxy. The browser sandbox uses your active proxy node.</div></div>
      <div class="tool-grid mt-4">${ids.map(id => toolCardHtml(id)).join("") || `<div class="empty-state">${icon("cloud")}<h3>No cloud apps loaded</h3><p>Add entries to the cloud section of <span class="inline-code">catalog.json</span>.</p></div>`}</div>`;
  }

  /* ---------- Movies (the Internet Archive film collections Xies Movies uses) ---------- */

  function movieJustWatchUrl(title, year) {
    const text = `${String(title || "").trim()}${year ? ` ${year}` : ""}`.trim();
    if (!text) return "";
    return `https://www.justwatch.com/us/search?q=${encodeURIComponent(text)}`;
  }
  function movieIsNewFilm(year) {
    const y = Number(year) || 0;
    return y > 0 && y >= new Date().getFullYear();
  }
  function openMovieWatchSheet(source) {
    const src = source || {};
    const title = clamp(String(src.title || "").trim(), 90);
    const year = clamp(String(src.year || "").trim(), 10);
    if (!title) { toast("Search a movie first.", "warn"); return; }
    const watchUrl = /^https?:\/\//i.test(String(src.watchUrl || src.apple || src.appleUrl || "")) ? String(src.watchUrl || src.apple || src.appleUrl) : "";
    const justWatchUrl = /^https:\/\/www\.justwatch\.com\//i.test(String(src.justWatchUrl || "")) ? String(src.justWatchUrl) : movieJustWatchUrl(title, year);
    const label = `${title}${year ? ` (${year})` : ""}`;
    const links = [];
    if (watchUrl) links.push(`<button type="button" class="btn btn-primary" data-open-url="${attr(watchUrl)}">${icon("play")} Apple TV</button>`);
    links.push(`<button type="button" class="btn ${watchUrl ? "" : "btn-primary"}" data-open-url="${attr(justWatchUrl)}">${icon("search")} JustWatch</button>`);
    const note = movieIsNewFilm(year) || src.freeFull === false
      ? `<div class="notice is-info mt-3">${icon("info")}<div><strong>Full film is not free yet.</strong> Use Where to watch for official options.</div></div>`
      : "";
    openModal(modalShell({
      title: "Where to watch",
      subtitle: label,
      iconName: "film", size: "",
      body: `<p class="field-help">Official options for <strong>${esc(label)}</strong>. Each button opens inside Nexus.</p>
        <div class="cluster mt-3">${links.join("")}</div>
        ${note}
        <p class="field-help mt-3">If the in-app browser is blocked, copy the link:</p>
        <div class="stack mt-2">
          ${watchUrl ? `<code class="inline-code">${esc(watchUrl)}</code>` : ""}
          <code class="inline-code">${esc(justWatchUrl)}</code>
        </div>`,
      footer: `<button type="button" class="btn" data-modal-close>Close</button>`
    }));
  }

  const MOVIE_GENRES = [
    ["All", ""], ["Action", "action"], ["Animation", "animation"], ["Classic", "classic"], ["Comedy", "comedy"],
    ["Documentary", "documentary"], ["Drama", "drama"], ["Horror", "horror"], ["Mystery", "mystery"],
    ["Romance", "romance"], ["Sci-Fi", "scifi"], ["Western", "western"]
  ];

  function movieCuratedList() {
    if (!Array.isArray(state.catalog?.movies?.curated)) return [];
    return state.catalog.movies.curated.filter(item => item && item.archiveId && Number(item.year || 0) >= 2000);
  }
  function movieFeaturedList() {
    const curated = movieCuratedList();
    if (curated.length) {
      return curated.map(item => ({
        id: item.archiveId,
        title: item.title || item.archiveId,
        year: item.year || "",
        description: item.blurb || "",
        poster: item.poster || moviePosterUrl(item.archiveId),
        genre: item.genre || "",
        justWatchUrl: movieJustWatchUrl(item.title || "", item.year || "")
      }));
    }
    return Array.isArray(state.catalog?.movies?.featured) ? state.catalog.movies.featured : [];
  }
  function movieGenreLabel(code) {
    for (const [label, value] of MOVIE_GENRES) if (value && value === code) return label;
    return "";
  }
  function moviePosterUrl(id) {
    return `https://archive.org/services/img/${encodeURIComponent(id)}`;
  }
  function movieStreamUrl(movie) {
    const id = String(movie && movie.id || "");
    const file = String(movie && movie.file || "");
    if (!id || !file) return "";
    const encodedFile = file.split("/").map(encodeURIComponent).join("/");
    if (state.proxyToken) {
      return apiUrl(`/api/music/stream?src=archive&item=${encodeURIComponent(id)}&file=${encodedFile}&pt=${encodeURIComponent(state.proxyToken)}`);
    }
    return `https://archive.org/download/${encodeURIComponent(id)}/${encodedFile}`;
  }
  function movieDurationText(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    const hr = Math.floor(total / 3600);
    const min = Math.round((total % 3600) / 60);
    return hr > 0 ? `${hr} hr ${min} min` : `${min} min`;
  }
  function movieMetaText(movie) {
    const year = clamp(movie && movie.year || "", 10);
    const duration = Number(movie && movie.duration);
    if (Number.isFinite(duration) && duration > 0) return `${year ? `${year} • ` : ""}${movieDurationText(duration)}`;
    return year ? `${year} • Internet Archive film` : "Internet Archive film";
  }
  function movieCardHtml(movie) {
    if (!movie || !movie.id) return "";
    const poster = moviePosterUrl(movie.id);
    const title = movie.title || movie.id;
    const desc = clamp(movie.description || "", 300);
    return `<article class="result-card movie-card">
      <span class="movie-thumb"><img src="${attr(poster)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="movie-thumb-fallback" aria-hidden="true">${icon("film")}</span></span>
      <span class="result-title">${esc(title)}</span>
      <span class="result-author movie-author">${esc(movieMetaText(movie))}</span>
      ${desc ? `<span class="movie-desc">${esc(desc)}</span>` : ""}
      <span class="movie-btn-row"><button type="button" class="btn btn-sm btn-primary" data-movie-action="play" data-id="${attr(movie.id)}">${icon("play", "icon icon-sm")} Play full movie</button><button type="button" class="btn btn-sm" data-movie-action="watch" data-title="${attr(title)}" data-year="${attr(movie.year || "")}" data-watch-url="" data-justwatch-url="${attr(movie.justWatchUrl || movieJustWatchUrl(title, movie.year || ""))}">${icon("search", "icon icon-sm")} Where to watch</button></span>
    </article>`;
  }
  function moviePlayerErrorHtml() {
    const error = state.movies.playError;
    if (!error) return "";
    return `<div class="notice is-warn mt-2">${icon("alert-triangle")}<div><strong>Player problem.</strong> ${esc(error)} <button type="button" class="text-btn" data-movie-action="reload">Reload player</button></div></div>`;
  }
  function moviePlayerHtml() {
    const m = state.movies;
    if (m.playLoading) {
      return `<div class="card mt-4" id="moviePlayerCard"><div class="empty-state movie-state">${icon("loader", "icon spinner")}<h3>Loading the movie…</h3><p>Getting the full film from the Internet Archive.</p></div></div>`;
    }
    if (m.playError && !m.current) {
      const watchItem = m.watchFallback;
      const watchBtn = watchItem && watchItem.title ? `<button type="button" class="btn btn-sm" data-movie-action="watch" data-title="${attr(watchItem.title || "")}" data-year="${attr(watchItem.year || "")}" data-watch-url="${attr(watchItem.watchUrl || "")}" data-justwatch-url="${attr(watchItem.justWatchUrl || "")}">${icon("search")} Where to watch</button>` : "";
      return `<div class="card mt-4" id="moviePlayerCard"><div class="notice is-warn">${icon("alert-triangle")}<div><strong>That movie could not play.</strong> ${esc(m.playError)}<div class="cluster mt-2">${watchBtn}<button type="button" class="btn btn-sm" data-movie-action="retry">${icon("refresh-cw")} Retry</button><button type="button" class="btn btn-sm" data-movie-action="close">${icon("x")} Close</button></div></div></div></div>`;
    }
    if (!m.current) return "";
    const movie = m.current;
    const stream = movieStreamUrl(movie);
    const bits = [
      movie.year || "Internet Archive film",
      movieDurationText(movie.duration),
      `${Math.max(0, Math.round(Number(movie.sizeMB) || 0))} MB`,
      "playing inside Nexus"
    ];
    return `<section class="card mt-4" id="moviePlayerCard" aria-label="Movie player">
      <div class="card-title">${icon("film")} ${esc(movie.title || "Movie")} <span class="spacer"></span><button type="button" class="btn btn-sm" data-movie-action="close">${icon("x")} Close player</button></div>
      <div class="movie-meta">${esc(bits.join(" • "))}</div>
      <div class="movie-stage"><video id="moviePlayer" class="movie-player" controls playsinline preload="metadata" src="${attr(stream)}"></video></div>
      <div id="moviePlayError">${moviePlayerErrorHtml()}</div>
      <div id="movieResumeNote" class="field-help mt-2"></div>
      ${movie.description ? `<p class="field-help mt-2 movie-player-desc">${esc(clamp(movie.description, 400))}</p>` : ""}
      <div class="cluster mt-2"><button type="button" class="btn btn-sm" id="movieRestartBtn" data-movie-action="restart" hidden>${icon("rotate-ccw")} Start over</button><button type="button" class="btn btn-sm" data-movie-action="reload">${icon("refresh-cw")} Reload player</button><button type="button" class="btn btn-sm" data-movie-action="close">${icon("film")} All movies</button></div>
    </section>`;
  }
  function moviesResultsHtml() {
    const m = state.movies;
    if (m.loading && !m.items.length) {
      return `<div class="empty-state movie-state">${icon("loader", "icon spinner")}<h3>Loading movies…</h3><p>Looking through the Internet Archive film collections Xies Movies uses.</p></div>`;
    }
    if (m.error && !m.items.length) {
      return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Movies did not load:</strong> ${esc(m.error)} <button type="button" class="text-btn" data-movie-action="retry">Retry</button></div></div>`;
    }
    if (!m.searched) {
      const featured = movieFeaturedList();
      const cards = featured.map(movieCardHtml).join("");
      return `<div class="row-between movie-results-head" style="flex-wrap:wrap"><div class="eyebrow">${icon("film")} Featured full films • ${featured.length}</div><button type="button" class="text-btn" data-movie-action="browse">Browse all</button></div>
        <div class="result-grid movie-grid">${cards || `<div class="empty-state">${icon("film")}<h3>No featured films loaded</h3><p>Add full films to <span class="inline-code">catalog.json</span>.</p></div>`}</div>`;
    }
    if (!m.items.length) {
      return `<div class="empty-state movie-state">${icon("film")}<h3>No movies found</h3><p>Try a different movie title or genre, or clear the search to see the featured films.</p><button type="button" class="btn" data-movie-action="clear">${icon("x")} Clear search</button></div>`;
    }
    const genreLabel = movieGenreLabel(m.genre);
    const label = m.query ? `Results for “${esc(m.query)}”` : (genreLabel ? `${esc(genreLabel)} movies` : "All Internet Archive films");
    const found = Number(m.total) || m.items.length;
    return `<div class="row-between movie-results-head" style="flex-wrap:wrap"><div class="eyebrow">${icon("film")} ${label} <span class="muted">• ${found} found</span></div></div>
      ${m.error ? `<div class="notice is-warn mt-2">${icon("alert-triangle")}<div><strong>Movies did not load:</strong> ${esc(m.error)} <button type="button" class="text-btn" data-movie-action="retry">Retry</button></div></div>` : ""}
      <div class="result-grid movie-grid">${m.items.map(movieCardHtml).join("")}</div>
      ${m.hasMore ? `<div class="cluster mt-3"><button type="button" class="btn" data-movie-action="more" ${m.loading ? "disabled" : ""}>${icon("plus")} ${m.loading ? "Loading…" : "Load more movies"}</button></div>` : ""}`;
  }
  function refreshMoviesResults() {
    const host = $("#moviesResults");
    if (!host) return;
    host.innerHTML = moviesResultsHtml();
  }
  function movieGenreChipsHtml() {
    const m = state.movies;
    const active = m.query ? "" : (m.genre || "");
    return MOVIE_GENRES.map(([label, code]) => `<button type="button" class="chip ${active === code ? "is-active" : ""}" data-movie-action="genre" data-genre="${attr(code)}">${esc(label)}</button>`).join("");
  }
  function refreshMovieGenreChips() {
    const row = $("#movieGenreRow");
    if (!row) return;
    row.innerHTML = movieGenreChipsHtml();
  }
  function moviesPopularHtml() {
    const p = state.movies.popular;
    if (p.loading && !p.rows.length) {
      return `<div class="empty-state movie-state">${icon("loader", "icon spinner")}<h3>Loading popular movies…</h3><p>Getting the popular movie rows from the iTunes Store.</p></div>`;
    }
    if (p.error && !p.rows.length) {
      return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Popular movies did not load:</strong> ${esc(p.error)} <button type="button" class="text-btn" data-movie-action="refresh-popular">Retry</button></div></div>`;
    }
    if (!p.rows.length) {
      return `<div class="empty-state movie-state">${icon("flame")}<h3>No popular movies loaded yet</h3><p>Press Refresh to load the popular movie rows.</p></div>`;
    }
    const rows = p.rows.map(row => ({ ...row, items: (row.items || []).filter(item => item && (!item.year || Number(item.year) >= 2000)) })).filter(row => row.items.length);
    if (!rows.length) {
      return `<div class="empty-state movie-state">${icon("flame")}<h3>No 2000s+ movies loaded yet</h3><p>Press Refresh to try again.</p></div>`;
    }
    return rows.map(row => {
      const cards = (row.items || []).map(item => {
        const watchUrl = String(item.watchUrl || item.appleUrl || item.apple || "");
        const justWatchUrl = String(item.justWatchUrl || movieJustWatchUrl(item.title || "", item.year || ""));
        const isArchive = Boolean(item.archiveId);
        const cardAction = isArchive ? "play" : "play-title";
        return `<span class="movie-row-item">
          <button type="button" class="movie-row-card" data-movie-action="${cardAction}" data-id="${attr(item.archiveId || "")}" data-title="${attr(item.title || "")}" data-year="${attr(item.year || "")}" data-watch-url="${attr(watchUrl)}" data-justwatch-url="${attr(justWatchUrl)}" aria-label="${isArchive ? "Play" : "Find and play"} ${attr(item.title || "movie")}">
            <span class="movie-thumb"><img src="${attr(item.poster || "")}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="movie-thumb-fallback" aria-hidden="true">${icon("film")}</span></span>
            <span class="movie-row-title">${esc(clamp(item.title || "", 64))}</span>
            <span class="movie-row-sub">${esc([item.year, item.genre].filter(Boolean).join(" • ") || "Movie")}</span>
          </button>
          <button type="button" class="movie-row-watch" data-movie-action="watch" data-title="${attr(item.title || "")}" data-year="${attr(item.year || "")}" data-watch-url="${attr(watchUrl)}" data-justwatch-url="${attr(justWatchUrl)}" aria-label="Where to watch ${attr(item.title || "movie")}">Where to watch</button>
        </span>`;
      }).join("");
      return `<div class="movie-row-group"><h3 class="movie-row-head">${esc(row.title || "Movies")}</h3><div class="movie-strip">${cards}</div></div>`;
    }).join("");
  }
  function refreshMoviesPopular() {
    const host = $("#moviesPopularRows");
    if (host) host.innerHTML = moviesPopularHtml();
    const btn = $('[data-movie-action="refresh-popular"]');
    if (btn) btn.disabled = Boolean(state.movies.popular.loading);
  }
  function movieRowsFromCurated() {
    const curated = movieCuratedList();
    if (!curated.length) return [];
    const items = curated.map(item => ({
      id: item.archiveId,
      archiveId: item.archiveId,
      title: item.title || item.archiveId,
      year: item.year || "",
      genre: item.genre || "",
      poster: item.poster || moviePosterUrl(item.archiveId),
      watchUrl: "",
      justWatchUrl: movieJustWatchUrl(item.title || "", item.year || "")
    }));
    return [{ title: "Curated free films", items }];
  }
  async function loadMoviePopular() {
    const p = state.movies.popular;
    if (p.loading) return;
    p.loading = true;
    p.error = "";
    refreshMoviesPopular();
    let res = await apiFetch("/api/movies/home", { timeoutMs: 22000, quiet: true });
    if (!(res.ok && res.data && res.data.ok && Array.isArray(res.data.rows))) {
      res = await apiFetch("/api/movies/popular", { timeoutMs: 22000, quiet: true });
    }
    p.loading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.rows)) {
      p.rows = res.data.rows.filter(row => row && Array.isArray(row.items) && row.items.length);
      p.error = "";
    } else {
      const fallback = movieRowsFromCurated();
      if (fallback.length) {
        p.rows = fallback;
        p.error = "";
      } else {
        p.error = (res.data && res.data.error) || "Popular movies did not load. Check the Worker and try again.";
      }
    }
    refreshMoviesPopular();
  }
  function moviesViewHtml() {
    const m = state.movies;
    const continueList = movieProgressList(6);
    return `
      ${pageHeadHtml("Movies", "Full films play right here inside Nexus. No redirects, no new tabs: press a poster and the whole film starts in this page.", `<button type="button" class="btn btn-primary" data-movie-action="browse">${icon("film")} Browse all films</button>`, "film")}
      ${continueList.length ? `<section class="card mt-2" id="moviesContinueCard" aria-label="Continue watching">${movieProgressRowHtml()}</section>` : ""}
      <section class="card mt-2 achroma-movies-card" id="achromaMoviesSection" aria-label="Nexus Movies">
        <div class="card-title">${icon("film")} Nexus Movies <span class="spacer"></span>
          <span class="achroma-media-tabs" role="group" aria-label="Movies or TV shows">
            <button type="button" class="chip ${state.achromaMovies.type === "movie" ? "is-active" : ""}" data-achroma-movies-type="movie" aria-pressed="${state.achromaMovies.type === "movie" ? "true" : "false"}">Movies</button>
            <button type="button" class="chip ${state.achromaMovies.type === "tv" ? "is-active" : ""}" data-achroma-movies-type="tv" aria-pressed="${state.achromaMovies.type === "tv" ? "true" : "false"}">TV Shows</button>
          </span>
        </div>
        <form class="input-group mt-2 achroma-movies-search" id="achromaMovieSearchForm" autocomplete="off">
          <input class="field" id="achromaMovieSearchInput" type="search" maxlength="80" placeholder="Search movies and shows…" aria-label="Search movies and shows" value="${attr(state.achromaMovies.query || "")}">
          <button type="submit" class="btn btn-primary">${icon("search")} Search</button>
          <button type="button" class="btn" data-achroma-search-clear ${(!state.achromaMovies.query && state.achromaMovies.mode !== "search") ? "disabled" : ""}>${icon("x")} Clear</button>
        </form>
        <p class="field-help mt-2">Nexus's own movie shelf. Tap a poster and press Watch now — Nexus finds the film in the free <strong>Internet Archive library</strong> and plays it in <strong>Nexus's own video player</strong>: no stream servers, no third-party pages, scripts, ads or pop-ups. Reload checks the library again, and when a title is not in the library yet the player lists free licensed services to open inside Nexus.</p>
        <div id="achromaMoviesBody" class="mt-3">${achromaMoviesBodyHtml()}</div>
      </section>
      <div class="notice is-info">${icon("shield")}<div><strong>Movies are back — 2000 and newer.</strong> Nexus Movies above keeps the whole catalog and plays each title in Nexus's own player from the free Internet Archive library — no third-party stream servers. The Internet Archive player below and the licensed services cover even more.</div></div>
      <section class="card mt-4" aria-label="Free official streaming services">
        <div class="card-title">${icon("play")} Watch popular movies free on official sites</div>
        <p class="field-help">Current and 2000s+ popular movies, free with ads on the services' own official sites. Each button opens in the Nexus browser or cloaks the link.</p>
        <div class="link-row mt-2">
          ${MOVIE_SERVICES.map(s => `<button type="button" class="btn btn-sm" data-browser-action="quick" data-url="${attr(s.url)}">${icon("external-link", "icon icon-sm")} ${esc(s.label)}</button>`).join("")}
        </div>
        <div class="divider"></div>
        <div class="card-title" style="font-size:12.5px">${icon("film", "icon icon-sm")} Open film archives &amp; public broadcasters</div>
        <p class="field-help">Legal free collections from public archives and broadcasters. Some services are region-limited or need a free library card.</p>
        <div class="link-row mt-2">
          ${MOVIE_COLLECTIONS.map(s => `<button type="button" class="btn btn-sm" data-browser-action="quick" data-url="${attr(s.url)}">${icon("external-link", "icon icon-sm")} ${esc(s.label)}</button>`).join("")}
        </div>
        <div class="link-row mt-3"><span class="small muted">Find where to watch any title:</span><button type="button" class="btn btn-sm" data-open-url="https://www.justwatch.com/">${icon("search", "icon icon-sm")} JustWatch</button></div>
      </section>
      <div id="moviePlayerBlock">${moviePlayerHtml()}</div>
      <section class="card mt-4" id="moviesPopular" aria-label="Xies Movies">
        <div class="card-title">${icon("flame")} Xies Movies <span class="spacer"></span><button type="button" class="btn btn-sm" data-movie-action="refresh-popular" ${m.popular.loading ? "disabled" : ""}>${icon("refresh-cw")} ${m.popular.loading ? "Loading…" : "Refresh"}</button></div>
        <p class="field-help">The same popular movie rows the Xies Movies hub shows, from the iTunes Store. Press a poster and Nexus looks for the whole film on the Internet Archive and plays it right here.</p>
        <div id="moviesPopularRows" class="mt-2">${moviesPopularHtml()}</div>
      </section>
      <section class="card mt-4" id="moviesBrowse" aria-label="Search the Xies Movies collections">
        <div class="card-title">${icon("search")} Search every movie <span class="spacer"></span><span class="muted small">Internet Archive • Xies Movies collections</span></div>
        <p class="field-help">Search the Internet Archive's film collections the same way the Xies Movies hub does. Leave the box empty and press Search to browse all, or pick a genre.</p>
        <div class="chip-row mt-2" id="movieGenreRow">${movieGenreChipsHtml()}</div>
        <form class="input-group mt-2" id="movieSearchForm" autocomplete="off">
          <input class="field" id="movieSearchInput" type="search" maxlength="80" placeholder="Search full movies: Nosferatu, Night of the Living Dead, noir, western..." aria-label="Search movies" value="${attr(m.query || "")}">
          <button type="submit" class="btn btn-primary" data-movie-action="search">${icon("search")} Search</button>
        </form>
        <div class="cluster mt-2"><button type="button" class="btn btn-sm" data-movie-action="watch-search">${icon("search", "icon icon-sm")} Where to watch a title</button></div>
        <div id="moviesResults" class="mt-3">${moviesResultsHtml()}</div>
      </section>`;
  }
  async function loadMovies(reset = true) {
    const m = state.movies;
    if (m.loading) return;
    const isReset = reset !== false;
    m.loading = true;
    m.error = "";
    if (isReset) {
      m.page = 1;
      m.items = [];
      m.hasMore = false;
      m.total = 0;
    } else {
      m.page = Math.max(1, Number(m.page) || 1) + 1;
    }
    m.searched = true;
    refreshMovieGenreChips();
    refreshMoviesResults();
    const q = clamp(String(m.query || "").trim(), 80);
    const genre = q ? "" : String(m.genre || "");
    const res = await apiFetch(`/api/movies/search?q=${encodeURIComponent(q)}&genre=${encodeURIComponent(genre)}&page=${encodeURIComponent(String(m.page))}`, { timeoutMs: 22000, quiet: true });
    m.loading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.items)) {
      m.items = isReset ? res.data.items : [...m.items, ...res.data.items];
      m.hasMore = Boolean(res.data.hasMore);
      m.total = Math.max(0, Number(res.data.total) || 0);
      m.error = "";
    } else {
      if (isReset) m.items = [];
      m.error = (res.data && res.data.error) || "Movies did not load. Check the Worker and try again.";
    }
    refreshMoviesResults();
  }
  function bindMoviePlayer() {
    const video = document.getElementById("moviePlayer");
    if (!video || video.dataset.movieBound === "1") return;
    video.dataset.movieBound = "1";
    video.addEventListener("error", () => {
      state.movies.playError = "The film could not play. Press Reload player to try again.";
      const box = document.getElementById("moviePlayError");
      if (box) box.innerHTML = moviePlayerErrorHtml();
    });
    video.addEventListener("playing", () => {
      if (!state.movies.playError) return;
      state.movies.playError = "";
      const box = document.getElementById("moviePlayError");
      if (box) box.innerHTML = "";
    });
    const movie = state.movies.current;
    if (movie && movie.id) {
      const key = movieProgressKey("movie", movie.id);
      let lastSavedAt = 0;
      const saveSpot = () => movieProgressSaveArchive(movie, video);
      video.addEventListener("timeupdate", () => {
        const now = Date.now();
        if (now - lastSavedAt < 5000) return;
        lastSavedAt = now;
        saveSpot();
      });
      video.addEventListener("pause", saveSpot);
      video.addEventListener("ended", () => movieProgressRemove(key));
      const saved = movieProgressGet(key);
      const wanted = Math.max(Number(state.movies.resumeAt) || 0, saved ? Number(saved.time) || 0 : 0);
      if (wanted > 5) {
        const applyResume = () => {
          if (video.dataset.resumeApplied === "1") return;
          video.dataset.resumeApplied = "1";
          let target = wanted;
          const total = Number(video.duration);
          if (Number.isFinite(total) && total > 40) {
            if (wanted > total - 10) target = 0;
            else target = Math.min(wanted, total - 20);
          }
          if (target <= 5) return;
          try { video.currentTime = target; } catch {}
          state.movies.resumedFrom = target;
          const note = document.getElementById("movieResumeNote");
          if (note) note.innerHTML = `${icon("play-circle", "icon icon-sm")} Resumed at <strong>${esc(formatMovieClock(target))}</strong> — press <strong>Start over</strong> to watch from the beginning.`;
          const restart = document.getElementById("movieRestartBtn");
          if (restart) restart.hidden = false;
        };
        if (video.readyState >= 1) applyResume();
        else video.addEventListener("loadedmetadata", applyResume, { once: true });
      }
    }
    try {
      const started = video.play();
      if (started && typeof started.catch === "function") started.catch(() => {});
    } catch {}
  }
  async function playMovie(id) {
    const movieId = clamp(String(id || "").trim(), 120);
    if (!movieId) return;
    if (state.movies.resumeKey !== movieProgressKey("movie", movieId)) { state.movies.resumeAt = 0; state.movies.resumeKey = ""; }
    if (currentRoute() !== "movies") {
      state.movies.pending = movieId;
      navigate("movies");
      return;
    }
    state.movies.current = null;
    state.movies.playLoading = true;
    state.movies.playError = "";
    state.movies.pending = "";
    renderRoute({ preserveScroll: true });
    const res = await apiFetch(`/api/movies/play?id=${encodeURIComponent(movieId)}`, { timeoutMs: 20000, quiet: true });
    state.movies.playLoading = false;
    if (res.ok && res.data && res.data.ok && res.data.movie) {
      state.movies.current = res.data.movie;
      state.movies.playError = "";
    } else {
      state.movies.current = null;
      state.movies.playError = (res.data && res.data.error) || "That movie could not be loaded.";
    }
    if (currentRoute() === "movies") {
      renderRoute({ preserveScroll: true });
      bindMoviePlayer();
    }
  }
  async function playMovieByTitle(title, year) {
    const cleanTitle = clamp(String(title || "").trim(), 90);
    if (!cleanTitle) return;
    state.movies.resumeAt = 0;
    state.movies.resumeKey = "";
    const cleanYear = /^\d{4}$/.test(String(year || "").trim()) ? String(year).trim() : "";
    if (currentRoute() !== "movies") {
      state.movies.pendingTitle = cleanTitle;
      state.movies.pendingYear = cleanYear;
      navigate("movies");
      return;
    }
    state.movies.current = null;
    state.movies.playLoading = true;
    state.movies.playError = "";
    state.movies.pendingTitle = "";
    state.movies.pendingYear = "";
    renderRoute({ preserveScroll: true });
    const res = await apiFetch(`/api/movies/play?title=${encodeURIComponent(cleanTitle)}&year=${encodeURIComponent(cleanYear)}`, { timeoutMs: 24000, quiet: true });
    state.movies.playLoading = false;
    if (res.ok && res.data && res.data.ok && res.data.movie) {
      state.movies.current = res.data.movie;
      state.movies.playError = "";
    } else {
      state.movies.current = null;
      const code = res.data && res.data.code;
      if (code === "MOVIE_NO_FREE_COPY" || code === "MOVIE_NOT_PUBLIC_DOMAIN" || code === "MOVIE_NO_FILE" || code === "MOVIE_NOT_FOUND") {
        state.movies.playError = "Full film is not free yet. Use Where to watch for official options.";
        const watchItem = state.movies.watchFallback;
        if (!watchItem || !watchItem.title) state.movies.watchFallback = { title: cleanTitle, year: cleanYear, watchUrl: "", justWatchUrl: movieJustWatchUrl(cleanTitle, cleanYear) };
      } else {
        state.movies.playError = (res.data && res.data.error) || "No free full movie came back for that film from the Internet Archive.";
      }
    }
    if (currentRoute() === "movies") {
      renderRoute({ preserveScroll: true });
      bindMoviePlayer();
    }
  }
  function handleMovieAction(action, el) {
    const m = state.movies;
    if (action === "search") {
      const input = $("#movieSearchInput");
      m.query = clamp(input ? input.value.trim() : m.query || "", 80);
      loadMovies(true);
      return;
    }
    if (action === "browse") {
      m.query = "";
      m.genre = "";
      const input = $("#movieSearchInput");
      if (input) input.value = "";
      loadMovies(true);
      return;
    }
    if (action === "genre") {
      m.query = "";
      m.genre = String(el && el.dataset ? el.dataset.genre || "" : "");
      const input = $("#movieSearchInput");
      if (input) input.value = "";
      loadMovies(true);
      return;
    }
    if (action === "refresh-popular") { loadMoviePopular(); return; }
    if (action === "play-title") {
      const title = el && el.dataset ? el.dataset.title || "" : "";
      const year = el && el.dataset ? el.dataset.year || "" : "";
      const watchUrl = el && el.dataset ? el.dataset.watchUrl || "" : "";
      const justWatchUrl = el && el.dataset ? el.dataset.justwatchUrl || "" : "";
      if (movieIsNewFilm(year)) {
        openMovieWatchSheet({ title, year, watchUrl, justWatchUrl });
        return;
      }
      state.movies.watchFallback = { title, year, watchUrl, justWatchUrl };
      playMovieByTitle(title, year);
      return;
    }
    if (action === "watch") {
      openMovieWatchSheet({ title: el && el.dataset ? el.dataset.title || "" : "", year: el && el.dataset ? el.dataset.year || "" : "", watchUrl: el && el.dataset ? el.dataset.watchUrl || "" : "", justWatchUrl: el && el.dataset ? el.dataset.justwatchUrl || "" : "" });
      return;
    }
    if (action === "watch-search") {
      const input = $("#movieSearchInput");
      const q = clamp(String(input ? input.value : m.query || "").trim(), 90);
      if (!q) { toast("Type a film title first, then press Where to watch.", "warn"); return; }
      openMovieWatchSheet({ title: q });
      return;
    }
    if (action === "clear") {
      m.query = "";
      m.genre = "";
      m.searched = false;
      m.items = [];
      m.error = "";
      m.hasMore = false;
      m.total = 0;
      m.page = 1;
      const input = $("#movieSearchInput");
      if (input) input.value = "";
      refreshMovieGenreChips();
      refreshMoviesResults();
      return;
    }
    if (action === "more") { loadMovies(false); return; }
    if (action === "play") { playMovie(el && el.dataset ? el.dataset.id || "" : ""); return; }
    if (action === "restart") {
      const video = document.getElementById("moviePlayer");
      const movie = m.current;
      if (movie && movie.id) movieProgressRemove(movieProgressKey("movie", movie.id));
      m.resumeAt = 0;
      m.resumeKey = "";
      m.resumedFrom = 0;
      if (video) {
        try { video.currentTime = 0; } catch {}
        const started = video.play();
        if (started && typeof started.catch === "function") started.catch(() => {});
      }
      const note = document.getElementById("movieResumeNote");
      if (note) note.innerHTML = "";
      const restart = document.getElementById("movieRestartBtn");
      if (restart) restart.hidden = true;
      return;
    }
    if (action === "close") {
      const closingVideo = document.getElementById("moviePlayer");
      if (m.current && m.current.id && closingVideo) movieProgressSaveArchive(m.current, closingVideo);
      m.current = null;
      m.playError = "";
      m.playLoading = false;
      if (currentRoute() === "movies") renderRoute({ preserveScroll: true });
      return;
    }
    if (action === "reload") {
      const current = m.current;
      if (current && current.id) playMovie(current.id);
      else loadMovies(true);
      return;
    }
    if (action === "retry") {
      const current = m.current;
      if (current && current.id) playMovie(current.id);
      else loadMovies(true);
      return;
    }
  }

  function socialViewHtml() {
    const ids = (state.catalog.social?.items || []).map(i => `social:${i.id}`);
    return `
      ${pageHeadHtml("Social & Media", "Open social apps and jump into the dedicated YouTube and TikTok viewers with fallback playback modes.", "", "share-2")}
      <div class="tool-grid tool-grid-2">
        <button type="button" class="hero-card" data-route="youtube" style="text-align:left;cursor:pointer">
          <div class="eyebrow">${icon("play")} Dedicated viewer</div>
          <h2>YouTube Player &amp; Search</h2>
          <p>Search YouTube or paste a link. Embeds use youtube-nocookie.com with strict-origin-when-cross-origin referrers to avoid Error 153, with proxy and mirror fallbacks.</p>
          <div class="cluster"><span class="btn btn-primary">${icon("play")} Open YouTube viewer</span></div>
        </button>
        <button type="button" class="hero-card" data-route="tiktok" style="text-align:left;cursor:pointer">
          <div class="eyebrow">${icon("music")} Dedicated viewer</div>
          <h2>TikTok Viewer</h2>
          <p>Paste a TikTok link for the direct player, or switch to Proxy (header-stripping Worker proxy) and Mirror (direct video fallback) when TikTok blocks embeds.</p>
          <div class="cluster"><span class="btn btn-primary">${icon("music")} Open TikTok viewer</span></div>
        </button>
      </div>
      <div class="tool-grid mt-4">${ids.map(id => toolCardHtml(id)).join("") || `<div class="empty-state">${icon("share-2")}<h3>No social apps loaded</h3><p>Add apps in the social section of <span class="inline-code">catalog.json</span>.</p></div>`}</div>`;
  }


  /* ---------- YouTube viewer ---------- */

  function extractYouTubeId(value) {
    const text = String(value || "").trim();
    if (!text) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
    const patterns = [
      /(?:youtube\.com\/watch\?[^#]*?\bv=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})/i,
      /[?&]v=([A-Za-z0-9_-]{11})/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  function ytWatchUrl(id) { return `https://www.youtube.com/watch?v=${id}`; }
  function ytEmbedUrl(id) {
    const base = state.catalog?.youtube?.playerBase || "https://www.youtube-nocookie.com/embed/";
    const origin = /^https?:$/.test(window.location.protocol) && window.location.origin !== "null" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
    return `${base}${encodeURIComponent(id)}?rel=0&modestbranding=1&playsinline=1&enablejsapi=1${origin}`;
  }
  function ytMirrorHealth(id) { return state.health.results[`youtube:${id}`] || null; }
  function sortedYouTubeMirrors() {
    const mirrors = Array.isArray(state.catalog?.youtube?.mirrors) ? state.catalog.youtube.mirrors : [];
    const rank = (m) => {
      const h = ytMirrorHealth(m.id);
      if (!h) return 1;
      return h.ok ? 0 : 2;
    };
    return [...mirrors].sort((a, b) => {
      const diff = rank(a) - rank(b);
      if (diff) return diff;
      return Number(ytMirrorHealth(a.id)?.latencyMs ?? 999999) - Number(ytMirrorHealth(b.id)?.latencyMs ?? 999999);
    });
  }
  function pickYouTubeMirror() {
    const mirrors = sortedYouTubeMirrors();
    if (!mirrors.length) return null;
    if (state.yt.mirrorId) {
      const found = mirrors.find(m => m.id === state.yt.mirrorId);
      if (found && (!ytMirrorHealth(found.id) || ytMirrorHealth(found.id).ok)) return found;
    }
    const chosen = mirrors.find(m => !ytMirrorHealth(m.id) || ytMirrorHealth(m.id).ok) || mirrors[0];
    state.yt.mirrorId = chosen.id;
    return chosen;
  }
  function ytMirrorUrl(mirror, id) {
    if (!mirror || !id) return "";
    return `${String(mirror.watchBase || "").replace(/\/$/, "")}${encodeURIComponent(id)}`;
  }

  function youtubeViewHtml() {
    const yt = state.yt;
    const mirror = yt.mode === "mirror" ? pickYouTubeMirror() : null;
    const modeButtons = [
      { mode: "embed", label: "Embed", icon: "play" },
      { mode: "proxy", label: "Proxy", icon: "globe" },
      { mode: "mirror", label: "Mirror", icon: "layers" },
      { mode: "blank", label: "about:blank", icon: "external-link" }
    ].map(m => `<button type="button" class="mode-btn ${yt.mode === m.mode ? "is-active" : ""}" data-yt-action="mode" data-mode="${m.mode}">${icon(m.icon)}<span>${m.label}</span></button>`).join("");

    let stage = "";
    if (yt.error) {
      stage = `<div class="viewer-placeholder">${icon("alert-triangle")}<h3>Couldn't open that YouTube video</h3><p>${esc(yt.error)}</p><div class="cluster"><button type="button" class="btn btn-primary" data-yt-action="retry">${icon("refresh-cw")} Try again</button><button type="button" class="btn" data-yt-action="mode" data-mode="proxy">${icon("globe")} Use Proxy mode</button></div></div>`;
    } else if (!yt.videoId) {
      stage = `<div class="viewer-placeholder">${icon("play-circle")}<h3>${yt.loading ? "Searching YouTube…" : "Search or paste a YouTube link"}</h3><p>${yt.loading ? "Checking YouTube and the public Invidious/Piped instances." : "Paste a youtube.com or youtu.be link, a Shorts URL, or search by keywords. Embeds use youtube-nocookie.com with a strict referrer policy to prevent Error 153."}</p>${!yt.loading && !yt.query ? `<div class="chip-row">${SEARCH_SUGGESTIONS.map(q => `<button type="button" class="chip" data-yt-action="suggest" data-q="${attr(q)}">${icon("search")}${esc(q)}</button>`).join("")}</div>` : ""}</div>`;
    } else if (yt.mode === "embed") {
      stage = `<iframe class="viewer-frame" src="${attr(ytEmbedUrl(yt.videoId))}" title="YouTube video player" loading="eager" referrerpolicy="${attr(state.catalog?.youtube?.referrerPolicy || "strict-origin-when-cross-origin")}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen></iframe>`;
    } else if (yt.mode === "proxy") {
      const proxied = getProxyUrl(yt.currentUrl || ytWatchUrl(yt.videoId));
      stage = `<iframe class="viewer-frame" src="${attr(proxied.url)}" title="YouTube through the proxy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen></iframe>`;
    } else if (yt.mode === "mirror") {
      if (mirror) {
        stage = `<iframe class="viewer-frame" src="${attr(ytMirrorUrl(mirror, yt.videoId))}" title="YouTube mirror player via ${attr(mirror.name)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowfullscreen></iframe>`;
      } else {
        stage = `<div class="viewer-placeholder">${icon("layers")}<h3>No YouTube mirrors in the catalog</h3><p>Add public Invidious or Piped frontends to <span class="inline-code">catalog.json</span>, or switch back to Embed or Proxy.</p><div class="cluster"><button type="button" class="btn btn-primary" data-yt-action="mode" data-mode="embed">${icon("play")} Use Embed</button></div></div>`;
      }
    } else if (yt.mode === "blank") {
      stage = `<div class="viewer-placeholder">${icon("external-link")}<h3>Opened in a cloaked about:blank tab</h3><p>The video is playing inside a fake-titled <span class="inline-code">about:blank</span> wrapper. This tab stays on Nexus, so you can switch back any time.</p><div class="cluster"><button type="button" class="btn btn-primary" data-yt-action="open-blank">${icon("external-link")} Open again in about:blank</button><button type="button" class="btn" data-yt-action="mode" data-mode="embed">${icon("play")} Return to Embed</button></div></div>`;
    }

    const canFullscreen = Boolean(yt.videoId && !yt.error && (yt.mode === "embed" || yt.mode === "proxy" || (yt.mode === "mirror" && mirror)));
    const resultsHtml = yt.loading
      ? `<div class="card mt-4"><div class="card-title">${icon("loader", "icon spinner")} Searching YouTube <span class="spacer"></span><span class="badge">Auto-fallback</span></div><p class="small muted">Trying YouTube search, Piped APIs, and Invidious instances in parallel. The fastest healthy source wins.</p></div>`
      : (yt.results.length
        ? `<section class="mt-4" aria-label="YouTube search results">
            <div class="row-between" style="flex-wrap:wrap"><div><div class="eyebrow">${icon("play")} Search results</div><h2 style="font-size:17px;letter-spacing:-.02em">${esc(yt.query || "YouTube")}</h2></div><span class="badge badge-blue">${esc(yt.source || "YouTube")} • ${yt.results.length} result${yt.results.length === 1 ? "" : "s"}</span></div>
            <div class="result-grid">${yt.results.map(item => `
              <button type="button" class="result-card" data-yt-action="play" data-id="${attr(item.id)}" aria-label="Play ${attr(item.title)}">
                <span class="result-thumb"><img src="${attr(item.thumbnail || `https://i.ytimg.com/vi/${item.id}/mqdefault.jpg`)}" alt="" loading="lazy" referrerpolicy="no-referrer">${item.duration ? `<span class="duration">${esc(formatDuration(item.duration))}</span>` : ""}</span>
                <span class="result-title">${esc(item.title || "Untitled video")}</span>
                <span class="result-author">${esc(item.author || "YouTube")}</span>
              </button>`).join("")}</div>
          </section>`
        : (yt.error ? `<div class="notice is-warn mt-4">${icon("alert-triangle")}<div><strong>Search unavailable:</strong> ${esc(yt.error)} <button type="button" class="text-btn" data-yt-action="retry">Retry</button></div></div>` : ""));

    return `
      ${pageHeadHtml("YouTube Player & Search", "Paste a YouTube link or search keywords. Embeds use youtube-nocookie.com with a strict-origin referrer to prevent Error 153; public Invidious and Piped instances are automatic fallbacks.", `<button type="button" class="btn" data-action="open-blank-generic">${icon("external-link")} Open Portal in about:blank</button>`, "play")}
      <div class="viewer-shell">
        <div class="viewer-top">
          <div class="viewer-search">
            <input class="field" id="ytSearchInput" type="search" placeholder="Paste a YouTube link or search keywords..." value="${attr(yt.query)}" autocomplete="off" spellcheck="false" aria-label="YouTube link or search keywords">
            <button type="button" class="btn btn-primary" data-yt-action="search">${icon("search")} Search</button>
          </div>
        </div>
        <div class="viewer-toolbar">
          <div class="mode-switch" role="group" aria-label="Playback mode">${modeButtons}</div>
          <span class="spacer"></span>
          <button type="button" class="btn btn-sm" data-yt-action="open-external" ${yt.currentUrl ? "" : "disabled"} title="Opens inside the in-app proxy browser">${icon("globe")} Open in Browser</button>
          <button type="button" class="btn btn-sm" data-yt-action="snap" title="Capture the screen or this tab and send it to Multi-AI">${icon("camera")} Snap Active Tab</button>
          <button type="button" class="btn btn-sm" data-yt-action="fullscreen" ${canFullscreen ? "" : "disabled"}>${icon("maximize")} Full screen</button>
        </div>
        <div class="viewer-frame-wrap">${stage}</div>
        <div class="viewer-meta">
          <p>${yt.mode === "embed" ? "Playback: <strong>youtube-nocookie.com</strong> embed with <span class=\"inline-code\">referrerpolicy=\"strict-origin-when-cross-origin\"</span>. If a video is blocked by its owner, try Proxy or Mirror." : (yt.mode === "proxy" ? `Playback: proxied through your active node (<strong>${esc(getActiveProxyNode()?.name || "none")}</strong>). The Worker strips frame headers and rewrites paths for the iframe.` : (yt.mode === "mirror" && mirror ? `Playback: public mirror <strong>${esc(mirror.name)}</strong>. Health checks sort working mirrors first; use Next mirror if this one is slow.` : (yt.mode === "blank" ? "Playback: full-screen portal iframe inside a cloaked about:blank tab." : "Playback: choose Embed for the most reliable player.")))}</p>
          <div class="cluster">
            ${yt.mode === "mirror" ? `<button type="button" class="btn btn-sm" data-yt-action="next-mirror">${icon("refresh-cw")} Next mirror</button>` : ""}
            ${yt.videoId ? `<button type="button" class="btn btn-sm btn-soft" data-ai-action="explain-video" data-yt-id="${attr(yt.videoId)}">${icon("sparkles")} Ask AI about this video</button>` : ""}
          </div>
          <div class="link-row mt-2" aria-label="YouTube download tools">
            <span class="small muted">${icon("download", "icon icon-sm")} Download tools:</span>
            ${DOWNLOAD_LINKS.map(link => `<button type="button" class="btn btn-sm" data-open-url="${attr(link.url)}">${icon("external-link", "icon icon-sm")} ${esc(link.label)}</button>`).join("")}
          </div>
        </div>
        ${resultsHtml}
      </div>`;
  }

  function renderYouTubeView() {
    if (currentRoute() !== "youtube") return;
    cleanupFullscreenIn(dom.view);
    dom.view.innerHTML = youtubeViewHtml();
  }

  function findYouTubeResult(id) {
    return state.yt.results.find(item => item.id === id) || null;
  }

  async function runYouTubeSearch(query) {
    const q = clamp(String(query || "").trim(), 120);
    if (!q) { toast("Paste a YouTube link or enter keywords first.", "warn"); return; }
    const directId = extractYouTubeId(q);
    if (directId && (looksLikeUrl(q) || q === directId)) {
      state.yt.query = q;
      openYouTubeVideo(directId, { title: "YouTube video", author: "YouTube", consume: true });
      return;
    }
    state.yt.query = q;
    state.yt.loading = true;
    state.yt.error = "";
    state.yt.results = [];
    state.yt.source = "";
    renderYouTubeView();
    const res = await apiFetch(`/api/youtube/search?q=${encodeURIComponent(q)}`, { timeoutMs: 18000 });
    state.yt.loading = false;
    if (res.ok && res.data && res.data.ok) {
      state.yt.results = Array.isArray(res.data.items) ? res.data.items : [];
      state.yt.source = res.data.source || "YouTube";
      state.yt.error = "";
    } else {
      state.yt.error = res.data && res.data.error ? res.data.error : "YouTube search sources did not respond. Check the Worker, then try again.";
    }
    renderYouTubeView();
  }

  function openYouTubeVideo(id, options = {}) {
    const clean = extractYouTubeId(id) || (String(id || "").match(/^[A-Za-z0-9_-]{11}$/) ? String(id) : null);
    if (!clean) { toast("That is not a valid YouTube video id or link.", "warn"); return false; }
    if (options.consume !== false) {
      if (!consumeLaunch("launch")) return false;
    }
    state.yt.paramApplied = clean;
    state.yt.videoId = clean;
    state.yt.currentUrl = ytWatchUrl(clean);
    state.yt.mode = options.mode || "embed";
    state.yt.loading = false;
    state.yt.error = "";
    state.yt.mirrorId = "";
    addYouTubeRecent({ id: clean, title: options.title || "YouTube video", author: options.author || "YouTube", url: state.yt.currentUrl });
    if (options.query !== undefined) state.yt.query = options.query;
    if (currentRoute() === "youtube") renderYouTubeView();
    else navigate("youtube", { v: clean });
    return true;
  }

  function switchYouTubeMode(mode) {
    if (!["embed", "proxy", "mirror", "blank"].includes(mode)) return;
    if (mode === state.yt.mode) return;
    if ((mode === "proxy" || mode === "mirror" || mode === "blank") && !state.yt.currentUrl) {
      state.yt.mode = mode;
      renderYouTubeView();
      return;
    }
    if (mode === "proxy") {
      if (!consumeProxyOpen()) return;
    }
    state.yt.mode = mode;
    if (mode === "mirror") {
      const mirror = pickYouTubeMirror();
      if (mirror) state.yt.mirrorId = mirror.id;
    }
    if (mode === "blank") {
      openPortalInAboutBlank({
        route: "youtube",
        params: state.yt.videoId ? { v: state.yt.videoId } : { url: state.yt.currentUrl },
        redirectOriginal: false
      });
    }
    renderYouTubeView();
  }

  function nextYouTubeMirror() {
    const mirrors = sortedYouTubeMirrors();
    if (!mirrors.length) { toast("No YouTube mirrors are in the catalog.", "warn"); return; }
    const index = mirrors.findIndex(m => m.id === pickYouTubeMirror()?.id);
    const next = mirrors[(index + 1) % mirrors.length];
    state.yt.mirrorId = next.id;
    state.yt.mode = "mirror";
    renderYouTubeView();
    const health = ytMirrorHealth(next.id);
    toast(`Mirror: ${next.name}${health && !health.ok ? " (marked offline)" : ""}`, health && !health.ok ? "warn" : "info", 2200);
  }

  function openYouTubeExternal() {
    if (!state.yt.currentUrl) return;
    openInNexusBrowser(state.yt.currentUrl);
  }


  /* ---------- TikTok viewer ---------- */

  function extractTikTokId(value) {
    const text = String(value || "").trim();
    if (!text) return null;
    if (/^\d{8,25}$/.test(text)) return text;
    const patterns = [
      /\/video\/(\d{8,25})/i, /\/photo\/(\d{8,25})/i, /\/v\/(\d{8,25})/i,
      /\/embed\/v2\/(\d{8,25})/i, /\/embed\/(\d{8,25})/i, /\/player\/v1\/(\d{8,25})/i,
      /[?&](?:item_id|video_id|aweme_id|awemeId|photo_id)=(\d{8,25})/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return null;
  }
  function isTikTokUrl(value) {
    try { return new URL(normalizeUrl(value)).hostname.toLowerCase().endsWith("tiktok.com"); } catch { return false; }
  }
  function ttWatchUrl(id) { return `https://www.tiktok.com/video/${id}`; }
  function ttPlayerUrl(id) {
    const base = state.catalog?.tiktok?.playerBase || "https://www.tiktok.com/player/v1/";
    return `${base}${encodeURIComponent(id)}?music_info=1&description=1&autoplay=0`;
  }
  function ttEmbedUrl(id) {
    const base = state.catalog?.tiktok?.embedBase || "https://www.tiktok.com/embed/v2/";
    return `${base}${encodeURIComponent(id)}`;
  }
  function ttMediaUrl(rawUrl) {
    const url = String(rawUrl || "");
    if (!/^https?:\/\//i.test(url) || !state.proxyToken) return url;
    return `${apiUrl("/api/tiktok/media")}?url=${encodeURIComponent(url)}&pt=${encodeURIComponent(state.proxyToken)}`;
  }
  function ttProfileName(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    const direct = text.match(/^@([A-Za-z0-9_.]{2,24})$/);
    if (direct) return direct[1];
    if (/tiktok\.com/i.test(text)) {
      try {
        const path = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`).pathname;
        const found = path.match(/^\/@([A-Za-z0-9_.]{2,24})\/?$/);
        if (found) return found[1];
      } catch {}
    }
    return "";
  }
  function ttProfileUrl(name) {
    const base = state.catalog?.tiktok?.profileEmbedBase || "https://www.tiktok.com/embed/@";
    return `${base}${encodeURIComponent(String(name || "").replace(/^@/, ""))}`;
  }
  function clearTikTokSearchState() {
    const tt = state.tiktok;
    tt.results = [];
    tt.searchQuery = "";
    tt.resultsLoading = false;
    tt.resultsError = "";
    tt.resultsNext = null;
  }
  function ttMirrorHealth(id) { return state.health.results[`tiktok:${id}`] || null; }
  function sortedTikTokMirrors() {
    const mirrors = Array.isArray(state.catalog?.tiktok?.mirrors) ? state.catalog.tiktok.mirrors : [];
    const rank = (m) => { const h = ttMirrorHealth(m.id); return !h ? 1 : (h.ok ? 0 : 2); };
    return [...mirrors].sort((a, b) => rank(a) - rank(b) || Number(ttMirrorHealth(a.id)?.latencyMs ?? 999999) - Number(ttMirrorHealth(b.id)?.latencyMs ?? 999999));
  }

  function tiktokMetaHtml(info) {
    if (!info) return "";
    return `<div class="tiktok-meta ${info.cover ? "" : ""}">
      ${info.cover ? `<img src="${attr(info.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="row-icon">${icon("music")}</span>`}
      <div style="flex:1;min-width:0">
        <h3>${esc(info.title || "TikTok video")}</h3>
        <p>${esc(info.author || "TikTok")}${info.provider ? ` • ${esc(info.provider)}` : ""}</p>
        <div class="cluster mt-2">
          <button type="button" class="btn btn-xs" data-tt-action="open-external">${icon("globe")} Open in Browser</button>
          ${info.playUrl || info.hdUrl ? `<button type="button" class="btn btn-xs" data-tt-action="open-media" data-url="${attr(info.hdUrl || info.playUrl)}">${icon("video")} Open video file</button>` : ""}
        </div>
      </div>
    </div>`;
  }

  function reloadTikTokFrame() {
    if (currentRoute() !== "tiktok") return;
    const frame = document.querySelector(".tiktok-proxy-frame");
    if (!frame) return;
    try { frame.src = "about:blank"; } catch {}
    setTimeout(() => { if (currentRoute() === "tiktok") renderRoute({ preserveScroll: true }); }, 40);
  }
  function stopTikTokWatches() {
    const tt = state.tiktok;
    if (tt.proxyTimer) { clearTimeout(tt.proxyTimer); tt.proxyTimer = null; }
    if (tt.embedTimer1) { clearTimeout(tt.embedTimer1); tt.embedTimer1 = null; }
    if (tt.embedTimer2) { clearTimeout(tt.embedTimer2); tt.embedTimer2 = null; }
  }
  function showTikTokProxyNotice(text) {
    const notice = $("#ttGlitchNotice");
    if (!notice) return;
    notice.hidden = false;
    notice.innerHTML = `${icon("alert-triangle")}<div>${esc(text)}<div class="cluster mt-1"><button type="button" class="btn btn-sm" data-tt-action="retry-proxy">${icon("refresh-cw")} Reload TikTok</button><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="embed">${icon("play")} ${state.tiktok.profile && !state.tiktok.id ? "Profile card" : "Embedded player"}</button><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="mirror">${icon("play-circle")} Mirror player</button></div></div>`;
  }
  function tiktokWatchdog() {
    if (currentRoute() !== "tiktok") return;
    const tt = state.tiktok;
    stopTikTokWatches();
    if (tt.mode === "proxy") {
      const frame = document.querySelector(".tiktok-proxy-frame");
      if (!frame) return;
      const frameSrc = frame.getAttribute("src") || "";
      const onLogin = /tiktok\.com(?:%2F|\/)(?:login|signup)/i.test(frameSrc) || /\/login\b|\/signup\b/i.test(tt.currentUrl || "");
      tt.proxyState = "loading";
      if (onLogin) return;
      tt.proxyTimer = setTimeout(() => {
        if (currentRoute() !== "tiktok" || state.tiktok.mode !== "proxy") return;
        if (state.tiktok.proxyState === "loaded") return;
        showTikTokProxyNotice("TikTok is taking longer than usual in Proxy mode. You can keep waiting, or switch to Embed or Mirror below.");
      }, 12000);
      return;
    }
    if (tt.mode === "embed" && tt.id && !tt.profile) {
      tt.embedAlive = false;
      tt.embedReloaded = false;
      tt.embedTimer1 = setTimeout(() => {
        if (currentRoute() !== "tiktok" || state.tiktok.mode !== "embed" || !state.tiktok.id) return;
        if (state.tiktok.embedAlive) return;
        const frame = document.querySelector(".tiktok-embed-frame");
        if (frame && !state.tiktok.embedReloaded) {
          state.tiktok.embedReloaded = true;
          try { frame.src = ttEmbedUrl(state.tiktok.id); } catch {}
        }
        state.tiktok.embedTimer2 = setTimeout(() => {
          if (currentRoute() !== "tiktok" || state.tiktok.mode !== "embed") return;
          if (state.tiktok.embedAlive) return;
          const hint = document.getElementById("ttEmbedHint");
          if (hint) hint.hidden = false;
        }, 6000);
      }, 6000);
    }
  }

  function tiktokViewHtml() {
    const tt = state.tiktok;
    const info = tt.info;
    const id = tt.id || info?.id || null;
    const profile = tt.profile || "";
    const modeButtons = [
      { mode: "embed", label: "Embed", icon: "play" },
      { mode: "proxy", label: "Proxy", icon: "globe" },
      { mode: "mirror", label: "Mirror", icon: "layers" },
      { mode: "blank", label: "about:blank", icon: "external-link" }
    ].map(m => `<button type="button" class="mode-btn ${tt.mode === m.mode ? "is-active" : ""}" data-tt-action="mode" data-mode="${m.mode}">${icon(m.icon)}<span>${m.label}</span></button>`).join("");

    let stage = "";
    if (tt.loading) {
      stage = `<div class="viewer-placeholder">${icon("loader", "icon spinner")}<h3>Resolving your TikTok link…</h3><p>Checking the video ID, public mirror metadata, and direct playback URL. If the main app blocks this Worker's IP, Mirror mode will use the fallback player.</p></div>`;
    } else if (tt.error) {
      stage = `<div class="viewer-placeholder">${icon("alert-triangle")}<h3>Couldn't open that TikTok link</h3><p>${esc(tt.error)}</p><div class="cluster"><button type="button" class="btn btn-primary" data-tt-action="mode" data-mode="proxy">${icon("globe")} Try Proxy mode</button><button type="button" class="btn" data-tt-action="open-external" ${tt.currentUrl ? "" : "disabled"}>${icon("external-link")} Open on TikTok</button></div></div>`;
    } else if (!tt.currentUrl && !id && !profile && !tt.searchQuery) {
      stage = `<div class="viewer-placeholder">${icon("search")}<h3>Search TikTok videos, @usernames, or paste a link</h3><p>Type keywords to search TikTok videos by title and scroll the results, type an @username for the official TikTok profile card, or paste a video link to play it in TikTok's official player.</p><div class="chip-row"><button type="button" class="chip" data-tt-action="search-chip" data-q="funny cats">${icon("search")}funny cats</button><button type="button" class="chip" data-tt-action="search-chip" data-q="cooking hacks">${icon("search")}cooking hacks</button><button type="button" class="chip" data-tt-action="profile" data-profile="tiktok">${icon("user")}@tiktok</button><button type="button" class="chip" data-tt-action="video" data-id="6718335390845095173">${icon("play")}Try a sample video</button><button type="button" class="chip" data-tt-action="signin">${icon("user")}Sign in to TikTok</button><button type="button" class="chip" data-tt-action="signup">${icon("user-plus")}Create account</button></div></div>`;
    } else if (tt.mode === "embed") {
      if (id) {
        const player = info?.playerUrl || ttPlayerUrl(id);
        stage = `<div class="viewer-frame-wrap is-portrait"><iframe class="viewer-frame is-portrait-frame tiktok-embed-frame" src="${attr(player)}" title="TikTok video player" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; pointer-lock; gamepad" allowfullscreen></iframe></div>${tiktokMetaHtml(info)}`;
      } else if (profile) {
        stage = `<div class="viewer-frame-wrap tiktok-profile-wrap"><iframe class="viewer-frame tiktok-profile-frame" src="${attr(ttProfileUrl(profile))}" title="TikTok profile @${attr(profile)}" loading="eager" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
      } else if (tt.searchQuery) {
        const list = Array.isArray(tt.results) ? tt.results : [];
        const rows = list.map(item => item && item.type === "profile"
          ? `<button type="button" class="tt-result" data-tt-action="result-profile" data-handle="${attr(item.handle)}"><span class="tt-result-thumb">${icon("user")}</span><span class="tt-result-text"><strong>${esc(item.title || `@${item.handle}`)}</strong><span class="tt-result-sub">Profile card${item.snippet ? ` • ${esc(item.snippet)}` : ""}</span></span><span class="tt-result-play">${icon("arrow-right")}</span></button>`
          : `<button type="button" class="tt-result" data-tt-action="result-video" data-id="${attr(item.id)}"><span class="tt-result-thumb">${icon("play")}</span><span class="tt-result-text"><strong>${esc(item.title || "TikTok video")}</strong><span class="tt-result-sub">${item.author ? esc(item.author) : "TikTok video"}${item.snippet ? ` • ${esc(item.snippet)}` : ""}</span></span><span class="tt-result-play">${icon("play-circle")}</span></button>`).join("");
        let body = "";
        if (tt.resultsLoading && !list.length) body = `<div class="empty-state">${icon("loader", "icon spinner")}<h3>Searching TikTok videos…</h3><p>Looking for “${esc(tt.searchQuery)}” by title.</p></div>`;
        else if (tt.resultsError && !list.length) body = `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>TikTok search failed:</strong> ${esc(tt.resultsError)} <button type="button" class="text-btn" data-tt-action="retry-search">Retry</button></div></div>`;
        else if (!list.length) body = `<div class="empty-state">${icon("search")}<h3>No TikTok videos found for “${esc(tt.searchQuery)}”</h3><p>Try fewer or different words, an @username, or paste a video link.</p></div>`;
        else body = `<div class="tt-results" role="list">${rows}</div>`;
        const warn = tt.resultsError && list.length ? `<div class="notice is-warn mt-3">${icon("alert-triangle")}<div><strong>More results did not load:</strong> ${esc(tt.resultsError)} <button type="button" class="text-btn" data-tt-action="retry-search">Retry</button></div></div>` : "";
        const moreBtn = list.length && tt.resultsNext != null ? `<button type="button" class="btn" data-tt-action="more-results" ${tt.resultsLoading ? "disabled" : ""}>${icon(tt.resultsLoading ? "loader" : "plus", tt.resultsLoading ? "icon spinner" : "icon")} ${tt.resultsLoading ? "Loading…" : "Show more videos"}</button>` : "";
        const more = list.length ? `<div class="cluster mt-3">${moreBtn}<span class="small muted">${list.length} result${list.length === 1 ? "" : "s"} • scroll the list</span></div>` : "";
        stage = `<div class="card tiktok-search-card"><div class="row-between" style="flex-wrap:wrap"><div class="card-title" style="margin:0">${icon("search")} TikTok videos for “${esc(tt.searchQuery)}”</div><button type="button" class="btn btn-sm" data-tt-action="clear-search">${icon("x")} Clear search</button></div><div class="mt-3">${body}</div>${warn}${more}</div>`;
      } else {
        stage = `<div class="viewer-placeholder">${icon("play-circle")}<h3>Paste a video link to play it</h3><p>Use a <span class="inline-code">tiktok.com/@user/video/…</span> link for the official player, or type an @username for the profile card.</p><div class="cluster"><button type="button" class="btn btn-primary" data-tt-action="mode" data-mode="proxy">${icon("globe")} Use Proxy mode</button></div></div>`;
      }
    } else if (tt.mode === "proxy") {
      const target = tt.currentUrl || (id ? ttWatchUrl(id) : "https://www.tiktok.com/");
      const wide = typeof window !== "undefined" && window.innerWidth >= 900;
      const onLogin = /^https:\/\/(?:www\.)?tiktok\.com\/(?:login|signup)/i.test(target);
      const onSignup = /^https:\/\/(?:www\.)?tiktok\.com\/signup/i.test(target);
      const proxied = getProxyUrl(target, { ua: wide ? "desktop" : "mobile" });
      const signinNote = onSignup
        ? `<div class="notice is-info">${icon("info")}<div><strong>Creating a TikTok account:</strong> choose <em>Use phone or email</em> and follow TikTok's steps right here in Proxy mode. If TikTok shows a “Get the full app experience” banner, tap <em>Not now</em>. You stay inside Nexus — social buttons (like Continue with Apple) switch to the phone / email form, because popups are blocked on proxied pages. Already have an account? <button type="button" class="text-btn" data-tt-action="signin">Log in instead</button></div></div>`
        : onLogin
          ? `<div class="notice is-info">${icon("info")}<div><strong>Signing in on TikTok:</strong> choose <em>Use phone / email / username</em>${wide ? " or the QR code" : ""} right here in Proxy mode. You stay inside Nexus — the Google, Apple and Facebook buttons switch to the email / username form, because Google blocks its popup on proxied pages (Error 400: origin_mismatch). No TikTok account yet? <button type="button" class="text-btn" data-tt-action="signup">Sign up</button> or use the Sign up link at the bottom to create one.</div></div>`
          : "";
      stage = `<div class="notice is-warn tiktok-glitch-notice" id="ttGlitchNotice" hidden>${icon("alert-triangle")}<div>TikTok is being glitchy right now, so Nexus is retrying it for you. If it still will not load, the players below keep going. <div class="cluster mt-1"><button type="button" class="btn btn-sm" data-tt-action="retry-proxy">${icon("refresh-cw")} Reload TikTok</button><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="embed">${icon("play")} ${profile && !id ? "Profile card" : "Embedded player"}</button><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="mirror">${icon("play-circle")} Mirror player</button></div></div></div>${signinNote}<div class="viewer-frame-wrap tiktok-proxy-wrap"><iframe class="viewer-frame tiktok-proxy-frame" src="${attr(proxied.url)}" title="TikTok through the header-stripping proxy" scrolling="yes" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
    } else if (tt.mode === "mirror") {
      const media = info?.hdUrl || info?.playUrl || "";
      if (id && media) {
        const videoSrc = ttMediaUrl(media);
        stage = `<div class="viewer-frame-wrap is-portrait"><video class="tiktok-video" controls playsinline preload="metadata" ${info.cover ? `poster="${attr(info.cover)}"` : ""} src="${attr(videoSrc)}" onerror="this.insertAdjacentHTML('afterend','<div class=&quot;notice is-warn mt-2&quot;>This mirror video did not load. Try Embed or open the same video in Proxy.<div class=&quot;cluster mt-2&quot;><button type=&quot;button&quot; class=&quot;btn btn-sm&quot; data-tt-action=&quot;mode&quot; data-mode=&quot;embed&quot;>Try Embed</button><button type=&quot;button&quot; class=&quot;btn btn-sm&quot; data-tt-action=&quot;mode&quot; data-mode=&quot;proxy&quot;>Open in Proxy</button></div></div>')">Your browser cannot play this video.</video><div class="cluster mt-2"><a class="btn btn-sm" href="${attr(videoSrc)}" target="_blank" rel="noopener">${icon("video")} Open video file</a><a class="btn btn-sm btn-primary" href="${attr(videoSrc)}" download="nexus-tiktok-video.mp4" target="_blank" rel="noopener">${icon("download")} Download video</a></div>${tiktokMetaHtml(info)}</div>`;
      } else if (id) {
        stage = `<div class="viewer-placeholder">${icon("layers")}<h3>Mirror link not available</h3><p>TikTok's public mirror resolvers are rate-limited right now, so no direct MP4 was returned. The official TikTok player works — play this video in Embed mode instead.</p><div class="cluster"><button type="button" class="btn btn-primary" data-tt-action="mode" data-mode="embed">${icon("play")} Play in official player</button><button type="button" class="btn" data-tt-action="resolve-mirror">${icon("refresh-cw")} Try mirror again</button><button type="button" class="btn" data-tt-action="mode" data-mode="proxy">${icon("globe")} Open in Proxy</button></div></div>`;
      } else {
        stage = `<div class="viewer-placeholder">${icon("layers")}<h3>Mirror mode needs a video link</h3><p>Mirror playback uses public TikTok viewer/mirror APIs for individual videos. Paste a video link, or use Proxy for profiles and searches.</p><div class="cluster"><button type="button" class="btn btn-primary" data-tt-action="mode" data-mode="proxy">${icon("globe")} Use Proxy mode</button></div></div>`;
      }
    } else if (tt.mode === "blank") {
      stage = `<div class="viewer-placeholder">${icon("external-link")}<h3>Opened in a cloaked about:blank tab</h3><p>The TikTok viewer is open inside a fake-titled about:blank wrapper in the new tab. This tab stays on Nexus.</p><div class="cluster"><button type="button" class="btn btn-primary" data-tt-action="open-blank">${icon("external-link")} Open again in about:blank</button><button type="button" class="btn" data-tt-action="mode" data-mode="embed">${icon("play")} Return to Embed</button></div></div>`;
    }

    const canFullscreen = /viewer-frame-wrap/.test(stage);
    return `
      ${pageHeadHtml("TikTok", "Search TikTok videos by title or keywords and play them in TikTok's official player, open @usernames as their official TikTok profile card, or paste a video link. Proxy mode still opens TikTok.com in the Worker proxy.", "", "music")}
      <div class="viewer-shell">
        <div class="viewer-top">
          <div class="viewer-search">
            <input class="field" id="ttInput" type="search" placeholder="Search TikTok videos by title, @username, or paste a link..." value="${attr(tt.query)}" autocomplete="off" spellcheck="false" aria-label="Search TikTok videos, username, or video link">
            <button type="button" class="btn btn-primary" data-tt-action="search" data-tt-search="search">${icon("search")} Search TikTok</button>
            <button type="button" class="btn" data-tt-action="search" data-tt-search="videos">${icon("play")} Open link</button>
          </div>
        </div>
        <div class="viewer-toolbar">
          <div class="mode-switch" role="group" aria-label="Playback mode">${modeButtons}</div>
          <span class="spacer"></span>
          <button type="button" class="btn btn-sm" data-tt-action="signin" title="Sign in to TikTok — opens TikTok's login page in Proxy mode">${icon("user")} Sign in</button>
          <button type="button" class="btn btn-sm" data-tt-action="signup" title="Create a TikTok account — opens TikTok's sign-up page in Proxy mode">${icon("user-plus")} Sign up</button>
          <button type="button" class="btn btn-sm" data-tt-action="open-external" ${(tt.currentUrl || tt.searchQuery) ? "" : "disabled"}>${icon("globe")} Open in Browser</button>
          <button type="button" class="btn btn-sm" data-tt-action="snap" ${canUseAI() && tt.currentUrl ? "" : "disabled"} title="${canUseAI() ? "Capture the screen or this tab and send it to Multi-AI" : "Snap Active Tab is available on C-Tier and above"}">${icon("camera")} Snap Active Tab</button>
          <button type="button" class="btn btn-sm" data-tt-action="fullscreen" ${canFullscreen ? "" : "disabled"}>${icon("maximize")} Full screen</button>
        </div>
        <div class="${tt.mode === "embed" && id ? "" : ""}">${stage}</div>
        ${tt.mode === "embed" && id && !profile ? `<div class="notice is-warn mt-2" id="ttEmbedHint" hidden>${icon("info")}<div><strong>TikTok's player has not answered yet.</strong> If it stays blank, try the Mirror or Proxy mode. <div class="cluster mt-2"><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="mirror">${icon("play-circle")} Mirror player</button><button type="button" class="btn btn-sm" data-tt-action="mode" data-mode="proxy">${icon("globe")} Proxy mode</button></div></div></div>` : ""}
        <div class="viewer-meta">
          <p>${tt.mode === "embed" ? (profile && !id ? `Playback: TikTok's official profile card for <strong>@${esc(profile)}</strong> (tiktok.com/embed/@${esc(profile)}).` : (tt.searchQuery && !id && !profile ? `Search: videos found in public Bing video results for “${esc(tt.searchQuery)}”. Pick a video to play it in TikTok's official player.` : "Playback: TikTok's official player embed (tiktok.com/player). If a video is private or region-locked, TikTok says so inside the player.")) : (tt.mode === "proxy" ? `Playback: TikTok.com through <strong>${esc(getActiveProxyNode()?.name || "your active node")}</strong>. TikTok limits some datacenter addresses, so its own page can show a "Page not available" notice here; the official player and profile card above keep working.` : (tt.mode === "mirror" ? "Playback: direct mirror video from a public mirror API. Mirror sources are health-checked daily; if one fails, the next mode is a one-click switch." : "Playback: full-screen portal iframe inside a cloaked about:blank tab."))}</p>
          <div class="cluster">
            ${(tt.searchQuery && tt.results && tt.results.length && (id || profile)) ? `<button type="button" class="btn btn-sm" data-tt-action="back-results">${icon("arrow-left")} Back to results</button>` : ""}
            ${tt.currentUrl ? `<span class="badge ${tt.info?.playUrl ? "badge-green" : (profile && !id ? "badge-purple" : "badge-blue")}">${tt.info?.playUrl ? "Mirror ready" : (id ? "Official player" : (profile ? "Profile card" : (tt.currentUrl.includes("/search") ? "Proxy search" : "Proxy mode")))}</span>` : (tt.searchQuery ? `<span class="badge badge-blue">Search results</span>` : "")}
            ${tt.query ? `<button type="button" class="btn btn-sm btn-soft" data-ai-action="explain-tiktok">${icon("sparkles")} Ask AI about this link</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  function renderTikTokView() {
    if (currentRoute() !== "tiktok") return;
    stopTikTokWatches();
    cleanupFullscreenIn(dom.view);
    dom.view.innerHTML = tiktokViewHtml();
    setTimeout(tiktokWatchdog, 0);
  }

  function ensureTikTokLaunch(key) {
    if (state.tiktok.consumedLaunch === key) return true;
    if (!consumeLaunch("launch")) return false;
    state.tiktok.consumedLaunch = key;
    return true;
  }
  function ensureTikTokProxyPage(key) {
    if (state.tiktok.consumedProxy === key) return true;
    if (!consumeLaunch("proxy")) return false;
    state.tiktok.consumedProxy = key;
    return true;
  }

  function handleTikTokSubmit(query) {
    const q = clamp(String(query || "").trim(), 500);
    if (!q) { toast("Paste a TikTok link or @username first.", "warn"); return; }
    state.tiktok.query = q;
    state.tiktok.paramKey = "";
    state.tiktok.error = "";
    state.tiktok.info = null;
    state.tiktok.profile = "";
    clearTikTokSearchState();
    state.tiktok.loading = false;
    state.tiktok.consumedLaunch = "";
    state.tiktok.consumedProxy = "";
    const id = extractTikTokId(q);
    const bareHandle = (!id && !looksLikeUrl(q)) ? q.match(/^@?([A-Za-z0-9_.]{2,24})$/) : null;
    const profile = id ? "" : (ttProfileName(q) || (bareHandle ? bareHandle[1] : ""));
    if (id) {
      state.tiktok.id = id;
      state.tiktok.currentUrl = ttWatchUrl(id);
      state.tiktok.mode = "embed";
    } else if (looksLikeUrl(q)) {
      const norm = normalizeUrl(q);
      if (!isTikTokUrl(norm)) { toast("Use a tiktok.com link, an @username, or keywords to search through the proxy.", "warn"); return; }
      state.tiktok.id = extractTikTokId(norm);
      state.tiktok.currentUrl = norm;
      state.tiktok.profile = state.tiktok.id ? "" : ttProfileName(norm);
      state.tiktok.mode = (state.tiktok.id || state.tiktok.profile) ? "embed" : "proxy";
    } else if (profile) {
      state.tiktok.id = null;
      state.tiktok.profile = profile;
      state.tiktok.query = `@${profile}`;
      state.tiktok.currentUrl = `https://www.tiktok.com/@${profile}`;
      state.tiktok.mode = "embed";
    } else {
      state.tiktok.id = null;
      state.tiktok.currentUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`;
      state.tiktok.mode = "proxy";
    }
    processTikTokEntry();
  }

  function runTikTokSearch(query, kind = "accounts") {
    const q = clamp(String(query || "").trim(), 200);
    if (!q) { toast("Type a username first.", "warn"); return; }
    state.tiktok.error = "";
    state.tiktok.info = null;
    state.tiktok.profile = "";
    clearTikTokSearchState();
    state.tiktok.loading = false;
    state.tiktok.consumedLaunch = "";
    state.tiktok.consumedProxy = "";
    state.tiktok.paramKey = "";
    const handle = q.match(/^@?([\w.]{2,24})$/);
    if (handle && (kind !== "videos" || /^@/.test(q))) {
      state.tiktok.query = `@${handle[1]}`;
      state.tiktok.id = null;
      state.tiktok.profile = handle[1];
      state.tiktok.currentUrl = `https://www.tiktok.com/@${handle[1]}`;
      state.tiktok.mode = "embed";
      processTikTokEntry();
      return;
    }
    if (looksLikeUrl(q)) { handleTikTokSubmit(q); return; }
    if (kind === "videos") { handleTikTokSubmit(q); return; }
    const accountQuery = q.replace(/^@+/, "").replace(/\s+/g, " ").trim();
    if (!accountQuery) { toast("Type a username first.", "warn"); return; }
    state.tiktok.id = null;
    if (kind === "accounts" && /^[A-Za-z0-9_.]{2,24}$/.test(accountQuery)) {
      state.tiktok.query = `@${accountQuery}`;
      state.tiktok.profile = accountQuery;
      state.tiktok.currentUrl = `https://www.tiktok.com/@${accountQuery}`;
      state.tiktok.mode = "embed";
    } else {
      state.tiktok.query = accountQuery;
      state.tiktok.currentUrl = `https://www.tiktok.com/search/user?q=${encodeURIComponent(accountQuery)}`;
      state.tiktok.mode = "proxy";
    }
    processTikTokEntry();
  }

  function runTikTokMainSearch(query) {
    const q = clamp(String(query || "").trim(), 500);
    if (!q) { toast("Search TikTok videos by title, type @username, or paste a link.", "warn"); return; }
    if (extractTikTokId(q) || looksLikeUrl(q) || /^@[A-Za-z0-9_.]{2,24}$/.test(q)) { handleTikTokSubmit(q); return; }
    searchTikTokVideos(q, false);
  }

  async function searchTikTokVideos(query, more = false) {
    const q = clamp(String(query || "").trim(), 120);
    if (!q) { toast("Type what you want to search on TikTok.", "warn"); return; }
    const tt = state.tiktok;
    if (more && (tt.resultsLoading || tt.resultsNext == null)) return;
    if (!more) {
      tt.searchQuery = q;
      tt.results = [];
      tt.resultsNext = null;
      tt.resultsError = "";
    }
    tt.mode = "embed";
    tt.id = null;
    tt.profile = "";
    tt.info = null;
    tt.currentUrl = "";
    tt.query = q;
    tt.loading = false;
    tt.error = "";
    tt.resultsLoading = true;
    tt.resultsError = "";
    renderTikTokView();
    const offset = more ? (Number(tt.resultsNext) || 0) : 0;
    const res = await apiFetch(`/api/tiktok/search?q=${encodeURIComponent(q)}&offset=${offset}`, { timeoutMs: 18000 });
    if (state.tiktok.searchQuery !== q) return;
    const current = state.tiktok;
    current.resultsLoading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.items)) {
      const seen = new Set((current.results || []).map(item => item && item.type === "profile" ? `profile:${String(item.handle || "").toLowerCase()}` : `video:${item && item.id}`));
      const fresh = res.data.items.filter(item => {
        if (!item || typeof item !== "object") return false;
        if (item.type === "profile") {
          const handle = String(item.handle || "").replace(/^@/, "");
          if (!/^[A-Za-z0-9_.]{2,24}$/.test(handle) || seen.has(`profile:${handle.toLowerCase()}`)) return false;
          seen.add(`profile:${handle.toLowerCase()}`);
          item.handle = handle;
          return true;
        }
        if (item.type === "video") {
          if (!/^\d{8,25}$/.test(String(item.id || "")) || seen.has(`video:${item.id}`)) return false;
          seen.add(`video:${item.id}`);
          return true;
        }
        return false;
      });
      current.results = (current.results || []).concat(fresh);
      current.resultsNext = res.data.nextOffset == null ? null : Number(res.data.nextOffset);
      if (more && !fresh.length) current.resultsNext = null;
      current.resultsError = "";
    } else {
      current.resultsError = (res.data && res.data.error) || (res.networkError ? "Could not reach the Worker to search TikTok." : "TikTok search did not answer. Try again in a moment.");
    }
    renderTikTokView();
  }

  async function fillTikTokOembed(info) {
    if (!info || !info.id) return info;
    try {
      const o = await fetchWithTimeout(`https://www.tiktok.com/oembed?url=${encodeURIComponent(ttWatchUrl(info.id))}`, { headers: { Accept: "application/json" } }, 4000)
        .then(r => r.ok ? r.json() : null).catch(() => null);
      if (o && !o.error) {
        if (o.title) info.title = clamp(o.title, 300);
        if (o.author_name) info.author = clamp(`@${String(o.author_name).replace(/^@/, "")}`, 80);
        if (typeof o.thumbnail_url === "string") info.cover = o.thumbnail_url.slice(0, 1000);
        if (info.title || info.author || info.cover) info.provider = "TikTok oEmbed";
      }
    } catch {}
    return info;
  }
  async function resolveTikTokInfo(id, currentUrl, options = {}) {
    if (state.tiktok.loading) return;
    state.tiktok.loading = true;
    state.tiktok.error = "";
    renderTikTokView();
    const endpoint = id ? `?id=${encodeURIComponent(id)}` : `?url=${encodeURIComponent(currentUrl || "")}`;
    const res = await apiFetch(`/api/tiktok/resolve${endpoint}`, { timeoutMs: 18000 });
    state.tiktok.loading = false;
    if (res.ok && res.data && res.data.ok) {
      const info = res.data;
      if (info.id && (!info.author || !info.cover || !info.title || info.title === "TikTok video")) await fillTikTokOembed(info);
      state.tiktok.id = info.id;
      state.tiktok.profile = "";
      state.tiktok.info = info;
      state.tiktok.currentUrl = info.watchUrl || currentUrl;
      state.tiktok.mode = options.modeAfter || "embed";
      state.tiktok.error = "";
      addTikTokRecent(info);
      logClient("ok", `TikTok resolved via ${info.provider || "resolver"}`);
    } else {
      const message = res.data && res.data.error ? res.data.error : (res.networkError ? "Could not reach the Worker to resolve this TikTok link." : "Could not resolve this TikTok link.");
      if (id && /^\d{8,25}$/.test(String(id))) {
        state.tiktok.info = {
          id, watchUrl: ttWatchUrl(id), playerUrl: ttPlayerUrl(id), embedUrl: ttEmbedUrl(id),
          title: "TikTok video", author: "", cover: "", playUrl: "", hdUrl: "", provider: "Direct embed"
        };
        await fillTikTokOembed(state.tiktok.info);
        state.tiktok.currentUrl = state.tiktok.info.watchUrl;
        state.tiktok.mode = "embed";
        state.tiktok.error = "";
        addTikTokRecent(state.tiktok.info);
        toast(message, "warn", 3600);
      } else {
        state.tiktok.error = message;
      }
    }
    renderTikTokView();
  }

  async function processTikTokEntry() {
    let currentUrl = state.tiktok.currentUrl || "";
    let id = state.tiktok.id || extractTikTokId(currentUrl);
    if (!currentUrl && state.tiktok.query) {
      const q = state.tiktok.query;
      const parsedId = extractTikTokId(q);
      if (parsedId) { id = parsedId; currentUrl = ttWatchUrl(parsedId); state.tiktok.currentUrl = currentUrl; state.tiktok.id = parsedId; }
      else if (looksLikeUrl(q) && isTikTokUrl(q)) { currentUrl = normalizeUrl(q); state.tiktok.currentUrl = currentUrl; state.tiktok.id = extractTikTokId(currentUrl); id = state.tiktok.id; }
      else if (ttProfileName(q)) { const name = ttProfileName(q); currentUrl = `https://www.tiktok.com/@${name}`; state.tiktok.currentUrl = currentUrl; state.tiktok.profile = name; }
      else { currentUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`; state.tiktok.currentUrl = currentUrl; }
    }
    if (!currentUrl) { toast("Paste a TikTok link or @username first.", "warn"); return; }
    const isSearch = /\/search(?:\/|\?|$)/i.test(currentUrl) || /[?&]q=/.test(currentUrl);
    const isProfile = /tiktok\.com\/@[^/]+\/?(?:\?|$)/i.test(currentUrl);
    const looksLikeVideoLink = !isSearch && !isProfile && /tiktok\.com/i.test(currentUrl);
    if (id || looksLikeVideoLink) {
      state.tiktok.profile = "";
      if (!ensureTikTokLaunch(currentUrl)) { renderTikTokView(); return; }
      if (!id) await resolveTikTokInfo(null, currentUrl, { modeAfter: "embed" });
      else await resolveTikTokInfo(id, currentUrl, { modeAfter: "embed" });
      return;
    }
    const profileName = ttProfileName(currentUrl) || state.tiktok.profile || "";
    if (profileName) {
      state.tiktok.id = null;
      state.tiktok.info = null;
      state.tiktok.loading = false;
      state.tiktok.error = "";
      state.tiktok.profile = profileName;
      state.tiktok.currentUrl = `https://www.tiktok.com/@${profileName}`;
      state.tiktok.query = `@${profileName}`;
      state.tiktok.mode = "embed";
      renderTikTokView();
      return;
    }
    if (!ensureTikTokProxyPage(currentUrl)) { renderTikTokView(); return; }
    state.tiktok.loading = false;
    state.tiktok.error = "";
    state.tiktok.info = null;
    state.tiktok.id = null;
    state.tiktok.profile = "";
    if (state.tiktok.mode === "embed") state.tiktok.mode = "proxy";
    renderTikTokView();
  }

  function switchTikTokMode(mode) {
    if (!["embed", "proxy", "mirror", "blank"].includes(mode)) return;
    if (mode === state.tiktok.mode) return;
    const id = state.tiktok.id || state.tiktok.info?.id || null;
    if (mode === "proxy") {
      if (!state.tiktok.currentUrl && state.tiktok.searchQuery) state.tiktok.currentUrl = `https://www.tiktok.com/search?q=${encodeURIComponent(state.tiktok.searchQuery)}`;
      if (!state.tiktok.currentUrl) { state.tiktok.mode = "proxy"; renderTikTokView(); return; }
      const key = state.tiktok.currentUrl;
      if (state.tiktok.consumedProxy !== key) {
        if (!consumeProxyOpen()) return;
        state.tiktok.consumedProxy = key;
      }
      state.tiktok.mode = "proxy";
      renderTikTokView();
      return;
    }
    if (mode === "mirror") {
      state.tiktok.mode = "mirror";
      renderTikTokView();
      if (id && (!state.tiktok.info || !state.tiktok.info.playUrl || state.tiktok.info.id !== id)) {
        resolveTikTokInfo(id, state.tiktok.currentUrl || ttWatchUrl(id), { modeAfter: "mirror" });
      }
      return;
    }
    if (mode === "blank") {
      state.tiktok.mode = "blank";
      const target = state.tiktok.info?.watchUrl || state.tiktok.currentUrl;
      if (target) {
        openPortalInAboutBlank({
          route: "tiktok",
          params: id ? { url: state.tiktok.info?.watchUrl || ttWatchUrl(id) } : { url: target },
          redirectOriginal: false
        });
      }
      renderTikTokView();
      return;
    }
    state.tiktok.mode = mode;
    renderTikTokView();
  }

  function openTikTokExternal() {
    let target = state.tiktok.info?.watchUrl || state.tiktok.currentUrl;
    if (!target && state.tiktok.searchQuery) target = `https://www.tiktok.com/search?q=${encodeURIComponent(state.tiktok.searchQuery)}`;
    if (!target) return;
    openInNexusBrowser(target);
  }


  /* ---------- Music: full songs (Audius + Internet Archive, no keys) ---------- */

  function musicKey(song) { return song ? `${song.source}:${song.id}` : ""; }
  function normalizeMusicSong(raw) {
    if (!raw || typeof raw !== "object") return null;
    const source = raw.source === "archive" ? "archive" : (raw.source === "audius" ? "audius" : (raw.source === "radio" ? "radio" : ""));
    if (!source || !raw.id) return null;
    const artwork = String(raw.artwork || "");
    const pageUrl = String(raw.pageUrl || "");
    const direct = String(raw.direct || "");
    if (source === "radio" && !/^https:\/\//i.test(direct)) return null;
    return {
      source,
      id: clamp(raw.id, 320),
      title: clamp(raw.title || "Untitled", 220),
      artist: clamp(raw.artist || "", 140),
      album: clamp(raw.album || "", 140),
      duration: Math.max(0, Math.round(Number(raw.duration) || 0)),
      artwork: /^https:\/\//i.test(artwork) ? artwork.slice(0, 500) : "",
      year: clamp(String(raw.year || ""), 8),
      pageUrl: /^https:\/\//i.test(pageUrl) ? pageUrl.slice(0, 500) : "",
      direct: /^https:\/\//i.test(direct) ? direct.slice(0, 600) : ""
    };
  }
  function musicSourceLabel(source) { return source === "archive" ? "Internet Archive" : (source === "audius" ? "Audius" : (source === "radio" ? "Live radio" : "Music")); }
  function formatMusicTime(seconds) {
    const n = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  function musicStreamUrl(song) {
    const s = normalizeMusicSong(song);
    if (!s) return "";
    if (s.source === "radio") return s.direct || "";
    if (state.proxyToken) {
      if (s.source === "audius") return apiUrl(`/api/music/stream?src=audius&id=${encodeURIComponent(s.id)}&pt=${encodeURIComponent(state.proxyToken)}`);
      const slash = s.id.indexOf("/");
      const item = slash > 0 ? s.id.slice(0, slash) : s.id;
      const file = slash > 0 ? s.id.slice(slash + 1) : "";
      return apiUrl(`/api/music/stream?src=archive&item=${encodeURIComponent(item)}&file=${encodeURIComponent(file)}&pt=${encodeURIComponent(state.proxyToken)}`);
    }
    return s.direct || "";
  }
  function musicArtHtml(song, cls = "song-art") {
    const url = song && /^https:\/\//i.test(song.artwork || "") ? song.artwork : "";
    const fallback = `<span class="song-art song-art-fallback" aria-hidden="true">${icon("music")}</span>`;
    if (!url) return fallback;
    return `<span class="song-art-box"><img class="${attr(cls)}" src="${attr(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('is-broken')">${fallback}</span>`;
  }
  function musicAudioDuration() {
    const d = musicAudio ? Number(musicAudio.duration) : 0;
    return Number.isFinite(d) && d > 0 ? d : 0;
  }
  function musicDurationSeconds() { return musicAudioDuration() || Math.max(0, Number(state.player.duration) || 0); }
  function musicProgressPct() {
    const d = musicDurationSeconds();
    if (!d) return 0;
    return Math.max(0, Math.min(100, ((Number(state.player.currentTime) || 0) / d) * 100));
  }
  function repairPlayerState() {
    if (!Array.isArray(state.player.queue)) state.player.queue = [];
    state.player.queue = state.player.queue.map(normalizeMusicSong).filter(Boolean).slice(0, 80);
    if (state.player.current) state.player.current = normalizeMusicSong(state.player.current);
    if (state.player.index < -1 || state.player.index >= state.player.queue.length) state.player.index = -1;
    if (!["off", "all", "one"].includes(state.player.repeat)) state.player.repeat = "off";
    const vol = Number(state.player.volume);
    state.player.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.9;
  }
  function loadMusicState() {
    const savedQueue = lsGet(LS.musicQueue, null);
    if (savedQueue && typeof savedQueue === "object") {
      state.player.queue = Array.isArray(savedQueue.queue) ? savedQueue.queue.map(normalizeMusicSong).filter(Boolean).slice(0, 80) : [];
      state.player.index = Math.max(-1, Math.min(state.player.queue.length - 1, Math.floor(Number(savedQueue.index) || -1)));
      state.player.shuffle = Boolean(savedQueue.shuffle);
      state.player.repeat = ["off", "all", "one"].includes(savedQueue.repeat) ? savedQueue.repeat : "off";
      const vol = Number(savedQueue.volume);
      state.player.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.9;
      state.player.muted = Boolean(savedQueue.muted);
      state.player.restoredTime = Math.max(0, Number(savedQueue.position) || 0);
      state.player.currentTime = state.player.restoredTime;
      const currentKey = String(savedQueue.currentKey || "");
      state.player.current = state.player.queue.find(s => musicKey(s) === currentKey) || state.player.queue[state.player.index] || null;
      if (state.player.current && state.player.index < 0) state.player.index = Math.max(0, state.player.queue.findIndex(s => musicKey(s) === musicKey(state.player.current)));
      state.player.duration = state.player.current ? state.player.current.duration || 0 : 0;
    }
    const savedPlaylists = lsGet(LS.musicPlaylists, []);
    state.musicPlaylists = Array.isArray(savedPlaylists) ? savedPlaylists.filter(p => p && p.id && p.name).slice(0, 40).map(p => ({
      id: String(p.id), name: clamp(p.name, 80),
      songs: Array.isArray(p.songs) ? p.songs.map(normalizeMusicSong).filter(Boolean).slice(0, 200) : [],
      createdAt: Number(p.createdAt || Date.now())
    })) : [];
    const savedFavs = lsGet(LS.musicFavorites, []);
    state.musicFavorites = Array.isArray(savedFavs) ? savedFavs.map(normalizeMusicSong).filter(Boolean).slice(0, 200) : [];
    const savedCache = lsGet(LS.musicCache, {});
    state.musicCache = savedCache && typeof savedCache === "object" ? savedCache : {};
    repairPlayerState();
  }
  function saveMusicQueue() {
    lsSet(LS.musicQueue, {
      queue: state.player.queue.slice(0, 80), index: state.player.index,
      position: Math.round((state.player.currentTime || 0) * 10) / 10,
      shuffle: state.player.shuffle, repeat: state.player.repeat,
      volume: state.player.volume, muted: state.player.muted,
      currentKey: musicKey(state.player.current)
    });
  }
  function saveMusicPlaylists() { lsSet(LS.musicPlaylists, state.musicPlaylists.slice(0, 40)); }
  function saveMusicFavorites() { lsSet(LS.musicFavorites, state.musicFavorites.slice(0, 200)); }
  function saveMusicCache() {
    const keys = Object.keys(state.musicCache).sort((a, b) => Number(state.musicCache[b]?.at || 0) - Number(state.musicCache[a]?.at || 0)).slice(0, 40);
    const next = {};
    for (const k of keys) next[k] = state.musicCache[k];
    state.musicCache = next;
    lsSet(LS.musicCache, next);
  }
  let musicSaveTimer = null;
  function scheduleMusicSave() {
    if (musicSaveTimer) return;
    musicSaveTimer = setTimeout(() => { musicSaveTimer = null; saveMusicQueue(); }, 3000);
  }
  function featuredMusicSongs() {
    const list = Array.isArray(state.catalog?.music?.featured) ? state.catalog.music.featured : [];
    return list.map(normalizeMusicSong).filter(Boolean);
  }
  function findMusicSong(key) {
    const k = String(key || "");
    if (!k) return null;
    const pools = [state.player.current, state.music.infoSong, ...state.music.results, ...state.music.similar, ...featuredMusicSongs(), ...state.musicFavorites, ...state.musicPlaylists.flatMap(p => p.songs || []), ...state.player.queue];
    return pools.find(s => s && musicKey(s) === k) || null;
  }
  function isMusicFavorite(song) { const key = musicKey(song); return Boolean(key && state.musicFavorites.some(s => musicKey(s) === key)); }
  function toggleMusicFavorite(rawSong) {
    const song = normalizeMusicSong(rawSong);
    if (!song) return;
    const key = musicKey(song);
    if (isMusicFavorite(song)) {
      state.musicFavorites = state.musicFavorites.filter(x => musicKey(x) !== key);
      toast("Removed from favorite songs", "info", 1800);
    } else {
      state.musicFavorites = [song, ...state.musicFavorites.filter(x => musicKey(x) !== key)].slice(0, 200);
      toast("Saved to favorite songs", "success", 1800);
    }
    saveMusicFavorites();
    updateMusicPlayerUI();
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
  }
  function setupMediaSession(song) {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !song) return;
    try {
      const ms = navigator.mediaSession;
      if (typeof MediaMetadata !== "undefined") {
        ms.metadata = new MediaMetadata({
          title: song.title || "Song",
          artist: song.artist || musicSourceLabel(song.source),
          album: song.album || "Nexus Music",
          artwork: song.artwork ? [{ src: song.artwork, sizes: "480x480", type: "image/jpeg" }] : []
        });
      }
      const handlers = {
        play: () => playMusic(),
        pause: () => pauseMusic(),
        previoustrack: () => playPreviousMusic(),
        nexttrack: () => playNextMusic(),
        seekto: details => { if (musicAudio && details && Number.isFinite(details.seekTime)) { try { musicAudio.currentTime = details.seekTime; } catch {} } },
        seekforward: () => { if (musicAudio) { try { musicAudio.currentTime = Math.min(musicAudioDuration() || musicAudio.currentTime + 10, musicAudio.currentTime + 10); } catch {} } },
        seekbackward: () => { if (musicAudio) { try { musicAudio.currentTime = Math.max(0, musicAudio.currentTime - 10); } catch {} } }
      };
      for (const [name, fn] of Object.entries(handlers)) { try { ms.setActionHandler(name, fn); } catch {} }
    } catch {}
  }
  function setMediaSessionPlayback(isPlaying) {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try { navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused"; } catch {}
  }
  function updateMediaSessionPosition() {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator) || !musicAudio) return;
    try {
      const d = musicAudioDuration();
      if (d > 0 && Number.isFinite(musicAudio.currentTime)) {
        navigator.mediaSession.setPositionState({ duration: d, position: Math.min(d, musicAudio.currentTime), playbackRate: 1 });
      }
    } catch {}
  }
  function musicDockHtml() {
    const p = state.player;
    const song = p.current;
    if (!song) {
      return `<div class="music-dock-inner is-empty">
        <div class="music-dock-idle">${icon("headphones")}<div><strong>Nothing playing yet</strong><span>Search for a song and press Play — full songs stream here and keep playing while you browse Nexus.</span></div></div>
      </div>`;
    }
    const fav = isMusicFavorite(song);
    const dur = Math.max(0, Math.round(Number(p.duration) || musicDurationSeconds() || 0));
    const cur = Math.min(dur || Number(p.currentTime) || 0, Number(p.currentTime) || 0);
    return `<div class="music-dock-inner">
      <div class="music-dock-top">
        ${musicArtHtml(song, "song-art dock-art")}
        <div class="music-dock-meta">
          <strong>${esc(song.title)}</strong>
          <span>${esc(song.artist || musicSourceLabel(song.source))}${song.album ? ` • ${esc(song.album)}` : ""}</span>
        </div>
        <div class="cluster music-dock-tools">
          <button type="button" class="icon-btn ${fav ? "is-on" : ""}" data-music-action="favorite" aria-label="${fav ? "Remove from favorites" : "Save to favorites"}" title="${fav ? "Remove from favorites" : "Save to favorites"}">${icon("heart")}</button>
          <button type="button" class="icon-btn" data-music-action="add-to-playlist" aria-label="Add to playlist" title="Add to playlist">${icon("folder")}</button>
          <button type="button" class="icon-btn" data-music-action="info" aria-label="Song info and lyrics" title="Song info and lyrics">${icon("info")}</button>
          <button type="button" class="icon-btn ${p.queueOpen ? "is-on" : ""}" data-music-action="toggle-queue" aria-label="Queue" title="Queue (${p.queue.length})">${icon("list")}</button>
        </div>
      </div>
      <div class="music-dock-main">
        <button type="button" class="icon-btn" data-music-action="prev" aria-label="Previous song">${icon("skip-back")}</button>
        <button type="button" class="icon-btn music-play ${p.loading ? "is-loading" : ""}" data-music-action="toggle" aria-label="${p.playing ? "Pause" : "Play"}">${icon(p.loading ? "loader" : (p.playing ? "pause" : "play"), p.loading ? "icon spinner" : "icon")}</button>
        <button type="button" class="icon-btn" data-music-action="next" aria-label="Next song">${icon("skip-forward")}</button>
        <div class="music-seek-wrap">
          <span id="musicCurrentTime">${formatMusicTime(cur)}</span>
          <div class="music-seek-line"><span id="musicDockFill" style="width:${musicProgressPct().toFixed(2)}%"></span><input id="musicSeek" class="music-seek" type="range" min="0" max="${dur}" step="1" value="${dur ? Math.min(dur, Math.round(cur)) : 0}" aria-label="Seek"></div>
          <span id="musicDuration">${dur ? formatMusicTime(dur) : "--:--"}</span>
        </div>
      </div>
      ${p.loading ? `<div class="music-dock-state">${icon("loader", "icon spinner")} Loading the full song…</div>` : ""}
      ${p.error ? `<div class="music-dock-error">${icon("alert-triangle")}<span>${esc(p.error)}</span><button type="button" class="btn btn-xs" data-music-action="retry">${icon("refresh-cw")} Try again</button></div>` : ""}
      <div class="music-dock-modes">
        <button type="button" class="chip ${p.shuffle ? "is-on" : ""}" data-music-action="shuffle" aria-pressed="${p.shuffle}">${icon("shuffle")} Shuffle</button>
        <button type="button" class="chip ${p.repeat !== "off" ? "is-on" : ""}" data-music-action="repeat" aria-pressed="${p.repeat !== "off"}">${icon("repeat")} ${p.repeat === "off" ? "Repeat" : (p.repeat === "all" ? "Repeat all" : "Repeat one")}</button>
        <span class="spacer"></span>
        <button type="button" class="icon-btn" data-music-action="mute" aria-label="${p.muted ? "Unmute" : "Mute"}">${icon(p.muted ? "volume-x" : "volume-2")}</button>
        <input class="music-volume" id="musicVolume" type="range" min="0" max="1" step="0.05" value="${p.muted ? 0 : p.volume}" aria-label="Volume">
        <button type="button" class="icon-btn" data-music-action="fullscreen" aria-label="Full screen player" title="Full screen player">${icon("maximize")}</button>
      </div>
      ${p.queueOpen ? musicQueueHtml() : ""}
    </div>`;
  }
  function musicQueueHtml() {
    const p = state.player;
    const rows = p.queue.map((s, i) => `<div class="queue-row ${i === p.index ? "is-current" : ""}">
      <span class="queue-num">${i === p.index ? icon("volume-2", "icon icon-sm") : i + 1}</span>
      <button type="button" class="queue-title" data-music-action="play-queue-index" data-index="${i}">${esc(s.title)}<span>${esc(s.artist || musicSourceLabel(s.source))}${s.duration ? ` • ${formatMusicTime(s.duration)}` : ""}</span></button>
      <button type="button" class="icon-btn" data-music-action="queue-up" data-index="${i}" aria-label="Move up" ${i === 0 ? "disabled" : ""}>${icon("chevron-up")}</button>
      <button type="button" class="icon-btn" data-music-action="queue-down" data-index="${i}" aria-label="Move down" ${i === p.queue.length - 1 ? "disabled" : ""}>${icon("chevron-down")}</button>
      <button type="button" class="icon-btn" data-music-action="queue-remove" data-index="${i}" aria-label="Remove from queue">${icon("x")}</button>
    </div>`).join("");
    return `<div class="music-queue" aria-label="Play queue">
      <div class="row-between"><strong>${icon("list", "icon icon-sm")} Queue • ${p.queue.length} song${p.queue.length === 1 ? "" : "s"}</strong><button type="button" class="btn btn-xs" data-music-action="clear-queue" ${p.queue.length ? "" : "disabled"}>${icon("trash-2")} Clear queue</button></div>
      ${rows || `<p class="small muted">Queue is empty. Use Play next or Queue on any song.</p>`}
    </div>`;
  }
  function miniPlayerVisible() {
    const p = state.player;
    return Boolean(state.settings.musicMini && p.current && currentRoute() !== "music" && state.user && dom.app && !dom.app.hidden);
  }
  function miniPlayerHtml() {
    if (!miniPlayerVisible()) return "";
    const p = state.player;
    const song = p.current;
    return `<div class="mini-player" role="region" aria-label="Mini music player">
      <div class="mini-progress" aria-hidden="true"><span id="miniProgressFill" style="width:${musicProgressPct().toFixed(2)}%"></span></div>
      <div class="mini-inner">
        <button type="button" class="mini-open" data-music-action="open-page" aria-label="Open Music">
          ${musicArtHtml(song, "song-art mini-art")}
          <span class="mini-text"><strong>${esc(song.title)}</strong><span>${esc(song.artist || musicSourceLabel(song.source))}</span></span>
        </button>
        <button type="button" class="icon-btn" data-music-action="prev" aria-label="Previous song">${icon("skip-back")}</button>
        <button type="button" class="icon-btn mini-play ${p.loading ? "is-loading" : ""}" data-music-action="toggle" aria-label="${p.playing ? "Pause" : "Play"}">${icon(p.loading ? "loader" : (p.playing ? "pause" : "play"), p.loading ? "icon spinner" : "icon")}</button>
        <button type="button" class="icon-btn" data-music-action="next" aria-label="Next song">${icon("skip-forward")}</button>
        <button type="button" class="icon-btn" data-music-action="mini-close" aria-label="Close mini player" title="Stop and close">${icon("x")}</button>
      </div>
    </div>`;
  }
  function renderMusicDock() {
    const host = $("#musicDock");
    if (!host) return;
    host.innerHTML = musicDockHtml();
    updateMusicProgress();
  }
  function renderMiniPlayer() {
    const host = dom.miniPlayerSlot || $("#miniPlayerSlot");
    if (!host) return;
    const visible = miniPlayerVisible();
    host.innerHTML = visible ? miniPlayerHtml() : "";
    document.body.classList.toggle("has-mini-player", visible);
    if (visible) updateMusicProgress();
  }
  function updateMusicPlayerUI() {
    renderMusicDock();
    renderMiniPlayer();
  }
  function updateMusicProgress() {
    const p = state.player;
    const d = musicDurationSeconds();
    const dur = d > 0 ? Math.round(d) : 0;
    const cur = Math.max(0, Math.min(dur || Number(p.currentTime) || 0, Math.round(Number(p.currentTime) || 0)));
    const seek = $("#musicSeek");
    if (seek) {
      if (document.activeElement !== seek) seek.value = String(dur ? Math.min(dur, cur) : 0);
      seek.max = String(dur);
    }
    const curEl = $("#musicCurrentTime"), durEl = $("#musicDuration");
    if (curEl) curEl.textContent = formatMusicTime(cur);
    if (durEl) durEl.textContent = dur ? formatMusicTime(dur) : "--:--";
    const pct = `${musicProgressPct().toFixed(2)}%`;
    const fill = $("#miniProgressFill");
    if (fill) fill.style.width = pct;
    const dockFill = $("#musicDockFill");
    if (dockFill) dockFill.style.width = pct;
  }
  function loadMusicSong(rawSong, options = {}) {
    const song = normalizeMusicSong(rawSong);
    if (!song || !musicAudio) return;
    state.player.current = song;
    state.player.error = "";
    state.player.loading = true;
    state.player.playing = false;
    const startAt = Math.max(0, Number(options.position) || 0);
    state.player.currentTime = startAt;
    state.player.restoredTime = startAt;
    state.player.duration = song.duration || 0;
    const url = musicStreamUrl(song);
    if (!url) {
      state.player.loading = false;
      state.player.error = "This song has no playable stream.";
      updateMusicPlayerUI();
      return;
    }
    try { musicAudio.pause(); musicAudio.src = url; musicAudio.muted = state.player.muted; musicAudio.volume = state.player.muted ? 0 : state.player.volume; musicAudio.load(); } catch {}
    setupMediaSession(song);
    saveMusicQueue();
    updateMusicPlayerUI();
    if (options.autoplay !== false) playMusic();
  }
  function playMusic() {
    if (!musicAudio || !state.player.current) return;
    if (!musicAudio.src) { const url = musicStreamUrl(state.player.current); if (url) musicAudio.src = url; }
    state.player.error = "";
    const startedFor = musicKey(state.player.current);
    try {
      const promise = musicAudio.play();
      if (promise && typeof promise.then === "function") {
        promise.then(() => {
          if (!state.player.current || musicKey(state.player.current) !== startedFor) return;
          state.player.loading = false;
          state.player.playing = true;
          setMediaSessionPlayback(true);
          updateMusicPlayerUI();
        }).catch(err => {
          if (!state.player.current || musicKey(state.player.current) !== startedFor) return;
          state.player.playing = false;
          state.player.loading = false;
          const name = err && err.name || "";
          if (name !== "AbortError") {
            state.player.error = name === "NotAllowedError" ? "Tap Play to start the song." : "This song could not play. Try another result or press Play again.";
          }
          updateMusicPlayerUI();
        });
      }
    } catch {
      state.player.error = "This song could not play. Try again.";
      updateMusicPlayerUI();
    }
  }
  function pauseMusic() { if (musicAudio) { try { musicAudio.pause(); } catch {} } }
  function toggleMusicPlay() { if (!state.player.current) return; if (state.player.playing) pauseMusic(); else playMusic(); }
  function stopMusic() {
    if (musicAudio) { try { musicAudio.pause(); musicAudio.removeAttribute("src"); musicAudio.load(); } catch {} }
    state.player.current = null;
    state.player.playing = false;
    state.player.loading = false;
    state.player.currentTime = 0;
    state.player.duration = 0;
    state.player.error = "";
    state.player.restoredTime = 0;
    setMediaSessionPlayback(false);
    saveMusicQueue();
    updateMusicPlayerUI();
  }
  function playNextMusic(options = {}) {
    const p = state.player;
    if (!p.queue.length) { if (!options.auto) toast("Queue is empty", "info", 1800); return; }
    let nextIndex = -1;
    if (p.shuffle && p.queue.length > 1) {
      const choices = p.queue.map((_, i) => i).filter(i => i !== p.index);
      nextIndex = choices[Math.floor(Math.random() * choices.length)];
    } else if (p.index + 1 < p.queue.length) {
      nextIndex = p.index + 1;
    } else if (p.repeat === "all") {
      nextIndex = 0;
    }
    if (nextIndex < 0) { state.player.playing = false; setMediaSessionPlayback(false); updateMusicPlayerUI(); return; }
    state.player.index = nextIndex;
    loadMusicSong(p.queue[nextIndex]);
  }
  function playPreviousMusic() {
    const p = state.player;
    if (!p.queue.length) return;
    if ((Number(p.currentTime) || 0) > 3 && musicAudio) { try { musicAudio.currentTime = 0; } catch {} return; }
    let prev = p.index > 0 ? p.index - 1 : (p.repeat === "all" ? p.queue.length - 1 : -1);
    if (prev < 0) { try { if (musicAudio) musicAudio.currentTime = 0; } catch {} updateMusicProgress(); return; }
    state.player.index = prev;
    loadMusicSong(p.queue[prev]);
  }
  function handleMusicEnded() {
    if (state.player.repeat === "one") { try { if (musicAudio) musicAudio.currentTime = 0; } catch {} playMusic(); return; }
    playNextMusic({ auto: true });
  }
  function playSongNow(rawSong) {
    const song = normalizeMusicSong(rawSong);
    if (!song) return;
    const key = musicKey(song);
    const queue = [...state.player.queue];
    let idx = queue.findIndex(s => musicKey(s) === key);
    if (idx < 0) {
      const at = state.player.index >= 0 ? Math.min(state.player.index + 1, queue.length) : queue.length;
      queue.splice(at, 0, song);
      idx = at;
    }
    state.player.queue = queue.slice(0, 80);
    state.player.index = idx;
    loadMusicSong(state.player.queue[idx]);
  }
  function queueMusicSong(rawSong, mode = "queue") {
    const song = normalizeMusicSong(rawSong);
    if (!song) return;
    const key = musicKey(song);
    if (state.player.current && musicKey(state.player.current) === key) { toast("Already playing", "info", 1800); return; }
    const queue = state.player.queue.filter(s => musicKey(s) !== key);
    const insertAt = mode === "next" ? (state.player.index >= 0 ? Math.min(state.player.index + 1, queue.length) : 0) : queue.length;
    queue.splice(insertAt, 0, song);
    const currentKey = musicKey(state.player.current);
    state.player.queue = queue.slice(0, 80);
    state.player.index = currentKey ? queue.findIndex(s => musicKey(s) === currentKey) : state.player.index;
    saveMusicQueue();
    updateMusicPlayerUI();
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
    toast(mode === "next" ? `Playing next: ${song.title}` : `Added to queue: ${song.title}`, "success", 2000);
  }
  function moveQueueSong(fromIndex, dir) {
    const queue = state.player.queue;
    const from = Math.max(0, Math.min(queue.length - 1, Number(fromIndex) || 0));
    const to = from + (dir < 0 ? -1 : 1);
    if (to < 0 || to >= queue.length) return;
    const currentKey = musicKey(state.player.current);
    const next = [...queue];
    [next[from], next[to]] = [next[to], next[from]];
    state.player.queue = next;
    if (currentKey) state.player.index = next.findIndex(s => musicKey(s) === currentKey);
    saveMusicQueue();
    updateMusicPlayerUI();
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
  }
  function removeQueueSong(index) {
    const queue = state.player.queue;
    const at = Math.max(0, Math.min(queue.length - 1, Number(index) || 0));
    const removed = queue[at];
    if (!removed) return;
    const currentKey = musicKey(state.player.current);
    const next = queue.filter((_, i) => i !== at);
    if (currentKey && musicKey(removed) === currentKey) {
      state.player.queue = next;
      state.player.index = Math.max(0, Math.min(at, next.length - 1));
      if (next.length) loadMusicSong(next[state.player.index]); else stopMusic();
      return;
    }
    state.player.queue = next;
    if (currentKey) state.player.index = next.findIndex(s => musicKey(s) === currentKey);
    else state.player.index = Math.max(-1, Math.min(at - 1, next.length - 1));
    saveMusicQueue();
    updateMusicPlayerUI();
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
  }
  function clearMusicQueue() {
    const current = state.player.current;
    state.player.queue = current ? [current] : [];
    state.player.index = current ? 0 : -1;
    saveMusicQueue();
    updateMusicPlayerUI();
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
    toast("Queue cleared", "info", 1800);
  }
  function playMusicList(songs, startIndex = 0, label = "") {
    const list = (songs || []).map(normalizeMusicSong).filter(Boolean).slice(0, 80);
    if (!list.length) { toast("No songs to play yet.", "warn"); return; }
    state.player.queue = list;
    state.player.index = Math.max(0, Math.min(list.length - 1, Number(startIndex) || 0));
    if (label) toast(`Playing ${label}`, "info", 2000);
    loadMusicSong(list[state.player.index]);
  }
  function musicDurationFromArchive(value) {
    const s = String(value == null ? "" : value).trim();
    if (!s) return 0;
    if (s.includes(":")) {
      const parts = s.split(":").map(Number);
      if (parts.some(n => !Number.isFinite(n))) return 0;
      return Math.max(0, Math.round(parts.reduce((sum, n) => sum * 60 + n, 0)));
    }
    const n = Number(s);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  }
  function audiusSongFromApi(t) {
    if (!t || !t.id) return null;
    const art = t.artwork && (t.artwork["480x480"] || t.artwork["150x150"] || t.artwork["1000x1000"]);
    const permalink = String(t.permalink || "");
    return normalizeMusicSong({
      source: "audius", id: t.id, title: t.title || "Untitled",
      artist: t.user && (t.user.name || t.user.handle), album: t.genre, duration: t.duration,
      artwork: art, pageUrl: permalink ? `https://audius.co${permalink.startsWith("/") ? "" : "/"}${permalink}` : "",
      direct: `https://api.audius.co/v1/tracks/${encodeURIComponent(t.id)}/stream?app_name=Nexus`
    });
  }
  async function searchMusicDirect(query) {
    const q = String(query || "").trim();
    const results = [];
    let audiusCount = 0, archiveCount = 0;
    if (!q) return { results, counts: { audius: 0, archive: 0 } };
    try {
      const res = await fetchWithTimeout(`https://api.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&app_name=Nexus&limit=8`, { headers: { Accept: "application/json" } }, 9000);
      if (res.ok) {
        const data = await res.json();
        const list = ((data && data.data) || []).map(audiusSongFromApi).filter(Boolean);
        audiusCount = list.length;
        results.push(...list);
      }
    } catch {}
    try {
      const safe = q.replace(/["\\]/g, " ");
      const aq = `(collection:netlabels OR collection:opensource_audio OR collection:etree) AND mediatype:audio AND (${safe})`;
      const res = await fetchWithTimeout(`https://archive.org/advancedsearch.php?q=${encodeURIComponent(aq)}&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=creator&fl%5B%5D=year&fl%5B%5D=licenseurl&rows=4&page=1&output=json&sort%5B%5D=downloads+desc`, { headers: { Accept: "application/json" } }, 9000);
      if (res.ok) {
        const data = await res.json();
        const docs = ((data && data.response && data.response.docs) || []).slice(0, 3);
        for (const doc of docs) {
          try {
            const mres = await fetchWithTimeout(`https://archive.org/metadata/${encodeURIComponent(doc.identifier)}`, { headers: { Accept: "application/json" } }, 8000);
            if (!mres.ok) continue;
            const m = await mres.json();
            const files = (m.files || []).filter(f => f && /\.mp3$/i.test(f.name || "")).slice(0, 2);
            for (const f of files) {
              const song = normalizeMusicSong({
                source: "archive", id: `${doc.identifier}/${f.name}`,
                title: f.title || String(f.name).replace(/\.[a-z0-9]{2,5}$/i, ""),
                artist: Array.isArray(doc.creator) ? doc.creator.join(", ") : (doc.creator || (m.metadata && m.metadata.creator)),
                album: m.metadata?.title || doc.identifier, duration: musicDurationFromArchive(f.length),
                artwork: `https://archive.org/services/img/${encodeURIComponent(doc.identifier)}`,
                year: doc.year || m.metadata?.year,
                pageUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
                direct: `https://archive.org/download/${encodeURIComponent(doc.identifier)}/${String(f.name).split("/").map(encodeURIComponent).join("/")}`
              });
              if (song) { results.push(song); archiveCount += 1; }
            }
          } catch {}
        }
      }
    } catch {}
    return { results: results.slice(0, 14), counts: { audius: audiusCount, archive: archiveCount } };
  }
  async function runMusicSearch(query) {
    const q = clamp(String(query || "").trim(), 120);
    if (!q) { toast("Type a song, artist, or album first.", "warn"); return; }
    state.music.query = q;
    state.music.tab = "search";
    state.music.loading = true;
    state.music.error = "";
    state.music.searched = true;
    state.music.results = [];
    state.music.counts = { audius: 0, archive: 0 };
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
    const res = await apiFetch(`/api/music/search?q=${encodeURIComponent(q)}`, { timeoutMs: 26000 });
    let data = null;
    if (res.ok && res.data && res.data.ok) {
      data = { results: res.data.results || [], counts: res.data.counts || { audius: 0, archive: 0 }, via: "worker" };
    } else if (res.networkError) {
      const direct = await searchMusicDirect(q);
      data = { ...direct, via: "direct" };
    }
    state.music.loading = false;
    if (data) {
      state.music.results = (Array.isArray(data.results) ? data.results : []).map(normalizeMusicSong).filter(Boolean);
      state.music.counts = { audius: Number(data.counts?.audius) || 0, archive: Number(data.counts?.archive) || 0 };
      logClient("ok", `Music search “${q}”: ${state.music.results.length} songs (${data.via})`);
    } else {
      state.music.error = res.data && res.data.error ? res.data.error : "Could not search for songs.";
      logClient("warn", `Music search failed: ${state.music.error}`);
    }
    if (currentRoute() === "music") renderRoute({ preserveScroll: true });
  }
  function songRowHtml(raw, options = {}) {
    const song = normalizeMusicSong(raw);
    if (!song) return "";
    const key = musicKey(song);
    const fav = isMusicFavorite(song);
    const current = state.player.current && musicKey(state.player.current) === key;
    const playingThis = current && state.player.playing;
    return `<div class="song-row ${current ? "is-current" : ""}" data-song="${attr(key)}">
      ${musicArtHtml(song, "song-art")}
      <div class="song-meta">
        <strong>${esc(song.title)}${current ? ` <span class="badge badge-green">${playingThis ? "Playing" : "Current"}</span>` : ""}</strong>
        <span>${esc(song.artist || musicSourceLabel(song.source))}${song.album ? ` • ${esc(song.album)}` : ""}${song.duration ? ` • ${formatMusicTime(song.duration)}` : ""}</span>
      </div>
      <div class="song-actions">
        <button type="button" class="btn btn-sm btn-primary" data-music-action="play" data-key="${attr(key)}">${icon(playingThis ? "pause" : "play")} ${playingThis ? "Pause" : "Play"}</button>
        <button type="button" class="btn btn-sm" data-music-action="queue" data-key="${attr(key)}" title="Add to queue">${icon("plus")} Queue</button>
        <button type="button" class="btn btn-sm" data-music-action="next-up" data-key="${attr(key)}" title="Play next">${icon("list")} Play next</button>
        <button type="button" class="icon-btn ${fav ? "is-on" : ""}" data-music-action="favorite" data-key="${attr(key)}" aria-label="${fav ? "Remove from favorites" : "Save to favorites"}" aria-pressed="${fav}">${icon("heart")}</button>
        ${options.playlistId ? `<button type="button" class="icon-btn" data-music-action="playlist-remove" data-key="${attr(key)}" data-playlist="${attr(options.playlistId)}" aria-label="Remove from playlist" title="Remove from playlist">${icon("x")}</button>` : ""}
      </div>
    </div>`;
  }
  function musicFavoritesHtml() {
    if (!state.musicFavorites.length) return `<div class="empty-state">${icon("heart")}<h3>No favorite songs yet</h3><p>Tap the heart on any song, search result, or the player dock to save it. Favorite songs stay on this device.</p></div>`;
    return `<div class="row-between" style="margin-bottom:10px"><button type="button" class="btn btn-primary" data-music-action="play-favorites">${icon("play")} Play all favorites into the queue</button><span class="badge">${state.musicFavorites.length} saved</span></div>
      <div class="music-results">${state.musicFavorites.map(s => songRowHtml(s)).join("")}</div>`;
  }
  function musicPlaylistsHtml() {
    const form = `<form class="music-playlist-form" id="musicPlaylistForm" autocomplete="off">
      <input class="field" id="musicPlaylistName" type="text" maxlength="60" placeholder="New playlist name" value="${attr(state.music.newPlaylistName || "")}" aria-label="New playlist name">
      <button type="submit" class="btn btn-primary">${icon("plus")} Create playlist</button>
    </form>`;
    if (!state.musicPlaylists.length) return `${form}<div class="empty-state">${icon("list")}<h3>No playlists yet</h3><p>Make a playlist, then add songs from search results, the queue, or the player dock. Playlists stay on this device.</p></div>`;
    const cards = state.musicPlaylists.map(p => `<section class="card playlist-card">
      <div class="row-between">
        <div class="playlist-head"><strong>${esc(p.name)}</strong><span>${p.songs.length} song${p.songs.length === 1 ? "" : "s"}</span></div>
        <div class="cluster">
          <button type="button" class="btn btn-sm btn-primary" data-music-action="play-playlist" data-playlist="${attr(p.id)}" ${p.songs.length ? "" : "disabled"}>${icon("play")} Play</button>
          <button type="button" class="btn btn-sm" data-music-action="rename-playlist" data-playlist="${attr(p.id)}">${icon("sliders")} Rename</button>
          <button type="button" class="btn btn-sm btn-danger" data-music-action="delete-playlist" data-playlist="${attr(p.id)}">${icon("trash-2")} Delete</button>
        </div>
      </div>
      ${p.songs.length ? `<div class="music-results mt-3">${p.songs.map(s => songRowHtml(s, { playlistId: p.id })).join("")}</div>` : `<p class="field-help mt-2">No songs in this playlist yet. Use “Add to playlist” on any song.</p>`}
    </section>`).join("");
    return `${form}<div class="stack mt-3">${cards}</div>`;
  }
  function musicViewHtml() {
    const m = state.music;
    const tab = ["search", "favorites", "playlists"].includes(m.tab) ? m.tab : "search";
    const tabs = [
      { id: "search", label: "Search", icon: "search" },
      { id: "favorites", label: `Favorites (${state.musicFavorites.length})`, icon: "heart" },
      { id: "playlists", label: `Playlists (${state.musicPlaylists.length})`, icon: "list" }
    ].map(t => `<button type="button" class="mode-btn ${tab === t.id ? "is-active" : ""}" data-music-action="tab" data-tab="${t.id}" role="tab" aria-selected="${tab === t.id}">${icon(t.icon)}<span>${esc(t.label)}</span></button>`).join("");
    const searchBar = `<form class="music-search" id="musicSearchForm" autocomplete="off">
      <input class="field" id="musicSearchInput" type="search" placeholder="Search full songs, artists, or albums" value="${attr(m.query)}" aria-label="Search for songs" spellcheck="false" enterkeyhint="search">
      <button type="submit" class="btn btn-primary">${icon("search")} Search</button>
    </form>`;
    const featured = featuredMusicSongs();
    const featuredHtml = featured.length
      ? `<section class="card card-quiet music-featured" aria-label="Featured song"><div class="card-title">${icon("star", "icon icon-sm")} Featured song <span class="spacer"></span><span class="badge badge-green">${icon("check", "icon icon-sm")} Always here</span></div><div class="music-results mt-2">${featured.map(s => songRowHtml(s)).join("")}</div></section>`
      : "";
    let panel = "";
    if (tab === "search") {
      if (m.loading) panel = `<div class="viewer-placeholder">${icon("loader", "icon spinner")}<h3>Searching full songs…</h3><p>Looking through Audius and Internet Archive netlabels.</p></div>`;
      else if (m.error) panel = `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Search failed:</strong> ${esc(m.error)} <button type="button" class="text-btn" data-music-action="retry-search">Retry</button></div></div>`;
      else if (!m.searched) panel = `<div class="empty-state">${icon("headphones")}<h3>Play full songs, free</h3><p>Search any song, artist, or album. Results come from Audius and Internet Archive netlabels and stream the whole song — no API keys, no previews, every tier including Guest.</p></div>`;
      else if (!m.results.length) panel = `<div class="empty-state">${icon("music")}<h3>No songs found</h3><p>Try another spelling or a different artist, album, or song name.</p></div>`;
      else panel = `<div class="music-results">${m.results.map(s => songRowHtml(s)).join("")}</div><p class="field-help">${m.counts.audius} from Audius • ${m.counts.archive} from Internet Archive netlabels and live archives. Full songs stream in the player below.</p>`;
    } else if (tab === "favorites") panel = musicFavoritesHtml();
    else panel = musicPlaylistsHtml();
    return `
      ${pageHeadHtml("Music", "Full-length songs for free in one player — Audius, Internet Archive netlabels and live archives stream the whole track, plus free live radio, with a queue, playlists, favorites, and lock-screen controls. Every tier including Guest can listen.", "", "headphones")}
      <div class="music-shell">
        ${searchBar}
        ${featuredHtml}
        <section class="card card-quiet" aria-label="Official music services">
          <div class="card-title">${icon("external-link", "icon icon-sm")} More music on official services</div>
          <p class="field-help">Nexus streams free full songs from Audius and Internet Archive above. These official services open in the Nexus browser for their own catalogs and apps.</p>
          <div class="link-row mt-2">${MUSIC_LINKS.map(link => `<button type="button" class="btn btn-sm" data-open-url="${attr(link.url)}">${icon("external-link", "icon icon-sm")} ${esc(link.label)}</button>`).join("")}</div>
        </section>
        <section class="card card-quiet" aria-label="Free live radio">
          <div class="card-title">${icon("radio", "icon icon-sm")} Free live radio <span class="spacer"></span><span class="badge badge-green">Always on • no account</span></div>
          <p class="field-help">Listener-supported public streams from SomaFM and Radio Paradise play right in the Nexus player like any other song — pick a station and keep browsing while it plays.</p>
          <div class="link-row mt-2">${RADIO_STATIONS.map(st => `<button type="button" class="btn btn-sm" data-music-action="play-radio" data-radio="${attr(st.id)}">${icon("play", "icon icon-sm")} ${esc(st.title)}</button>`).join("")}</div>
        </section>
        <div class="mode-switch music-tabs" role="tablist" aria-label="Music sections">${tabs}</div>
        ${panel}
        <section class="music-dock" id="musicDock" aria-label="Music player">${musicDockHtml()}</section>
      </div>`;
  }
  function renderMusicView() {
    if (currentRoute() !== "music") return;
    cleanupFullscreenIn(dom.view);
    dom.view.innerHTML = musicViewHtml();
    renderMiniPlayer();
  }
  function openRenamePlaylistModal(playlistId) {
    const pl = state.musicPlaylists.find(p => p.id === playlistId);
    if (!pl) return;
    openModal(modalShell({
      title: "Rename playlist", subtitle: pl.name, iconName: "list", size: "",
      body: `<form id="musicRenameForm" autocomplete="off"><label class="field-label" for="musicRenameInput">Playlist name</label><input class="field" id="musicRenameInput" type="text" maxlength="60" value="${attr(pl.name)}" data-playlist="${attr(pl.id)}" required><p class="field-help mt-2">Songs stay in the playlist when you rename it.</p></form>`,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="button" class="btn btn-primary" data-music-action="save-rename-playlist" data-playlist="${attr(pl.id)}">Save name</button>`
    }), { type: "musicRename" });
    setTimeout(() => { const el = $("#musicRenameInput"); if (el) { try { el.focus(); el.select(); } catch {} } }, 40);
  }
  function openAddToPlaylistModal(rawSong) {
    const song = normalizeMusicSong(rawSong);
    if (!song) return;
    state.music.playlistSong = song;
    const key = musicKey(song);
    const rows = state.musicPlaylists.map(p => {
      const has = p.songs.some(x => musicKey(x) === key);
      return `<button type="button" class="btn btn-sm ${has ? "" : "btn-primary"}" data-music-action="playlist-add" data-playlist="${attr(p.id)}" data-key="${attr(key)}" ${has ? "disabled" : ""}>${icon(has ? "check" : "plus")} ${esc(p.name)}${has ? " (already in)" : ""}</button>`;
    }).join("");
    openModal(modalShell({
      title: "Add to playlist", subtitle: song.title, iconName: "folder", size: "",
      body: `<form id="musicNewPlaylistForm" class="input-group" autocomplete="off" style="margin-bottom:10px"><input class="field" id="musicNewPlaylistName" type="text" maxlength="60" placeholder="New playlist name" aria-label="New playlist name"><button type="submit" class="btn btn-primary">${icon("plus")} Create &amp; add</button></form>
        <div class="stack">${rows || `<p class="small muted">No playlists yet — make one above.</p>`}</div>`,
      footer: `<button type="button" class="btn btn-primary" data-modal-close>Done</button>`
    }), { type: "musicPlaylist" });
  }
  function createMusicPlaylist(name, addSong) {
    const clean = clamp(String(name || "").trim(), 60);
    if (!clean) { toast("Give the playlist a name first.", "warn"); return null; }
    if (state.musicPlaylists.length >= 40) { toast("You can store up to 40 playlists on this device.", "warn"); return null; }
    const playlist = { id: `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name: clean, songs: [], createdAt: Date.now() };
    const song = normalizeMusicSong(addSong);
    if (song) playlist.songs.push(song);
    state.musicPlaylists = [playlist, ...state.musicPlaylists];
    saveMusicPlaylists();
    toast(song ? `Added to “${playlist.name}”` : `Playlist “${playlist.name}” created`, "success", 2000);
    return playlist;
  }
  function addSongToPlaylist(playlistId, rawSong) {
    const pl = state.musicPlaylists.find(p => p.id === playlistId);
    const song = normalizeMusicSong(rawSong);
    if (!pl || !song) return false;
    if (pl.songs.some(x => musicKey(x) === musicKey(song))) { toast("Already in that playlist", "info", 1800); return false; }
    if (pl.songs.length >= 200) { toast("That playlist is full (200 songs).", "warn"); return false; }
    pl.songs = [...pl.songs, song];
    saveMusicPlaylists();
    toast(`Added to ${pl.name}`, "success", 2000);
    return true;
  }
  function renderMusicInfoModal() {
    if (state.modal && state.modal.type !== "musicInfo") return;
    const s = state.music.infoSong || findMusicSong(state.music.detailsFor);
    if (!s) return;
    const info = state.music.details || {};
    const lyricsOpen = state.music.lyricsOpen;
    const lyrics = info && typeof info.lyrics === "string" ? info.lyrics : "";
    const license = info && info.license ? String(info.license) : "";
    const year = (info && info.year) || s.year || "";
    const similar = state.music.similar || [];
    const similarHtml = similar.length
      ? `<div class="music-results mt-2">${similar.map(x => songRowHtml(x)).join("")}</div>`
      : `<p class="small muted">No similar songs are available for this track yet.</p>`;
    openModal(modalShell({
      title: s.title, subtitle: `${s.artist || musicSourceLabel(s.source)}${s.album ? ` • ${s.album}` : ""}`, iconName: "headphones", size: "wide",
      body: `
        <div class="music-info-head">
          ${musicArtHtml(s, "music-info-art")}
          <div class="music-info-meta">
            <div class="diag-grid">
              <div class="diag-box"><span>Duration</span><strong>${s.duration ? esc(formatMusicTime(s.duration)) : "—"}</strong></div>
              <div class="diag-box"><span>Year</span><strong>${esc(year || "—")}</strong></div>
              <div class="diag-box"><span>Source</span><strong>${esc(musicSourceLabel(s.source))}</strong></div>
              <div class="diag-box"><span>Album / creator</span><strong style="font-size:12px">${esc(s.album || "—")}</strong></div>
            </div>
            <div class="cluster mt-2">
              <button type="button" class="btn btn-sm btn-primary" data-music-action="play" data-key="${attr(musicKey(s))}">${icon("play")} Play</button>
              <button type="button" class="btn btn-sm" data-music-action="queue" data-key="${attr(musicKey(s))}">${icon("plus")} Queue</button>
              <button type="button" class="btn btn-sm" data-music-action="add-to-playlist" data-key="${attr(musicKey(s))}">${icon("folder")} Add to playlist</button>
              ${s.pageUrl ? `<button type="button" class="btn btn-sm" data-music-action="open-original" data-url="${attr(s.pageUrl)}" title="Opens inside the in-app web proxy">${icon("globe")} Open original</button>` : ""}
              <button type="button" class="btn btn-sm" data-music-action="toggle-lyrics">${icon("book-open")} ${lyricsOpen ? "Hide lyrics" : "Show lyrics"}</button>
            </div>
          </div>
        </div>
        ${state.music.detailsLoading ? `<div class="notice mt-3">${icon("loader", "icon spinner")}<div>Loading song details and lyrics…</div></div>` : ""}
        ${state.music.detailsError ? `<div class="notice is-warn mt-3">${icon("alert-triangle")}<div>${esc(state.music.detailsError)}</div></div>` : ""}
        ${lyricsOpen ? `<div class="music-lyrics mt-3"><div class="field-label">Lyrics</div>${lyrics ? `<p>${esc(lyrics).replace(/\n/g, "<br>")}</p>` : `<p class="small muted">No lyrics for this song.</p>`}</div>` : ""}
        <div class="mt-3"><div class="field-label">Source &amp; license</div>
          <p class="small muted">${esc(musicSourceLabel(s.source))}${year ? ` • ${esc(year)}` : ""} • ${license ? `<button type="button" class="text-btn" data-music-action="open-original" data-url="${attr(license)}">License</button>` : "No license listed"}</p>
        </div>
        <div class="mt-4"><div class="field-label">Similar songs</div>${similarHtml}</div>`,
      footer: `<button type="button" class="btn btn-primary" data-modal-close>Done</button>`
    }), { type: "musicInfo" });
  }
  async function loadMusicDetails(song) {
    if (song && song.source === "radio") {
      const radioKey = musicKey(song);
      state.music.detailsLoading = false;
      state.music.detailsError = "";
      state.music.details = { track: song, lyrics: "", license: "", year: "", similar: [] };
      state.music.similar = [];
      state.musicCache[radioKey] = { at: Date.now(), track: song, lyrics: "", license: "", year: "", similar: [] };
      saveMusicCache();
      renderMusicInfoModal();
      return;
    }
    const key = musicKey(song);
    state.music.detailsLoading = true;
    state.music.detailsError = "";
    renderMusicInfoModal();
    const res = await apiFetch(`/api/music/tracks?id=${encodeURIComponent(key)}`, { timeoutMs: 20000 });
    state.music.detailsLoading = false;
    if (res.ok && res.data && res.data.ok && res.data.track) {
      const track = normalizeMusicSong(res.data.track) || song;
      const details = {
        track, lyrics: typeof res.data.lyrics === "string" ? res.data.lyrics : "",
        license: typeof res.data.license === "string" ? res.data.license : "",
        year: String(res.data.year || res.data.track.year || ""),
        similar: Array.isArray(res.data.similar) ? res.data.similar.map(normalizeMusicSong).filter(Boolean) : []
      };
      state.music.details = details;
      state.music.similar = details.similar;
      state.musicCache[key] = { at: Date.now(), track: details.track, lyrics: details.lyrics, license: details.license, year: details.year, similar: details.similar };
      saveMusicCache();
    } else {
      state.music.detailsError = res.data && res.data.error ? res.data.error : "Could not load this song's details.";
    }
    renderMusicInfoModal();
  }
  function openMusicInfo(rawSong) {
    const song = normalizeMusicSong(rawSong);
    if (!song) return;
    const key = musicKey(song);
    state.music.infoSong = song;
    state.music.detailsFor = key;
    state.music.lyricsOpen = false;
    const cached = state.musicCache[key];
    if (cached && cached.track) {
      state.music.details = { track: normalizeMusicSong(cached.track) || song, lyrics: cached.lyrics || "", license: cached.license || "", year: cached.year || "", similar: Array.isArray(cached.similar) ? cached.similar.map(normalizeMusicSong).filter(Boolean) : [] };
      state.music.similar = state.music.details.similar;
      state.music.detailsLoading = false;
      state.music.detailsError = "";
      renderMusicInfoModal();
    } else {
      state.music.details = null;
      state.music.similar = [];
      renderMusicInfoModal();
      loadMusicDetails(song);
    }
  }
  function handleMusicAction(action, el) {
    const key = el.dataset.key || "";
    const song = key ? findMusicSong(key) : (state.music.infoSong || state.player.current);
    if (action === "tab") {
      const tab = el.dataset.tab;
      if (["search", "favorites", "playlists"].includes(tab)) { state.music.tab = tab; renderRoute({ preserveScroll: true }); }
      return;
    }
    if (action === "retry-search") { runMusicSearch(state.music.query); return; }
    if (action === "play-radio") {
      const st = RADIO_STATIONS.find(x => x.id === (el.dataset.radio || ""));
      if (st) playSongNow({ ...st, source: "radio" });
      return;
    }
    if (action === "retry") { if (state.player.current) loadMusicSong(state.player.current, { position: state.player.currentTime }); return; }
    if (action === "play") {
      if (!song) return;
      const current = state.player.current && musicKey(state.player.current) === musicKey(song);
      if (current) toggleMusicPlay(); else playSongNow(song);
      if (state.modal && state.modal.type === "musicInfo") closeModal();
      return;
    }
    if (action === "queue") { if (song) queueMusicSong(song, "queue"); return; }
    if (action === "next-up") { if (song) queueMusicSong(song, "next"); return; }
    if (action === "favorite") { if (song) toggleMusicFavorite(song); return; }
    if (action === "toggle") { toggleMusicPlay(); return; }
    if (action === "prev") { playPreviousMusic(); return; }
    if (action === "next") { playNextMusic(); return; }
    if (action === "shuffle") { state.player.shuffle = !state.player.shuffle; saveMusicQueue(); updateMusicPlayerUI(); toast(`Shuffle ${state.player.shuffle ? "on" : "off"}`, "info", 1600); return; }
    if (action === "repeat") {
      state.player.repeat = state.player.repeat === "off" ? "all" : (state.player.repeat === "all" ? "one" : "off");
      saveMusicQueue(); updateMusicPlayerUI();
      toast(`Repeat: ${state.player.repeat === "off" ? "off" : (state.player.repeat === "all" ? "all songs" : "one song")}`, "info", 1800);
      return;
    }
    if (action === "mute") {
      state.player.muted = !state.player.muted;
      if (musicAudio) { musicAudio.muted = state.player.muted; musicAudio.volume = state.player.muted ? 0 : state.player.volume; }
      saveMusicQueue(); updateMusicPlayerUI();
      return;
    }
    if (action === "toggle-queue") { state.player.queueOpen = !state.player.queueOpen; updateMusicPlayerUI(); return; }
    if (action === "clear-queue") { clearMusicQueue(); return; }
    if (action === "queue-up" || action === "queue-down") { moveQueueSong(Number(el.dataset.index) || 0, action === "queue-up" ? -1 : 1); return; }
    if (action === "queue-remove") { removeQueueSong(Number(el.dataset.index) || 0); return; }
    if (action === "play-queue-index") {
      const i = Math.max(0, Number(el.dataset.index) || 0);
      if (state.player.queue[i]) { state.player.index = i; loadMusicSong(state.player.queue[i]); }
      return;
    }
    if (action === "play-favorites") { playMusicList(state.musicFavorites, 0, "your favorite songs"); return; }
    if (action === "play-playlist") { const pl = state.musicPlaylists.find(p => p.id === el.dataset.playlist); if (pl) playMusicList(pl.songs, 0, pl.name); return; }
    if (action === "rename-playlist") { openRenamePlaylistModal(el.dataset.playlist || ""); return; }
    if (action === "save-rename-playlist") {
      const input = $("#musicRenameInput");
      const name = clamp(input ? input.value.trim() : "", 60);
      if (!name) { toast("Enter a playlist name first.", "warn"); return; }
      const pl = state.musicPlaylists.find(p => p.id === el.dataset.playlist);
      if (!pl) return;
      pl.name = name;
      saveMusicPlaylists();
      closeModal();
      toast("Playlist renamed", "success", 1800);
      if (currentRoute() === "music") renderRoute({ preserveScroll: true });
      return;
    }
    if (action === "delete-playlist") {
      const pl = state.musicPlaylists.find(p => p.id === el.dataset.playlist);
      if (!pl) return;
      state.musicPlaylists = state.musicPlaylists.filter(p => p.id !== pl.id);
      saveMusicPlaylists();
      toast(`Deleted playlist “${pl.name}”`, "info", 2000);
      if (currentRoute() === "music") renderRoute({ preserveScroll: true });
      return;
    }
    if (action === "add-to-playlist") { if (song) openAddToPlaylistModal(song); return; }
    if (action === "playlist-add") {
      const pl = state.musicPlaylists.find(p => p.id === el.dataset.playlist);
      if (pl && song) { const added = addSongToPlaylist(pl.id, song); if (added && state.modal && state.modal.type === "musicPlaylist") closeModal(); }
      return;
    }
    if (action === "playlist-remove") {
      const pl = state.musicPlaylists.find(p => p.id === el.dataset.playlist);
      if (pl && song) {
        pl.songs = pl.songs.filter(x => musicKey(x) !== musicKey(song));
        saveMusicPlaylists();
        toast("Removed from playlist", "info", 1800);
        if (currentRoute() === "music") renderRoute({ preserveScroll: true });
      }
      return;
    }
    if (action === "info") { if (song) openMusicInfo(song); return; }
    if (action === "toggle-lyrics") { state.music.lyricsOpen = !state.music.lyricsOpen; renderMusicInfoModal(); return; }
    if (action === "open-original") { const url = el.dataset.url || (song && song.pageUrl) || ""; if (url) openInNexusBrowser(url); return; }
    if (action === "open-page") { navigate("music"); return; }
    if (action === "fullscreen") {
      const dock = $("#musicDock");
      if (dock) toggleFullscreenElement(dock);
      return;
    }
    if (action === "mini-close") { stopMusic(); return; }
  }
  function syncMusicRestore() {
    if (!musicAudio || !state.player.current) { renderMiniPlayer(); return; }
    const url = musicStreamUrl(state.player.current);
    if (url && musicAudio.src !== url) {
      try { musicAudio.src = url; musicAudio.muted = state.player.muted; musicAudio.volume = state.player.muted ? 0 : state.player.volume; musicAudio.load(); } catch {}
      setupMediaSession(state.player.current);
    }
    updateMusicPlayerUI();
  }
  function bindMusicAudio() {
    if (!musicAudio) return;
    musicAudio.addEventListener("playing", () => {
      state.player.playing = true; state.player.loading = false; state.player.error = "";
      setMediaSessionPlayback(true); updateMusicPlayerUI();
    });
    musicAudio.addEventListener("pause", () => {
      if (!state.player.current) return;
      state.player.playing = false; setMediaSessionPlayback(false);
      updateMusicPlayerUI(); saveMusicQueue();
    });
    musicAudio.addEventListener("waiting", () => { if (state.player.current) { state.player.loading = true; updateMusicPlayerUI(); } });
    musicAudio.addEventListener("canplay", () => { if (state.player.loading) { state.player.loading = false; updateMusicPlayerUI(); } });
    musicAudio.addEventListener("loadedmetadata", () => {
      const d = musicAudioDuration();
      if (d > 0) state.player.duration = d;
      if (state.player.restoredTime > 0 && d > 0 && state.player.restoredTime < d - 1) {
        try { musicAudio.currentTime = state.player.restoredTime; } catch {}
        state.player.currentTime = state.player.restoredTime;
      }
      state.player.restoredTime = 0;
      updateMediaSessionPosition();
      updateMusicProgress();
      updateMusicPlayerUI();
    });
    musicAudio.addEventListener("timeupdate", () => {
      state.player.currentTime = Number(musicAudio.currentTime) || 0;
      const d = musicAudioDuration();
      if (d > 0) state.player.duration = d;
      if (!state.player.loading) updateMusicProgress();
      scheduleMusicSave();
      if (Math.floor(state.player.currentTime) % 5 === 0) updateMediaSessionPosition();
    });
    musicAudio.addEventListener("ended", () => { handleMusicEnded(); });
    musicAudio.addEventListener("error", () => {
      if (!state.player.current) return;
      state.player.loading = false; state.player.playing = false;
      state.player.error = "This song could not load from the music source. Try it again.";
      updateMusicPlayerUI();
    });
  }

  /* ---------- Notes & homework planner ---------- */

  const NOTE_COLORS = [
    { id: "slate", label: "Slate" },
    { id: "amber", label: "Amber" },
    { id: "rose", label: "Rose" },
    { id: "emerald", label: "Emerald" },
    { id: "sky", label: "Sky" },
    { id: "violet", label: "Violet" }
  ];
  const NOTE_DUE_WINDOW_DAYS = 7;

  function loadNotesState() {
    const saved = lsGet(LS.notes, []);
    state.notesList = Array.isArray(saved)
      ? saved
        .filter(n => n && typeof n === "object" && typeof n.id === "string" && n.id && typeof n.title === "string" && n.title.trim())
        .slice(0, 200)
        .map(n => ({
          id: n.id,
          title: clamp(n.title, 80),
          body: clamp(n.body || "", 4000),
          course: clamp(n.course || "", 60),
          due: /^\d{4}-\d{2}-\d{2}$/.test(String(n.due || "")) ? String(n.due) : "",
          color: NOTE_COLORS.some(c => c.id === n.color) ? n.color : "slate",
          pinned: Boolean(n.pinned),
          createdAt: Number(n.createdAt) || Date.now(),
          updatedAt: Number(n.updatedAt) || Number(n.createdAt) || Date.now()
        }))
      : [];
  }
  function saveNotes() { lsSet(LS.notes, state.notesList.slice(0, 200)); }

  function noteDueInfo(due) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due || "")) return null;
    const parts = String(due).split("-").map(Number);
    const dueMs = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
    if (!Number.isFinite(dueMs)) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round((dueMs - today.getTime()) / 86400000);
    let label = "";
    if (days < 0) label = days === -1 ? "Overdue by 1 day" : `Overdue by ${Math.abs(days)} days`;
    else if (days === 0) label = "Due today";
    else if (days === 1) label = "Due tomorrow";
    else if (days <= NOTE_DUE_WINDOW_DAYS) label = `Due in ${days} days`;
    else {
      try { label = `Due ${new Date(dueMs).toLocaleDateString([], { month: "short", day: "numeric" })}`; }
      catch { label = `Due ${due}`; }
    }
    return { days, label, soon: days <= NOTE_DUE_WINDOW_DAYS };
  }

  function notesFiltered() {
    const q = String(state.notesQuery || "").trim().toLowerCase();
    const color = state.notesColor || "All";
    return state.notesList.filter(note => {
      if (color !== "All" && note.color !== color) return false;
      if (!q) return true;
      return `${note.title} ${note.body} ${note.course}`.toLowerCase().includes(q);
    });
  }

  function noteCardHtml(note) {
    const due = noteDueInfo(note.due);
    return `<article class="note-card note-color-${attr(note.color)} ${note.pinned ? "is-pinned" : ""}">
      <div class="note-card-head">
        <span class="note-color-dot" aria-hidden="true"></span>
        <strong class="note-title">${esc(note.title)}</strong>
        <button type="button" class="icon-btn note-pin ${note.pinned ? "is-on" : ""}" data-notes-action="pin" data-id="${attr(note.id)}" aria-label="${note.pinned ? "Unpin note" : "Pin note"}" aria-pressed="${note.pinned ? "true" : "false"}" title="${note.pinned ? "Unpin note" : "Pin note"}">${icon("star")}</button>
      </div>
      ${note.course ? `<span class="badge note-course">${icon("book-open", "icon icon-sm")} ${esc(note.course)}</span>` : ""}
      ${due ? `<span class="badge note-due ${due.days < 0 ? "is-overdue" : (due.days <= 1 ? "is-soon" : "")}">${icon("clock", "icon icon-sm")} ${esc(due.label)}</span>` : ""}
      ${note.body ? `<p class="note-body">${esc(note.body)}</p>` : ""}
      <div class="note-card-foot">
        <span class="small muted">Updated ${esc(formatRelative(note.updatedAt))}</span>
        <div class="cluster">
          <button type="button" class="btn btn-sm" data-notes-action="edit" data-id="${attr(note.id)}">${icon("pencil", "icon icon-sm")} Edit</button>
          <button type="button" class="btn btn-sm btn-danger" data-notes-action="delete" data-id="${attr(note.id)}">${icon("trash-2", "icon icon-sm")} Delete</button>
        </div>
      </div>
    </article>`;
  }

  function noteGroupHtml(title, iconName, list) {
    if (!list.length) return "";
    return `<section class="notes-group" aria-label="${attr(title)}">
      <h2 class="notes-group-title">${icon(iconName, "icon icon-sm")} ${esc(title)} <span class="badge">${list.length}</span></h2>
      <div class="notes-grid">${list.map(noteCardHtml).join("")}</div>
    </section>`;
  }

  function notesBodyHtml() {
    const filtered = notesFiltered();
    const dueSoon = filtered
      .filter(note => { const info = noteDueInfo(note.due); return info && info.soon; })
      .sort((a, b) => a.due.localeCompare(b.due) || b.updatedAt - a.updatedAt);
    const dueIds = new Set(dueSoon.map(n => n.id));
    const pinned = filtered.filter(n => n.pinned && !dueIds.has(n.id)).sort((a, b) => b.updatedAt - a.updatedAt);
    const rest = filtered.filter(n => !n.pinned && !dueIds.has(n.id)).sort((a, b) => b.updatedAt - a.updatedAt);
    if (!state.notesList.length) {
      return `<div class="empty-state">${icon("clipboard")}<h3>No notes yet</h3><p>Write homework, reminders, or class notes here. Everything stays in this browser, works offline, and never leaves your device.</p><button type="button" class="btn btn-primary" data-notes-action="new">${icon("plus")} Write your first note</button></div>`;
    }
    if (!filtered.length) {
      return `<div class="empty-state">${icon("search")}<h3>No notes match</h3><p>Try another word or colour tag, or clear the filters.</p><button type="button" class="btn" data-notes-action="clear-filters">${icon("x")} Clear filters</button></div>`;
    }
    return `${noteGroupHtml("Due soon", "clock", dueSoon)}${noteGroupHtml("Pinned", "star", pinned)}${noteGroupHtml((String(state.notesQuery || "").trim() || (state.notesColor && state.notesColor !== "All")) ? "Matching notes" : "All notes", "clipboard", rest)}`;
  }

  function notesViewHtml() {
    const dueSoonCount = state.notesList.filter(note => { const info = noteDueInfo(note.due); return info && info.soon; }).length;
    const colorChips = [{ id: "All", label: "All" }, ...NOTE_COLORS].map(c => `<button type="button" class="chip ${state.notesColor === c.id ? "is-active" : ""}" data-notes-action="color" data-color="${attr(c.id)}" aria-pressed="${state.notesColor === c.id ? "true" : "false"}">${esc(c.label)}</button>`).join("");
    const hasAny = state.notesList.length > 0;
    const hasFilter = Boolean(String(state.notesQuery || "").trim()) || (state.notesColor && state.notesColor !== "All");
    return `
      ${pageHeadHtml("Notes & Planner", "Homework, reminders, and class notes in one place. Create, pin, tag, search, and sort by due date — all stored only in this browser and available offline.", `<button type="button" class="btn btn-primary" data-notes-action="new">${icon("plus")} New note</button><button type="button" class="btn" data-notes-action="export">${icon("download")} Export JSON</button><button type="button" class="btn" data-notes-action="import">${icon("upload")} Import JSON</button>`, "clipboard")}
      <div class="notes-shell">
        <section class="card" aria-label="Notes search and colour tags">
          <div class="notes-toolbar">
            <input class="field" id="notesSearchInput" type="search" placeholder="Search notes, courses, or due dates..." aria-label="Search notes" value="${attr(state.notesQuery || "")}" autocomplete="off">
            <button type="button" class="btn" data-notes-action="clear-filters" ${hasFilter ? "" : "disabled"}>${icon("x")} Clear</button>
          </div>
          <div class="chip-row mt-2" role="group" aria-label="Filter by colour tag">${colorChips}</div>
          <input type="file" id="notesImportInput" accept="application/json,.json" hidden>
          <p class="field-help mt-2">${hasAny ? `${state.notesList.length} note${state.notesList.length === 1 ? "" : "s"} on this device • ${dueSoonCount ? `${dueSoonCount} due soon` : "nothing due in the next 7 days"}` : "Due dates within 7 days show in a Due soon group at the top, nearest first."}</p>
        </section>
        <div id="notesBody">${notesBodyHtml()}</div>
      </div>`;
  }

  function openNoteModal(noteId) {
    const existing = noteId ? state.notesList.find(n => n.id === noteId) : null;
    const note = existing || { id: "", title: "", body: "", course: "", due: "", color: "slate", pinned: false };
    openModal(modalShell({
      title: existing ? "Edit note" : "New note",
      subtitle: "Saved only in this browser. Works offline.",
      iconName: "clipboard",
      body: `<form id="noteForm" class="note-form" autocomplete="off" data-id="${attr(note.id)}">
        <div class="field-row"><label class="field-label" for="noteTitle">Title</label><input class="field" id="noteTitle" name="title" type="text" maxlength="80" required value="${attr(note.title)}" placeholder="Chapter 4 review"></div>
        <div class="field-row"><label class="field-label" for="noteBody">Note</label><textarea class="textarea" id="noteBody" name="body" rows="7" maxlength="4000" placeholder="Write your homework, reminders, or class notes...">${esc(note.body)}</textarea></div>
        <div class="field-row note-form-row">
          <div><label class="field-label" for="noteCourse">Course (optional)</label><input class="field" id="noteCourse" name="course" type="text" maxlength="60" value="${attr(note.course)}" placeholder="Biology"></div>
          <div><label class="field-label" for="noteDue">Due date (optional)</label><input class="field" id="noteDue" name="due" type="date" value="${attr(note.due)}"></div>
        </div>
        <div class="field-row"><span class="field-label">Colour tag</span><div class="note-color-row" role="radiogroup" aria-label="Note colour">${NOTE_COLORS.map(c => `<label class="note-color-option note-color-${c.id}"><input type="radio" name="noteColor" value="${c.id}" ${note.color === c.id ? "checked" : ""}><span class="note-color-dot" aria-hidden="true"></span><span>${esc(c.label)}</span></label>`).join("")}</div></div>
        <label class="switch"><input type="checkbox" id="notePinned" name="pinned" ${note.pinned ? "checked" : ""}><span class="switch-track"></span><span>Pin this note to the top</span></label>
      </form>`,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="submit" class="btn btn-primary" form="noteForm">${icon("check")} Save note</button>`
    }), { type: "note" });
    setTimeout(() => { const el = $("#noteTitle"); if (el) { try { el.focus(); el.select(); } catch {} } }, 40);
  }

  function saveNoteFromForm() {
    const form = $("#noteForm");
    if (!form) return;
    const id = form.dataset.id || "";
    const titleEl = $("#noteTitle"), bodyEl = $("#noteBody"), courseEl = $("#noteCourse"), dueEl = $("#noteDue"), pinnedEl = $("#notePinned");
    const title = clamp(String(titleEl ? titleEl.value : "").trim(), 80);
    if (!title) { toast("Give the note a title first.", "warn"); if (titleEl) try { titleEl.focus(); } catch {} return; }
    const body = clamp(String(bodyEl ? bodyEl.value : ""), 4000);
    const course = clamp(String(courseEl ? courseEl.value : "").trim(), 60);
    const dueRaw = String(dueEl ? dueEl.value : "");
    const due = /^\d{4}-\d{2}-\d{2}$/.test(dueRaw) ? dueRaw : "";
    const colorInput = form.querySelector('input[name="noteColor"]:checked');
    const color = colorInput && NOTE_COLORS.some(c => c.id === colorInput.value) ? colorInput.value : "slate";
    const pinned = Boolean(pinnedEl && pinnedEl.checked);
    const now = Date.now();
    const existing = id ? state.notesList.find(n => n.id === id) : null;
    if (existing) {
      Object.assign(existing, { title, body, course, due, color, pinned, updatedAt: now });
      toast("Note saved", "success", 1800);
    } else {
      if (state.notesList.length >= 200) { toast("You can keep up to 200 notes on this device.", "warn"); return; }
      state.notesList.unshift({ id: `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, title, body, course, due, color, pinned, createdAt: now, updatedAt: now });
      toast("Note added", "success", 1800);
    }
    saveNotes();
    closeModal();
    if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
  }

  function deleteNote(id) {
    const note = state.notesList.find(n => n.id === id);
    if (!note) return;
    if (!window.confirm(`Delete “${note.title}”? This cannot be undone.`)) return;
    state.notesList = state.notesList.filter(n => n.id !== id);
    saveNotes();
    toast("Note deleted", "info", 1800);
    if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
  }

  function toggleNotePin(id) {
    const note = state.notesList.find(n => n.id === id);
    if (!note) return;
    note.pinned = !note.pinned;
    saveNotes();
    if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
  }

  function exportNotes() {
    if (!state.notesList.length) { toast("Add a note before exporting.", "info", 2000); return; }
    const payload = { app: "Nexus", kind: "notes", version: 1, exportedAt: new Date().toISOString(), notes: state.notesList };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "nexus-notes.json";
      link.target = "_blank";
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 1500);
      toast("Notes exported", "success", 2000);
    } catch { toast("Could not export notes in this browser.", "warn"); }
  }

  function normalizeImportedNote(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = clamp(String(raw.title || "").trim(), 80);
    if (!title) return null;
    const now = Date.now();
    const dueRaw = String(raw.due || "");
    return {
      id: typeof raw.id === "string" && raw.id ? clamp(raw.id, 80) : `note-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      body: clamp(String(raw.body || ""), 4000),
      course: clamp(String(raw.course || "").trim(), 60),
      due: /^\d{4}-\d{2}-\d{2}$/.test(dueRaw) ? dueRaw : "",
      color: NOTE_COLORS.some(c => c.id === raw.color) ? raw.color : "slate",
      pinned: Boolean(raw.pinned),
      createdAt: Number(raw.createdAt) || now,
      updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || now
    };
  }

  function importNotesFromFile(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast("That notes file is too large (2 MB max).", "warn", 3000); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const data = safeJson(String(reader.result || ""), null);
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.notes) ? data.notes : null);
      if (!list) { toast("That file is not a Nexus notes export.", "warn", 3000); return; }
      const incoming = list.map(normalizeImportedNote).filter(Boolean);
      if (!incoming.length) { toast("No notes found in that file.", "warn", 2600); return; }
      const existingIds = new Set(state.notesList.map(n => n.id));
      const fresh = incoming.filter(n => !existingIds.has(n.id));
      const room = Math.max(0, 200 - state.notesList.length);
      const add = fresh.slice(0, room);
      if (!add.length) {
        toast(fresh.length ? "Your notepad is full (200 notes)." : "Those notes are already in this browser.", "info", 2400);
        return;
      }
      state.notesList = [...add, ...state.notesList];
      saveNotes();
      toast(`Imported ${add.length} note${add.length === 1 ? "" : "s"}${fresh.length > add.length ? " (200-note limit reached)" : ""}`, "success", 2800);
      if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
    };
    reader.onerror = () => toast("Could not read that file.", "warn");
    reader.readAsText(file);
  }

  function handleNotesAction(action, el) {
    if (action === "new") { openNoteModal(""); return; }
    if (action === "edit") { openNoteModal(el.dataset.id || ""); return; }
    if (action === "pin") { toggleNotePin(el.dataset.id || ""); return; }
    if (action === "delete") { deleteNote(el.dataset.id || ""); return; }
    if (action === "export") { exportNotes(); return; }
    if (action === "import") { const input = $("#notesImportInput"); if (input) { input.value = ""; input.click(); } return; }
    if (action === "color") {
      const color = el.dataset.color || "All";
      state.notesColor = color === "All" || NOTE_COLORS.some(c => c.id === color) ? color : "All";
      if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
      return;
    }
    if (action === "clear-filters") {
      state.notesQuery = "";
      state.notesColor = "All";
      if (currentRoute() === "notes") renderRoute({ preserveScroll: true });
      return;
    }
  }

  /* ---------- Study focus timer ---------- */

  const FOCUS_PHASES = { focus: "Focus", break: "Break" };
  const FOCUS_MIN_OPTIONS = { focus: [15, 25, 45, 60], break: [5, 10, 15] };

  function focusDurationSec(phase) {
    const f = state.focus;
    const mins = phase === "break" ? f.breakMin : f.focusMin;
    return Math.max(60, Math.round((Number(mins) || (phase === "break" ? 5 : 25)) * 60));
  }
  function focusRemainingSec() {
    const f = state.focus;
    if (f.running) return Math.max(0, Math.ceil((f.endsAt - Date.now()) / 1000));
    return Math.max(0, Math.round(Number(f.remaining) || 0));
  }
  function focusClock(sec) {
    const n = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(n / 60), s = n % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  function saveFocusState() {
    const f = state.focus;
    lsSet(LS.focus, {
      phase: f.phase, running: f.running, endsAt: f.endsAt,
      remaining: Math.round(f.running ? Math.max(0, (f.endsAt - Date.now()) / 1000) : (Number(f.remaining) || 0)),
      focusMin: f.focusMin, breakMin: f.breakMin, sessions: f.sessions, date: f.date, sound: f.sound
    });
  }
  function ensureFocusDay() {
    const f = state.focus;
    const today = localDay();
    if (f.date !== today) {
      f.date = today;
      f.sessions = 0;
      saveFocusState();
      return true;
    }
    return false;
  }
  function loadFocusState() {
    const f = state.focus;
    const saved = lsGet(LS.focus, null);
    f.phase = "focus";
    f.running = false;
    f.endsAt = 0;
    f.remaining = focusDurationSec("focus");
    f.date = localDay();
    f.sessions = 0;
    f.sound = true;
    if (!saved || typeof saved !== "object") return;
    f.phase = saved.phase === "break" ? "break" : "focus";
    f.focusMin = FOCUS_MIN_OPTIONS.focus.includes(Number(saved.focusMin)) ? Number(saved.focusMin) : 25;
    f.breakMin = FOCUS_MIN_OPTIONS.break.includes(Number(saved.breakMin)) ? Number(saved.breakMin) : 5;
    f.sound = saved.sound !== false;
    f.date = typeof saved.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.date) ? saved.date : localDay();
    f.sessions = Math.max(0, Math.min(99, Number(saved.sessions) || 0));
    if (f.date !== localDay()) { f.date = localDay(); f.sessions = 0; }
    f.running = Boolean(saved.running) && Number(saved.endsAt) > 0;
    f.endsAt = f.running ? Number(saved.endsAt) : 0;
    const savedRemaining = Math.max(0, Math.round(Number(saved.remaining) || 0));
    f.remaining = savedRemaining || focusDurationSec(f.phase);
    if (f.running && f.endsAt <= Date.now()) {
      // The phase ended while the page was closed; finish it silently.
      if (f.phase === "focus") f.sessions = Math.min(99, f.sessions + 1);
      f.phase = f.phase === "focus" ? "break" : "focus";
      f.running = false;
      f.endsAt = 0;
      f.remaining = focusDurationSec(f.phase);
    } else if (!f.running) {
      f.remaining = Math.max(1, Math.min(focusDurationSec(f.phase), f.remaining));
    }
    saveFocusState();
  }
  function focusChime() {
    if (document.hidden) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      const ctx = new Ctx();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, index) => {
        const start = now + index * 0.22;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      });
      setTimeout(() => { try { ctx.close(); } catch {} }, 1400);
    } catch {}
  }
  function focusStartPause() {
    const f = state.focus;
    ensureFocusDay();
    if (f.running) {
      f.remaining = focusRemainingSec();
      f.running = false;
      f.endsAt = 0;
    } else {
      if (f.remaining <= 0) f.remaining = focusDurationSec(f.phase);
      f.endsAt = Date.now() + f.remaining * 1000;
      f.running = true;
    }
    saveFocusState();
    refreshFocusUi();
  }
  function focusSetPhase(phase, options = {}) {
    const f = state.focus;
    f.phase = phase === "break" ? "break" : "focus";
    f.running = false;
    f.endsAt = 0;
    f.remaining = focusDurationSec(f.phase);
    saveFocusState();
    if (!options.silent) refreshFocusUi();
  }
  function focusSkipPhase() { focusSetPhase(state.focus.phase === "focus" ? "break" : "focus", { silent: true }); refreshFocusUi(); toast(`Switched to ${FOCUS_PHASES[state.focus.phase].toLowerCase()} time`, "info", 1600); }
  function focusResetTimer() {
    state.focus.running = false;
    state.focus.endsAt = 0;
    state.focus.phase = "focus";
    state.focus.remaining = focusDurationSec("focus");
    saveFocusState();
    refreshFocusUi();
  }
  function focusCompletePhase(options = {}) {
    const f = state.focus;
    const finishedPhase = f.phase;
    ensureFocusDay();
    f.running = false;
    f.endsAt = 0;
    if (finishedPhase === "focus") f.sessions = Math.min(99, (Number(f.sessions) || 0) + 1);
    f.phase = finishedPhase === "focus" ? "break" : "focus";
    f.remaining = focusDurationSec(f.phase);
    saveFocusState();
    if (options.silent) return;
    if (f.sound) focusChime();
    toast(finishedPhase === "focus" ? `Focus session complete — ${f.sessions} today. Time for a break.` : "Break over — ready to focus again?", "success", 3800);
  }
  function updateFocusTickDom() {
    const f = state.focus;
    const clock = focusClock(focusRemainingSec());
    $$("[data-focus-clock]").forEach(el => { if (el.textContent !== clock) el.textContent = clock; });
    const phaseEl = document.querySelector("[data-focus-phase-label]");
    if (phaseEl) { const phaseText = `${FOCUS_PHASES[f.phase]} time`; if (phaseEl.textContent !== phaseText) phaseEl.textContent = phaseText; }
  }
  function refreshFocusUi() {
    updateFocusTickDom();
    if (currentRoute() === "quiz" && state.user) {
      renderQuizView();
      renderFocusMini();
      return;
    }
    renderFocusMini();
  }
  function focusTick() {
    const f = state.focus;
    if (!f) return;
    const dayChanged = ensureFocusDay();
    if (f.running && Date.now() >= f.endsAt) {
      focusCompletePhase({ silent: Boolean(document.hidden) });
      if (currentRoute() === "quiz" && state.user) renderQuizView();
      renderFocusMini();
      return;
    }
    if (dayChanged && currentRoute() === "quiz" && state.user) renderQuizView();
    if (!document.hidden) updateFocusTickDom();
  }
  function handleFocusAction(action) {
    if (action === "toggle") focusStartPause();
    else if (action === "skip") focusSkipPhase();
    else if (action === "reset") focusResetTimer();
  }
  function handleFocusSetting(el) {
    const f = state.focus;
    const key = el.dataset.focusSetting || "";
    if (key === "sound") f.sound = Boolean(el.checked);
    else if (key === "focus" || key === "break") {
      const value = Number(el.value);
      if (!FOCUS_MIN_OPTIONS[key].includes(value)) return;
      f[key + "Min"] = value;
      if (!f.running && f.phase === key) f.remaining = focusDurationSec(key);
    }
    saveFocusState();
    refreshFocusUi();
  }
  function focusTimerPanelHtml() {
    const f = state.focus;
    const sessions = f.date === localDay() ? f.sessions : 0;
    const phaseText = `${FOCUS_PHASES[f.phase]} time`;
    return `<section class="card focus-panel" aria-label="Study focus timer">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div><div class="eyebrow">${icon("timer")} Study focus timer</div><h2 class="focus-phase" data-focus-phase-label>${esc(phaseText)}</h2></div>
        <div class="focus-clock" data-focus-clock aria-live="off">${focusClock(focusRemainingSec())}</div>
      </div>
      <div class="focus-controls cluster mt-3">
        <button type="button" class="btn btn-primary" data-focus-action="toggle">${icon(f.running ? "pause" : "play")} ${f.running ? "Pause" : "Start"}</button>
        <button type="button" class="btn" data-focus-action="skip">${icon("skip-forward")} Skip</button>
        <button type="button" class="btn" data-focus-action="reset">${icon("rotate-ccw")} Reset</button>
        <span class="spacer"></span>
        <span class="badge badge-green" data-focus-sessions>${icon("check-circle", "icon icon-sm")} ${sessions} session${sessions === 1 ? "" : "s"} today</span>
      </div>
      <div class="field-row focus-settings mt-3">
        <div><label class="field-label" for="focusFocusMin">Focus length</label><select class="select" id="focusFocusMin" data-focus-setting="focus">${FOCUS_MIN_OPTIONS.focus.map(m => `<option value="${m}" ${f.focusMin === m ? "selected" : ""}>${m} minutes</option>`).join("")}</select></div>
        <div><label class="field-label" for="focusBreakMin">Break length</label><select class="select" id="focusBreakMin" data-focus-setting="break">${FOCUS_MIN_OPTIONS.break.map(m => `<option value="${m}" ${f.breakMin === m ? "selected" : ""}>${m} minutes</option>`).join("")}</select></div>
      </div>
      <label class="switch mt-2"><input type="checkbox" id="focusSoundToggle" ${f.sound ? "checked" : ""} data-focus-setting="sound"><span class="switch-track"></span><span>Gentle chime when a phase ends</span></label>
      <p class="field-help mt-2">Sessions reset each day and stay on this device. The timer keeps counting while you browse other Nexus pages — a small bar shows at the bottom. The chime stays quiet while this tab is hidden.</p>
    </section>`;
  }
  function renderFocusMini() {
    const slot = document.getElementById("focusMiniSlot");
    if (!slot) return;
    const f = state.focus;
    const active = Boolean(state.user) && (f.running || f.phase === "break" || f.remaining < focusDurationSec(f.phase));
    const show = active && currentRoute() !== "quiz" && Boolean(state.user);
    document.body.classList.toggle("has-focus-mini", show);
    if (!show) {
      if (!slot.hidden || slot.innerHTML) { slot.hidden = true; slot.innerHTML = ""; }
      return;
    }
    slot.hidden = false;
    const clock = focusClock(focusRemainingSec());
    slot.innerHTML = `<div class="focus-mini" role="region" aria-label="Study focus timer">
      <span class="focus-mini-phase">${icon("timer", "icon icon-sm")} ${esc(FOCUS_PHASES[f.phase])}</span>
      <strong class="focus-mini-clock" data-focus-clock>${clock}</strong>
      <button type="button" class="icon-btn" data-focus-action="toggle" aria-label="${f.running ? "Pause focus timer" : "Start focus timer"}" title="${f.running ? "Pause" : "Start"}">${icon(f.running ? "pause" : "play", "icon icon-sm")}</button>
      <button type="button" class="icon-btn" data-focus-action="skip" aria-label="Skip to next phase" title="Skip">${icon("skip-forward", "icon icon-sm")}</button>
      <button type="button" class="text-btn" data-route="quiz">Open timer</button>
    </div>`;
  }

  /* ---------- Official launch links (emulators, study tools, music, download tools) ---------- */

  const EMULATOR_LINKS = [
    { label: "Internet Archive Software Library", url: "https://archive.org/details/softwarelibrary" },
    { label: "EmulatorJS", url: "https://emulatorjs.org/" },
    { label: "JSNES", url: "https://jsnes.org/" },
    { label: "Copy.sh", url: "https://copy.sh/" },
    { label: "PCjs", url: "https://www.pcjs.org/" },
    { label: "WebRetro", url: "https://webretro.net/" }
  ];
  const STUDY_LINKS = [
    { label: "Quizlet", url: "https://quizlet.com/" },
    { label: "Kahoot!", url: "https://kahoot.it/" },
    { label: "Blooket", url: "https://www.blooket.com/" },
    { label: "Gimkit", url: "https://www.gimkit.com/" },
    { label: "Khan Academy", url: "https://www.khanacademy.org/" },
    { label: "Photomath", url: "https://photomath.com/" },
    { label: "Desmos", url: "https://www.desmos.com/calculator" },
    { label: "WolframAlpha", url: "https://www.wolframalpha.com/" }
  ];
  const MUSIC_LINKS = [
    { label: "Spotify", url: "https://open.spotify.com/" },
    { label: "YouTube Music", url: "https://music.youtube.com/" },
    { label: "Apple Music", url: "https://music.apple.com/" },
    { label: "Deezer", url: "https://www.deezer.com/" },
    { label: "SoundCloud", url: "https://soundcloud.com/" },
    { label: "Audiomack", url: "https://audiomack.com/" },
    { label: "Bandcamp", url: "https://bandcamp.com/" },
    { label: "Amazon Music", url: "https://music.amazon.com/" },
    { label: "Tidal", url: "https://listen.tidal.com/" },
    { label: "Pandora", url: "https://www.pandora.com/" }
  ];
  const RADIO_STATIONS = [
    { id: "somafm-groovesalad", title: "Groove Salad", artist: "SomaFM", album: "Live radio • ambient downtempo", direct: "https://ice1.somafm.com/groovesalad-128-mp3" },
    { id: "somafm-dronezone", title: "Drone Zone", artist: "SomaFM", album: "Live radio • atmospheric", direct: "https://ice1.somafm.com/dronezone-128-mp3" },
    { id: "somafm-lush", title: "Lush", artist: "SomaFM", album: "Live radio • mellow vocals", direct: "https://ice1.somafm.com/lush-128-mp3" },
    { id: "somafm-indiepop", title: "Indie Pop Rocks!", artist: "SomaFM", album: "Live radio • indie pop", direct: "https://ice1.somafm.com/indiepop-128-mp3" },
    { id: "somafm-beatblender", title: "Beat Blender", artist: "SomaFM", album: "Live radio • late-night beats", direct: "https://ice1.somafm.com/beatblender-128-mp3" },
    { id: "somafm-secretagent", title: "Secret Agent", artist: "SomaFM", album: "Live radio • spy jazz", direct: "https://ice1.somafm.com/secretagent-128-mp3" },
    { id: "radioparadise-main", title: "Radio Paradise Main Mix", artist: "Radio Paradise", album: "Live radio • eclectic rock", direct: "https://stream.radioparadise.com/mp3-128" },
    { id: "radioparadise-mellow", title: "Radio Paradise Mellow Mix", artist: "Radio Paradise", album: "Live radio • mellow", direct: "https://stream.radioparadise.com/mellow-128" }
  ];
  const MOVIE_SERVICES = [
    { label: "Tubi", url: "https://tubitv.com/" },
    { label: "Pluto TV", url: "https://pluto.tv/" },
    { label: "Plex", url: "https://watch.plex.tv/" },
    { label: "The Roku Channel", url: "https://therokuchannel.roku.com/" },
    { label: "YouTube Movies", url: "https://www.youtube.com/feed/storefront" },
    { label: "Crackle", url: "https://www.crackle.com/" },
    { label: "Vudu Free", url: "https://www.vudu.com/content/movies/free" },
    { label: "Kanopy", url: "https://www.kanopy.com/" },
    { label: "Hoopla", url: "https://www.hoopladigital.com/" }
  ];
  const MOVIE_COLLECTIONS = [
    { label: "Internet Archive Feature Films", url: "https://archive.org/details/feature_films" },
    { label: "Classic TV", url: "https://archive.org/details/classic_tv" },
    { label: "NASA Video Library", url: "https://images.nasa.gov/" },
    { label: "NFB Films", url: "https://www.nfb.ca/film/" },
    { label: "BBC iPlayer (UK)", url: "https://www.bbc.co.uk/iplayer" },
    { label: "CBC Gem (Canada)", url: "https://gem.cbc.ca/" }
  ];
  const DOWNLOAD_LINKS = [
    { label: "Cobalt", url: "https://cobalt.tools/" },
    { label: "yt-dlp", url: "https://github.com/yt-dlp/yt-dlp/releases" }
  ];

  /* ---------- Device simulations (Chromebook, Windows 11, MacBook, iPad, Android, iPhone, Linux, Steam Deck, Switch) ---------- */

  const SIM_DEVICES = [
    {
      id: "chromeos", label: "Chromebook", os: "ChromeOS", icon: "laptop", hint: "School Chromebook",
      sizes: [
        { id: "1366x768", label: "1366 × 768 — school Chromebook" },
        { id: "1280x800", label: "1280 × 800 — small Chromebook" },
        { id: "1920x1080", label: "1920 × 1080 — full HD" },
        { id: "1024x768", label: "1024 × 768 — older screen" }
      ]
    },
    {
      id: "windows", label: "Windows 11", os: "Windows 11", icon: "windows", hint: "School lab PC",
      sizes: [
        { id: "1366x768", label: "1366 × 768 — school laptop" },
        { id: "1920x1080", label: "1920 × 1080 — full HD" },
        { id: "1536x864", label: "1536 × 864 — 125% scale" },
        { id: "1280x720", label: "1280 × 720 — HD" }
      ]
    },
    {
      id: "macos", label: "MacBook", os: "macOS", icon: "laptop", hint: "MacBook Air or Pro",
      sizes: [
        { id: "1440x900", label: "1440 × 900 — MacBook Air" },
        { id: "1512x982", label: "1512 × 982 — MacBook Pro 14″" },
        { id: "1728x1117", label: "1728 × 1117 — MacBook Pro 16″" },
        { id: "1280x800", label: "1280 × 800 — small MacBook" }
      ]
    },
    {
      id: "ipados", label: "iPad", os: "iPadOS", icon: "tablet", hint: "iPad in landscape",
      sizes: [
        { id: "1180x820", label: "1180 × 820 — iPad Air" },
        { id: "1024x768", label: "1024 × 768 — iPad" },
        { id: "1080x810", label: "1080 × 810 — iPad 10.9″" },
        { id: "820x1180", label: "820 × 1180 — iPad portrait" }
      ]
    },
    {
      id: "android", label: "Android Tablet", os: "Android", icon: "smartphone", hint: "Android tablet",
      sizes: [
        { id: "1280x800", label: "1280 × 800 — Android tablet" },
        { id: "1920x1200", label: "1920 × 1200 — large tablet" },
        { id: "1024x768", label: "1024 × 768 — small tablet" }
      ]
    },
    {
      id: "iphone", label: "iPhone", os: "iOS", icon: "smartphone", hint: "iPhone in portrait",
      sizes: [
        { id: "390x844", label: "390 × 844 — iPhone 14" },
        { id: "393x852", label: "393 × 852 — iPhone 15 Pro" },
        { id: "430x932", label: "430 × 932 — iPhone 15 Pro Max" },
        { id: "375x667", label: "375 × 667 — iPhone SE" }
      ]
    },
    {
      id: "linux", label: "Linux Desktop", os: "Linux", icon: "monitor", hint: "Ubuntu-style desktop",
      sizes: [
        { id: "1920x1080", label: "1920 × 1080 — full HD" },
        { id: "1366x768", label: "1366 × 768 — laptop" },
        { id: "1280x800", label: "1280 × 800 — small laptop" },
        { id: "2560x1440", label: "2560 × 1440 — QHD" }
      ]
    },
    {
      id: "steamdeck", label: "Steam Deck", os: "SteamOS", icon: "gamepad", hint: "Handheld gaming PC",
      sizes: [
        { id: "1280x800", label: "1280 × 800 — Steam Deck LCD" },
        { id: "1280x720", label: "1280 × 720 — low power" },
        { id: "1920x1080", label: "1920 × 1080 — docked" }
      ]
    },
    {
      id: "switch", label: "Nintendo Switch", os: "Switch", icon: "gamepad", hint: "Handheld console browser",
      sizes: [
        { id: "1280x720", label: "1280 × 720 — handheld" },
        { id: "1920x1080", label: "1920 × 1080 — docked" }
      ]
    }
  ];

  const SIM_APPS = [
    { route: "home", label: "Home", icon: "home" },
    { route: "youtube", label: "YouTube", icon: "play" },
    { route: "tiktok", label: "TikTok", icon: "music" },
    { route: "roblox", label: "Roblox", icon: "box" },
    { route: "music", label: "Music", icon: "headphones" },
    { route: "ai", label: "Multi-AI", icon: "bot" },
    { route: "games", label: "Games", icon: "gamepad" },
    { route: "portals", label: "Portals", icon: "layout-grid" },
    
    { route: "quiz", label: "Quiz", icon: "book-open" },
    
    { route: "proxies", label: "Browser", icon: "globe" },
    { route: "cloud", label: "Cloud", icon: "cloud" },
    { route: "whats-new", label: "What's New", icon: "sparkles" }
  ];

  function simDevice() { return SIM_DEVICES.find(d => d.id === state.sim.device) || SIM_DEVICES[0]; }
  function simEnsureTabs() {
    if (!Array.isArray(state.sim.tabs) || !state.sim.tabs.length) state.sim.tabs = ["home"];
    state.sim.tabs = state.sim.tabs.map(r => ROUTE_TITLES[r] ? r : "home").slice(0, 8);
    const active = Number(state.sim.active);
    state.sim.active = Math.max(0, Math.min(state.sim.tabs.length - 1, Number.isFinite(active) ? Math.round(active) : 0));
  }
  function simActiveRoute() { simEnsureTabs(); return state.sim.tabs[state.sim.active] || "home"; }
  function simSizeId() {
    const dev = simDevice();
    const id = state.sim.sizes[dev.id];
    return dev.sizes.some(s => s.id === id) ? id : dev.sizes[0].id;
  }
  function simSize() {
    const dev = simDevice();
    const size = dev.sizes.find(s => s.id === simSizeId()) || dev.sizes[0];
    const parts = String(size.id).split("x").map(Number);
    return { id: size.id, w: parts[0] || 1366, h: parts[1] || 768 };
  }
  function loadSimState() {
    const saved = lsGet(LS.sim, null);
    if (!saved || typeof saved !== "object") return;
    if (SIM_DEVICES.some(d => d.id === saved.device)) state.sim.device = saved.device;
    state.sim.zoom = Math.max(50, Math.min(150, Number(saved.zoom) || 100));
    if (saved.sizes && typeof saved.sizes === "object") {
      SIM_DEVICES.forEach(dev => {
        const value = String(saved.sizes[dev.id] || "");
        if (dev.sizes.some(s => s.id === value)) state.sim.sizes[dev.id] = value;
      });
    }
    if (Array.isArray(saved.tabs)) state.sim.tabs = saved.tabs.filter(r => typeof r === "string" && ROUTE_TITLES[r]).slice(0, 8);
    state.sim.active = Math.round(Number(saved.active) || 0);
    simEnsureTabs();
  }
  function saveSimState() {
    lsSet(LS.sim, { device: state.sim.device, zoom: state.sim.zoom, sizes: state.sim.sizes, tabs: state.sim.tabs, active: state.sim.active });
  }
  function simFrameUrl(route) {
    try {
      const u = new URL(window.location.href);
      u.hash = `#/${ROUTE_TITLES[route] ? route : "home"}`;
      u.searchParams.set("sim", "1");
      return u.href;
    } catch { return `#/${route || "home"}`; }
  }
  function simDisplayUrl(route) {
    try { const u = new URL(window.location.href); return `${u.host}/#/${ROUTE_TITLES[route] ? route : "home"}`; } catch { return `nexus/#/${route || "home"}`; }
  }
  function simTabIcon(route) {
    const app = SIM_APPS.find(a => a.route === route);
    return app ? app.icon : (ROUTE_ICONS[route] || "globe");
  }
  function simTabsInnerHtml() {
    simEnsureTabs();
    const tabs = state.sim.tabs.map((route, index) => {
      const active = index === state.sim.active;
      const title = ROUTE_TITLES[route] || "Nexus";
      return `<div class="sim-tab ${active ? "is-active" : ""}">
        <button type="button" class="sim-tab-btn" data-sim-action="tab" data-index="${index}" title="${attr(title)}">${icon(simTabIcon(route), "icon icon-sm")}<span class="sim-tab-label">${esc(title)}</span></button>
        ${state.sim.tabs.length > 1 ? `<button type="button" class="sim-tab-close" data-sim-action="close-tab" data-index="${index}" aria-label="Close ${attr(title)} tab">${icon("x", "icon icon-sm")}</button>` : ""}
      </div>`;
    }).join("");
    return `${tabs}<button type="button" class="sim-tab-add" data-sim-action="new-tab" aria-label="New tab" title="New tab">${icon("plus", "icon icon-sm")}</button>`;
  }
  function simOmniboxForm() {
    return `<form class="sim-omnibox" data-sim-form="omnibox" autocomplete="off">
        ${icon("lock", "icon icon-sm")}
        <input class="sim-address" data-sim-address type="text" inputmode="url" enterkeyhint="go" spellcheck="false" autocapitalize="off" value="${attr(simDisplayUrl(simActiveRoute()))}" placeholder="Search or type a web address" aria-label="Address bar">
        <button type="submit" class="sim-go-btn" aria-label="Go">${icon("arrow-right", "icon icon-sm")}</button>
        <button type="button" class="sim-icon-btn" data-sim-action="reload-frame" aria-label="Reload page" title="Reload">${icon("refresh-cw", "icon icon-sm")}</button>
      </form>`;
  }
  function simStatusHtml() {
    return `<button type="button" class="sim-status-btn" data-sim-action="panel" aria-label="Quick settings and clock" title="Quick settings">${icon("wifi", "icon icon-sm")}${icon("volume-2", "icon icon-sm")}${icon("battery", "icon icon-sm")}<span class="sim-clock" data-sim-clock>—</span></button>`;
  }
  function simDockAppsHtml() {
    return SIM_APPS.slice(0, 6).map(app => `<button type="button" class="sim-dock-app" data-sim-action="app" data-route="${attr(app.route)}" title="${attr(app.label)}" aria-label="${attr(app.label)}">${icon(app.icon, "icon icon-sm")}</button>`).join("");
  }
  function simOverlayHtml() {
    const tiles = SIM_APPS.map(app => `<button type="button" class="sim-app-tile" data-sim-action="app" data-route="${attr(app.route)}">${icon(app.icon)}<span>${esc(app.label)}</span></button>`).join("");
    const email = state.user && state.user.email ? state.user.email : "Nexus";
    return `<div class="sim-overlay sim-launcher" data-sim-overlay="launcher" ${state.sim.launcher ? "" : "hidden"}>
        <div class="sim-launcher-card" role="dialog" aria-label="Apps">
          <div class="sim-launcher-head"><strong>${esc(simDevice().label)} apps</strong><span class="spacer"></span><button type="button" class="sim-icon-btn" data-sim-action="close-overlay" aria-label="Close apps">${icon("x", "icon icon-sm")}</button></div>
          <div class="sim-app-grid">${tiles}</div>
        </div>
      </div>
      <div class="sim-overlay sim-panel-wrap" data-sim-overlay="panel" ${state.sim.panel ? "" : "hidden"}>
        <div class="sim-panel" role="dialog" aria-label="Quick settings">
          <div class="sim-panel-head"><span class="sim-clock" data-sim-clock>—</span><span class="sim-panel-date" data-sim-date>—</span></div>
          <label class="sim-panel-label" for="simVolume">Volume</label>
          <input type="range" id="simVolume" class="sim-volume" min="0" max="1" step="0.05" value="0.9" aria-label="Device volume">
          <div class="sim-panel-grid">
            <button type="button" class="sim-toggle is-on" data-sim-action="toggle-setting">${icon("wifi", "icon icon-sm")} Wi-Fi</button>
            <button type="button" class="sim-toggle is-on" data-sim-action="toggle-setting">${icon("radio", "icon icon-sm")} Bluetooth</button>
            <button type="button" class="sim-toggle" data-sim-action="toggle-setting">${icon("moon", "icon icon-sm")} Night light</button>
          </div>
          <div class="sim-panel-row">
            <button type="button" class="sim-panel-btn" data-sim-action="lock">${icon("lock", "icon icon-sm")} Lock</button>
            <button type="button" class="sim-panel-btn" data-sim-action="reload">${icon("refresh-cw", "icon icon-sm")} Reload Nexus</button>
          </div>
        </div>
      </div>
      <div class="sim-lock" data-sim-overlay="lock" ${state.sim.locked ? "" : "hidden"}>
        <div class="sim-lock-clock" data-sim-clock>—</div>
        <div class="sim-lock-date" data-sim-date>—</div>
        <div class="sim-lock-user"><span class="sim-lock-avatar">${esc(String(email).slice(0, 1).toUpperCase())}</span><span>${esc(email)}</span></div>
        <button type="button" class="btn btn-primary" data-sim-action="unlock">${icon("unlock", "icon icon-sm")} Unlock</button>
        <p class="sim-lock-hint">Press Enter or tap Unlock</p>
      </div>`;
  }
  function simViewportHtml() {
    return `<div class="sim-viewport"><iframe id="simFrame" class="sim-frame" src="${attr(simFrameUrl(simActiveRoute()))}" title="Nexus in the simulated ${attr(simDevice().label)} screen" allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"></iframe></div>`;
  }
  function simChromeosShell() {
    return `<div class="sim-device sim-chromeos">
        <div class="sim-cros-top">
          <div class="sim-tabs" data-sim-tabs>${simTabsInnerHtml()}</div>
          <div class="sim-win-dots" aria-hidden="true"><i></i><i></i><i></i></div>
        </div>
        <div class="sim-omnibox-row">${simOmniboxForm()}</div>
        ${simViewportHtml()}
        <div class="sim-shelf">
          <button type="button" class="sim-shelf-app is-round" data-sim-action="launcher" aria-label="Open apps" title="Apps">${icon("circle", "icon icon-sm")}</button>
          ${simDockAppsHtml()}
          <span class="spacer"></span>
          ${simStatusHtml()}
        </div>
      </div>`;
  }
  function simWindowsShell() {
    return `<div class="sim-device sim-windows">
        <div class="sim-win11-top">
          <div class="sim-tabs sim-tabs-edge" data-sim-tabs>${simTabsInnerHtml()}</div>
          <div class="sim-win-controls" aria-hidden="true"><span class="sim-win-min">${icon("minus", "icon icon-sm")}</span><span class="sim-win-max">${icon("maximize", "icon icon-sm")}</span><span class="sim-win-close">${icon("x", "icon icon-sm")}</span></div>
        </div>
        <div class="sim-omnibox-row sim-edge-bar">${simOmniboxForm()}</div>
        ${simViewportHtml()}
        <div class="sim-taskbar">
          <button type="button" class="sim-start-btn" data-sim-action="launcher" aria-label="Start" title="Start">${icon("windows", "icon icon-sm")}</button>
          <button type="button" class="sim-search-pill" data-sim-action="launcher">${icon("search", "icon icon-sm")} <span>Search</span></button>
          ${simDockAppsHtml()}
          <span class="spacer"></span>
          ${simStatusHtml()}
        </div>
      </div>`;
  }
  function simMacosShell() {
    return `<div class="sim-device sim-macos">
        <div class="sim-menubar">
          <span class="sim-apple" aria-hidden="true">${icon("command", "icon icon-sm")}</span>
          <strong>Nexus</strong>
          <span class="sim-menu-item">File</span><span class="sim-menu-item">Edit</span><span class="sim-menu-item">View</span><span class="sim-menu-item">Window</span><span class="sim-menu-item">Help</span>
          <span class="spacer"></span>
          <button type="button" class="sim-menubar-status" data-sim-action="panel" aria-label="Quick settings and clock">${icon("wifi", "icon icon-sm")}${icon("volume-2", "icon icon-sm")}${icon("battery", "icon icon-sm")}<span class="sim-clock" data-sim-clock>—</span></button>
        </div>
        <div class="sim-mac-window">
          <div class="sim-mac-toolbar">
            <span class="sim-traffic" aria-hidden="true"><i></i><i></i><i></i></span>
            <button type="button" class="sim-icon-btn" data-sim-action="back-frame" aria-label="Back">${icon("chevron-left", "icon icon-sm")}</button>
            <button type="button" class="sim-icon-btn" data-sim-action="forward-frame" aria-label="Forward">${icon("chevron-right", "icon icon-sm")}</button>
            ${simOmniboxForm()}
          </div>
          <div class="sim-tabs sim-tabs-mac" data-sim-tabs>${simTabsInnerHtml()}</div>
          ${simViewportHtml()}
        </div>
        <div class="sim-dock">
          ${simDockAppsHtml()}
          <button type="button" class="sim-dock-app is-launchpad" data-sim-action="launcher" aria-label="Apps" title="Apps">${icon("layout-grid", "icon icon-sm")}</button>
        </div>
      </div>`;
  }
  function simIpadShell() {
    return `<div class="sim-device sim-ipados">
        <div class="sim-ipad-status"><span class="sim-clock" data-sim-clock>—</span><span class="sim-ipad-date" data-sim-date>—</span><span class="spacer"></span>${icon("wifi", "icon icon-sm")}${icon("battery", "icon icon-sm")}</div>
        <div class="sim-safari-bar">
          <button type="button" class="sim-icon-btn" data-sim-action="launcher" aria-label="Apps">${icon("layout-grid", "icon icon-sm")}</button>
          <button type="button" class="sim-icon-btn" data-sim-action="back-frame" aria-label="Back">${icon("chevron-left", "icon icon-sm")}</button>
          ${simOmniboxForm()}
        </div>
        <div class="sim-tabs sim-tabs-ipad" data-sim-tabs>${simTabsInnerHtml()}</div>
        ${simViewportHtml()}
        <div class="sim-ipad-dock">${simDockAppsHtml()}<button type="button" class="sim-dock-app" data-sim-action="panel" aria-label="Quick settings" title="Quick settings">${icon("settings", "icon icon-sm")}</button></div>
        <div class="sim-home-bar" aria-hidden="true"></div>
      </div>`;
  }
  function simAndroidShell() {
    return `<div class="sim-device sim-android">
        <div class="sim-android-status"><span class="sim-clock" data-sim-clock>—</span><span class="spacer"></span>${icon("wifi", "icon icon-sm")}${icon("volume-2", "icon icon-sm")}${icon("battery", "icon icon-sm")}</div>
        <div class="sim-chrome-bar">
          <button type="button" class="sim-chrome-tabcount" data-sim-action="launcher" aria-label="Tabs and apps">${icon("box", "icon icon-sm")}<span data-sim-tab-count>${state.sim.tabs.length}</span></button>
          ${simOmniboxForm()}
        </div>
        ${simViewportHtml()}
        <div class="sim-android-nav">
          <button type="button" class="sim-nav-btn" data-sim-action="back-frame" aria-label="Back">${icon("chevron-left", "icon icon-sm")}</button>
          <button type="button" class="sim-nav-btn" data-sim-action="home-frame" aria-label="Home">${icon("circle", "icon icon-sm")}</button>
          <button type="button" class="sim-nav-btn" data-sim-action="recents-frame" aria-label="Recents">${icon("layout-grid", "icon icon-sm")}</button>
        </div>
      </div>`;
  }
  function simIphoneShell() {
    return `<div class="sim-device sim-ipados sim-iphone">
        <div class="sim-ipad-status"><span class="sim-clock" data-sim-clock>—</span><span class="spacer"></span>${icon("wifi", "icon icon-sm")}${icon("battery", "icon icon-sm")}</div>
        <div class="sim-safari-bar">
          <button type="button" class="sim-icon-btn" data-sim-action="launcher" aria-label="Tabs and apps">${icon("layout-grid", "icon icon-sm")}</button>
          <button type="button" class="sim-icon-btn" data-sim-action="back-frame" aria-label="Back">${icon("chevron-left", "icon icon-sm")}</button>
          ${simOmniboxForm()}
        </div>
        <div class="sim-tabs sim-tabs-ipad" data-sim-tabs>${simTabsInnerHtml()}</div>
        ${simViewportHtml()}
        <div class="sim-iphone-bar">
          <button type="button" class="sim-icon-btn" data-sim-action="panel" aria-label="Quick settings">${icon("sliders", "icon icon-sm")}</button>
          <span class="sim-iphone-url">Nexus</span>
          <button type="button" class="sim-icon-btn" data-sim-action="launcher" aria-label="Apps">${icon("layout-grid", "icon icon-sm")}</button>
        </div>
        <div class="sim-home-bar" aria-hidden="true"></div>
      </div>`;
  }
  function simLinuxShell() {
    return `<div class="sim-device sim-windows sim-linux">
        <div class="sim-win11-top">
          <div class="sim-tabs sim-tabs-edge" data-sim-tabs>${simTabsInnerHtml()}</div>
          <div class="sim-win-controls" aria-hidden="true"><span class="sim-win-min">${icon("minus", "icon icon-sm")}</span><span class="sim-win-max">${icon("maximize", "icon icon-sm")}</span><span class="sim-win-close">${icon("x", "icon icon-sm")}</span></div>
        </div>
        <div class="sim-omnibox-row sim-edge-bar">${simOmniboxForm()}</div>
        ${simViewportHtml()}
        <div class="sim-taskbar">
          <button type="button" class="sim-start-btn" data-sim-action="launcher" aria-label="Applications" title="Applications">${icon("terminal", "icon icon-sm")}</button>
          <button type="button" class="sim-search-pill" data-sim-action="launcher">${icon("search", "icon icon-sm")} <span>Activities</span></button>
          ${simDockAppsHtml()}
          <span class="spacer"></span>
          ${simStatusHtml()}
        </div>
      </div>`;
  }
  function simHandheldShell(kind) {
    const label = kind === "switch" ? "Nintendo Switch" : "Steam Deck";
    return `<div class="sim-device sim-android sim-${attr(kind)}">
        <div class="sim-android-status"><span class="sim-clock" data-sim-clock>—</span><span class="sim-handheld-name">${esc(label)}</span><span class="spacer"></span>${icon("wifi", "icon icon-sm")}${icon("battery", "icon icon-sm")}</div>
        <div class="sim-chrome-bar">
          <button type="button" class="sim-chrome-tabcount" data-sim-action="launcher" aria-label="Tabs and apps">${icon("box", "icon icon-sm")}<span data-sim-tab-count>${state.sim.tabs.length}</span></button>
          ${simOmniboxForm()}
        </div>
        ${simViewportHtml()}
        <div class="sim-android-nav">
          <button type="button" class="sim-nav-btn" data-sim-action="back-frame" aria-label="Back">${icon("chevron-left", "icon icon-sm")}</button>
          <button type="button" class="sim-nav-btn" data-sim-action="home-frame" aria-label="Home">${icon("circle", "icon icon-sm")}</button>
          <button type="button" class="sim-nav-btn" data-sim-action="recents-frame" aria-label="Recents">${icon("layout-grid", "icon icon-sm")}</button>
        </div>
      </div>`;
  }
  function simShellHtml() {
    const id = simDevice().id;
    if (id === "windows") return simWindowsShell();
    if (id === "macos") return simMacosShell();
    if (id === "ipados") return simIpadShell();
    if (id === "android") return simAndroidShell();
    if (id === "iphone") return simIphoneShell();
    if (id === "linux") return simLinuxShell();
    if (id === "steamdeck" || id === "switch") return simHandheldShell(id);
    return simChromeosShell();
  }
  function simViewHtml() {
    simEnsureTabs();
    const dev = simDevice();
    const size = simSize();
    const deviceChips = SIM_DEVICES.map(d => `<button type="button" class="sim-device-chip ${d.id === dev.id ? "is-active" : ""}" data-sim-action="device" data-device="${attr(d.id)}" aria-pressed="${d.id === dev.id ? "true" : "false"}">${icon(d.icon, "icon icon-sm")}<span><strong>${esc(d.label)}</strong><small>${esc(d.hint)}</small></span></button>`).join("");
    const sizes = dev.sizes.map(s => `<option value="${attr(s.id)}" ${size.id === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("");
    const notes = {
      chromeos: "ChromeOS shelf, launcher, and quick settings. Everything inside the frame is Nexus — tabs, the address bar, and the shelf all drive the Nexus page inside the screen.",
      windows: "Windows 11 desktop with the Start button, search, taskbar, and a Microsoft Edge-style address bar and tabs.",
      macos: "macOS menu bar, Safari-style toolbar, traffic lights, and a Dock. Use the Dock or Launchpad to jump between Nexus apps.",
      ipados: "iPadOS status bar, Safari-style address bar, compact tab bar, and a Home indicator. The dock opens Nexus apps inside the frame.",
      android: "Android tablet with a Chrome-style tab counter and address bar, plus Back, Home, and Recents buttons that control the Nexus frame.",
      iphone: "iPhone with a compact status bar, Safari-style address bar, tab strip, and Home indicator. The toolbar buttons open Nexus apps and quick settings inside the phone screen.",
      linux: "Linux desktop with a dark top bar, application launcher, Activities search, taskbar, and a browser window frame around the live Nexus page.",
      steamdeck: "Steam Deck handheld with SteamOS-style status bar, browser address bar, and Back, Home, and Recents controls around the Nexus frame.",
      switch: "Nintendo Switch handheld browser with a console-style status bar, address bar, and Back, Home, and Recents controls around the Nexus frame."
    };
    const note = notes[dev.id] || notes.chromeos;
    return `${pageHeadHtml("Simulations", "Preview Nexus on nine devices: a school Chromebook, a Windows 11 laptop, a MacBook, an iPad, an Android tablet, an iPhone, a Linux desktop, a Steam Deck, or a Nintendo Switch. Each simulation draws that device's window, tabs, address bar, and controls around a live Nexus screen — with working tabs, an app launcher, quick settings, and a lock screen.", `<button type="button" class="btn" data-sim-action="reload">${icon("refresh-cw")} Reload Nexus</button>`, "laptop")}
      <div class="card sim-controls">
        <div class="sim-device-grid" role="group" aria-label="Choose a device to simulate">${deviceChips}</div>
        <div class="field-row mt-3"><label class="field-label" for="simSizeSelect">Screen size</label><select class="select" id="simSizeSelect">${sizes}</select></div>
        <div class="cluster mt-2">
          <button type="button" class="btn btn-sm" data-sim-action="zoom" data-dir="-1">${icon("minus")} Zoom out</button>
          <span class="badge" id="simZoomBadge">${state.sim.zoom}%</span>
          <button type="button" class="btn btn-sm" data-sim-action="zoom" data-dir="1">${icon("plus")} Zoom in</button>
          <span class="spacer"></span>
          <button type="button" class="btn btn-sm" data-sim-action="fullscreen">${icon("maximize")} Full screen</button>
          <button type="button" class="btn btn-sm" data-sim-action="fit">${icon("minimize")} Fit to the screen</button>
        </div>
        <p class="field-help mt-2">${esc(note)} Keys: ${shortcutInlineHint(["palette", "escape-close", "sim-unlock"])}. Your device, size, zoom, and open tabs are saved on this device.</p>
      </div>
      <div class="sim-stage" id="simStage" data-device="${attr(dev.id)}">
        <div class="sim-screen" id="simScreen" style="width:${size.w}px;height:${size.h}px;transform:scale(var(--sim-scale,0.5))">
          ${simShellHtml()}
          ${simOverlayHtml()}
        </div>
      </div>`;
  }
  function fitSimulation() {
    if (currentRoute() !== "chromebook") return;
    const stage = $("#simStage"), screen = $("#simScreen");
    if (!stage || !screen) return;
    const size = simSize();
    const fullscreen = stage.classList.contains("is-fullscreen");
    const availW = Math.max(220, (stage.clientWidth || 320) - 8);
    const availH = fullscreen ? Math.max(160, (stage.clientHeight || 320) - 16) : 0;
    const zoom = Math.max(50, Math.min(150, Number(state.sim.zoom) || 100)) / 100;
    let scale = Math.min(1, availW / size.w) * zoom;
    if (availH) scale = Math.min(scale, availH / size.h);
    scale = Math.max(0.18, scale);
    screen.style.setProperty("--sim-scale", String(scale));
    stage.style.height = fullscreen ? "" : `${Math.round(size.h * scale + 16)}px`;
    if (stage.scrollTop) stage.scrollTop = 0;
    updateSimClocks();
  }
  function updateSimClocks() {
    const now = new Date();
    let time = "—", date = "—";
    try { time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch {}
    try { date = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }); } catch {}
    $$("[data-sim-clock]").forEach(el => { el.textContent = time; });
    $$("[data-sim-date]").forEach(el => { el.textContent = date; });
  }
  function simOverlayEl(name) { return $(`[data-sim-overlay="${name}"]`); }
  function closeSimOverlays() {
    state.sim.launcher = false;
    state.sim.panel = false;
    const launcher = simOverlayEl("launcher");
    if (launcher) launcher.hidden = true;
    const panel = simOverlayEl("panel");
    if (panel) panel.hidden = true;
  }
  function refreshSimChrome() {
    simEnsureTabs();
    $$(".sim-tabs").forEach(host => { host.innerHTML = simTabsInnerHtml(); });
    const address = simDisplayUrl(simActiveRoute());
    $$("[data-sim-address]").forEach(input => { if (document.activeElement !== input) input.value = address; });
    $$("[data-sim-tab-count]").forEach(el => { el.textContent = String(state.sim.tabs.length); });
    updateSimClocks();
  }
  function simNavigateFrame(route) {
    const target = ROUTE_TITLES[route] ? route : "home";
    const frame = $("#simFrame");
    if (!frame) return;
    try {
      const win = frame.contentWindow;
      if (win && win.location && String(win.location.href || "").indexOf(window.location.origin) === 0) {
        win.location.hash = `#/${target}`;
        return;
      }
    } catch {}
    frame.src = simFrameUrl(target);
  }
  function simSwitchToRoute(route) {
    simEnsureTabs();
    state.sim.tabs[state.sim.active] = ROUTE_TITLES[route] ? route : "home";
    saveSimState();
    simNavigateFrame(state.sim.tabs[state.sim.active]);
    refreshSimChrome();
  }
  function simSyncFromFrame() {
    if (currentRoute() !== "chromebook") return;
    const frame = $("#simFrame");
    if (!frame) return;
    try {
      const hash = String(frame.contentWindow.location.hash || "");
      const raw = hash.replace(/^#\/?/, "").split("?")[0].replace(/\/+$/, "").toLowerCase();
      if (!ROUTE_TITLES[raw]) return;
      simEnsureTabs();
      if (state.sim.tabs[state.sim.active] !== raw) {
        state.sim.tabs[state.sim.active] = raw;
        saveSimState();
        refreshSimChrome();
      }
    } catch {}
  }
  function bindSimFrameEvents() {
    const stage = $("#simStage");
    if (stage && stage.dataset.simScrollBound !== "1") {
      stage.dataset.simScrollBound = "1";
      stage.addEventListener("scroll", () => { if (stage.scrollTop) stage.scrollTop = 0; }, { passive: true });
    }
    const frame = $("#simFrame");
    if (!frame || frame.dataset.simBound === "1") return;
    frame.dataset.simBound = "1";
    frame.addEventListener("load", () => {
      try {
        const win = frame.contentWindow;
        if (win) win.addEventListener("hashchange", simSyncFromFrame);
      } catch {}
      simSyncFromFrame();
      updateSimClocks();
    });
    try {
      const win = frame.contentWindow;
      if (win && win.location && String(win.location.href || "") !== "about:blank") win.addEventListener("hashchange", simSyncFromFrame);
    } catch {}
  }
  function simPostToFrame(message) {
    const frame = $("#simFrame");
    if (!frame) return;
    try { if (frame.contentWindow) frame.contentWindow.postMessage(message, window.location.origin); } catch {}
  }
  function simParseOmnibox(raw) {
    const text = String(raw || "").trim();
    if (!text) return { type: "route", route: "home" };
    const hashIndex = text.indexOf("#/");
    if (hashIndex >= 0) {
      const route = text.slice(hashIndex + 2).split("?")[0].replace(/\/+$/, "").toLowerCase();
      if (ROUTE_TITLES[route]) return { type: "route", route };
    }
    const lower = text.toLowerCase();
    if (ROUTE_TITLES[lower]) return { type: "route", route: lower };
    if (/^nexus\s+/i.test(text)) {
      const route = text.replace(/^nexus\s+/i, "").trim().toLowerCase();
      if (ROUTE_TITLES[route]) return { type: "route", route };
    }
    if (/^https?:\/\//i.test(text)) return { type: "url", url: text };
    if (/^[a-z0-9-]+(\.[a-z]{2,})(\/[^\s]*)?$/i.test(text) && !/\s/.test(text)) return { type: "url", url: `https://${text}` };
    return { type: "url", url: searchEngineUrl(text) };
  }
  function submitSimOmnibox(form) {
    const input = form.querySelector("[data-sim-address]");
    const parsed = simParseOmnibox(input ? input.value : "");
    if (parsed.type === "route") {
      simSwitchToRoute(parsed.route);
      if (input) input.blur();
      return;
    }
    simPostToFrame({ type: "nexus-sim-open-url", url: parsed.url });
    simSwitchToRoute("proxies");
    if (input) input.blur();
    toast("Opening in the Nexus browser…", "info", 1800);
  }
  function handleSimAction(action, el) {
    if (action === "device") {
      const id = el.dataset.device || "";
      if (!SIM_DEVICES.some(d => d.id === id) || state.sim.device === id) return;
      state.sim.device = id;
      state.sim.launcher = false;
      state.sim.panel = false;
      state.sim.locked = false;
      saveSimState();
      renderRoute({ preserveScroll: true });
      setTimeout(() => { fitSimulation(); bindSimFrameEvents(); }, 0);
      return;
    }
    if (action === "zoom") {
      const dir = el.dataset.dir === "-1" ? -1 : 1;
      state.sim.zoom = Math.max(50, Math.min(150, (Number(state.sim.zoom) || 100) + dir * 10));
      const badge = $("#simZoomBadge");
      if (badge) badge.textContent = `${state.sim.zoom}%`;
      saveSimState();
      fitSimulation();
      return;
    }
    if (action === "fit") {
      state.sim.zoom = 100;
      const badge = $("#simZoomBadge");
      if (badge) badge.textContent = "100%";
      saveSimState();
      fitSimulation();
      return;
    }
    if (action === "reload") {
      const frame = $("#simFrame");
      if (frame) {
        try {
          const u = new URL(simFrameUrl(simActiveRoute()));
          u.searchParams.set("t", String(Date.now()));
          frame.src = u.href;
          toast("Reloaded Nexus in the simulated screen", "info", 1800);
        } catch {}
      }
      return;
    }
    if (action === "fullscreen") {
      const stage = $("#simStage");
      if (!stage) return;
      toggleFullscreenElement(stage);
      setTimeout(fitSimulation, 90);
      return;
    }
    if (action === "new-tab") {
      simEnsureTabs();
      if (state.sim.tabs.length >= 8) { toast("Tab limit reached (8 tabs)", "info", 1800); return; }
      state.sim.tabs.push("home");
      state.sim.active = state.sim.tabs.length - 1;
      saveSimState();
      simNavigateFrame("home");
      refreshSimChrome();
      return;
    }
    if (action === "tab") {
      simEnsureTabs();
      const index = Math.max(0, Math.min(state.sim.tabs.length - 1, Number(el.dataset.index) || 0));
      if (index === state.sim.active) return;
      state.sim.active = index;
      saveSimState();
      simNavigateFrame(simActiveRoute());
      refreshSimChrome();
      return;
    }
    if (action === "close-tab") {
      simEnsureTabs();
      if (state.sim.tabs.length <= 1) return;
      const index = Math.max(0, Math.min(state.sim.tabs.length - 1, Number(el.dataset.index) || 0));
      const closing = index === state.sim.active;
      state.sim.tabs.splice(index, 1);
      if (index < state.sim.active) state.sim.active -= 1;
      else if (closing) state.sim.active = Math.max(0, Math.min(state.sim.tabs.length - 1, index));
      saveSimState();
      if (closing) simNavigateFrame(simActiveRoute());
      refreshSimChrome();
      return;
    }
    if (action === "reload-frame") {
      const frame = $("#simFrame");
      if (frame) { try { frame.src = simFrameUrl(simActiveRoute()); } catch {} }
      return;
    }
    if (action === "launcher") {
      const next = !state.sim.launcher;
      closeSimOverlays();
      state.sim.launcher = next;
      const launcher = simOverlayEl("launcher");
      if (launcher) launcher.hidden = !next;
      return;
    }
    if (action === "panel") {
      const next = !state.sim.panel;
      closeSimOverlays();
      state.sim.panel = next;
      const panel = simOverlayEl("panel");
      if (panel) panel.hidden = !next;
      updateSimClocks();
      return;
    }
    if (action === "close-overlay") { closeSimOverlays(); return; }
    if (action === "toggle-setting") {
      if (!el) return;
      el.classList.toggle("is-on");
      el.setAttribute("aria-pressed", el.classList.contains("is-on") ? "true" : "false");
      return;
    }
    if (action === "app") {
      const route = el.dataset.route || "home";
      closeSimOverlays();
      simSwitchToRoute(route);
      return;
    }
    if (action === "back-frame" || action === "forward-frame") {
      const frame = $("#simFrame");
      try {
        const win = frame && frame.contentWindow;
        if (win && win.history) {
          if (action === "back-frame") win.history.back(); else win.history.forward();
          return;
        }
      } catch {}
      return;
    }
    if (action === "home-frame") { simSwitchToRoute("home"); return; }
    if (action === "recents-frame") { simSwitchToRoute("whats-new"); return; }
    if (action === "lock") {
      closeSimOverlays();
      state.sim.locked = true;
      const lock = simOverlayEl("lock");
      if (lock) lock.hidden = false;
      updateSimClocks();
      return;
    }
    if (action === "unlock") {
      state.sim.locked = false;
      const lock = simOverlayEl("lock");
      if (lock) lock.hidden = true;
      return;
    }
  }

  /* ---------- Roblox hub ---------- */

  const ROBLOX_GAMES = [
    { id: "2753915549", title: "Blox Fruits", subtitle: "Sail, fight, and level up fruit powers", icon: "box" },
    { id: "920587237", title: "Adopt Me!", subtitle: "Hatch pets and trade with friends", icon: "heart" },
    { id: "4924922222", title: "Brookhaven RP", subtitle: "Roleplay around town with other players", icon: "home" },
    { id: "142823291", title: "Murder Mystery 2", subtitle: "Find the murderer before time runs out", icon: "crosshair" },
    { id: "126884695634066", title: "Grow a Garden", subtitle: "Plant, grow, and harvest with friends", icon: "sparkles" },
    { id: "6516141723", title: "Doors", subtitle: "Survive the haunted hotel with friends", icon: "ghost" },
    { id: "4623386862", title: "Piggy", subtitle: "Co-op survival horror with a twist", icon: "eye" },
    { id: "1962086868", title: "Tower of Hell", subtitle: "Climb the tower past tricky obstacles", icon: "layers" },
    { id: "286090429", title: "Arsenal", subtitle: "Fast-paced FPS with classic weapons", icon: "target" },
    { id: "192800", title: "Work at a Pizza Place", subtitle: "Work, deliver, and build your house", icon: "box" },
    { id: "189707", title: "Natural Disaster Survival", subtitle: "Survive disasters on a small island", icon: "zap" },
    { id: "8737899170", title: "Pet Simulator 99", subtitle: "Collect coins, pets, and rare items", icon: "star" }
  ];
  function robloxViewHtml() {
    const cards = ROBLOX_GAMES.map(game => {
      const url = `https://www.roblox.com/games/${game.id}`;
      return `<div class="quick-card roblox-card">
        <div class="quick-card-head"><span class="row-icon">${icon(game.icon, "icon icon-sm")}</span><div><strong>${esc(game.title)}</strong><small>${esc(game.subtitle)}</small></div></div>
        <div class="cluster mt-2">
          <button type="button" class="btn btn-sm btn-primary" data-roblox-action="open" data-url="${attr(url)}">${icon("play", "icon icon-sm")} Open in Nexus</button>
          <button type="button" class="btn btn-sm" data-roblox-action="copy" data-url="${attr(url)}">${icon("copy", "icon icon-sm")} Copy link</button>
        </div>
      </div>`;
    }).join("");
    const sortOptions = [
      ["top-trending", "Top Trending"],
      ["top-playing-now", "Top Playing Now"],
      ["up-and-coming", "Up and Coming"],
      ["fun-with-friends", "Fun With Friends"],
      ["top-revisited", "Top Revisited"]
    ].map(([value, label]) => `<option value="${value}" ${state.roblox.sort === value ? "selected" : ""}>${label}</option>`).join("");
    return `${pageHeadHtml("Roblox", "Open Roblox inside Nexus: the home page, charts, discover, and the most-played games all load through the Worker proxy, which keeps the real roblox.com page path so Roblox's own router works inside the in-app browser.", `<button type="button" class="btn btn-primary" data-roblox-action="open" data-url="https://www.roblox.com/">${icon("play")} Open Roblox</button>`, "box")}
      <div class="notice is-info">${icon("shield")}<div>Roblox opens in the in-app Browser Sandbox, so nothing leaves Nexus. Sign in inside the frame if you want your avatar and friends. If a game asks to open the Roblox app, close that prompt and play from the game page inside the browser.</div></div>
      <div class="hero-card mt-3"><div class="eyebrow">${icon("box")} Roblox in Nexus</div><h2>Games that open in the in-app browser</h2><p>Every card below opens the real roblox.com game page through the Worker proxy. The proxy maps the address back to roblox.com, so Roblox's router loads its real page instead of a blank screen.</p><div class="cluster"><button type="button" class="btn" data-roblox-action="open" data-url="https://www.roblox.com/discover">${icon("search")} Discover</button><button type="button" class="btn" data-roblox-action="open" data-url="https://www.roblox.com/charts">${icon("trending-up")} Charts</button><button type="button" class="btn" data-roblox-action="external" data-url="https://www.roblox.com/">${icon("external-link")} Open roblox.com directly</button></div></div>
      <div class="tool-grid mt-4">${cards}</div>
      <section class="card mt-4" id="robloxBrowse" aria-label="Search all Roblox games">
        <div class="card-title">${icon("search")} All Roblox games</div>
        <p class="field-help">Search by name or browse charts. Every game opens the real roblox.com/games link inside Nexus, with no third-party player.</p>
        <form class="input-group mt-2" id="robloxSearchForm" autocomplete="off">
          <input class="field" id="robloxSearchInput" type="search" maxlength="80" placeholder="Search Roblox games, like Blox Fruits or Doors" aria-label="Search Roblox games" value="${attr(state.roblox.query || "")}">
          <select class="select" id="robloxSortSelect" aria-label="Roblox chart" style="max-width:170px">${sortOptions}</select>
          <button type="submit" class="btn btn-primary">${icon("search")} Search</button>
        </form>
        <div id="robloxResults" class="mt-3">${robloxResultsHtml()}</div>
      </section>
      <div class="card mt-4"><div class="card-title">${icon("info")} Roblox tips</div>
        <ul class="sim-tips">
          <li><strong>Human verification</strong> — Roblox sometimes asks you to prove you are human. Complete the challenge inside the Roblox tab; the challenge now loads on its own site so it can finish. If it repeats, tap <strong>Reload page</strong> in the tab bar once, or switch the tab to <strong>Direct</strong>.</li>
          <li><strong>Sign in inside the frame</strong> — Roblox loads its own page inside the in-app browser, so sign in there if you want your avatar, friends, and saved games.</li>
          <li><strong>If a page says “Open app”</strong> — close that prompt and tap the game card again; the game page still opens at <span class="inline-code">roblox.com/games</span>, and Roblox's own “Play in browser” button can start the game there.</li>
          <li><strong>Need the link elsewhere?</strong> — use Copy link and paste it into the address bar.</li>
          <li><strong>All games stay on roblox.com</strong> — every card opens a real <span class="inline-code">https://www.roblox.com/games/&lt;placeId&gt;</span> page.</li>
        </ul>
      </div>`;
  }
  function initRobloxPage() {
    if (state.roblox.loading || state.roblox.searched) return;
    loadRobloxGames(true);
  }
  function robloxResultsHtml() {
    const r = state.roblox;
    if (r.loading) {
      if (!r.items.length) return `<div class="empty-state">${icon("loader", "icon spinner")}<h3>Loading Roblox games…</h3><p>Asking Roblox for the chart and game icons.</p></div>`;
    }
    if (r.error && !r.items.length) {
      return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Roblox did not load:</strong> ${esc(r.error)} <button type="button" class="text-btn" data-roblox-action="retry">Retry</button></div></div>`;
    }
    if (!r.items.length) {
      return `<p class="small muted">Search for a game or press Search with an empty box to load the ${esc(r.sort.replace(/-/g, " "))} chart.</p>`;
    }
    const grid = r.items.map(game => robloxGameCardHtml(game)).join("");
    const label = r.query ? `Results for “${esc(r.query)}”` : `${esc(r.sort.replace(/-/g, " "))} chart`;
    return `<div class="row-between" style="flex-wrap:wrap"><div class="eyebrow">${icon("box")} ${label} <span class="muted">• ${r.items.length} game${r.items.length === 1 ? "" : "s"}${r.source ? ` • ${esc(r.source)}` : ""}</span></div></div>
      ${r.error ? `<div class="notice is-warn mt-2">${icon("alert-triangle")}<div><strong>Roblox did not load:</strong> ${esc(r.error)} <button type="button" class="text-btn" data-roblox-action="retry">Retry</button></div></div>` : ""}
      <div class="result-grid mt-2">${grid}</div>
      ${r.nextToken ? `<div class="cluster mt-3"><button type="button" class="btn" data-roblox-action="more" ${r.loading ? "disabled" : ""}>${icon(r.loading ? "loader" : "plus")} ${r.loading ? "Loading…" : "Load more games"}</button></div>` : ""}`;
  }
  function robloxGameCardHtml(game) {
    if (!game || !game.id) return "";
    const iconHtml = game.icon && /^https:\/\//i.test(game.icon)
      ? `<img src="${attr(game.icon)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.style.display='none'">`
      : icon("box");
    const bits = [];
    if (game.players) bits.push(`${Number(game.players).toLocaleString()} playing`);
    if (game.rating != null) bits.push(`${Number(game.rating)}% liked`);
    return `<article class="result-card">
      <span class="result-thumb roblox-thumb">${iconHtml}</span>
      <span class="result-title">${esc(game.name || "Roblox game")}</span>
      <span class="result-author">${esc(game.creator || bits.join(" • ") || "Roblox")}</span>
      ${game.creator && bits.length ? `<span class="result-note">${esc(bits.join(" • "))}</span>` : ""}
      <span class="cluster" style="justify-content:center;margin-top:auto">
        <button type="button" class="btn btn-sm btn-primary" data-roblox-action="open" data-url="${attr(game.url)}">${icon("play", "icon icon-sm")} Open in Nexus</button>
        <button type="button" class="btn btn-sm" data-roblox-action="copy" data-url="${attr(game.url)}" aria-label="Copy link">${icon("copy", "icon icon-sm")}</button>
      </span>
    </article>`;
  }
  function refreshRobloxResults() {
    const host = $("#robloxResults");
    if (host) host.innerHTML = robloxResultsHtml();
  }
  async function loadRobloxGames(reset = true) {
    const r = state.roblox;
    if (r.loading) return;
    const isReset = reset !== false;
    r.loading = true;
    r.error = "";
    if (isReset) { r.nextToken = ""; r.searched = true; }
    refreshRobloxResults();
    const params = new URLSearchParams();
    params.set("q", clamp(String(r.query || "").trim(), 80));
    params.set("sort", r.sort || "top-trending");
    if (!isReset && r.nextToken) params.set("token", r.nextToken);
    const res = await apiFetch(`/api/roblox/games?${params.toString()}`, { timeoutMs: 18000, quiet: true });
    r.loading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.items)) {
      const merged = isReset ? res.data.items : [...r.items, ...res.data.items];
      const seen = new Set();
      r.items = merged.filter(item => {
        if (!item || !item.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return /^https:\/\/www\.roblox\.com\/games\/\d+$/.test(String(item.url || ""));
      }).slice(0, 120);
      r.nextToken = clamp(String(res.data.nextToken || ""), 600);
      r.source = clamp(res.data.source || "", 80);
      r.error = "";
    } else {
      if (isReset) { r.nextToken = ""; }
      r.error = (res.data && res.data.error) || "Roblox did not answer. Try again in a moment.";
    }
    refreshRobloxResults();
  }
  function handleRobloxAction(action, el) {
    const url = el && el.dataset ? el.dataset.url || "" : "";
    if (action === "scroll-games") {
      const box = $("#robloxBrowse");
      if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (url) {
      if (!/^https:\/\/www\.roblox\.com(?:\/|$)/i.test(url)) { toast("That is not a roblox.com link.", "warn"); return; }
      if (action === "open") { openRobloxTab(url); return; }
      if (action === "external") {
        try { const w = window.open(url, "_blank", "noopener"); if (!w) toast("Your browser blocked the new tab. Allow pop-ups for Nexus and try again.", "warn", 3000); }
        catch { toast("Your browser blocked the new tab. Allow pop-ups for Nexus and try again.", "warn", 3000); }
        return;
      }
      if (action === "copy") { copyText(url); toast("Copied the Roblox link", "info", 1800); return; }
    }
    if (action === "search") {
      const input = $("#robloxSearchInput");
      state.roblox.query = clamp(input ? input.value.trim() : state.roblox.query || "", 80);
      loadRobloxGames(true);
      return;
    }
    if (action === "retry") { loadRobloxGames(true); return; }
    if (action === "more") { loadRobloxGames(false); return; }
  }

  /* ---------- AI Data Center bridge: email phone, messages & calls (off Nexus servers) ---------- */

  let callDockEl = null;
  let callRingCtx = null;
  let aiMsgPanelEl = null;
  let aiDcScriptPromise = null;
  let aiDcScriptUrl = "";
  let aiDcSyncAt = 0;
  let aiDcSyncKey = "";

  function aiDcConfig() {
    const site = (state.catalog && state.catalog.site) || {};
    const cat = (site.aiDataCenter && typeof site.aiDataCenter === "object") ? site.aiDataCenter : {};
    let url = String(cat.url || site.aiDataCenterUrl || "").trim();
    let key = String(cat.key || site.aiDataCenterKey || "").trim();
    try {
      const u = localStorage.getItem(LS.aiDcUrl);
      ssAdopt(LS.aiDcKey);
      const k = sessionStorage.getItem(LS.aiDcKey);
      if (u && u.trim()) url = u.trim();
      if (k) key = k.trim();
    } catch {}
    return { url: url.replace(/\/+$/, ""), key };
  }
  function aiDcReady() { return Boolean(state.aiDc.socket && state.aiDc.socket.connected); }
  function aiDcEmail() { return String(state.user && state.user.email || "").trim().toLowerCase(); }
  function aiDcDisconnect() {
    const ai = state.aiDc;
    if (ai.socket) { try { ai.socket.off(); ai.socket.disconnect(); } catch {} }
    ai.socket = null; ai.connecting = null; ai.status = "idle"; ai.error = "";
    ai.token = ""; ai.email = ""; ai.directory = []; ai.pendingIce = []; ai.ice = null;
  }
  function aiDcRestBases() {
    const bases = [];
    const proxy = String(state.apiBase || "").replace(/\/+$/, "");
    if (proxy) bases.push({ url: `${proxy}/api/aidc`, proxy: true });
    const direct = aiDcConfig().url;
    if (direct) bases.push({ url: direct, proxy: false });
    return bases;
  }
  function aiDcLoadClient(url) {
    if (window.io && typeof window.io === "function") return Promise.resolve(true);
    const apiBase = String(state.apiBase || "").replace(/\/+$/, "");
    const scriptUrl = apiBase ? `${apiBase}/aidc-socket/socket.io.js` : `${url}/socket.io/socket.io.js`;
    if (aiDcScriptPromise && aiDcScriptUrl === scriptUrl) return aiDcScriptPromise;
    aiDcScriptUrl = scriptUrl;
    aiDcScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => window.io ? resolve(true) : reject(new Error("The AI Data Center signaling script did not load."));
      script.onerror = () => { aiDcScriptPromise = null; try { script.remove(); } catch {} reject(new Error("Could not load the Nexus phone script. Check your connection and try again.")); };
      document.head.appendChild(script);
    });
    return aiDcScriptPromise;
  }
  async function aiDcProvision() {
    const ai = state.aiDc;
    const { url, key } = aiDcConfig();
    const email = aiDcEmail();
    const bases = aiDcRestBases();
    if (!bases.length) throw new Error("No AI Data Center address is set. Open Dev Tools → Messages & Calls and add it.");
    if (!email) throw new Error("Sign in to use Nexus messages and calls.");
    const headers = { "Content-Type": "text/plain;charset=UTF-8" };
    const sessionBody = { email, displayName: (state.user && (state.user.name || state.user.displayName)) || email.split("@")[0] };
    if (key) sessionBody.secret = key;
    let lastError = null;
    for (const base of bases) {
      let res;
      try {
        res = await fetchWithTimeout(`${base.url}/api/nexus/session`, { method: "POST", headers, body: JSON.stringify(sessionBody), credentials: base.proxy ? "same-origin" : "include" }, 12000);
      } catch {
        lastError = new Error("The Nexus phone service is unreachable. Check your connection and try again.");
        continue;
      }
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok && data.token) {
        ai.token = data.token;
        ai.email = email;
        ai.url = url;
        ai.user = data.user || null;
        return data;
      }
      if (res.status >= 400 && res.status < 500 && data && data.error) throw new Error(data.error);
      lastError = new Error((data && data.error) || (res.status === 403 ? "The AI Data Center bridge key did not match." : "The Nexus phone service did not answer."));
    }
    throw lastError || new Error("The Nexus phone service is unreachable right now.");
  }
  async function aiDcFetch(path, options = {}) {
    const ai = state.aiDc;
    const { url } = aiDcConfig();
    const bases = aiDcRestBases();
    if (!bases.length) throw new Error("No AI Data Center address is set. Open Dev Tools → Messages & Calls and add it.");
    if (!ai.token || ai.email !== aiDcEmail() || ai.url !== url) await aiDcProvision();
    const method = String(options.method || "GET").toUpperCase();
    const headers = { ...(options.headers || {}) };
    let body = options.body;
    if (body && typeof body === "object" && !(body instanceof Blob)) { headers["Content-Type"] = "text/plain;charset=UTF-8"; body = JSON.stringify(body); }
    let lastError = null;
    for (const base of bases) {
      const urlWithToken = `${base.url}${path}${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(ai.token)}`;
      let res;
      try {
        res = await fetchWithTimeout(urlWithToken, { method, headers, body, credentials: base.proxy ? "same-origin" : "include" }, Number(options.timeoutMs) || 12000);
      } catch {
        lastError = new Error("The Nexus phone service is unreachable. Check your connection and try again.");
        continue;
      }
      const text = await res.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch {}
      if (res.status === 401 && !options._retried) {
        ai.token = "";
        try { await aiDcProvision(); } catch (err) { throw err; }
        return aiDcFetch(path, { ...options, _retried: true });
      }
      if (res.status === 404 && !data) { lastError = new Error("The Nexus phone service route is missing."); continue; }
      if (res.status >= 500 && !data) { lastError = new Error(`The Nexus phone service returned ${res.status}.`); continue; }
      if (!res.ok || (data && data.ok === false)) {
        throw new Error((data && data.error) || `The Nexus phone service returned ${res.status}.`);
      }
      return data || { ok: true };
    }
    throw lastError || new Error("The Nexus phone service is unreachable right now.");
  }
  function aiDcErrorText(err) { return (err && err.message) ? err.message : "The AI Data Center is unreachable."; }

  async function aiDcConnect() {
    const ai = state.aiDc;
    const { url } = aiDcConfig();
    const email = aiDcEmail();
    if (!state.user || !email) return false;
    if (!url) { ai.status = "unconfigured"; ai.error = "No AI Data Center address is set."; renderAiDcCard(); return false; }
    if (aiReadySafe()) { renderAiDcCard(); return true; }
    if (ai.connecting) return ai.connecting;
    ai.status = "connecting";
    ai.error = "";
    renderAiDcCard();
    ai.connecting = (async () => {
      try {
        await aiDcLoadClient(url);
        if (!ai.token || ai.email !== email || ai.url !== url) await aiDcProvision();
        if (ai.socket) { try { ai.socket.off(); ai.socket.disconnect(); } catch {} ai.socket = null; }
        const workerBase = String(state.apiBase || "").replace(/\/+$/, "");
        const socket = workerBase
          ? window.io(workerBase, { path: "/aidc-socket", auth: { token: ai.token }, transports: ["websocket"], withCredentials: true, reconnection: true, reconnectionDelay: 1500, reconnectionDelayMax: 8000 })
          : window.io(url, { auth: { token: ai.token }, transports: ["websocket"], withCredentials: true, reconnection: true, reconnectionDelay: 1500, reconnectionDelayMax: 8000 });
        ai.socket = socket;
        attachAiDcSocket(socket);
        await new Promise((resolve) => {
          let settled = false;
          const done = () => { if (settled) return; settled = true; resolve(); };
          socket.once("connect", done);
          socket.once("connect_error", () => { ai.error = ai.error || "Could not reach the AI Data Center."; done(); });
          setTimeout(done, 7000);
        });
        ai.status = socket.connected ? "ready" : "offline";
        if (ai.status === "offline" && !ai.error) ai.error = "The AI Data Center signaling server did not connect.";
        ai.connecting = null;
        renderAiDcCard();
        if (ai.status === "ready") {
          try { socket.emit("directory:request"); } catch {}
          if (state.devtools.data) aiDcSyncKnownEmails();
        }
        return ai.status === "ready";
      } catch (err) {
        ai.status = "offline";
        ai.error = aiDcErrorText(err);
        ai.connecting = null;
        renderAiDcCard();
        return false;
      }
    })();
    return ai.connecting;
  }
  function aiReadySafe() { return Boolean(state.aiDc.socket && state.aiDc.socket.connected && state.aiDc.email === aiDcEmail()); }

  function attachAiDcSocket(socket) {
    const ai = state.aiDc;
    socket.on("connect", () => {
      ai.status = "ready"; ai.error = ""; renderAiDcCard();
      if (state.call.reconnecting && ["active", "connecting"].includes(state.call.phase)) {
        state.call.reconnecting = false;
        renderCallDock();
      }
      try { socket.emit("directory:request"); } catch {}
      if (state.user && state.token) loadCallHistory();
    });
    socket.on("disconnect", () => {
      ai.status = "offline";
      ai.error = "The AI Data Center connection closed. Reconnecting…";
      renderAiDcCard();
      const c = state.call;
      if (!c.incoming && (c.phase === "active" || c.phase === "connecting")) {
        // Call media is peer-to-peer: keep the call and its audio alive while signaling reconnects.
        c.reconnecting = true;
        renderCallDock();
        return;
      }
      if (c.phase !== "idle" || c.incoming) {
        const had = Boolean(c.email || (c.incoming && c.incoming.from));
        stopCallRingTone();
        if (c.pc) { try { c.pc.close(); } catch {} }
        callAudioSessionEnd();
        state.call = callInitialState();
        renderCallDock();
        if (had) toast("Call ended — the AI Data Center connection dropped.", "warn", 3200);
      }
    });
    socket.on("connect_error", (err) => {
      ai.status = "offline";
      ai.error = (err && err.message) || "Could not reach the AI Data Center.";
      if (/unauthor|not found/i.test(ai.error)) ai.token = "";
      renderAiDcCard();
    });
    socket.on("directory", (list) => {
      ai.directory = Array.isArray(list) ? list : [];
      renderAiDcCard();
    });
    socket.on("message:new", (msg) => handleAiDcMessage(msg));
    socket.on("call:incoming", (payload) => receiveIncomingCall(payload));
    socket.on("call:ringing", (payload) => {
      if (payload && payload.callId === state.call.id && state.call.phase === "starting") { state.call.phase = "ringing"; renderCallDock(); }
    });
    socket.on("call:answer", async (payload) => {
      if (!payload || payload.callId !== state.call.id || !state.call.pc) return;
      try {
        await state.call.pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
        const pending = (ai.pendingIce || []).filter(item => item.callId === payload.callId);
        ai.pendingIce = (ai.pendingIce || []).filter(item => item.callId !== payload.callId);
        for (const item of pending) { try { await state.call.pc.addIceCandidate(new RTCIceCandidate(item.candidate)); } catch {} }
        if (state.call.phase === "ringing" || state.call.phase === "starting") { state.call.phase = "connecting"; renderCallDock(); }
      } catch {
        toast("The call could not connect.", "error", 3200);
        nexusCallEnd(true);
      }
    });
    socket.on("call:ice", async (payload) => {
      if (!payload || !payload.candidate) return;
      const pc = state.call.pc;
      if (pc && pc.remoteDescription && payload.callId === state.call.id) {
        try { await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)); } catch {}
      } else {
        ai.pendingIce = [...(ai.pendingIce || []), { callId: payload.callId, candidate: payload.candidate }].slice(-80);
      }
    });
    socket.on("call:rejected", (payload) => {
      if (!payload || payload.callId !== state.call.id) return;
      toast(payload.reason === "busy" ? `${state.call.email} is already on a call.` : `${state.call.email} declined the call.`, "info", 2800);
      recordLocalCall({ peer: state.call.email, direction: "outgoing", status: payload.reason === "busy" ? "busy" : "declined", durationSeconds: 0 });
      nexusCallEnd(false);
    });
    socket.on("call:ended", (payload) => {
      if (!payload) return;
      const inc = state.call.incoming;
      if (inc && inc.id === payload.callId) {
        const from = inc.from;
        stopCallRingTone();
        state.call.incoming = null;
        callAudioSessionEnd();
        renderCallDock();
        toast(payload.reason === "timeout" ? `Missed call from ${from}` : `Call from ${from} ended`, "info", 2600);
        recordLocalCall({ peer: from, direction: "incoming", status: "missed", durationSeconds: 0 });
        refreshCallHistorySoon();
        return;
      }
      if (payload.callId === state.call.id) {
        toast(payload.reason === "peer-disconnected" ? "The other person disconnected." : "Call ended.", "info", 2400);
        nexusCallEnd(false);
      }
    });
    socket.on("call:timeout", (payload) => {
      if (!payload || payload.callId !== state.call.id) return;
      toast(`${state.call.email} did not answer.`, "info", 2800);
      recordLocalCall({ peer: state.call.email, direction: "outgoing", status: "missed", durationSeconds: 0 });
      nexusCallEnd(false);
    });
    const failCall = (payload, fallback) => {
      if (payload && payload.callId && state.call.id && payload.callId !== state.call.id) return;
      toast((payload && payload.error) || fallback, "warn", 3200);
      if (state.call.phase !== "idle") nexusCallEnd(false);
    };
    socket.on("call:unavailable", (payload) => failCall(payload, "That person is offline right now."));
    socket.on("call:busy", (payload) => failCall(payload, "That person is already on a call."));
    socket.on("call:failed", (payload) => failCall(payload, "The call could not start."));
  }

  async function aiDcSyncKnownEmails(explicit) {
    const source = Array.isArray(explicit) ? explicit : (state.devtools.data && Array.isArray(state.devtools.data.users) ? state.devtools.data.users.map(u => u.email) : []);
    const emails = Array.from(new Set(source.map(e => String(e || "").trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))).sort();
    if (!emails.length) return;
    const key = emails.join(",");
    if (key === aiDcSyncKey && Date.now() - aiDcSyncAt < 60000) return;
    const { url, key: bridgeKey } = aiDcConfig();
    const bases = aiDcRestBases();
    if (!bases.length) return;
    const headers = { "Content-Type": "text/plain;charset=UTF-8" };
    const syncBody = JSON.stringify(bridgeKey ? { emails, secret: bridgeKey } : { emails });
    for (const base of bases) {
      try {
        const res = await fetchWithTimeout(`${base.url}/api/nexus/sync`, { method: "POST", headers, body: syncBody, credentials: base.proxy ? "same-origin" : "include" }, 12000);
        const data = await res.json().catch(() => null);
        if (res.ok && data && data.ok) {
          aiDcSyncKey = key; aiDcSyncAt = Date.now();
          if (Array.isArray(data.users) && data.users.length) state.aiDc.directory = data.users;
          renderAiDcCard();
          return;
        }
      } catch {}
    }
  }
  function saveAiDcConfig() {
    const urlInput = $("#aiDcUrlInput"), keyInput = $("#aiDcKeyInput");
    const url = String(urlInput ? urlInput.value.trim() : "").replace(/\/+$/, "");
    const key = String(keyInput ? keyInput.value.trim() : "");
    try {
      if (url) localStorage.setItem(LS.aiDcUrl, url); else localStorage.removeItem(LS.aiDcUrl);
      if (key) sessionStorage.setItem(LS.aiDcKey, key); else sessionStorage.removeItem(LS.aiDcKey);
      localStorage.removeItem(LS.aiDcKey);
    } catch {}
    aiDcDisconnect();
    state.aiDc.status = "idle";
    renderAiDcCard();
    aiDcConnect().then(ok => {
      if (ok) { toast("Connected to the AI Data Center.", "success", 2200); aiDcSyncKnownEmails(); }
      else toast(state.aiDc.error || "The AI Data Center did not answer.", "warn", 3600);
    });
  }
  function aiDcReconnect() {
    const ai = state.aiDc;
    ai.token = "";
    if (ai.socket) { try { ai.socket.disconnect(); } catch {} }
    ai.socket = null;
    ai.status = "idle";
    ai.error = "";
    renderAiDcCard();
    aiDcConnect().then(ok => {
      if (ok) { toast("AI Data Center connected.", "success", 2000); aiDcSyncKnownEmails(); }
      else toast(ai.error || "The AI Data Center is unreachable.", "warn", 3600);
    });
  }
  function openAiDcCloaked() {
    const { url } = aiDcConfig();
    if (!url) { toast("Add the AI Data Center address first.", "warn"); return; }
    const old = document.getElementById("aiDcCloakView");
    if (old) old.remove();
    const overlay = document.createElement("div");
    overlay.id = "aiDcCloakView";
    overlay.className = "ai-dc-cloak-view";
    overlay.innerHTML = `<div class="ai-dc-cloak-bar">${icon("terminal", "icon icon-sm")}<strong>${esc(document.title || "Nexus")}</strong><span class="spacer"></span><button type="button" class="btn btn-sm" data-aidc-view="reload">${icon("refresh-cw")} Reload</button><button type="button" class="btn btn-sm btn-primary" data-aidc-view="close">${icon("x")} Close</button></div><iframe class="ai-dc-cloak-frame" src="${attr(url)}" title="AI Data Center" allow="microphone; camera; autoplay; clipboard-write; fullscreen"></iframe>`;
    document.body.appendChild(overlay);
    const frame = overlay.querySelector("iframe");
    overlay.querySelector('[data-aidc-view="close"]').addEventListener("click", () => overlay.remove());
    overlay.querySelector('[data-aidc-view="reload"]').addEventListener("click", () => { try { frame.src = url; } catch {} });
  }

  function renderAiDcCard() {
    const ai = state.aiDc;
    const badge = $("#aiDcStatusBadge");
    const host = $("#aiDcCardBody");
    if (!badge && !host) return;
    const { url } = aiDcConfig();
    const status = aiReadySafe() ? "ready" : (ai.status || "idle");
    if (badge) {
      badge.textContent = status === "ready" ? "Connected" : (status === "connecting" ? "Connecting…" : (status === "offline" ? "Offline" : "Not connected"));
      badge.className = `badge ${status === "ready" ? "badge-green" : (status === "offline" ? "badge-red" : (status === "connecting" ? "badge-yellow" : ""))}`;
    }
    if (!host) return;
    const urlInput = $("#aiDcUrlInput"), keyInput = $("#aiDcKeyInput");
    if (urlInput && document.activeElement !== urlInput) urlInput.value = url;
    if (keyInput && document.activeElement !== keyInput) keyInput.value = aiDcConfig().key;
    if (!url) {
      host.innerHTML = `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>No AI Data Center address is set.</strong> Add your AI Data Center URL above and press Save &amp; connect. Messages and calls need it running.</div></div>`;
      return;
    }
    const me = aiDcEmail();
    const known = (state.devtools.data && Array.isArray(state.devtools.data.users) ? state.devtools.data.users : []).map(u => ({ email: String(u.email || "").toLowerCase(), displayName: "", role: u.isAdmin ? "admin" : "", online: false }));
    const merged = new Map();
    for (const entry of ai.directory) if (entry && entry.email) merged.set(String(entry.email).toLowerCase(), { ...entry });
    for (const entry of known) if (entry.email && !merged.has(entry.email)) merged.set(entry.email, entry);
    if (me) merged.delete(me);
    const list = Array.from(merged.values()).sort((a, b) => (Number(b.online) - Number(a.online)) || String(a.email).localeCompare(String(b.email)));
    const statusLine = status === "ready"
      ? `<span class="badge badge-green">${icon("check-circle", "icon icon-sm")} Connected as ${esc(me)}</span>`
      : status === "connecting" ? `<span class="badge badge-yellow">${icon("loader", "icon icon-sm spinner")} Connecting…</span>`
      : `<span class="badge badge-red">${icon("wifi", "icon icon-sm")} Offline</span>`;
    host.innerHTML = `
      <div class="cluster" style="margin-bottom:10px">${statusLine}${ai.email && ai.email !== me ? `<span class="badge">${esc(ai.email)}</span>` : ""}<button type="button" class="btn btn-sm" data-dev-action="reconnect-aidc">${icon("refresh-cw")} Reconnect</button></div>
      ${ai.error ? `<div class="notice is-warn" style="margin-bottom:8px">${icon("alert-triangle")}<div>${esc(ai.error)}</div></div>` : ""}
      ${!aiReadySafe() && status !== "connecting" ? `<div class="notice is-warn" style="margin-bottom:8px">${icon("alert-triangle")}<div><strong>Messages &amp; calls need the AI Data Center.</strong> ${esc(ai.error || "Start it, then press Reconnect.")}</div></div>` : ""}
      <div class="ai-dc-list">${list.length ? list.map(u => `
        <div class="ai-dc-row">
          <span class="status-dot ${u.online ? "" : "is-idle"}" style="animation:none"></span>
          <span class="ai-dc-who"><strong>${esc(u.email)}</strong><span>${esc(u.displayName || "")}${u.role === "admin" ? " • Dev" : ""} • ${u.online ? "online" : "offline"}</span></span>
          <button type="button" class="btn btn-sm" data-call-action="message" data-email="${attr(u.email)}">${icon("message-circle", "icon icon-sm")} Message</button>
          <button type="button" class="btn btn-sm btn-primary" data-call-action="call" data-email="${attr(u.email)}">${icon("mic", "icon icon-sm")} Call</button>
        </div>`).join("") : `<p class="small muted">No emails yet. Everyone who signs in to Nexus is added automatically.</p>`}</div>
      <p class="field-help" style="margin-top:8px">Every email that signs in to Nexus is added automatically. Calls and messages go through the AI Data Center (self-hosted), not Nexus servers, and the call and message bars stay under Nexus's cloak.</p>`;
  }

  /* ---------- Nexus messages (AI Data Center, cloaked under Nexus) ---------- */

  function ensureAiMsgPanel() {
    if (aiMsgPanelEl && aiMsgPanelEl.isConnected) return aiMsgPanelEl;
    aiMsgPanelEl = document.createElement("div");
    aiMsgPanelEl.id = "aiMsgPanel";
    aiMsgPanelEl.className = "msg-dock";
    aiMsgPanelEl.hidden = true;
    aiMsgPanelEl.setAttribute("role", "dialog");
    aiMsgPanelEl.setAttribute("aria-label", "Messages");
    aiMsgPanelEl.innerHTML = `<div class="msg-card">
      <div class="msg-head"><span class="msg-avatar" id="msgAvatar">M</span><div class="msg-who"><strong id="msgTitle">Messages</strong><span id="msgSub"></span></div><button type="button" class="msg-close" id="msgClose" aria-label="Close messages">${icon("x", "icon icon-sm")}</button></div>
      <div class="msg-thread" id="msgThread"></div>
      <div class="msg-error" id="msgError" hidden></div>
      <form class="msg-form" id="msgForm" autocomplete="off"><input class="field msg-input" id="msgInput" type="text" maxlength="2000" placeholder="Type a message…" aria-label="Message"><button class="btn btn-primary btn-sm" type="submit" id="msgSend">${icon("send", "icon icon-sm")} Send</button><span class="small muted msg-cooldown" id="msgCooldown" hidden></span></form>
    </div>`;
    document.body.appendChild(aiMsgPanelEl);
    aiMsgPanelEl.querySelector("#msgForm").addEventListener("submit", (event) => { event.preventDefault(); sendAiDcMessage(); });
    aiMsgPanelEl.querySelector("#msgClose").addEventListener("click", closeAiMsgPanel);
    return aiMsgPanelEl;
  }
  function updateMsgPanelCooldown(wait) {
    const panel = aiMsgPanelEl;
    if (!panel) return;
    const span = panel.querySelector("#msgCooldown");
    const btn = panel.querySelector("#msgSend");
    if (span) {
      span.hidden = !(wait > 0);
      span.textContent = wait > 0 ? `Wait ${wait}s` : "";
    }
    if (btn) btn.disabled = Boolean(state.aiDc.panelSending) || wait > 0;
  }
  function renderAiMsgPanel() {
    const ai = state.aiDc;
    const panel = ensureAiMsgPanel();
    if (!ai.panelEmail) { panel.hidden = true; return; }
    panel.hidden = false;
    const peer = ai.directory.find(u => String(u.email || "").toLowerCase() === ai.panelEmail);
    const title = panel.querySelector("#msgTitle"), sub = panel.querySelector("#msgSub"), thread = panel.querySelector("#msgThread"), err = panel.querySelector("#msgError"), avatar = panel.querySelector("#msgAvatar"), sendBtn = panel.querySelector("#msgSend"), input = panel.querySelector("#msgInput"), cool = panel.querySelector("#msgCooldown");
    if (title) title.textContent = peer && peer.displayName ? peer.displayName : ai.panelEmail;
    if (sub) sub.textContent = `${ai.panelEmail}${peer ? (peer.online ? " • online" : " • offline") : ""}`;
    if (avatar) avatar.textContent = String((peer && peer.displayName) || ai.panelEmail || "M").slice(0, 1).toUpperCase();
    if (err) { err.hidden = !ai.panelError; err.textContent = ai.panelError || ""; }
    const wait = readerCooldownRemaining(ai.panelCooldownUntil);
    if (sendBtn) sendBtn.disabled = Boolean(ai.panelSending) || wait > 0;
    if (input) input.disabled = Boolean(ai.panelSending);
    if (cool) { cool.hidden = !(wait > 0); cool.textContent = wait > 0 ? `Wait ${wait}s` : ""; }
    if (thread) {
      const me = aiDcEmail();
      if (ai.panelLoading) thread.innerHTML = `<p class="small muted msg-empty">Loading messages…</p>`;
      else if (!ai.panelMessages.length) thread.innerHTML = `<p class="small muted msg-empty">No messages yet with ${esc(ai.panelEmail)}. Say hello — it arrives in Nexus right away.</p>`;
      else thread.innerHTML = ai.panelMessages.map(m => {
        const mine = String(m.from || "").toLowerCase() === me;
        return `<div class="msg-row ${mine ? "is-mine" : ""}"><div class="msg-bubble">${esc(m.body || "")}<span class="msg-meta">${mine ? "You" : esc(String(m.from || "").split("@")[0])}</span></div></div>`;
      }).join("");
      thread.scrollTop = thread.scrollHeight;
    }
  }
  async function loadAiDcThread(email, silent = false) {
    const ai = state.aiDc;
    if (!silent) { ai.panelLoading = true; ai.panelError = ""; renderAiMsgPanel(); }
    try {
      let data = null;
      try {
        const ok = await Promise.race([aiDcConnect(), new Promise(r => setTimeout(() => r(false), 2500))]);
        if (ok) data = await aiDcFetch(`/api/messages?with=${encodeURIComponent(email)}`);
      } catch {}
      if (!data) data = await workerMessageApi(`/api/messages?with=${encodeURIComponent(email)}`);
      if (ai.panelEmail !== email) return;
      const list = Array.isArray(data.messages) ? data.messages : [];
      if (!ai.seenMsgIds) ai.seenMsgIds = new Set();
      for (const m of list) if (m && m.id != null) ai.seenMsgIds.add(String(m.id));
      ai.panelMessages = list;
      ai.panelError = "";
      msgRemember(email, (list[list.length - 1] || {}).body || "");
    } catch (err) {
      if (!silent && ai.panelEmail === email) ai.panelError = (err && err.message) || "Messages could not be loaded.";
    }
    ai.panelLoading = false;
    if (ai.panelEmail === email) renderAiMsgPanel();
  }
  async function openAiDcMessagePanel(email) {
    const peer = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(peer)) { toast("Enter a valid email to message.", "warn"); return; }
    if (peer === aiDcEmail()) { toast("That is your own email address.", "info", 2200); return; }
    const ai = state.aiDc;
    ai.panelEmail = peer;
    ai.panelMessages = [];
    ai.panelError = "";
    ai.panelLoading = true;
    ai.panelSending = false;
    ensureAiMsgPanel();
    renderAiMsgPanel();
    const ok = await aiDcConnect();
    if (!ok) {
      ai.panelLoading = true;
      ai.panelError = "";
      renderAiMsgPanel();
    }
    msgRemember(peer, "");
    await loadAiDcThread(peer);
    const input = aiMsgPanelEl && aiMsgPanelEl.querySelector("#msgInput");
    if (input && !ai.panelError) { try { input.focus(); } catch {} }
  }
  function closeAiMsgPanel() {
    state.aiDc.panelEmail = "";
    renderAiMsgPanel();
  }
  function appendAiDcMessage(msg) {
    if (!msg || !msg.id) return;
    const ai = state.aiDc;
    const panelPeer = String(ai.panelEmail || "").toLowerCase();
    const mine = String(msg.from || "").toLowerCase() === aiDcEmail();
    const other = mine ? String(msg.to || "").toLowerCase() : String(msg.from || "").toLowerCase();
    if (panelPeer && other === panelPeer) {
      if (!ai.panelMessages.some(m => String(m.id) === String(msg.id))) ai.panelMessages = [...ai.panelMessages, msg];
      renderAiMsgPanel();
    }
  }
  function handleAiDcMessage(msg) {
    if (!msg || !msg.from) return;
    const ai = state.aiDc;
    const msgId = String(msg.id != null ? msg.id : `${msg.from}|${msg.to}|${msg.body}|${msg.createdAt || ""}`);
    if (!ai.seenMsgIds) ai.seenMsgIds = new Set();
    if (ai.seenMsgIds.has(msgId)) return;
    ai.seenMsgIds.add(msgId);
    const mine = String(msg.from).toLowerCase() === aiDcEmail();
    const peer = mine ? String(msg.to || "").toLowerCase() : String(msg.from || "").toLowerCase();
    msgRemember(peer, msg.body || "");
    if (currentRoute() === "messages") renderMessagesPage();
    appendAiDcMessage(msg);
    if (!mine && ai.panelEmail !== peer) {
      toast(`New message from ${msg.from}: ${clamp(msg.body || "", 90)}`, "info", 4800);
    }
  }
  async function sendAiDcMessage() {
    const ai = state.aiDc;
    const input = aiMsgPanelEl && aiMsgPanelEl.querySelector("#msgInput");
    const text = String(input ? input.value : "").trim();
    if (!text || !ai.panelEmail || ai.panelSending) return;
    if (ai.panelCooldownUntil && ai.panelCooldownUntil > Date.now()) return;
    const to = ai.panelEmail;
    ai.panelSending = true;
    ai.panelError = "";
    renderAiMsgPanel();
    try {
      let data = null;
      try {
        const ok = await Promise.race([aiDcConnect(), new Promise(r => setTimeout(() => r(false), 2500))]);
        if (ok) data = await aiDcFetch("/api/messages", { method: "POST", body: { to, body: text } });
      } catch {}
      if (!data) data = await workerMessageApi("/api/messages", { method: "POST", body: { to, body: text } });
      if (input) input.value = "";
      const msg = data && data.message;
      if (msg) {
        if (!ai.seenMsgIds) ai.seenMsgIds = new Set();
        ai.seenMsgIds.add(String(msg.id));
        msgRemember(to, text);
        appendAiDcMessage(msg);
        if (currentRoute() === "messages") renderMessagesPage();
      }
    } catch (err) {
      const wait = Number(err && err.retryAfter) > 0 ? Math.min(60, Math.max(1, Math.ceil(Number(err.retryAfter)))) : 0;
      if (wait && err.code === "COOLDOWN") {
        ai.panelError = "";
        ai.panelCooldownUntil = Date.now() + wait * 1000;
        runCooldownCountdown("dm", wait, (remaining) => {
          ai.panelCooldownUntil = remaining > 0 ? Date.now() + remaining * 1000 : 0;
          updateMsgPanelCooldown(remaining);
        });
      } else {
        ai.panelError = aiDcErrorText(err);
      }
    }
    ai.panelSending = false;
    renderAiMsgPanel();
    if (input && !ai.panelError && !(ai.panelCooldownUntil > Date.now())) { try { input.focus(); } catch {} }
  }

  function callInitialState() {
    return { phase: "idle", id: "", email: "", incoming: null, pc: null, localStream: null, remoteAudio: null, muted: false, startedAt: 0, pollTimer: null, ringTimer: null, watchTimer: null, transport: "", direction: "", listenOnly: false, micError: "", reconnecting: false, recoverTimer: null, recoverCount: 0, keepAlive: null, keepAliveUrl: "", audioSessionPrev: "" };
  }
  function callSupported() { return Boolean(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function formatCallTime(ms) {
    const total = Math.max(0, Math.floor(Number(ms || 0) / 1000));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  }
  function ensureCallDock() {
    if (callDockEl && callDockEl.isConnected) return callDockEl;
    callDockEl = document.createElement("div");
    callDockEl.id = "callDock";
    callDockEl.className = "call-dock";
    callDockEl.hidden = true;
    callDockEl.setAttribute("role", "region");
    callDockEl.setAttribute("aria-label", "Nexus call");
    document.body.appendChild(callDockEl);
    return callDockEl;
  }
  function renderCallDock() {
    const dock = ensureCallDock();
    const c = state.call;
    const active = ["starting", "ringing", "connecting", "active"].includes(c.phase);
    const visible = Boolean(c.incoming) || active;
    dock.hidden = !visible;
    if (!visible) { dock.innerHTML = ""; return; }
    if (c.incoming) {
      const from = String(c.incoming.from || "");
      dock.innerHTML = `<div class="call-card is-incoming"><span class="call-avatar">${esc(from.slice(0, 1).toUpperCase())}</span><div class="call-text"><strong>Incoming call</strong><span>${esc(from)}</span></div><button type="button" class="call-btn is-answer" data-call-action="answer">${icon("mic", "icon icon-sm")} Answer</button><button type="button" class="call-btn is-decline" data-call-action="decline">${icon("x", "icon icon-sm")} Decline</button></div>`;
      return;
    }
    const label = c.phase === "starting" ? "Starting call…" : (c.phase === "ringing" ? "Calling…" : (c.phase === "connecting" ? "Connecting…" : (c.reconnecting ? "Reconnecting…" : "In call")));
    const elapsed = c.phase === "active" && c.startedAt ? formatCallTime(Date.now() - c.startedAt) : "";
    const email = String(c.email || "");
    const sub = c.listenOnly ? `${email} · listening only (mic busy or blocked)` : email;
    dock.innerHTML = `<div class="call-card is-${esc(c.phase)}"><span class="call-avatar">${esc(email.slice(0, 1).toUpperCase())}</span><div class="call-text"><strong>${esc(label)}${elapsed ? ` • ${esc(elapsed)}` : ""}</strong><span>${esc(sub)}</span></div>${c.phase === "active" && !c.listenOnly ? `<button type="button" class="call-btn ${c.muted ? "is-on" : ""}" data-call-action="mute">${icon(c.muted ? "volume-x" : "mic", "icon icon-sm")} ${c.muted ? "Unmute" : "Mute"}</button>` : ""}<button type="button" class="call-btn is-decline" data-call-action="end">${icon("x", "icon icon-sm")} End</button></div>`;
  }
  function playCallRingTone() {
    stopCallRingTone();
    const beep = () => {
      try {
        if (!callRingCtx) callRingCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (callRingCtx.state === "suspended") callRingCtx.resume();
        const now = callRingCtx.currentTime;
        [0, 0.38].forEach(offset => {
          const osc = callRingCtx.createOscillator();
          const gain = callRingCtx.createGain();
          osc.type = "sine";
          osc.frequency.value = 660;
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.12, now + offset + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.3);
          osc.connect(gain);
          gain.connect(callRingCtx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.32);
        });
      } catch {}
    };
    beep();
    state.call.ringTimer = setInterval(beep, 2600);
  }
  function stopCallRingTone() {
    if (state.call.ringTimer) { clearInterval(state.call.ringTimer); state.call.ringTimer = null; }
  }
  function stopCallPolling() {
    if (state.call.pollTimer) { clearInterval(state.call.pollTimer); state.call.pollTimer = null; }
  }
  function startCallPolling() {
    stopCallPolling();
    state.call.pollTimer = setInterval(callStatusTick, 1500);
  }
  function startCallWatch() {
    if (state.call.watchTimer) return;
    state.call.watchTimer = setInterval(() => {
      if (aiReadySafe() || document.hidden) return;
      callIncomingTick();
    }, 4000);
  }
  function stopCallWatch() {
    if (state.call.watchTimer) { clearInterval(state.call.watchTimer); state.call.watchTimer = null; }
  }
  function ensureCallRemoteAudio() {
    const c = state.call;
    if (c.remoteAudio && c.remoteAudio.isConnected) return c.remoteAudio;
    let audio = document.getElementById("callRemoteAudio");
    if (!audio) {
      audio = document.createElement("audio");
      audio.id = "callRemoteAudio";
      audio.autoplay = true;
      audio.setAttribute("playsinline", "");
      audio.setAttribute("webkit-playsinline", "");
      audio.setAttribute("aria-hidden", "true");
      audio.className = "call-remote-audio";
      document.body.appendChild(audio);
    }
    c.remoteAudio = audio;
    return audio;
  }
  function callSilentWavUrl(seconds = 0.35) {
    try {
      const rate = 8000;
      const samples = Math.max(1, Math.floor(rate * seconds));
      const buf = new ArrayBuffer(44 + samples);
      const dv = new DataView(buf);
      const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
      writeStr(0, "RIFF"); dv.setUint32(4, 36 + samples, true); writeStr(8, "WAVE"); writeStr(12, "fmt ");
      dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, rate, true); dv.setUint32(28, rate, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
      writeStr(36, "data"); dv.setUint32(40, samples, true);
      for (let i = 0; i < samples; i++) dv.setUint8(44 + i, 128);
      return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
    } catch { return ""; }
  }
  function startCallKeepAlive() {
    const c = state.call;
    try {
      if (!c.keepAliveUrl) c.keepAliveUrl = callSilentWavUrl(0.35);
      let audio = c.keepAlive && c.keepAlive.isConnected ? c.keepAlive : document.getElementById("callKeepAlive");
      if (!audio) {
        audio = document.createElement("audio");
        audio.id = "callKeepAlive";
        audio.setAttribute("playsinline", "");
        audio.setAttribute("webkit-playsinline", "");
        audio.setAttribute("aria-hidden", "true");
        audio.className = "call-remote-audio";
        document.body.appendChild(audio);
      }
      c.keepAlive = audio;
      if (c.keepAliveUrl) audio.src = c.keepAliveUrl;
      audio.loop = true;
      audio.volume = 0.02;
      const p = audio.play();
      if (p && p.catch) p.catch(() => {});
    } catch {}
  }
  function stopCallKeepAlive() {
    const c = state.call;
    try { if (c.keepAlive) { c.keepAlive.pause(); c.keepAlive.removeAttribute("src"); if (c.keepAlive.load) c.keepAlive.load(); } } catch {}
    try { if (c.keepAliveUrl) URL.revokeObjectURL(c.keepAliveUrl); } catch {}
    c.keepAlive = null; c.keepAliveUrl = "";
    try { const el = document.getElementById("callKeepAlive"); if (el) el.remove(); } catch {}
  }
  function callAudioSessionApply() {
    try {
      if (!navigator.audioSession) return;
      const desired = state.call.listenOnly ? "ambient" : "play-and-record";
      if (navigator.audioSession.type !== desired) navigator.audioSession.type = desired;
    } catch {}
  }
  function callAudioSessionStart() {
    try {
      if (navigator.audioSession && !state.call.audioSessionPrev) state.call.audioSessionPrev = navigator.audioSession.type || "auto";
    } catch {}
    try {
      if ("mediaSession" in navigator && !(state.player && state.player.playing)) {
        if (typeof MediaMetadata !== "undefined") navigator.mediaSession.metadata = new MediaMetadata({ title: "Nexus call", artist: state.call.email || "On a call" });
        navigator.mediaSession.playbackState = "playing";
      }
    } catch {}
    callAudioSessionApply();
    startCallKeepAlive();
  }
  function callAudioSessionEnd() {
    try { if (navigator.audioSession) navigator.audioSession.type = state.call.audioSessionPrev || "auto"; } catch {}
    try {
      if ("mediaSession" in navigator && !(state.player && state.player.playing)) {
        navigator.mediaSession.playbackState = "paused";
        navigator.mediaSession.metadata = null;
      }
    } catch {}
    stopCallKeepAlive();
  }
  function resumeCallAudio() {
    const c = state.call;
    if (c.phase === "idle" && !c.incoming) return;
    if (c.phase !== "idle") callAudioSessionApply();
    try { if (c.remoteAudio && c.remoteAudio.srcObject) { const p = c.remoteAudio.play(); if (p && p.catch) p.catch(() => {}); } } catch {}
    try { if (c.keepAlive) { const p = c.keepAlive.play(); if (p && p.catch) p.catch(() => {}); } } catch {}
    try { if (callRingCtx && callRingCtx.state === "suspended") callRingCtx.resume(); } catch {}
    if ((c.phase === "active" || c.phase === "connecting") && c.pc) {
      const st = c.pc.connectionState;
      if (st === "failed" || st === "disconnected") scheduleCallRecover(c.pc);
    }
    if (c.transport === "worker" && ["ringing", "connecting", "active"].includes(c.phase)) callStatusTick();
  }
  function scheduleCallRecover(pc) {
    const c = state.call;
    if (!pc || c.pc !== pc || c.phase === "idle" || c.recoverTimer) return;
    c.reconnecting = true;
    renderCallDock();
    const tick = () => {
      if (state.call !== c || c.pc !== pc || c.phase === "idle") return;
      if (pc.connectionState === "connected") {
        c.reconnecting = false; c.recoverCount = 0; c.recoverTimer = null; renderCallDock(); return;
      }
      if (document.hidden) { c.recoverTimer = setTimeout(tick, 2000); return; }
      try { if (typeof pc.restartIce === "function") pc.restartIce(); } catch {}
      try { if (c.remoteAudio && c.remoteAudio.srcObject) { const p = c.remoteAudio.play(); if (p && p.catch) p.catch(() => {}); } } catch {}
      if (c.transport === "worker") callStatusTick();
      c.recoverCount = (c.recoverCount || 0) + 1;
      if (c.recoverCount >= 6) {
        c.recoverTimer = null;
        toast("The call lost connection.", "warn", 2400);
        nexusCallEnd(true);
        return;
      }
      c.recoverTimer = setTimeout(tick, 3000);
    };
    c.recoverTimer = setTimeout(tick, 2200);
  }
  function waitForCallIce(pc) {
    return new Promise(resolve => {
      if (!pc || pc.iceGatheringState === "complete") { resolve(); return; }
      let done = false;
      const finish = () => { if (done) return; done = true; try { pc.removeEventListener("icegatheringstatechange", onChange); } catch {} resolve(); };
      const onChange = () => { if (pc.iceGatheringState === "complete") finish(); };
      try { pc.addEventListener("icegatheringstatechange", onChange); } catch {}
      setTimeout(finish, 2500);
    });
  }
  async function callRtcConfig() {
    const ai = state.aiDc;
    if (ai.ice && Array.isArray(ai.ice.servers) && ai.ice.servers.length && Date.now() - ai.ice.at < 10 * 60 * 1000) {
      return { iceServers: ai.ice.servers };
    }
    try {
      const data = await aiDcFetch("/api/turn-credentials");
      const servers = Array.isArray(data.iceServers) ? data.iceServers : [];
      ai.ice = { at: Date.now(), servers };
      return { iceServers: servers };
    } catch {
      return { iceServers: [] };
    }
  }
  function attachCallRemoteAudio(pc) {
    pc.ontrack = (event) => {
      try {
        const stream = event.streams && event.streams[0] ? event.streams[0] : new MediaStream([event.track]);
        const audio = ensureCallRemoteAudio();
        audio.autoplay = true;
        audio.srcObject = stream;
        const played = audio.play();
        if (played && played.catch) played.catch(() => {});
      } catch {}
    };
    pc.onconnectionstatechange = () => {
      if (state.call.pc !== pc) return;
      const pcState = pc.connectionState;
      if (pcState === "connected") {
        if (state.call.recoverTimer) { clearTimeout(state.call.recoverTimer); state.call.recoverTimer = null; }
        state.call.reconnecting = false;
        state.call.recoverCount = 0;
        if (state.call.phase !== "active") {
          state.call.phase = "active";
          state.call.startedAt = state.call.startedAt || Date.now();
          stopCallRingTone();
          toast(`In call with ${state.call.email}${state.call.listenOnly ? " — listening only" : ""}`, "success", 2400);
        }
        renderCallDock();
      } else if (pcState === "disconnected" || pcState === "failed") {
        scheduleCallRecover(pc);
      }
    };
  }
  async function prepareCallMedia() {
    const tries = [
      { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false },
      { audio: true, video: false }
    ];
    let lastErr = null;
    for (const constraints of tries) {
      try {
        const stream = await Promise.race([
          navigator.mediaDevices.getUserMedia(constraints),
          new Promise((_, reject) => setTimeout(() => {
            const err = new Error("Microphone timed out — listening only.");
            err.name = "TimeoutError";
            reject(err);
          }, 6000))
        ]);
        state.call.listenOnly = false;
        state.call.micError = "";
        callAudioSessionApply();
        return stream;
      } catch (err) {
        lastErr = err;
        if (err && (err.name === "NotAllowedError" || err.name === "SecurityError")) break;
      }
    }
    state.call.listenOnly = true;
    state.call.micError = lastErr && (lastErr.name === "NotAllowedError" || lastErr.name === "SecurityError")
      ? "Microphone access is blocked — listening only."
      : "Microphone is busy in another app (like FaceTime) — listening only.";
    callAudioSessionApply();
    return null;
  }
  async function nexusCallStart(email) {
    const to = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { toast("Enter a valid email to call.", "warn"); return; }
    if (to === aiDcEmail()) { toast("That is your own email address.", "info", 2200); return; }
    if (state.call.phase !== "idle" || state.call.incoming) { toast("You are already in a call.", "info", 2200); return; }
    if (!callSupported()) { toast("Calling needs a browser with microphone support.", "warn", 3200); return; }
    const callId = `nx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    state.call.phase = "starting";
    state.call.id = callId;
    state.call.email = to;
    state.call.error = "";
    state.call.muted = false;
    state.call.direction = "outgoing";
    state.aiDc.pendingIce = [];
    renderCallDock();
    callAudioSessionStart();
    try {
      const ok = await Promise.race([aiDcConnect(), new Promise(r => setTimeout(() => r(false), 2500))]);
      if (!ok) { await workerCallStartFlow(callId, to); return; }
      if (state.call.id !== callId) return;
      const stream = await prepareCallMedia();
      if (state.call.id !== callId || state.call.phase !== "starting") { if (stream) stream.getTracks().forEach(track => track.stop()); return; }
      const pc = new RTCPeerConnection(await callRtcConfig());
      state.call.localStream = stream || null;
      state.call.pc = pc;
      if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream));
      else { try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch {} }
      attachCallRemoteAudio(pc);
      pc.onicecandidate = (event) => { if (event.candidate && state.aiDc.socket) state.aiDc.socket.emit("call:ice", { callId, candidate: event.candidate }); };
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      if (state.call.id !== callId) return;
      state.call.phase = "ringing";
      state.call.transport = "ai";
      renderCallDock();
      playCallRingTone();
      state.aiDc.socket.emit("call:offer", { callId, to, callType: "audio", offer: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    } catch (err) {
      const message = err && err.name === "NotAllowedError" ? "Microphone access is blocked. Allow the microphone and try again." : (err && err.message ? err.message : "Could not start the call.");
      toast(message, "error", 3600);
      await nexusCallEnd(false);
    }
  }
  async function callStatusTick() {
    const c = state.call;
    if (!c.id || c.transport !== "worker" || !["ringing", "connecting", "active"].includes(c.phase)) return;
    const res = await apiFetch("/api/call", { method: "POST", body: { action: "status", id: c.id }, timeoutMs: 9000, quiet: true, skipAuthHandling: true });
    const call = res.ok && res.data && res.data.ok ? res.data.call : null;
    if (!call) return;
    if (call.state === "accepted") {
      if (c.phase === "ringing") {
        stopCallRingTone();
        c.phase = "connecting";
        renderCallDock();
        try { if (c.pc) await c.pc.setRemoteDescription({ type: "answer", sdp: call.answer }); }
        catch { toast("The call could not connect.", "error", 3200); await nexusCallEnd(true); }
      }
      return;
    }
    if (call.state === "declined") {
      stopCallPolling();
      toast(`${c.email} declined the call.`, "info", 2600);
      recordLocalCall({ peer: c.email, direction: "outgoing", status: "declined", durationSeconds: 0 });
      await nexusCallEnd(false);
      return;
    }
    if (call.state === "missed") {
      stopCallPolling();
      toast(`${c.email} did not answer.`, "info", 2600);
      recordLocalCall({ peer: c.email, direction: "outgoing", status: "missed", durationSeconds: 0 });
      await nexusCallEnd(false);
      return;
    }
    if (call.state === "ended") {
      stopCallPolling();
      toast("Call ended.", "info", 2000);
      await nexusCallEnd(false);
    }
  }
  async function nexusCallAccept() {
    const incoming = state.call.incoming;
    if (!incoming) return;
    if (incoming.transport === "worker") { await workerCallAcceptFlow(incoming); return; }
    const callId = incoming.id;
    stopCallRingTone();
    state.call.incoming = null;
    if (!callSupported()) { toast("Calling needs a browser with microphone support.", "warn", 3200); state.call.incoming = null; if (state.aiDc.socket) state.aiDc.socket.emit("call:reject", { callId, reason: "declined" }); renderCallDock(); return; }
    state.call.phase = "connecting";
    state.call.id = callId;
    state.call.email = incoming.from;
    state.call.transport = "ai";
    state.call.direction = "incoming";
    state.call.startedAt = 0;
    state.call.muted = false;
    renderCallDock();
    callAudioSessionStart();
    try {
      const ok = await aiDcConnect();
      if (!ok) throw new Error(state.aiDc.error || "The AI Data Center is unreachable.");
      const stream = await prepareCallMedia();
      const pc = new RTCPeerConnection(await callRtcConfig());
      state.call.localStream = stream || null;
      state.call.pc = pc;
      if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream));
      attachCallRemoteAudio(pc);
      pc.onicecandidate = (event) => { if (event.candidate && state.aiDc.socket) state.aiDc.socket.emit("call:ice", { callId, candidate: event.candidate }); };
      await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
      const pending = (state.aiDc.pendingIce || []).filter(item => item.callId === callId);
      state.aiDc.pendingIce = (state.aiDc.pendingIce || []).filter(item => item.callId !== callId);
      for (const item of pending) { try { await pc.addIceCandidate(new RTCIceCandidate(item.candidate)); } catch {} }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (state.aiDc.socket) state.aiDc.socket.emit("call:answer", { callId, answer: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    } catch (err) {
      const message = err && err.name === "NotAllowedError" ? "Microphone access is blocked. Allow the microphone and try again." : (err && err.message ? err.message : "Could not answer the call.");
      toast(message, "error", 3600);
      if (state.aiDc.socket) state.aiDc.socket.emit("call:reject", { callId, reason: "declined" });
      await nexusCallEnd(false);
    }
  }
  async function nexusCallDecline() {
    const incoming = state.call.incoming;
    stopCallRingTone();
    state.call.incoming = null;
    renderCallDock();
    callAudioSessionEnd();
    if (!incoming) return;
    if (incoming.transport === "worker") {
      apiFetch("/api/call", { method: "POST", body: { action: "answer", id: incoming.id, accept: false }, timeoutMs: 9000, quiet: true, skipAuthHandling: true });
    } else if (state.aiDc.socket) {
      state.aiDc.socket.emit("call:reject", { callId: incoming.id, reason: "declined" });
    }
    recordLocalCall({ peer: incoming.from, direction: "incoming", status: "declined", durationSeconds: 0 });
    toast(`Declined the call from ${incoming.from}.`, "info", 2200);
    refreshCallHistorySoon();
  }
  async function nexusCallEnd(notify) {
    const id = state.call.id;
    const wasBusy = Boolean(id);
    const transport = state.call.transport;
    const direction = state.call.direction || "outgoing";
    const peer = state.call.email || "";
    const active = state.call.phase === "active" && state.call.startedAt;
    const durationSeconds = active ? Math.max(1, Math.round((Date.now() - state.call.startedAt) / 1000)) : 0;
    stopCallPolling();
    stopCallRingTone();
    if (state.call.recoverTimer) { clearTimeout(state.call.recoverTimer); state.call.recoverTimer = null; }
    if (state.call.pc) { try { state.call.pc.close(); } catch {} }
    if (state.call.localStream) { try { state.call.localStream.getTracks().forEach(track => track.stop()); } catch {} }
    if (state.call.remoteAudio) { try { state.call.remoteAudio.pause(); state.call.remoteAudio.srcObject = null; } catch {} }
    callAudioSessionEnd();
    if (callDockEl && callDockEl.isConnected) { callDockEl.hidden = true; callDockEl.innerHTML = ""; }
    const watchTimer = state.call.watchTimer;
    const { watchTimer: _keep, ...rest } = callInitialState();
    state.call = { ...rest, watchTimer };
    state.aiDc.pendingIce = [];
    renderCallDock();
    if (notify && wasBusy && id) {
      if (transport === "worker") {
        apiFetch("/api/call", { method: "POST", body: { action: "end", id }, timeoutMs: 9000, quiet: true, skipAuthHandling: true });
      } else if (state.aiDc.socket) {
        try { state.aiDc.socket.emit("call:hangup", { callId: id }); } catch {}
      }
    }
    if (peer && wasBusy) {
      const status = active ? "completed" : (direction === "incoming" ? "missed" : "cancelled");
      recordLocalCall({ peer, direction, status, durationSeconds });
    }
    refreshCallHistorySoon();
  }
  function receiveIncomingCall(call) {
    if (!call || !call.callId || !call.from || !call.offer) return;
    if (!state.user || !state.token) return;
    const busy = state.call.incoming || ["starting", "ringing", "connecting", "active"].includes(state.call.phase);
    if (busy) {
      if (state.aiDc.socket) state.aiDc.socket.emit("call:reject", { callId: call.callId, reason: "busy" });
      return;
    }
    state.call.incoming = { id: call.callId, from: call.from, fromName: call.fromName || "", offer: call.offer, callType: call.callType || "audio", transport: "ai" };
    callAudioSessionStart();
    playCallRingTone();
    renderCallDock();
    try { if (navigator.vibrate) navigator.vibrate([180, 120, 180]); } catch {}
  }
  function receiveWorkerIncomingCall(call) {
    if (!call || call.state !== "ringing" || !call.from || !call.offer) return;
    if (!state.user || state.user.localPreview || !state.token) return;
    if (state.call.incoming) return;
    if (["starting", "ringing", "connecting", "active"].includes(state.call.phase)) return;
    state.call.incoming = { id: call.id, from: call.from, offer: call.offer, callType: "audio", transport: "worker" };
    callAudioSessionStart();
    playCallRingTone();
    renderCallDock();
    try { if (navigator.vibrate) navigator.vibrate([180, 120, 180]); } catch {}
  }
  async function callIncomingTick() {
    if (!state.user || state.user.localPreview || !state.token) return;
    if (state.call.incoming) {
      if (state.call.incoming.transport !== "worker") return;
      const res = await apiFetch("/api/call", { method: "POST", body: { action: "status", id: state.call.incoming.id }, timeoutMs: 8000, quiet: true, skipAuthHandling: true });
      const call = res.ok && res.data && res.data.ok ? res.data.call : null;
      if (!call || call.state !== "ringing") {
        const from = state.call.incoming.from;
        stopCallRingTone();
        state.call.incoming = null;
        callAudioSessionEnd();
        renderCallDock();
        if (call && (call.state === "missed" || call.state === "ended")) {
          toast(`Missed call from ${from}`, "info", 2600);
          recordLocalCall({ peer: from, direction: "incoming", status: "missed", durationSeconds: 0 });
        }
      }
      return;
    }
    if (["starting", "ringing", "connecting", "active"].includes(state.call.phase)) return;
    const res = await apiFetch("/api/call", { method: "POST", body: { action: "incoming" }, timeoutMs: 8000, quiet: true, skipAuthHandling: true });
    if (res.ok && res.data && res.data.ok && res.data.call) receiveWorkerIncomingCall(res.data.call);
  }
  function handleCallAction(action, el) {
    if (action === "call") {
      const email = el.dataset.email || "";
      if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
      nexusCallStart(email);
      return;
    }
    if (action === "message") {
      const email = el.dataset.email || "";
      if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
      openAiDcMessagePanel(email);
      return;
    }
    if (action === "answer") { nexusCallAccept(); return; }
    if (action === "decline") { nexusCallDecline(); return; }
    if (action === "clear-history") { clearCallHistory(); return; }
    if (action === "reload-history") { loadCallHistory(); return; }
    if (action === "end") { nexusCallEnd(true); return; }
    if (action === "mute") {
      state.call.muted = !state.call.muted;
      try { if (state.call.localStream) state.call.localStream.getAudioTracks().forEach(track => { track.enabled = !state.call.muted; }); } catch {}
      renderCallDock();
    }
  }

  /* ---------- Calls page: history hosted by the AI Data Center, shown inside Nexus (cloaked) ---------- */

  function parseCallTime(value) {
    const raw = String(value || "").trim();
    if (!raw) return 0;
    if (/^\d{4}-\d{2}-\d{2} \d/.test(raw)) return Date.parse(raw.replace(" ", "T") + "Z") || 0;
    return Date.parse(raw) || 0;
  }
  function callsSeenKey() { return `portal.callsSeen.${aiDcEmail()}`; }
  function callsSeenAt() {
    try { return Number(localStorage.getItem(callsSeenKey())) || 0; } catch { return 0; }
  }
  function missedCallCount() {
    const seen = callsSeenAt();
    return (state.calls.history || []).filter(c => {
      const inbound = c && c.direction === "incoming";
      const status = String((c && c.status) || "");
      return inbound && (status === "missed" || status === "declined") && parseCallTime(c.startedAt) > seen;
    }).length;
  }
  function markCallsSeen() {
    try { localStorage.setItem(callsSeenKey(), String(Date.now())); } catch {}
    if (dom.sidebarNav) renderSidebar();
  }
  function callsStatusLabel(c) {
    const inbound = c.direction === "incoming";
    const status = String(c.status || "");
    if (status === "missed") return inbound ? "Missed" : "No answer";
    if (status === "declined") return "Declined";
    if (status === "busy") return "Busy";
    if (status === "cancelled") return inbound ? "Missed" : "Cancelled";
    return inbound ? "Incoming" : "Outgoing";
  }
  function callsViewHtml() {
    const history = state.calls.history || [];
    const rows = history.map((c) => {
      const inbound = c.direction === "incoming";
      const label = callsStatusLabel(c);
      const missed = label === "Missed" || label === "Declined";
      const dur = Number(c.durationSeconds) || 0;
      const when = c.startedAt ? formatRelative(parseCallTime(c.startedAt)) : "—";
      return `<div class="recent-row" role="listitem">
        <span class="row-icon">${icon(missed ? "x-circle" : (inbound ? "arrow-left" : "arrow-right"))}</span>
        <span class="row-text"><span class="row-title">${esc(c.peer || "Unknown")} · ${esc(label)}</span><span class="row-sub">${esc(inbound ? "Incoming" : "Outgoing")} · ${esc(when)}${dur ? ` · ${esc(formatCallTime(dur * 1000))}` : ""}</span></span>
        <span class="row-end"><button type="button" class="btn btn-sm btn-primary" data-call-action="call" data-email="${attr(c.peer || "")}">${icon("mic", "icon icon-sm")} Call back</button></span>
      </div>`;
    }).join("");
    return `
      ${pageHeadHtml("Calls", "Call anyone by email and see your recent, missed and declined calls. Calls run through the Nexus phone and stay under Nexus's cloak.", `<button type="button" class="btn" data-call-action="clear-history" ${history.length ? "" : "disabled"}>${icon("trash-2")} Clear history</button>`, "mic")}
      <div class="card">
        <form id="callsDialForm" class="input-group" autocomplete="off">
          <input class="field" id="callsDialEmail" type="email" placeholder="name@example.com — email to call" aria-label="Email address to call" required>
          <button class="btn btn-primary" type="submit">${icon("mic")} Call</button>
        </form>
        <p class="field-help" style="margin-top:8px">Type the email address of anyone who signs in to Nexus. They get a ringing bar with Answer and Decline on any Nexus page. Calls keep playing audio when you leave Nexus or use other apps; if another call like FaceTime is using the microphone, Nexus connects in listen-only mode instead of failing.</p>
      </div>
      ${state.calls.error ? `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Calls could not be loaded.</strong> ${esc(state.calls.error)} <button type="button" class="text-btn" data-call-action="reload-history">Retry</button></div></div>` : ""}
      ${state.calls.loading && !history.length ? `<div class="card"><p class="small muted">Loading your call history…</p></div>` : ""}
      ${!state.calls.loading && !state.calls.error && !history.length ? `<div class="empty-state">${icon("mic")}<h3>No calls yet</h3><p>Start a call above or answer a call and it will show up here with Call back.</p><button type="button" class="btn btn-primary" data-route="home">Back to Home</button></div>` : ""}
      ${history.length ? `<div class="card"><div class="recent-list">${rows}</div></div>` : ""}`;
  }
  async function loadCallHistory() {
    if (!state.user || !state.token || state.calls.loading) return;
    state.calls.loading = true;
    state.calls.error = "";
    try {
      const ok = await Promise.race([aiDcConnect(), new Promise(r => setTimeout(() => r(false), 2500))]);
      if (!ok) throw new Error("phone offline");
      const data = await aiDcFetch("/api/calls/history");
      state.calls.history = Array.isArray(data.calls) ? data.calls : [];
      state.calls.error = "";
      state.calls.loadedAt = Date.now();
    } catch (err) {
      state.calls.history = readLocalCallHistory();
      state.calls.error = "";
      state.calls.loadedAt = Date.now();
    }
    state.calls.loading = false;
    if (dom.sidebarNav) renderSidebar();
    if (currentRoute() === "calls" && dom.view) { dom.view.innerHTML = callsViewHtml(); decorateFullscreenTargets(dom.view); }
  }
  function refreshCallHistorySoon() {
    setTimeout(() => { if (state.user && state.token) loadCallHistory(); }, 800);
  }
  async function clearCallHistory() {
    const had = state.calls.history.length || readLocalCallHistory().length;
    if (!had) { toast("There is no call history to clear.", "info", 2200); return; }
    try {
      const ok = await Promise.race([aiDcConnect(), new Promise(r => setTimeout(() => r(false), 2500))]);
      if (ok) await aiDcFetch("/api/calls/history/clear", { method: "POST", body: {} });
    } catch {}
    writeLocalCallHistory([]);
    state.calls.history = [];
    renderSidebar();
    if (currentRoute() === "calls") { dom.view.innerHTML = callsViewHtml(); decorateFullscreenTargets(dom.view); }
    toast("Call history cleared", "success", 2200);
  }

  function callsStoreKey() { return `portal.calls.v1.${aiDcEmail()}`; }
  function readLocalCallHistory() {
    try { const raw = localStorage.getItem(callsStoreKey()); const list = raw ? JSON.parse(raw) : []; return Array.isArray(list) ? list : []; } catch { return []; }
  }
  function writeLocalCallHistory(list) {
    try { localStorage.setItem(callsStoreKey(), JSON.stringify((list || []).slice(0, 50))); } catch {}
  }
  function recordLocalCall(entry) {
    if (!entry || !entry.peer) return;
    const item = {
      callId: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      peer: String(entry.peer).toLowerCase(),
      direction: entry.direction === "incoming" ? "incoming" : "outgoing",
      callType: "audio",
      status: entry.status || "completed",
      startedAt: new Date().toISOString(),
      durationSeconds: Number(entry.durationSeconds) || 0
    };
    writeLocalCallHistory([item, ...readLocalCallHistory()]);
  }

  async function callRtcConfigWorker() {
    return { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
  }
  async function workerCallStartFlow(callId, to) {
    callAudioSessionStart();
    try {
      const stream = await prepareCallMedia();
      if (state.call.id !== callId || state.call.phase !== "starting") { if (stream) stream.getTracks().forEach(t => t.stop()); return; }
      const pc = new RTCPeerConnection(await callRtcConfigWorker());
      state.call.localStream = stream || null;
      state.call.pc = pc;
      if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream));
      else { try { pc.addTransceiver("audio", { direction: "recvonly" }); } catch {} }
      attachCallRemoteAudio(pc);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      await waitForCallIce(pc);
      const res = await apiFetch("/api/call", { method: "POST", body: { action: "start", to, sdp: pc.localDescription.sdp }, timeoutMs: 15000, quiet: true });
      if (!res.ok || !res.data || !res.data.ok || !res.data.call) {
        throw new Error(res.data && res.data.error ? res.data.error : "Could not start the call.");
      }
      state.call.id = res.data.call.id;
      state.call.transport = "worker";
      state.call.phase = "ringing";
      state.call.startedAt = Date.now();
      playCallRingTone();
      renderCallDock();
      startCallPolling();
    } catch (err) {
      const message = err && err.name === "NotAllowedError" ? "Microphone access is blocked. Allow the microphone and try again." : (err && err.message ? err.message : "Could not start the call.");
      toast(message, "error", 3600);
      await nexusCallEnd(false);
    }
  }
  async function workerCallAcceptFlow(incoming) {
    stopCallRingTone();
    state.call.incoming = null;
    if (!callSupported()) { callAudioSessionEnd(); toast("Calling needs a browser with microphone support.", "warn", 3200); apiFetch("/api/call", { method: "POST", body: { action: "answer", id: incoming.id, accept: false }, timeoutMs: 9000, quiet: true, skipAuthHandling: true }); renderCallDock(); return; }
    state.call.phase = "connecting";
    state.call.id = incoming.id;
    state.call.email = incoming.from;
    state.call.transport = "worker";
    state.call.direction = "incoming";
    state.call.startedAt = 0;
    state.call.muted = false;
    renderCallDock();
    callAudioSessionStart();
    try {
      const stream = await prepareCallMedia();
      const pc = new RTCPeerConnection(await callRtcConfigWorker());
      state.call.localStream = stream || null;
      state.call.pc = pc;
      if (stream) stream.getTracks().forEach(track => pc.addTrack(track, stream));
      attachCallRemoteAudio(pc);
      await pc.setRemoteDescription(new RTCSessionDescription({ type: "offer", sdp: incoming.offer }));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForCallIce(pc);
      const res = await apiFetch("/api/call", { method: "POST", body: { action: "answer", id: incoming.id, accept: true, sdp: pc.localDescription.sdp }, timeoutMs: 15000, quiet: true });
      if (!res.ok || !res.data || !res.data.ok) throw new Error(res.data && res.data.error ? res.data.error : "Could not answer the call.");
      state.call.phase = "active";
      state.call.startedAt = Date.now();
      renderCallDock();
      startCallPolling();
    } catch (err) {
      const message = err && err.name === "NotAllowedError" ? "Microphone access is blocked. Allow the microphone and try again." : (err && err.message ? err.message : "Could not answer the call.");
      toast(message, "error", 3600);
      await nexusCallEnd(true);
    }
  }

  /* ---------- Friends (mutual requests, accepted-only presence, arcade invites) ---------- */

  function friendsData() {
    const data = state.friends.data;
    return data && typeof data === "object" ? data : { friends: [], incoming: [], outgoing: [], invites: [], limit: 100 };
  }
  function friendLastSeenText(ms) {
    const diff = Math.max(0, Date.now() - (Number(ms) || 0));
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} min ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} hr ago`;
    const days = Math.floor(hr / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }
  function friendPresenceText(friend) {
    if (friend && friend.online) return "Online";
    const seen = Number(friend && friend.lastSeen) || 0;
    return seen ? `Last seen ${friendLastSeenText(seen)}` : "Offline";
  }
  function friendsViewHtml() {
    const head = pageHeadHtml("Friends", "Add friends by their exact email, accept or decline requests, and see when accepted friends are online.", isGuestSessionUser() ? "" : `<button type="button" class="btn" data-friends-action="refresh" ${state.friends.loading ? "disabled" : ""}>${icon("refresh-cw")} Refresh</button>`, "users");
    if (isGuestSessionUser()) {
      return `${head}
        <div class="empty-state">${icon("users")}<h3>Sign in to add friends.</h3><p>You are using Guest mode on this device. Sign in with your email to add friends, send requests, and see who is online.</p><button type="button" class="btn btn-primary" data-friends-action="signin">${icon("user-check")} Sign in</button></div>`;
    }
    const data = friendsData();
    const friends = Array.isArray(data.friends) ? data.friends : [];
    const incoming = Array.isArray(data.incoming) ? data.incoming : [];
    const outgoing = Array.isArray(data.outgoing) ? data.outgoing : [];
    const invites = Array.isArray(data.invites) ? data.invites : [];
    const limit = Number(data.limit) || 100;
    const loading = state.friends.loading && !state.friends.loadedAt;
    const incomingHtml = incoming.map(r => `
      <div class="recent-row friend-row" role="listitem">
        <span class="row-icon">${icon("user-plus")}</span>
        <span class="row-text"><span class="row-title">${esc(r.email)}</span><span class="row-sub">Wants to be friends</span></span>
        <span class="row-end">
          <button type="button" class="btn btn-sm btn-primary" data-friends-action="accept" data-email="${attr(r.email)}">${icon("user-check", "icon icon-sm")} Accept</button>
          <button type="button" class="btn btn-sm" data-friends-action="decline" data-email="${attr(r.email)}">${icon("user-x", "icon icon-sm")} Decline</button>
        </span>
      </div>`).join("");
    const outgoingHtml = outgoing.map(r => `
      <div class="recent-row friend-row" role="listitem">
        <span class="row-icon">${icon("clock")}</span>
        <span class="row-text"><span class="row-title">${esc(r.email)}</span><span class="row-sub">Request sent — waiting for them to accept</span></span>
      </div>`).join("");
    const invitesHtml = invites.map(inv => {
      const gameName = inv.game === "connect4" ? "Connect Four" : "Tic-Tac-Toe";
      return `
      <div class="recent-row friend-row" role="listitem">
        <span class="row-icon">${icon("gamepad")}</span>
        <span class="row-text"><span class="row-title">${esc(inv.from)} invited you to ${esc(gameName)}</span><span class="row-sub">Room ${esc(inv.code)}</span></span>
        <span class="row-end"><button type="button" class="btn btn-sm btn-primary" data-friends-action="join-invite" data-code="${attr(inv.code)}">${icon("gamepad", "icon icon-sm")} Join</button></span>
      </div>`;
    }).join("");
    const requestRows = incomingHtml + invitesHtml + outgoingHtml;
    const friendRows = friends.map(f => `
      <div class="recent-row friend-row" role="listitem">
        <span class="row-icon">${icon("user")}</span>
        <span class="row-text">
          <span class="row-title">${esc(f.email)}</span>
          <span class="row-sub friend-presence"><span class="status-dot ${f.online ? "" : "is-idle"}" style="animation:none"></span>${esc(friendPresenceText(f))}</span>
        </span>
        <span class="row-end">
          <button type="button" class="btn btn-sm btn-primary" data-friends-action="call" data-email="${attr(f.email)}">${icon("mic", "icon icon-sm")} Call</button>
          <button type="button" class="btn btn-sm" data-friends-action="game" data-email="${attr(f.email)}">${icon("gamepad", "icon icon-sm")} Game</button>
          <button type="button" class="btn btn-sm" data-friends-action="remove" data-email="${attr(f.email)}">${icon("user-minus", "icon icon-sm")} Remove</button>
        </span>
      </div>`).join("");
    return `${head}
      ${state.friends.error ? `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Friends could not be loaded.</strong> ${esc(state.friends.error)} <button type="button" class="text-btn" data-friends-action="refresh">Retry</button></div></div>` : ""}
      ${loading ? `<div class="card"><p class="small muted">Loading your friends…</p></div>` : ""}
      <section class="card" aria-label="Friend requests">
        <div class="card-title">${icon("user-plus")} Requests <span class="spacer"></span><span class="badge">${incoming.length + invites.length} waiting</span></div>
        ${requestRows ? `<div class="recent-list">${requestRows}</div>` : `<p class="small muted">No pending requests.</p>`}
      </section>
      <section class="card mt-2" aria-label="Friends">
        <div class="card-title">${icon("users")} Friends <span class="spacer"></span><span class="badge">${friends.length}/${limit}</span></div>
        ${friendRows ? `<div class="recent-list">${friendRows}</div>` : `<div class="empty-state" style="padding:18px 8px">${icon("users")}<h3>No friends yet</h3><p>Add someone by their exact email below. They show up here once they accept.</p></div>`}
      </section>
      <section class="card mt-2" aria-label="Add friend">
        <div class="card-title">${icon("user-plus")} Add friend</div>
        <form id="friendsAddForm" class="input-group" autocomplete="off">
          <input class="field" id="friendsAddEmail" type="email" placeholder="name@example.com — their exact email" aria-label="Friend's exact email address" required>
          <button class="btn btn-primary" type="submit">${icon("user-plus")} Send request</button>
        </form>
        <p class="field-help" style="margin-top:8px">Enter their exact email address — there is no user search. Requests stay pending until they accept, and only accepted friends can see each other's online status.</p>
      </section>`;
  }
  function stopFriendsPolling() {
    if (state.friends.timer) { clearInterval(state.friends.timer); state.friends.timer = null; }
  }
  function startFriendsPolling() {
    stopFriendsPolling();
    if (currentRoute() !== "friends" || isGuestSessionUser()) return;
    state.friends.timer = setInterval(() => {
      if (currentRoute() === "friends" && !document.hidden) loadFriends({ silent: true });
    }, 60000);
  }
  function renderFriendsViewIfOpen(force = false) {
    if (currentRoute() !== "friends" || !dom.view) return;
    const active = document.activeElement;
    const typing = active && dom.view.contains(active) && (active.tagName === "INPUT" || active.tagName === "TEXTAREA");
    if (typing && !force) return;
    dom.view.innerHTML = friendsViewHtml();
    decorateFullscreenTargets(dom.view);
  }
  async function loadFriends(options = {}) {
    if (!state.user || !state.token) return;
    if (isGuestSessionUser()) {
      state.friends.data = null;
      state.friends.loading = false;
      state.friends.error = "";
      renderFriendsViewIfOpen(true);
      return;
    }
    if (state.friends.loading) return;
    state.friends.loading = true;
    if (!options.silent) renderFriendsViewIfOpen(true);
    const res = await apiFetch("/api/friends", { timeoutMs: 12000, quiet: true, skipAuthHandling: true });
    state.friends.loading = false;
    if (res.ok && res.data && res.data.ok) {
      const changed = JSON.stringify(res.data) !== JSON.stringify(state.friends.data);
      state.friends.data = res.data;
      state.friends.error = "";
      state.friends.loadedAt = Date.now();
      if (!options.silent || changed) renderFriendsViewIfOpen(!options.silent);
    } else if (!options.silent || !state.friends.data) {
      state.friends.error = (res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "Could not load your friends.");
      if (!options.silent) renderFriendsViewIfOpen(true);
    }
    startFriendsPolling();
  }
  async function friendActionPost(path, body) {
    if (state.friends.busy) return null;
    state.friends.busy = true;
    const res = await apiFetch(path, { method: "POST", body: body || {}, timeoutMs: 12000, quiet: true });
    state.friends.busy = false;
    return res;
  }
  async function submitFriendRequest() {
    const input = $("#friendsAddEmail");
    const email = String(input ? input.value : "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast("Enter their exact email address.", "warn"); if (input) input.focus(); return; }
    if (email === String(state.user && state.user.email || "").toLowerCase()) { toast("That is your own email address.", "info", 2400); return; }
    const res = await friendActionPost("/api/friends/request", { email });
    if (!res) return;
    if (res.ok && res.data && res.data.ok) {
      toast(`Friend request sent to ${email}.`, "success", 3000);
      if (input) input.value = "";
      loadFriends();
    } else {
      toast((res.data && res.data.error) || "Could not send the request. Try again in a moment.", "error", 3600);
    }
  }
  async function handleFriendsAction(action, el) {
    if (action === "signin") { signOut("Signed out of Guest mode."); return; }
    if (action === "refresh") { loadFriends(); return; }
    const email = String(el.dataset.email || "").trim().toLowerCase();
    if (action === "call") { nexusCallStart(email); return; }
    if (action === "accept") {
      const res = await friendActionPost("/api/friends/accept", { email });
      if (!res) return;
      if (res.ok && res.data && res.data.ok) { toast(`You and ${email} are now friends.`, "success", 3000); loadFriends(); }
      else toast((res.data && res.data.error) || "Could not accept the request.", "error", 3400);
      return;
    }
    if (action === "decline") {
      const res = await friendActionPost("/api/friends/decline", { email });
      if (!res) return;
      if (res.ok && res.data && res.data.ok) { toast(`Declined ${email}'s request.`, "info", 2600); loadFriends(); }
      else toast((res.data && res.data.error) || "Could not decline the request.", "error", 3400);
      return;
    }
    if (action === "remove") {
      const res = await friendActionPost("/api/friends/remove", { email });
      if (!res) return;
      if (res.ok && res.data && res.data.ok) { toast(`Removed ${email} from your friends.`, "info", 2600); loadFriends(); }
      else toast((res.data && res.data.error) || "Could not remove that friend.", "error", 3400);
      return;
    }
    if (action === "game") { friendsStartGame(email); return; }
    if (action === "join-invite") { friendsJoinInvite(String(el.dataset.code || "").toUpperCase()); return; }
  }
  function openArcadeRoomSoon(data) {
    if (!data || !data.code) return;
    let started = false;
    const start = () => {
      if (started || currentRoute() !== "games") return;
      started = true;
      window.removeEventListener("hashchange", onHash);
      beginArcadeRoomSession(data);
    };
    const onHash = () => { if (currentRoute() === "games") setTimeout(start, 40); };
    window.addEventListener("hashchange", onHash);
    setTimeout(start, 400);
  }
  async function friendsStartGame(email) {
    if (!email) return;
    const res = await apiFetch("/api/arcade/room/create", { method: "POST", body: { game: "tictactoe" }, timeoutMs: 10000, quiet: true });
    const data = (res && res.data) || {};
    if (!(res && res.ok && data.ok && data.code && data.room)) {
      if ((res && res.status === 404) || data.code === "NOT_FOUND" || (res && res.ok)) { toast("Games coming soon", "info", 2800); return; }
      toast(data.error || "Could not start a game room. Try again in a moment.", "error", 3400);
      return;
    }
    const invite = await apiFetch("/api/friends/invite", { method: "POST", body: { email, code: data.code, game: data.game || "tictactoe", playerId: data.playerId }, timeoutMs: 10000, quiet: true });
    if (invite.ok && invite.data && invite.data.ok) toast(`Room ${data.code} created — ${email} was invited to play.`, "success", 3600);
    else toast((invite.data && invite.data.error) || `Room ${data.code} created, but the invite could not be sent.`, "warn", 3600);
    navigate("games");
    openArcadeRoomSoon(data);
  }
  async function friendsJoinInvite(code) {
    if (!/^[A-Z2-9]{5}$/.test(code)) { toast("That room code is not valid anymore.", "warn", 2600); loadFriends(); return; }
    const res = await apiFetch("/api/arcade/room/join", { method: "POST", body: { code }, timeoutMs: 10000, quiet: true });
    if (!(res.ok && res.data && res.data.ok)) { toast((res.data && res.data.error) || "Could not join that room. Try again in a moment.", "error", 3400); loadFriends(); return; }
    navigate("games");
    openArcadeRoomSoon(res.data);
  }

  /* ---------- Soundboard (live MyInstants sounds, own sounds, Nexus original dark skin) ---------- */

  let sbAudio = null;
  const SB_TERMS = ["vine boom", "fart", "among us", "bruh", "boom", "spongebob", "rizz", "metal pipe", "bonk", "scream", "mommy asmr", "how to french kiss", "french kiss", "kissing"];
  const SB_QUICK = ["mommy asmr", "how to french kiss", "vine boom", "fart", "among us", "bruh", "rizz", "kissing"];
  const SB_LABELS = { "mommy asmr": "Mommy ASMR", "how to french kiss": "How to French Kiss", "french kiss": "French Kiss", "kissing": "Kissing", "vine boom": "Vine Boom", "among us": "Among Us", "metal pipe": "Metal Pipe" };
  let sbDbPromise = null;

  function sbTermLabel(term) {
    const key = String(term || "").toLowerCase();
    if (SB_LABELS[key]) return SB_LABELS[key];
    return String(term || "").replace(/\b\w/g, c => c.toUpperCase());
  }
  function sbCleanTitle(raw) {
    let t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
    t = t.replace(/^play\s+/i, "");
    t = t.replace(/\s+sound$/i, "").trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) t = t.slice(1, -1).trim();
    return clamp(t || "Sound", 80);
  }
  function sbItems() { return Array.isArray(state.soundboard.items) ? state.soundboard.items : []; }
  function sbCustomList() { return Array.isArray(state.soundboard.custom) ? state.soundboard.custom : []; }
  function sbLoadCache() {
    const sb = state.soundboard;
    if (!(typeof sb.volume === "number" && sb.volume >= 0 && sb.volume <= 1)) sb.volume = 0.8;
    if (sbItems().length) return;
    try {
      const raw = localStorage.getItem(LS.soundboardCache);
      const data = raw ? JSON.parse(raw) : null;
      if (data && Array.isArray(data.items)) {
        const list = [];
        const seen = new Set();
        for (const item of data.items) {
          if (!item || !item.id || !item.url || seen.has(item.id)) continue;
          seen.add(item.id);
          list.push({ id: String(item.id), title: sbCleanTitle(item.title), url: String(item.url) });
        }
        if (list.length) sb.items = list;
      }
    } catch {}
  }
  function sbSaveCache() {
    const items = sbItems();
    try { localStorage.setItem(LS.soundboardCache, JSON.stringify({ at: Date.now(), items })); }
    catch { try { localStorage.setItem(LS.soundboardCache, JSON.stringify({ at: Date.now(), items: items.slice(-1200) })); } catch {} }
  }
  function sbMerge(items) {
    const list = sbItems().slice();
    const seen = new Set(list.map(i => i.id));
    for (const item of items || []) {
      if (!item || !item.id || !item.url || seen.has(item.id)) continue;
      seen.add(item.id);
      list.push({ id: String(item.id), title: sbCleanTitle(item.title), url: String(item.url) });
    }
    state.soundboard.items = list;
  }
  function sbVisibleItems() {
    const sb = state.soundboard;
    const q = String(sb.query || "").trim().toLowerCase();
    const custom = sbCustomList();
    const active = String(sb.activeQuery || "").trim();
    const out = [];
    const seen = new Set();
    if (active) {
      for (const item of custom) {
        if (q && !item.title.toLowerCase().includes(q)) continue;
        seen.add(item.id);
        out.push(item);
      }
      for (const item of Array.isArray(sb.results) ? sb.results : []) {
        if (!item || !item.id || seen.has(item.id)) continue;
        seen.add(item.id);
        out.push(item);
      }
      return out;
    }
    for (const item of custom) { seen.add(item.id); out.push(item); }
    for (const item of sbItems()) {
      if (!seen.has(item.id)) { seen.add(item.id); out.push(item); }
    }
    return q ? out.filter(i => i.title.toLowerCase().includes(q)) : out;
  }
  function sbFindItem(id) {
    return sbCustomList().find(i => i.id === id) ||
      sbItems().find(i => i.id === id) ||
      (Array.isArray(state.soundboard.results) ? state.soundboard.results.find(i => i.id === id) : null);
  }
  function sbCustomSrc(item) {
    if (!item) return "";
    if (item.kind === "blob") {
      if (!item.objectUrl && item.blob) { try { item.objectUrl = URL.createObjectURL(item.blob); } catch {} }
      return item.objectUrl || "";
    }
    return item.url || "";
  }
  function sbTileHtml(item) {
    const active = state.soundboard.activeId === item.id;
    const custom = Boolean(item.custom);
    const button = `<button type="button" class="sb-tile ${active ? "is-active" : ""}" data-sb-id="${attr(item.id)}" aria-label="Play ${attr(item.title)}"><span class="sb-ico">${icon(custom ? "music" : "volume-2")}</span><span class="sb-name">${esc(item.title)}</span>${custom ? `<span class="sb-badge">Yours</span>` : ""}</button>`;
    if (!custom) return button;
    return `<div class="sb-tile-wrap">${button}<button type="button" class="sb-remove" data-sb-remove="${attr(item.id)}" aria-label="Remove ${attr(item.title)}" title="Remove your sound">${icon("x", "icon icon-sm")}</button></div>`;
  }
  function sbLoadMoreHtml() {
    const sb = state.soundboard;
    if (sb.loadingMore) return `<div class="sb-status">Loading more sounds…</div>`;
    if (sb.activeQuery && !sb.resultHasMore && Array.isArray(sb.results) && sb.results.length) {
      return `<div class="sb-status">All results loaded. Search something else for more sounds.</div>`;
    }
    return `<div class="sb-status"><button type="button" class="sb-retry" data-sb-more="1">Load more sounds</button></div>`;
  }
  function renderSbGrid() {
    const grid = document.getElementById("sbGrid");
    if (!grid) return;
    const sb = state.soundboard;
    const items = sbVisibleItems();
    if (sb.loading && !items.length) { grid.innerHTML = `<div class="sb-status">Loading sounds…</div>`; return; }
    if (sb.error && !items.length) { grid.innerHTML = `<div class="sb-status">${esc(sb.error)} <button type="button" class="sb-retry" data-sb-retry="1">Retry</button></div>`; return; }
    if (!items.length) {
      const showMore = !sb.activeQuery || sb.resultHasMore || sb.loadingMore || (Array.isArray(sb.results) && sb.results.length > 0);
      grid.innerHTML = `<div class="sb-status">No sounds found. Try another search above.</div>` + (showMore ? sbLoadMoreHtml() : "");
      return;
    }
    grid.innerHTML = items.map(sbTileHtml).join("") + sbLoadMoreHtml();
  }
  function soundboardPageHtml() {
    sbLoadCache();
    const sb = state.soundboard;
    const quick = SB_QUICK.map(term => `<button type="button" class="sb-chip" data-sb-term="${attr(term)}">${esc(sbTermLabel(term))}</button>`).join("");
    return `${pageHeadHtml("Soundboard", "Real sound buttons searched live from MyInstants — tap a tile to play, use the volume bar below, or add your own sound. No generated sounds.", "", "volume-2")}
      <div class="sb-wrap">
        <div class="sb-head"><span class="sb-brand">NEXUS</span><span class="sb-mark">${icon("volume-2")}</span></div>
        <form class="sb-search" id="sbSearchForm" autocomplete="off">
          <span class="sb-search-ico">${icon("search")}</span>
          <input id="sbSearchInput" type="search" maxlength="60" placeholder="Search MyInstants for any sound…" value="${attr(sb.query || "")}" aria-label="Search soundboard">
          <button type="submit" class="sb-search-btn">Search</button>
        </form>
        <div class="sb-quick"><span class="sb-quick-label">Quick sounds</span>${quick}</div>
        <div class="sb-grid" id="sbGrid">${sbVisibleItems().map(sbTileHtml).join("") || `<div class="sb-status">Loading sounds…</div>`}</div>
        <details class="sb-add" id="sbAddBox">
          <summary>+ Add your own sound</summary>
          <form class="sb-add-form" id="sbAddForm" autocomplete="off">
            <input id="sbAddName" type="text" maxlength="60" placeholder="Sound name" aria-label="Sound name">
            <label class="sb-file-label">Audio file <input id="sbAddFile" type="file" accept="audio/*"></label>
            <input id="sbAddUrl" type="url" maxlength="500" placeholder="…or paste an audio link (https://…mp3)" aria-label="Audio link">
            <button type="submit" class="sb-search-btn">Add sound</button>
          </form>
          <p class="sb-add-help">Upload an audio file from this device or paste a direct audio link. Your sounds stay in this browser and play right from the board.</p>
        </details>
        <div class="sb-volume"><span class="sb-vol-ico">${icon("volume-2", "icon icon-sm")}</span><input id="sbVolume" type="range" min="0" max="1" step="0.01" value="${attr(String(typeof sb.volume === "number" ? sb.volume : 0.8))}" aria-label="Soundboard volume"></div>
      </div>`;
  }
  function sbOpenDb() {
    if (sbDbPromise) return sbDbPromise;
    sbDbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") { reject(new Error("no-indexeddb")); return; }
      let req;
      try { req = indexedDB.open("nexus-soundboard-v1", 1); } catch (err) { reject(err); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("sounds")) db.createObjectStore("sounds", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb"));
      req.onblocked = () => reject(new Error("idb-blocked"));
    }).catch(err => { sbDbPromise = null; throw err; });
    return sbDbPromise;
  }
  function sbIdbGetAll() {
    return sbOpenDb().then(db => new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction("sounds", "readonly"); } catch (err) { reject(err); return; }
      const req = tx.objectStore("sounds").getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error || new Error("idb"));
      tx.onabort = () => reject(tx.error || new Error("idb"));
    }));
  }
  function sbIdbPut(record) {
    return sbOpenDb().then(db => new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction("sounds", "readwrite"); } catch (err) { reject(err); return; }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("idb"));
      tx.onabort = () => reject(tx.error || new Error("idb"));
      try { tx.objectStore("sounds").put(record); } catch (err) { reject(err); }
    }));
  }
  function sbIdbDelete(id) {
    return sbOpenDb().then(db => new Promise((resolve, reject) => {
      let tx;
      try { tx = db.transaction("sounds", "readwrite"); } catch (err) { reject(err); return; }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("idb"));
      tx.onabort = () => reject(tx.error || new Error("idb"));
      try { tx.objectStore("sounds").delete(id); } catch (err) { reject(err); }
    }));
  }
  async function sbLoadCustom() {
    const sb = state.soundboard;
    if (sb.customLoaded) return;
    sb.customLoaded = true;
    try {
      const rows = await sbIdbGetAll();
      const list = [];
      for (const row of rows) {
        if (!row || !row.id || !row.title) continue;
        const title = sbCleanTitle(row.title);
        if (row.kind === "blob" && row.blob) list.push({ id: String(row.id), title, custom: true, kind: "blob", blob: row.blob, createdAt: Number(row.createdAt) || 0 });
        else if (row.kind === "url" && row.url) list.push({ id: String(row.id), title, custom: true, kind: "url", url: String(row.url), createdAt: Number(row.createdAt) || 0 });
      }
      list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      sb.custom = list;
    } catch { sb.custom = []; }
    if (currentRoute() === "soundboard") renderSbGrid();
  }
  async function sbAddCustomFromForm() {
    const nameEl = $("#sbAddName"), fileEl = $("#sbAddFile"), urlEl = $("#sbAddUrl");
    const title = clamp(String(nameEl && nameEl.value || "").replace(/\s+/g, " ").trim(), 60);
    const file = fileEl && fileEl.files && fileEl.files[0] ? fileEl.files[0] : null;
    const rawUrl = String(urlEl && urlEl.value || "").trim();
    if (!title) { toast("Give your sound a name.", "warn"); return; }
    if (!file && !rawUrl) { toast("Choose an audio file or paste an audio link.", "warn"); return; }
    if (file && file.size > 25 * 1024 * 1024) { toast("That audio file is over 25 MB. Try a smaller one.", "warn"); return; }
    const id = `cs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    let record;
    if (file) {
      const type = String(file.type || "");
      if (type && !/^audio\//i.test(type) && !/\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i.test(file.name || "")) {
        toast("Choose an audio file (MP3, WAV, M4A…).", "warn");
        return;
      }
      record = { id, title, kind: "blob", blob: file, type: type || "audio/mpeg", createdAt: Date.now() };
    } else {
      let url = rawUrl;
      if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
      let parsed = null;
      try { parsed = new URL(url); } catch { parsed = null; }
      if (!parsed || !/^https?:$/.test(parsed.protocol)) { toast("Enter a valid audio link (https://…).", "warn"); return; }
      record = { id, title, kind: "url", url: parsed.href, createdAt: Date.now() };
    }
    try {
      await sbIdbPut(record);
    } catch {
      toast("Could not save that sound in this browser.", "warn");
      return;
    }
    const item = record.kind === "blob"
      ? { id, title, custom: true, kind: "blob", blob: record.blob, createdAt: record.createdAt }
      : { id, title, custom: true, kind: "url", url: record.url, createdAt: record.createdAt };
    state.soundboard.customLoaded = true;
    state.soundboard.custom = [...sbCustomList(), item];
    if (nameEl) nameEl.value = "";
    if (urlEl) urlEl.value = "";
    if (fileEl) { try { fileEl.value = ""; } catch {} }
    toast(`Added "${title}" to your sounds`, "success", 2200);
    renderSbGrid();
  }
  async function sbRemoveCustom(id) {
    const item = sbCustomList().find(i => i.id === id);
    if (!item) return;
    if (state.soundboard.activeId === id) {
      if (sbAudio) { try { sbAudio.pause(); } catch {} sbAudio = null; }
      state.soundboard.activeId = "";
    }
    try { await sbIdbDelete(id); } catch {}
    if (item.objectUrl) { try { URL.revokeObjectURL(item.objectUrl); } catch {} }
    state.soundboard.custom = sbCustomList().filter(i => i.id !== id);
    toast(`Removed "${item.title}"`, "info", 1800);
    renderSbGrid();
  }
  async function sbFetchQuery(q, page = 1) {
    const p = Math.max(1, Math.floor(Number(page) || 1));
    const res = await apiFetch(`/api/sounds/search?q=${encodeURIComponent(q)}&page=${p}`, { timeoutMs: 15000, quiet: true });
    if (res.ok && res.data && Array.isArray(res.data.items)) {
      const items = [];
      for (const raw of res.data.items) {
        if (!raw || !raw.id || !raw.url) continue;
        items.push({ id: String(raw.id), title: sbCleanTitle(raw.title), url: String(raw.url) });
      }
      const hasMore = res.data.hasMore === true || (res.data.hasMore === undefined && items.length >= 20);
      return { items, hasMore, page: Number(res.data.page) || p };
    }
    return { items: [], hasMore: false, page: p };
  }
  async function initSoundboardPage() {
    const sb = state.soundboard;
    sbLoadCache();
    if (!(typeof sb.volume === "number" && sb.volume >= 0 && sb.volume <= 1)) sb.volume = 0.8;
    renderSbGrid();
    sbLoadCustom();
    if (sbItems().length || sb.loading) return;
    sb.loading = true;
    sb.error = "";
    renderSbGrid();
    try {
      const results = await Promise.all(SB_TERMS.map(async term => {
        try { return { term, res: await sbFetchQuery(term, 1) }; }
        catch { return { term, res: { items: [], hasMore: false, page: 1 } }; }
      }));
      const merged = [];
      const pages = {};
      for (const { term, res } of results) {
        pages[term] = 1;
        for (const item of res.items) merged.push(item);
      }
      state.soundboard.pages = pages;
      sbMerge(merged);
      if (!sbItems().length) throw new Error("The sound service did not answer. Check your connection and try again.");
      sbSaveCache();
      sb.error = "";
    } catch (err) {
      sb.error = (err && err.message) || "The soundboard could not load. Try again.";
    }
    sb.loading = false;
    renderSbGrid();
  }
  async function sbSearch(query) {
    const sb = state.soundboard;
    const q = clamp(String(query || "").trim(), 60);
    sb.query = q;
    const input = document.getElementById("sbSearchInput");
    if (input && input.value !== q) input.value = q;
    if (!q) {
      sb.activeQuery = "";
      sb.results = [];
      sb.resultPage = 0;
      sb.resultHasMore = false;
      sb.loading = false;
      sb.error = "";
      renderSbGrid();
      return;
    }
    sb.activeQuery = q;
    sb.results = [];
    sb.resultPage = 0;
    sb.resultHasMore = false;
    sb.loading = true;
    sb.error = "";
    renderSbGrid();
    try {
      const res = await sbFetchQuery(q, 1);
      if (sb.activeQuery !== q) return;
      sb.results = res.items;
      sb.resultPage = 1;
      sb.resultHasMore = res.items.length > 0;
      if (res.items.length) { sbMerge(res.items); sbSaveCache(); }
    } catch (err) {
      if (sb.activeQuery === q) sb.error = "The search could not be completed. Check your connection and try again.";
    }
    if (sb.activeQuery === q) {
      sb.loading = false;
      renderSbGrid();
    }
  }
  async function sbLoadMore() {
    const sb = state.soundboard;
    if (sb.loadingMore) return;
    sb.loadingMore = true;
    renderSbGrid();
    try {
      if (sb.activeQuery) {
        const active = sb.activeQuery;
        const next = (Number(sb.resultPage) || 1) + 1;
        const res = await sbFetchQuery(active, next);
        if (sb.activeQuery === active) {
          const merged = Array.isArray(sb.results) ? sb.results.slice() : [];
          const seen = new Set(merged.map(i => i.id));
          for (const item of res.items) {
            if (!item || !item.id || seen.has(item.id)) continue;
            seen.add(item.id);
            merged.push(item);
          }
          sb.results = merged;
          sb.resultPage = next;
          sb.resultHasMore = res.items.length > 0;
          if (res.items.length) { sbMerge(res.items); sbSaveCache(); }
        }
      } else {
        const pages = sb.pages && typeof sb.pages === "object" ? { ...sb.pages } : {};
        const results = await Promise.all(SB_TERMS.map(async term => {
          const next = (Number(pages[term]) || 1) + 1;
          try { return { term, next, res: await sbFetchQuery(term, next) }; }
          catch { return { term, next, res: { items: [], hasMore: false, page: next } }; }
        }));
        const all = [];
        for (const r of results) {
          pages[r.term] = r.next;
          for (const item of r.res.items) all.push(item);
        }
        sb.pages = pages;
        sbMerge(all);
        sbSaveCache();
      }
    } catch {}
    sb.loadingMore = false;
    if (currentRoute() === "soundboard") renderSbGrid();
  }
  function stopSoundboardAudio() {
    if (sbAudio) { try { sbAudio.pause(); } catch {} sbAudio = null; }
    state.soundboard.activeId = "";
    if (currentRoute() === "soundboard") renderSbGrid();
  }
  function playSbSound(id) {
    const item = sbFindItem(id);
    if (!item) return;
    try {
      if (sbAudio) { try { sbAudio.pause(); } catch {} }
      const src = item.custom ? sbCustomSrc(item) : item.url;
      if (!src) { toast("That sound could not play.", "warn"); return; }
      sbAudio = new Audio(src);
      const vol = Number(state.soundboard.volume);
      sbAudio.volume = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.8;
      const p = sbAudio.play();
      if (p && p.catch) p.catch(() => toast("That sound could not play. Tap again or try another.", "warn"));
      sbAudio.addEventListener("ended", () => {
        if (state.soundboard.activeId === id) { state.soundboard.activeId = ""; if (currentRoute() === "soundboard") renderSbGrid(); }
      }, { once: true });
      state.soundboard.activeId = id;
      renderSbGrid();
    } catch { toast("That sound could not play.", "warn"); }
  }

  /* ---------- Messages for everyone (AI Data Center + Nexus Worker fallback) ---------- */

  function msgStoreKey(base) { return `${base}.${aiDcEmail()}`; }
  function msgRecent() {
    try { const raw = localStorage.getItem(msgStoreKey(LS.msgThreads)); const list = raw ? JSON.parse(raw) : []; return Array.isArray(list) ? list : []; } catch { return []; }
  }
  function msgRemember(peer, text) {
    const email = String(peer || "").trim().toLowerCase();
    if (!email) return;
    const list = msgRecent().filter(t => t && t.email !== email);
    list.unshift({ email, title: text ? clamp(String(text), 80) : "", at: Date.now() });
    try { localStorage.setItem(msgStoreKey(LS.msgThreads), JSON.stringify(list.slice(0, 30))); } catch {}
  }
  function messagesViewHtml() {
    const recents = msgRecent();
    const rows = recents.map((t) => `<div class="recent-row" role="listitem">
      <span class="row-icon">${icon("message-circle")}</span>
      <span class="row-text"><span class="row-title">${esc(t.email || "")}</span><span class="row-sub">${esc(t.title || "Open conversation")}</span></span>
      <span class="row-end"><button type="button" class="btn btn-sm btn-primary" data-open-msg="${attr(t.email || "")}">${icon("message-circle", "icon icon-sm")} Open</button></span>
    </div>`).join("");
    const tab = state.lobby.tab === "lobby" ? "lobby" : "direct";
    const tabs = `<div class="chip-row" role="tablist" aria-label="Messages views" style="margin-bottom:12px">
      <button type="button" class="chip ${tab === "direct" ? "is-active" : ""}" role="tab" aria-selected="${tab === "direct" ? "true" : "false"}" data-msg-tab="direct">${icon("message-circle", "icon icon-sm")} Direct</button>
      <button type="button" class="chip ${tab === "lobby" ? "is-active" : ""}" role="tab" aria-selected="${tab === "lobby" ? "true" : "false"}" data-msg-tab="lobby">${icon("message-square", "icon icon-sm")} Lobby</button>
    </div>`;
    const directHtml = `<div class="card">
        <form id="messagesStartForm" class="input-group" autocomplete="off">
          <input class="field" id="messagesStartEmail" type="email" placeholder="name@example.com — email to message" aria-label="Email address to message" required>
          <button class="btn btn-primary" type="submit">${icon("message-circle")} Open chat</button>
        </form>
        <p class="field-help" style="margin-top:8px">Anyone who signs in to Nexus can be messaged by their email, even while offline — they will see it the next time they open Messages.</p>
      </div>
      ${recents.length ? `<div class="card mt-3"><div class="card-title">${icon("message-circle")} Recent conversations</div><div class="recent-list">${rows}</div></div>` : `<div class="empty-state">${icon("message-circle")}<h3>No messages yet</h3><p>Type an email above to start a private conversation.</p></div>`}`;
    return `${pageHeadHtml("Messages", "Message anyone who signs in to Nexus. Messages are delivered instantly and work on the Nexus server and the AI Data Center.", "", "message-circle")}
      ${tabs}
      ${tab === "lobby" ? lobbyViewHtml() : directHtml}`;
  }
  /* ---------- Lobby (public rooms on the Nexus Worker) ---------- */

  const LOBBY_FALLBACK_ROOMS = [
    { id: "general", name: "General", description: "Anything and everything" },
    { id: "games", name: "Games", description: "Find someone to play with" },
    { id: "study", name: "Study", description: "Homework help and focus" },
    { id: "off-topic", name: "Off-topic", description: "Random chat" }
  ];
  function lobbyRoomName(id) {
    const rooms = state.lobby.rooms.length ? state.lobby.rooms : LOBBY_FALLBACK_ROOMS;
    const found = rooms.find(r => r.id === id);
    return found ? (found.name || found.id) : "General";
  }
  function lobbyTime(ms) {
    const n = Number(ms) || 0;
    if (!n) return "";
    try { return new Date(n).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
    catch { return ""; }
  }
  function lobbyApi(path, options = {}) {
    return apiFetch(path, {
      method: options.method || "GET",
      body: options.body,
      timeoutMs: Number(options.timeoutMs) || 10000,
      quiet: true,
      skipAuthHandling: true
    });
  }
  function lobbyMessagesHtml() {
    const messages = state.lobby.messages;
    if (!messages.length) {
      return `<div class="empty-state lobby-empty">${icon("message-square")}<h3>No messages yet</h3><p>Say hello in ${esc(lobbyRoomName(state.lobby.room))}.</p></div>`;
    }
    return messages.map((m) => `<div class="lobby-msg ${state.lobby.ownIds.has(m.id) ? "is-own" : ""}" data-lobby-msg-id="${attr(m.id || "")}">
        <div class="lobby-msg-head">
          <strong class="lobby-msg-name">${esc(m.name || m.from || "Member")}</strong>
          <span class="lobby-msg-time">${esc(lobbyTime(m.at))}</span>
          <button type="button" class="text-btn lobby-report-btn" data-lobby-action="report" data-room="${attr(state.lobby.room)}" data-msg-id="${attr(m.id || "")}">Report</button>
        </div>
        <div class="lobby-msg-text">${esc(m.text || "")}</div>
      </div>`).join("");
  }
  function lobbyViewHtml() {
    const lobby = state.lobby;
    const rooms = lobby.rooms.length ? lobby.rooms : LOBBY_FALLBACK_ROOMS;
    const activeRoom = rooms.find(r => r.id === lobby.room) || rooms[0];
    if (activeRoom && activeRoom.id !== lobby.room) lobby.room = activeRoom.id;
    const chips = rooms.map(r => `<button type="button" class="chip ${lobby.room === r.id ? "is-active" : ""}" data-lobby-room="${attr(r.id)}" aria-pressed="${lobby.room === r.id ? "true" : "false"}">${esc(r.name || r.id)}</button>`).join("");
    let bodyHtml;
    if (lobby.error) {
      bodyHtml = `<div class="notice is-danger">${icon("alert-triangle")}<div><strong>Lobby could not be loaded.</strong> ${esc(lobby.error)} <button type="button" class="text-btn" data-lobby-action="retry">Retry</button></div></div>`;
    } else if (!lobby.loaded) {
      bodyHtml = `<p class="small muted">Loading the lobby…</p>`;
    } else {
      bodyHtml = `<div class="lobby-list" id="lobbyMessages" role="log" aria-live="polite" aria-label="${attr(lobbyRoomName(lobby.room) + " messages")}">${lobbyMessagesHtml()}</div>
        <form id="lobbySendForm" class="input-group lobby-form" autocomplete="off">
          <input class="field" id="lobbyMessageInput" type="text" maxlength="300" placeholder="Message ${attr(activeRoom ? (activeRoom.name || activeRoom.id) : "the lobby")}…" aria-label="Lobby message" autocomplete="off" spellcheck="true">
          <button class="btn btn-primary" type="submit" id="lobbySendBtn" ${lobby.sending || readerCooldownRemaining(lobby.cooldownUntil) > 0 ? "disabled" : ""}>${icon("send")} Send</button>
          <span class="small muted lobby-cooldown" id="lobbyCooldown" ${readerCooldownRemaining(lobby.cooldownUntil) > 0 ? "" : "hidden"}>${readerCooldownRemaining(lobby.cooldownUntil) > 0 ? `Wait ${readerCooldownRemaining(lobby.cooldownUntil)}s` : ""}</span>
        </form>
        <p class="field-help" style="margin-top:8px">Plain text only, up to 300 characters. Messages show your display name, never your email.</p>`;
    }
    const kvNotice = !lobby.kv && (lobby.loaded || lobby.rooms.length) ? `<div class="notice is-warn" style="margin-top:8px">${icon("alert-triangle")}<div><strong>Lobby storage is off.</strong> PORTAL_KV is not bound on the Worker, so messages only last while the Worker stays warm.</div></div>` : "";
    return `<div class="card lobby-card">
      <div class="card-title">${icon("message-square")} Lobby <span class="spacer"></span><span class="badge">Public</span></div>
      <div class="lobby-pinned">${icon("shield", "icon icon-sm")} Be kind. No spam, no personal info, no links.</div>
      ${kvNotice}
      <div class="chip-row" role="group" aria-label="Lobby rooms" style="margin:10px 0">${chips}</div>
      <div class="small muted" style="margin-bottom:8px">${esc(activeRoom && activeRoom.description ? activeRoom.description : "")}</div>
      ${bodyHtml}
    </div>`;
  }
  function updateLobbyMessageList(scrollToBottom = false) {
    const host = document.getElementById("lobbyMessages");
    if (!host) return;
    const nearBottom = host.scrollHeight - host.scrollTop - host.clientHeight < 80;
    const last = state.lobby.messages[state.lobby.messages.length - 1];
    const lastIsOwn = Boolean(last && state.lobby.ownIds.has(last.id));
    host.innerHTML = lobbyMessagesHtml();
    if (scrollToBottom && (nearBottom || lastIsOwn)) host.scrollTop = host.scrollHeight;
  }
  function lobbyPollingEligible() {
    return Boolean(state.user && state.token &&
      currentRoute() === "messages" && state.lobby.tab === "lobby" &&
      document.visibilityState === "visible" && !document.hidden);
  }
  function stopLobbyPolling() {
    if (state.lobby.pollTimer) { clearInterval(state.lobby.pollTimer); state.lobby.pollTimer = null; }
  }
  function startLobbyPolling() {
    stopLobbyPolling();
    if (!lobbyPollingEligible()) return;
    state.lobby.pollTimer = setInterval(() => {
      if (!lobbyPollingEligible()) {
        if (document.hidden || currentRoute() !== "messages" || state.lobby.tab !== "lobby") stopLobbyPolling();
        return;
      }
      if (!state.lobby.loaded) return;
      refreshLobbyMessages({ silent: true });
    }, 5000);
  }
  async function loadLobby(options = {}) {
    if (!state.user || !state.token) return;
    const lobby = state.lobby;
    if (lobby.loading) return;
    lobby.loading = true;
    lobby.error = "";
    if (currentRoute() === "messages" && lobby.tab === "lobby" && !options.silent) renderMessagesPage();
    try {
      if (!lobby.rooms.length) {
        const roomsRes = await lobbyApi("/api/lobby/rooms");
        if (roomsRes.ok && roomsRes.data && Array.isArray(roomsRes.data.rooms)) {
          lobby.rooms = roomsRes.data.rooms;
          lobby.kv = roomsRes.data.kv !== false;
          if (!lobby.rooms.some(r => r.id === lobby.room) && lobby.rooms.length) lobby.room = lobby.rooms[0].id;
        } else {
          lobby.error = (roomsRes.data && roomsRes.data.error) || (roomsRes.networkError ? "Check your connection and try again." : "Could not load the lobby rooms.");
          return;
        }
      }
      const roomAtStart = lobby.room;
      const res = await lobbyApi(`/api/lobby/messages?room=${encodeURIComponent(lobby.room)}`);
      if (roomAtStart !== lobby.room) return;
      if (res.ok && res.data && Array.isArray(res.data.messages)) {
        lobby.messages = res.data.messages.slice(-60);
        lobby.since = lobby.messages.reduce((max, m) => Math.max(max, Number(m.at) || 0), 0);
        lobby.kv = res.data.kv !== false;
        lobby.loaded = true;
        lobby.error = "";
      } else {
        lobby.error = (res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "Could not load the lobby.");
      }
    } finally {
      lobby.loading = false;
      if (currentRoute() === "messages" && lobby.tab === "lobby") {
        renderMessagesPage();
        if (lobby.loaded) {
          const host = document.getElementById("lobbyMessages");
          if (host) host.scrollTop = host.scrollHeight;
          startLobbyPolling();
        }
      }
    }
  }
  async function refreshLobbyMessages(options = {}) {
    const lobby = state.lobby;
    if (!state.user || !state.token || lobby.refreshing) return;
    lobby.refreshing = true;
    const roomAtStart = lobby.room;
    try {
      const sincePart = Number(lobby.since) > 0 ? `&since=${Number(lobby.since)}` : "";
      const res = await lobbyApi(`/api/lobby/messages?room=${encodeURIComponent(lobby.room)}${sincePart}`);
      if (roomAtStart !== lobby.room) return;
      if (res.ok && res.data && Array.isArray(res.data.messages)) {
        const map = new Map(lobby.messages.map(m => [m.id, m]));
        const before = lobby.messages.length;
        for (const m of res.data.messages) {
          if (m && m.id && !map.has(m.id)) map.set(m.id, m);
        }
        const merged = [...map.values()]
          .sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0) || String(a.id).localeCompare(String(b.id)))
          .slice(-60);
        const changed = merged.length !== before || merged.some((m, i) => m.id !== lobby.messages[i].id);
        lobby.messages = merged;
        lobby.since = merged.reduce((max, m) => Math.max(max, Number(m.at) || 0), 0);
        lobby.kv = res.data.kv !== false;
        lobby.loaded = true;
        lobby.error = "";
        if (changed && currentRoute() === "messages" && lobby.tab === "lobby") updateLobbyMessageList(true);
      } else if (!options.silent) {
        lobby.error = (res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "Could not refresh the lobby.");
        if (currentRoute() === "messages" && lobby.tab === "lobby") renderMessagesPage();
      }
    } finally {
      lobby.refreshing = false;
    }
  }
  function switchMessagesTab(tab) {
    const next = tab === "lobby" ? "lobby" : "direct";
    if (state.lobby.tab === next) return;
    state.lobby.tab = next;
    if (next !== "lobby") stopLobbyPolling();
    renderMessagesPage();
    if (next === "lobby" && state.lobby.loaded) { refreshLobbyMessages({ silent: true }); startLobbyPolling(); }
  }
  function selectLobbyRoom(roomId) {
    const id = String(roomId || "").trim().toLowerCase();
    if (!id || !/^[a-z-]{1,20}$/.test(id)) return;
    if (state.lobby.room === id && state.lobby.loaded) return;
    state.lobby.room = id;
    state.lobby.messages = [];
    state.lobby.since = 0;
    state.lobby.loaded = false;
    state.lobby.error = "";
    state.lobby.ownIds = new Set();
    stopLobbyPolling();
    if (currentRoute() === "messages" && state.lobby.tab === "lobby") renderMessagesPage();
  }
  function updateLobbyCooldownUi(remaining) {
    const span = document.getElementById("lobbyCooldown");
    const btn = document.getElementById("lobbySendBtn");
    if (span) {
      span.hidden = !(remaining > 0);
      span.textContent = remaining > 0 ? `Wait ${remaining}s` : "";
    }
    if (btn) btn.disabled = Boolean(state.lobby.sending) || remaining > 0;
  }
  async function sendLobbyMessage() {
    const lobby = state.lobby;
    if (lobby.sending || !state.user || !state.token) return;
    if (lobby.cooldownUntil && lobby.cooldownUntil > Date.now()) return;
    const input = document.getElementById("lobbyMessageInput");
    if (!input) return;
    const text = String(input.value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
    if (!text) { toast("Type a message first.", "warn", 2400); input.focus(); return; }
    if (text.length > 300) { toast("Messages can be up to 300 characters.", "warn", 2800); return; }
    lobby.sending = true;
    const btn = document.getElementById("lobbySendBtn");
    if (btn) btn.disabled = true;
    const res = await lobbyApi("/api/lobby/messages", { method: "POST", body: { room: lobby.room, text } });
    lobby.sending = false;
    const cwait = coolDownSec(res);
    if (cwait) {
      lobby.cooldownUntil = Date.now() + cwait * 1000;
      updateLobbyCooldownUi(cwait);
      runCooldownCountdown("lobby", cwait, (remaining) => {
        lobby.cooldownUntil = remaining > 0 ? Date.now() + remaining * 1000 : 0;
        updateLobbyCooldownUi(remaining);
      });
      return;
    }
    if (btn) btn.disabled = false;
    if (res.ok && res.data && res.data.message) {
      const msg = res.data.message;
      if (msg.id) lobby.ownIds.add(msg.id);
      const map = new Map(lobby.messages.map(m => [m.id, m]));
      map.set(msg.id, msg);
      lobby.messages = [...map.values()]
        .sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0) || String(a.id).localeCompare(String(b.id)))
        .slice(-60);
      lobby.since = lobby.messages.reduce((max, m) => Math.max(max, Number(m.at) || 0), 0);
      lobby.kv = res.data.kv !== false;
      const live = document.getElementById("lobbyMessageInput");
      if (live) live.value = "";
      updateLobbyMessageList(true);
      const host = document.getElementById("lobbyMessages");
      if (host) host.scrollTop = host.scrollHeight;
      if (live) live.focus();
    } else {
      const message = (res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "The message could not be sent.");
      toast(message, "warn", 3200);
    }
  }
  async function reportLobbyMessage(room, messageId) {
    if (!room || !messageId) return;
    const res = await lobbyApi("/api/lobby/report", { method: "POST", body: { room, messageId } });
    if (res.ok && res.data && res.data.ok) toast("Reported. A Dev will take a look.", "success", 2400);
    else toast((res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "Could not send the report."), "warn", 3200);
  }
  function renderMessagesPage() {
    if (!dom.view || currentRoute() !== "messages") return;
    dom.view.innerHTML = messagesViewHtml();
    decorateFullscreenTargets(dom.view);
    if (state.lobby.tab === "lobby") {
      const lobby = state.lobby;
      if (lobby.loaded) startLobbyPolling();
      else if (!lobby.loading && !lobby.error) loadLobby();
    }
  }
  async function workerMessageApi(path, options = {}) {
    const res = await apiFetch(path, { method: options.method || "GET", body: options.body, timeoutMs: 10000, quiet: true });
    if (res.ok && res.data && res.data.ok !== false) return res.data;
    const err = new Error((res.data && res.data.error) || "The Nexus message service did not answer.");
    err.status = res.status;
    err.code = res.data && res.data.code;
    err.retryAfter = coolDownSec(res);
    err.data = res.data;
    throw err;
  }
  async function pollWorkerInbox() {
    if (!state.user || !state.token || !aiDcEmail()) return;
    const key = msgStoreKey(LS.msgInbox);
    let since = 0;
    try { since = Number(localStorage.getItem(key)) || 0; } catch {}
    try {
      const res = await apiFetch(`/api/messages/inbox?since=${since}`, { timeoutMs: 8000, quiet: true });
      if (!res.ok || !res.data || !Array.isArray(res.data.messages)) return;
      let latest = since;
      for (const msg of res.data.messages) {
        const n = Number(msg.id) || 0;
        if (n > latest) latest = n;
        handleAiDcMessage(msg);
      }
      if (latest > since) { try { localStorage.setItem(key, String(latest)); } catch {} }
    } catch {}
  }
  async function pollMessages() {
    if (!state.user || !state.token || document.hidden) return;
    pollWorkerInbox();
    const ai = state.aiDc;
    if (!ai.panelEmail) return;
    try {
      let data = null;
      if (aiReadySafe()) data = await aiDcFetch(`/api/messages?with=${encodeURIComponent(ai.panelEmail)}`);
      else data = await workerMessageApi(`/api/messages?with=${encodeURIComponent(ai.panelEmail)}`);
      if (data && Array.isArray(data.messages)) {
        const list = data.messages;
        const changed = list.length !== ai.panelMessages.length || list.some((m, i) => String(m.id) !== String((ai.panelMessages[i] || {}).id));
        if (changed) { ai.panelMessages = list; renderAiMsgPanel(); }
      }
    } catch {}
  }

  /* ---------- Web proxies + sandbox browser ---------- */

  function proxyLimitText() {
    const def = tierDefinition(getUserTier());
    const usage = getUsageToday();
    const parts = [];
    if (def.proxyDaily != null) parts.push(`${usage.proxyOpens} / ${def.proxyDaily} proxy pages today (resets 00:00 UTC)`);
    else parts.push("Unlimited proxy pages");
    if (def.launchDaily != null) parts.push(`${usage.launches} / ${def.launchDaily} preview launches used`);
    return parts.join(" • ");
  }

  function mirrorStatusInfo(prefix, mirrors) {
    const list = Array.isArray(mirrors) ? mirrors : [];
    const checked = list.map(m => ({ m, h: state.health.results[`${prefix}:${m.id}`] })).filter(item => item.h);
    if (!checked.length) {
      return { label: state.health.checking ? "Checking…" : "Not checked yet", tone: "", sub: list.length ? `${list.length} mirror${list.length === 1 ? "" : "s"} in the catalog` : "No mirrors in the catalog" };
    }
    const up = checked.filter(item => item.h.ok).length;
    return { label: up ? "Online" : "Offline", tone: up ? "badge-green" : "badge-red", sub: list.length ? `${up} of ${list.length} mirrors responding` : `${up} responding` };
  }
  function proxyServiceRowsHtml() {
    const backup = state.health.results["proxy:backup"] || null;
    const backupMs = backup ? Number(backup.latencyMs) : NaN;
    const backupInfo = backup
      ? { label: backup.ok ? "Online" : "Offline", tone: backup.ok ? "badge-green" : "badge-red", sub: backup.ok ? `Public CORS fallback responds${Number.isFinite(backupMs) && backupMs > 0 ? ` in ${Math.round(backupMs)} ms` : ""}` : "Public CORS fallback is not responding" }
      : { label: state.health.checking ? "Checking…" : "Not checked yet", tone: "", sub: "Public CORS fallback for when the Worker is down" };
    const rows = [
      { iconName: "wifi", title: "Backup Relay", info: backupInfo },
      { iconName: "play", title: "YouTube mirrors", info: mirrorStatusInfo("youtube", state.catalog?.youtube?.mirrors) },
      { iconName: "music", title: "TikTok mirrors", info: mirrorStatusInfo("tiktok", state.catalog?.tiktok?.mirrors) }
    ];
    return rows.map(row => `<div class="quick-row" role="listitem">
      <span class="row-icon">${icon(row.iconName)}</span>
      <span class="row-text"><span class="row-title">${esc(row.title)}</span><span class="row-sub">${esc(row.info.sub)}</span></span>
      <span class="row-end"><span class="badge ${row.info.tone}">${esc(row.info.label)}</span></span>
    </div>`).join("");
  }

  function browserQuickChipsHtml() {
    const sites = [
      ["Google", "https://www.google.com/"],
      ["Wikipedia", "https://en.wikipedia.org/wiki/Main_Page"],
      ["YouTube", "https://www.youtube.com/"],
      ["TikTok", "https://www.tiktok.com/"],
      ["Reddit", "https://www.reddit.com/"],
      ["Scratch", "https://scratch.mit.edu/"],
      ["Coolmath", "https://www.coolmathgames.com/"],
      ["example.com", "https://example.com/"]
    ];
    return sites.map(([label, url]) => `<button type="button" class="chip" data-browser-action="quick" data-url="${attr(url)}">${icon("external-link", "icon icon-sm")}${esc(label)}</button>`).join("");
  }
  function browserNavHtml(current) {
    return `<button type="button" class="icon-btn" id="browserBackBtn" data-browser-action="back" aria-label="Back" title="Back" ${state.browser.index > 0 ? "" : "disabled"}>${icon("arrow-left")}</button>
      <button type="button" class="icon-btn" id="browserForwardBtn" data-browser-action="forward" aria-label="Forward" title="Forward" ${state.browser.index < state.browser.stack.length - 1 ? "" : "disabled"}>${icon("arrow-right")}</button>
      <button type="button" class="icon-btn" data-browser-action="reload" aria-label="Reload page" title="Reload page" ${current ? "" : "disabled"}>${icon("refresh-cw")}</button>`;
  }
  function browserAddressHtml(currentInput) {
    return `<div class="viewer-address browser-address">${icon("globe-2", "icon icon-sm")}<input id="browserAddressInput" type="text" inputmode="url" placeholder="Paste a link or search the web" value="${attr(currentInput)}" autocomplete="off" spellcheck="false" aria-label="URL to open or words to search through the proxy"><button type="button" class="btn btn-sm btn-primary" data-browser-action="go">Go</button></div>`;
  }
  function browserFrameHtml() {
    const current = state.browser.currentUrl;
    if (state.reader.open && state.reader.target === "browser") {
      return `<div class="viewer-frame-wrap" id="browserFrameWrap"><div class="reader-pane ${state.reader.dark ? "is-dark" : ""}" id="readerPane">${readerPaneHtml()}</div></div>`;
    }
    if (state.proxySearch.active) {
      return `<div class="viewer-frame-wrap" id="browserFrameWrap"><div class="proxy-search-view" id="proxySearchView">${proxySearchPageHtml()}</div></div>`;
    }
    if (state.browser.proxyUrl && current) {
      return `<div class="viewer-frame-wrap" id="browserFrameWrap"><iframe class="viewer-frame" id="browserFrame" src="${attr(state.browser.proxyUrl)}" title="Proxied web page" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-write; clipboard-read; encrypted-media; picture-in-picture; web-share; geolocation; pointer-lock; gamepad" allowfullscreen></iframe></div>`;
    }
    return `<div class="viewer-frame-wrap" id="browserFrameWrap"><div class="viewer-placeholder" id="browserPlaceholder">${icon("globe")}<h3>Open a page through your proxy</h3><p>Type a URL above and press Go. The Worker strips X-Frame-Options and CSP, rewrites paths, keeps a private cookie jar per site, and forwards realistic headers so complex pages can run inside this frame.</p><div class="chip-row browser-quick-chips">${browserQuickChipsHtml()}</div></div></div>`;
  }
  function proxiesViewHtml() {
    const nodes = sortProxyNodes(getProxyNodes());
    const showOffline = Boolean(state.showOfflineProxies);
    const visibleNodes = showOffline ? nodes : nodes.filter(n => nodeStatus(n.id) !== "dead");
    const nodeRows = (visibleNodes.length ? visibleNodes : nodes).map(node => proxyNodeRow(node, { showDelete: true })).join("");
    const hiddenCount = nodes.filter(n => nodeStatus(n.id) === "dead").length;
    const current = state.browser.currentUrl;
    const currentInput = state.browser.input || current || "";
    const frameHtml = browserFrameHtml();
    const currentProxy = state.browser.proxyUrl && current
      ? (state.browser.proxyUrl === current ? { node: null, direct: true } : { node: getProxyNodes().find(n => n.id === state.browser.nodeId) || null, direct: false })
      : { node: null, direct: false };
    const routeInfo = current
      ? (currentProxy.node ? `Loaded through <strong>${esc(currentProxy.node.name)}</strong> (${esc(nodeLatencyLabel(currentProxy.node).text)}).` : (currentProxy.direct ? "Opened <strong>directly</strong> in the frame — no proxy, so the site runs its real app." : "Opened as a direct URL fallback. Frame headers may block this page."))
      : "Unlimited proxy pages on every tier. Session cookies stay in a private jar per site.";
    if (state.browser.clean) {
      return `<div class="proxy-clean">
        <div class="browser-clean-bar" role="toolbar" aria-label="Clean proxy browser">
          <div class="browser-nav">${browserNavHtml(current)}</div>
          ${browserAddressHtml(currentInput)}
          <span id="browserHostBadge" class="badge ${current ? "badge-green" : ""}">${current ? esc(hostLabel(current)) : "Ready"}</span>
          <div class="cluster browser-clean-actions">
            <button type="button" class="btn btn-sm" data-browser-action="reader" ${current ? "" : "disabled"} title="Reader">${icon("book-open", "icon icon-sm")}</button>
            <button type="button" class="btn btn-sm" data-browser-action="original" ${current ? "" : "disabled"} title="Open original site">${icon("external-link", "icon icon-sm")}</button>
            <button type="button" class="btn btn-sm" data-browser-action="snap" ${canUseAI() && current ? "" : "disabled"} title="Snap to Multi-AI">${icon("camera", "icon icon-sm")}</button>
            <button type="button" class="btn btn-sm" data-browser-action="fullscreen" ${current ? "" : "disabled"} title="Full screen">${icon("maximize", "icon icon-sm")}</button>
            <button type="button" class="btn btn-sm btn-primary" data-browser-action="clean" title="Exit clean browser">${icon("layout-grid", "icon icon-sm")} Exit clean</button>
          </div>
        </div>
        ${frameHtml}
        <div class="row-between browser-clean-foot">
          <p class="proxy-help" id="browserRouteInfo">${routeInfo}</p>
          <span class="badge ${state.browser.proxyUrl === current && current ? "badge-yellow" : (current ? "badge-green" : "")}">${current ? (currentProxy.node ? esc(currentProxy.node.name) : "Direct") : "No page"}</span>
        </div>
      </div>`;
    }
    return `
      ${pageHeadHtml("Web Proxies", "A focused proxy browser with a private cookie jar per site, plus Worker nodes and health checks tucked into one collapsible panel.", `<button type="button" class="btn" data-browser-action="cloak">${icon("layers")} Internet Cloak</button><button type="button" class="btn btn-primary" data-browser-action="clean">${icon("layout-dashboard")} Clean browser</button>`, "globe")}
      <section class="card browser-card" aria-label="Sandbox browser">
        <div class="browser-bar" role="toolbar" aria-label="Proxy browser controls">
          <div class="browser-nav">${browserNavHtml(current)}</div>
          ${browserAddressHtml(currentInput)}
          <div class="browser-actions">
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="reader" ${current ? "" : "disabled"} title="Read this page as clean text with Read aloud and Page Tutor">${icon("book-open", "icon icon-sm")}<span class="browser-btn-label"> Reader</span></button>
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="original" ${current ? "" : "disabled"} title="Open the original site in a new tab">${icon("external-link", "icon icon-sm")}<span class="browser-btn-label"> Open original</span></button>
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="direct" ${current ? "" : "disabled"} title="Try direct in the frame">${icon("external-link", "icon icon-sm")}<span class="browser-btn-label"> Direct</span></button>
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="snap" ${canUseAI() && current ? "" : "disabled"} title="${canUseAI() ? "Capture the screen or this tab and send it to Multi-AI" : "Snap Active Tab is available on C-Tier and above"}">${icon("camera", "icon icon-sm")}<span class="browser-btn-label"> Snap</span></button>
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="fullscreen" ${current ? "" : "disabled"} title="Full screen">${icon("maximize", "icon icon-sm")}<span class="browser-btn-label"> Full screen</span></button>
            <button type="button" class="btn btn-sm browser-tool" data-browser-action="clean" title="Clean browser mode — just the bar and the page">${icon("layout-dashboard", "icon icon-sm")}<span class="browser-btn-label"> Clean</span></button>
          </div>
        </div>
        ${frameHtml}
        <div class="row-between browser-foot">
          <p class="proxy-help" id="browserRouteInfo">${routeInfo}</p>
          <div class="cluster">
            <span id="browserHostBadge" class="badge ${current ? "badge-green" : ""}">${current ? esc(hostLabel(current)) : "Ready"}</span>
            <span class="badge ${state.browser.proxyUrl === current && current ? "badge-yellow" : (current ? "badge-green" : "")}">${current ? (currentProxy.node ? esc(currentProxy.node.name) : "Direct") : "No page"}</span>
          </div>
        </div>
        <p class="proxy-help browser-foot-note">${icon("shield", "icon icon-sm")} Public pages only. Session cookies stay per site in the Worker; do not enter sensitive passwords or payment details. This is not a VPN. <button type="button" class="text-btn" data-route="trust">How Nexus works</button> · ${esc(proxyLimitText())}</p>
      </section>

      <details class="card proxy-more">
        <summary>${icon("server", "icon icon-sm")} Proxy nodes, service status &amp; how it works <span class="badge">${nodes.length} node${nodes.length === 1 ? "" : "s"}${state.health.checking ? " • checking…" : ""}</span></summary>
        <div class="proxy-more-grid">
          <section class="card card-quiet" aria-label="Proxy nodes">
            <div class="card-title">${icon("server")} Proxy Nodes <span class="spacer"></span><span class="badge ${state.health.checking ? "" : "badge-blue"}">${state.health.checking ? "Checking…" : `${nodes.length} node${nodes.length === 1 ? "" : "s"}`}</span></div>
            <div class="quick-list">${nodeRows || `<div class="empty-state" style="padding:18px 8px"><p>No proxy nodes yet. Add your Worker URL in Settings or add a custom proxy URL.</p></div>`}</div>
            <div class="cluster mt-2"><button type="button" class="btn btn-sm" data-action="add-proxy">${icon("plus")} Add custom proxy URL</button><button type="button" class="btn btn-sm" data-action="refresh-health">${icon("refresh-cw")} Check health</button></div>
            ${hiddenCount ? `<label class="switch mt-2"><input type="checkbox" id="showOfflineProxies" ${showOffline ? "checked" : ""}><span class="switch-track"></span><span>Show ${hiddenCount} offline node${hiddenCount === 1 ? "" : "s"}</span></label>` : ""}
            <p class="proxy-help">Health checks run on load and once a day. Fastest working nodes are sorted first and dead nodes are hidden automatically.</p>
          </section>
          <section class="card card-quiet" aria-label="Service status">
            <div class="card-title">${icon("activity")} Service status <span class="spacer"></span><span class="badge">${state.health.checking ? "Checking…" : (state.health.lastCheckedAt ? esc(`Checked ${formatRelative(state.health.lastCheckedAt)}`) : "No check yet")}</span></div>
            <div class="quick-list" role="list">${proxyServiceRowsHtml()}</div>
            <p class="proxy-help">Uses the saved health check and the daily Worker check — no new network check runs on every page load.</p>
          </section>
          <section class="card card-quiet" aria-label="How the proxy works">
            <div class="card-title">${icon("shield")} How it works</div>
            <ol class="howto-list">
              <li><span class="step-num">1</span><span><strong>You paste a link.</strong> Use the box above, the Home box, or Internet Cloak.</span></li>
              <li><span class="step-num">2</span><span><strong>Nexus fetches the page.</strong> Your browser asks the Nexus Worker, and the Worker fetches the public page from the site.</span></li>
              <li><span class="step-num">3</span><span><strong>Sites see Nexus instead of you.</strong> The site sees the Worker's connection, not your own address. Sites keep their own cookies in a private jar between pages.</span></li>
              <li><span class="step-num">4</span><span><strong>Links stay inside Nexus.</strong> Links, forms, styles, scripts and images are rewritten to stay on the Nexus proxy.</span></li>
            </ol>
            <p class="field-help mt-2"><strong>What it does not do:</strong> no payments, not a VPN, and no bulk scraping. <button type="button" class="text-btn" data-route="trust">How Nexus works</button></p>
          </section>
        </div>
      </details>`;
  }

  function proxySearchPageHtml() {
    const s = state.proxySearch;
    const q = s.query || "";
    const luckyBtn = `<button type="button" class="btn btn-sm" data-browser-action="search-lucky" ${s.loading || !q ? "disabled" : ""}>${icon("sparkles")} I'm feeling lucky</button>`;
    const closeBtn = `<button type="button" class="btn btn-sm" data-browser-action="search-close" title="Back to the browser">${icon("x")} Close</button>`;
    const header = `<div class="proxy-search-head">
      <div class="proxy-search-title">${icon("search")}<h2>Results for “${esc(q)}”</h2></div>
      ${s.source ? `<span class="badge badge-blue">${esc(s.source)}</span>` : ""}
      <span class="spacer"></span>
      ${luckyBtn}${closeBtn}
    </div>`;
    if (s.loading) {
      return `<div class="proxy-search">${header}<div class="empty-state proxy-search-state">${icon("search")}<h3>Searching…</h3><p>Looking up “${esc(q)}” for the proxy browser.</p></div></div>`;
    }
    if (s.error) {
      return `<div class="proxy-search">${header}<div class="notice is-warn proxy-search-state">${icon("alert-triangle")}<div><strong>Search failed.</strong> ${esc(s.error)}<div class="cluster mt-2"><button type="button" class="btn btn-sm" data-browser-action="search-retry">${icon("refresh-cw")} Try again</button></div></div></div></div>`;
    }
    if (!s.results.length) {
      return `<div class="proxy-search">${header}<div class="empty-state proxy-search-state">${icon("globe")}<h3>No results found</h3><p>Try different words or paste a full web address.</p></div></div>`;
    }
    const cards = s.results.map(item => {
      const host = item.host || hostLabel(item.url || "");
      return `<article class="proxy-result">
        <a class="proxy-result-title" href="${attr(item.url || "")}" data-browser-action="search-open" data-url="${attr(item.url || "")}" rel="noopener">${esc(item.title || item.url || "")}</a>
        <div class="proxy-result-host">${esc(host)}</div>
        ${item.snippet ? `<p class="proxy-result-snippet">${esc(item.snippet)}</p>` : ""}
      </article>`;
    }).join("");
    return `<div class="proxy-search">${header}<p class="proxy-search-note">${icon("shield", "icon icon-sm")} Results open inside the Nexus proxy browser. Public pages only.</p><div class="proxy-search-list">${cards}</div></div>`;
  }

  async function runProxySearch(query, lucky = false) {
    const q = clamp(String(query || "").trim(), 200);
    if (!q) { toast("Type what you want to search for.", "warn"); return; }
    if (!state.token) { toast("Sign in to search.", "warn"); return; }
    const seq = (state.proxySearch.seq || 0) + 1;
    state.proxySearch = { query: q, lucky: Boolean(lucky), loading: true, error: "", source: "", results: [], active: true, seq };
    logClient("info", `Proxy search: ${q}${lucky ? " (lucky)" : ""}`);
    if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
    const res = await apiFetch(`/api/search?q=${encodeURIComponent(q)}&lucky=${lucky ? "1" : "0"}`, { timeoutMs: 26000, quiet: true });
    if (seq !== state.proxySearch.seq) return;
    if (!res.ok || !res.data || !res.data.ok) {
      state.proxySearch.loading = false;
      state.proxySearch.error = (res.data && res.data.error) || "Search is unavailable right now. Try again in a moment.";
      if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
      return;
    }
    state.proxySearch.loading = false;
    state.proxySearch.source = res.data.source || "";
    state.proxySearch.results = Array.isArray(res.data.results) ? res.data.results.map(r => ({
      title: r && typeof r.title === "string" ? r.title : "",
      url: r && typeof r.url === "string" ? r.url : "",
      snippet: r && typeof r.snippet === "string" ? r.snippet : "",
      host: r && typeof r.host === "string" ? r.host : ""
    })).filter(r => /^https?:\/\//i.test(r.url)).slice(0, 10) : [];
    state.proxySearch.error = "";
    const redirect = lucky ? String(res.data.redirect || (res.data.instant && res.data.instant.url) || "") : "";
    if (redirect && /^https?:\/\//i.test(redirect)) {
      const opened = openBrowserWithUrl(redirect, { skipNavigate: currentRoute() === "proxies" });
      if (opened) return;
    }
    if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
    else navigate("proxies");
  }

  function browserFrameExists() { return Boolean($("#browserFrame")); }

  /* ---------- Reader, Read aloud and Page Tutor ---------- */

  function readerCooldownRemaining(until) {
    const ms = Number(until || 0) - Date.now();
    return ms > 0 ? Math.min(60, Math.max(1, Math.ceil(ms / 1000))) : 0;
  }
  function updateReaderOpenButtons() {
    const loading = Boolean(state.reader && state.reader.loading);
    $$('[data-browser-action="reader"], [data-page-tab-action="reader"], [data-tab-action="reader"]').forEach(btn => {
      if (loading) {
        if (btn.dataset.readerPrevDisabled === undefined) btn.dataset.readerPrevDisabled = btn.disabled ? "1" : "0";
        btn.disabled = true;
      } else if (btn.dataset.readerPrevDisabled !== undefined) {
        btn.disabled = btn.dataset.readerPrevDisabled === "1";
        delete btn.dataset.readerPrevDisabled;
      }
    });
  }
  function readerTutorCooldownRemaining(t, kind) {
    if (!t || t.cooldownKind !== kind) return 0;
    return readerCooldownRemaining(t.cooldownUntil);
  }
  function updateReaderTutorTrackedUi(kind, remaining) {
    $$('[data-reader-action="tutor"]').forEach(btn => {
      if (btn.dataset.kind !== kind) return;
      if (remaining > 0) {
        btn.disabled = true;
        btn.innerHTML = `Wait ${remaining}s`;
      } else {
        btn.disabled = false;
        btn.innerHTML = `${icon(btn.dataset.icon || "sparkles", "icon icon-sm")} ${esc(btn.dataset.label || "Page Tutor")}`;
      }
    });
  }

  function openReader(url, target) {
    const clean = normalizeUrl(url);
    if (!/^https?:\/\//i.test(clean)) { toast("Open a page first.", "warn"); return; }
    stopReaderSpeech();
    const r = state.reader;
    r.open = true;
    r.target = target;
    r.url = clean;
    r.loading = true;
    r.error = "";
    r.cooldownUntil = 0;
    r.title = "";
    r.site = "";
    r.text = "";
    r.minutes = 0;
    r.images = [];
    r.speaking = false;
    r.paused = false;
    r.tutor = { busy: false, kind: "", answer: "", error: "", model: "", provider: "", cooldownUntil: 0, cooldownKind: "" };
    renderReaderHost();
    if (!state.proxyToken) {
      r.loading = false;
      r.error = "Reader needs a signed-in Nexus session. Sign in again and Retry.";
      updateReaderOpenButtons();
      renderReaderHost();
      return;
    }
    const seq = (r._seq || 0) + 1;
    r._seq = seq;
    updateReaderOpenButtons();
    Promise.resolve(apiFetch(`/api/reader?url=${encodeURIComponent(clean)}&pt=${encodeURIComponent(state.proxyToken)}`, { timeoutMs: 30000, quiet: true, skipAuthHandling: true })).then(res => {
      if (r._seq !== seq || r.url !== clean || r.target !== target) { updateReaderOpenButtons(); return; }
      r.loading = false;
      updateReaderOpenButtons();
      const wait = coolDownSec(res);
      if (wait) {
        r.cooldownUntil = Date.now() + wait * 1000;
        r.error = `Wait ${wait}s — try again.`;
        renderReaderHost();
        runCooldownCountdown(`reader:${target}:${clean}`, wait, (remaining) => {
          if (r._seq !== seq || r.url !== clean || r.target !== target) return;
          r.cooldownUntil = remaining > 0 ? Date.now() + remaining * 1000 : 0;
          r.error = remaining > 0 ? `Wait ${remaining}s — try again.` : "You can try again now — press Retry.";
          renderReaderHost();
        });
        return;
      }
      if (res.ok && res.data && res.data.ok) {
        r.title = String(res.data.title || hostLabel(clean));
        r.site = String(res.data.site || hostLabel(clean));
        r.text = String(res.data.text || "");
        r.minutes = Number(res.data.minutes) || 1;
        r.images = Array.isArray(res.data.images) ? res.data.images.filter(u => /^https?:\/\//i.test(String(u))).slice(0, 6) : [];
        r.error = r.text ? "" : "That page did not have readable text. Open the original site instead.";
      } else {
        r.error = (res.data && res.data.error) || (res.networkError ? "Could not reach the Worker to read that page." : "Could not read that page. Try again.");
      }
      renderReaderHost();
    }).catch(() => {
      if (r._seq !== seq || r.url !== clean || r.target !== target) { updateReaderOpenButtons(); return; }
      r.loading = false;
      r.error = "Could not read that page. Try again.";
      updateReaderOpenButtons();
      renderReaderHost();
    });
  }
  function closeReaderFor(target) {
    const r = state.reader;
    if (!r.open || r.target !== target) return;
    stopReaderSpeech();
    r.open = false;
    r.target = "";
    r.url = "";
    r.error = "";
    r.cooldownUntil = 0;
    r.loading = false;
    r._seq = (r._seq || 0) + 1;
    r.text = "";
    r.images = [];
    r.tutor = { busy: false, kind: "", answer: "", error: "", model: "", provider: "", cooldownUntil: 0, cooldownKind: "" };
    updateReaderOpenButtons();
    if (target === "browser") {
      if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
    } else {
      const tab = tabById(target);
      const pane = tab ? tabWebPane(tab) : null;
      if (!pane) return;
      const box = pane.querySelector(".web-tab-reader");
      if (box) { box.hidden = true; box.innerHTML = ""; }
      const frame = pane.querySelector("iframe");
      if (frame) { frame.hidden = false; frame.style.visibility = ""; }
    }
  }
  function readerPaneHtml() {
    const r = state.reader;
    const closeBtn = `<button type="button" class="btn btn-sm" data-reader-action="close">${icon("x")} Close</button>`;
    const openOriginalBtn = `<button type="button" class="btn btn-sm" data-reader-action="original">${icon("external-link")} Open original</button>`;
    if (r.loading) {
      return `<div class="reader-head"><div class="reader-title"><strong>Reader</strong><span>${esc(hostLabel(r.url))}</span></div><div class="reader-controls">${closeBtn}</div></div><div class="reader-loading empty-state">${icon("loader", "icon spinner")}<h3>Reading the page…</h3><p>Fetching and cleaning the text through the Nexus Worker.</p></div>`;
    }
    if (r.error) {
      const retryWait = readerCooldownRemaining(r.cooldownUntil);
      return `<div class="reader-head"><div class="reader-title"><strong>Reader</strong><span>${esc(hostLabel(r.url))}</span></div><div class="reader-controls">${closeBtn}</div></div><div class="reader-error notice is-warn">${icon("alert-triangle")}<div><strong>Reader could not read this page.</strong> ${esc(r.error)}<div class="cluster mt-2"><button type="button" class="btn btn-sm btn-primary" data-reader-action="retry" ${retryWait > 0 ? "disabled" : ""}>${icon("refresh-cw")} Retry</button>${openOriginalBtn}</div></div></div>`;
    }
    const paragraphs = String(r.text || "").split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join("");
    const images = (r.images || []).map(url => {
      let src = url;
      try { const proxied = getProxyUrl(url, { ua: "desktop" }); if (proxied && proxied.url) src = proxied.url; } catch {}
      return `<figure class="reader-image"><img src="${attr(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('figure').hidden=true"></figure>`;
    }).join("");
    const t = r.tutor || {};
    const tutorButtons = [
      ["summarize", "Summarize"], ["keypoints", "Key points"], ["flashcards", "Flashcards"], ["quiz", "Quiz me"], ["explain", "Explain simply"]
    ].map(([kind, label]) => {
      const iconName = kind === "explain" ? "help-circle" : (kind === "flashcards" ? "layers" : (kind === "quiz" ? "help-circle" : "sparkles"));
      const wait = readerTutorCooldownRemaining(t, kind);
      return `<button type="button" class="btn btn-sm" data-reader-action="tutor" data-kind="${kind}" data-label="${attr(label)}" data-icon="${attr(iconName)}" ${t.busy || wait > 0 ? "disabled" : ""}>${wait > 0 ? `Wait ${wait}s` : `${icon(iconName, "icon icon-sm")} ${label}`}</button>`;
    }).join("");
    let tutorHtml = "";
    if (t.busy) {
      tutorHtml = `<div class="msg is-assistant reader-tutor-answer"><div class="msg-bubble"><span class="ai-typing"><i></i><i></i><i></i></span> Page Tutor is reading the page…</div></div>`;
    } else if (t.error) {
      tutorHtml = `<div class="msg is-assistant is-error reader-tutor-answer"><div class="msg-bubble"><p>${esc(t.error)}</p><div class="msg-actions"><button type="button" class="btn btn-xs" data-reader-action="tutor-retry">${icon("refresh-cw")} Retry</button></div></div><div class="msg-meta">${icon("alert-triangle", "icon icon-sm")} Page Tutor</div></div>`;
    } else if (t.answer) {
      tutorHtml = `<div class="msg is-assistant reader-tutor-answer"><div class="msg-bubble">${renderMarkdown(t.answer)}</div><div class="msg-meta">${icon("sparkles", "icon icon-sm")} Page Tutor${t.model ? ` • ${esc(t.model)}` : ""}${t.provider ? ` • ${esc(t.provider)}` : ""}</div></div>`;
    }
    const guestNote = state.user && !state.user.localPreview && (state.user.tier === "guest")
      ? `<p class="field-help reader-guest-note">Guest session — Page Tutor uses the free guest AI allowance. Save progress with an account by signing in with an email.</p>`
      : "";
    const speech = readerSpeechSupported();
    return `<div class="reader-head">
        <div class="reader-title"><strong>${esc(r.title || hostLabel(r.url))}</strong><span>${esc(r.site || hostLabel(r.url))} • ${esc(r.minutes || 1)} min read</span></div>
        <div class="reader-controls">
          <button type="button" class="btn btn-sm" data-reader-action="font-down" aria-label="Smaller text">A-</button>
          <button type="button" class="btn btn-sm" data-reader-action="font-up" aria-label="Bigger text">A+</button>
          <button type="button" class="btn btn-sm" data-reader-action="toggle-dark">${icon(r.dark ? "sun" : "moon", "icon icon-sm")} ${r.dark ? "Light" : "Dark"}</button>
          <button type="button" class="btn btn-sm" data-reader-action="copy">${icon("copy")} Copy text</button>
          ${openOriginalBtn}${closeBtn}
        </div>
      </div>
      <div class="reader-controls reader-speech">
        <button type="button" class="btn btn-sm" data-reader-action="speak" ${speech ? "" : "disabled"}>${icon("play")} Play</button>
        <button type="button" class="btn btn-sm" data-reader-action="pause-speech" ${speech ? "" : "disabled"}>${icon("pause")} Pause</button>
        <button type="button" class="btn btn-sm" data-reader-action="stop-speech" ${speech ? "" : "disabled"}>${icon("x")} Stop</button>
        <span class="small muted">${speech ? "Read aloud uses this device's built-in voices." : "Read aloud is not supported in this browser."}</span>
      </div>
      <div class="reader-tutor">
        <div class="reader-tutor-head">${icon("sparkles")} <strong>Page Tutor</strong> <span class="small muted">Asks the free AI only when you press a button. Sends up to 6,000 characters of the page text.</span></div>
        <div class="cluster">${tutorButtons}</div>
        ${guestNote}
        <div class="reader-tutor-out" aria-live="polite">${tutorHtml}</div>
      </div>
      <div class="reader-body" style="font-size:${(15 * (r.fontSize || 1)).toFixed(1)}px">${paragraphs || `<p>${esc(r.text || "")}</p>`}</div>
      ${images ? `<div class="reader-images">${images}</div>` : ""}`;
  }
  function renderReaderHost() {
    const r = state.reader;
    if (r.target === "browser") {
      if (currentRoute() !== "proxies") return;
      const wrap = document.getElementById("browserFrameWrap");
      if (!wrap) return;
      if (!r.open) { renderRoute({ preserveScroll: true }); return; }
      wrap.innerHTML = `<div class="reader-pane ${r.dark ? "is-dark" : ""}" id="readerPane">${readerPaneHtml()}</div>`;
      return;
    }
    if (!r.target) return;
    const tab = tabById(r.target);
    const pane = tab ? tabWebPane(tab) : null;
    if (!pane) return;
    const box = pane.querySelector(".web-tab-reader");
    const frame = pane.querySelector("iframe");
    if (!box) return;
    if (r.open) {
      box.hidden = false;
      box.className = `web-tab-reader reader-pane ${r.dark ? "is-dark" : ""}`;
      box.innerHTML = readerPaneHtml();
      if (frame) { frame.hidden = true; frame.style.visibility = ""; }
    } else {
      box.hidden = true;
      box.innerHTML = "";
      if (frame) { frame.hidden = false; frame.style.visibility = ""; }
    }
  }
  function readerSpeechSupported() {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  }
  let readerUtterance = null;
  function updateReaderSpeechUi() {
    const r = state.reader;
    const root = r.target === "browser" ? document.getElementById("readerPane") : (() => { const tab = tabById(r.target || ""); const pane = tab ? tabWebPane(tab) : null; return pane ? pane.querySelector(".web-tab-reader") : null; })();
    if (!root) return;
    const play = root.querySelector('[data-reader-action="speak"]');
    const pause = root.querySelector('[data-reader-action="pause-speech"]');
    const stop = root.querySelector('[data-reader-action="stop-speech"]');
    if (play) play.disabled = !readerSpeechSupported() || (r.speaking && !r.paused);
    if (pause) pause.disabled = !readerSpeechSupported() || !r.speaking || r.paused;
    if (stop) stop.disabled = !readerSpeechSupported() || !r.speaking;
  }
  function readerSpeak() {
    const r = state.reader;
    if (!r.text) return;
    if (!readerSpeechSupported()) { toast("Read aloud is not available in this browser.", "warn"); return; }
    if (r.speaking && r.paused) {
      try { window.speechSynthesis.resume(); } catch {}
      r.paused = false;
      updateReaderSpeechUi();
      return;
    }
    if (r.speaking) return;
    try { window.speechSynthesis.cancel(); } catch {}
    const u = new SpeechSynthesisUtterance(r.text.slice(0, 30000));
    u.lang = "en-US";
    u.rate = 1;
    u.onend = () => { if (state.reader === r) { r.speaking = false; r.paused = false; updateReaderSpeechUi(); } };
    u.onerror = () => { if (state.reader === r) { r.speaking = false; r.paused = false; updateReaderSpeechUi(); } };
    readerUtterance = u;
    r.speaking = true;
    r.paused = false;
    try { window.speechSynthesis.speak(u); } catch { r.speaking = false; }
    updateReaderSpeechUi();
  }
  function readerPauseSpeech() {
    const r = state.reader;
    if (!r.speaking || r.paused || !readerSpeechSupported()) return;
    try { window.speechSynthesis.pause(); } catch {}
    r.paused = true;
    updateReaderSpeechUi();
  }
  function stopReaderSpeech(silent = false) {
    readerUtterance = null;
    if (readerSpeechSupported()) { try { window.speechSynthesis.cancel(); } catch {} }
    const r = state.reader;
    if (!r) return;
    r.speaking = false;
    r.paused = false;
    if (!silent) updateReaderSpeechUi();
  }
  function readerTutor(kind) {
    const r = state.reader;
    const t = r.tutor;
    if (!r.text) { toast("Open a readable page first.", "warn"); return; }
    if (t.busy) return;
    if (!canUseAI()) { toast("Sign in to use Page Tutor.", "info", 2400); return; }
    const instructions = {
      summarize: "Summarize this page in a few short paragraphs.",
      keypoints: "List the most important key points on this page as short bullets.",
      flashcards: "Make 6 study flashcards from this page. Format each as Question: … Answer: …",
      quiz: "Write 5 quiz questions about this page, with the answers at the end.",
      explain: "Explain what this page says in simple, plain language."
    };
    const safeKind = instructions[kind] ? kind : "summarize";
    const excerpt = String(r.text || "").slice(0, 6000);
    const prompt = `${instructions[safeKind]}\n\nPage title: ${r.title || hostLabel(r.url)}\nPage text:\n${excerpt}`;
    const prevAnswer = t.answer || "";
    t.busy = true;
    t.kind = safeKind;
    t.answer = "";
    t.error = "";
    t.cooldownKind = "";
    t.cooldownUntil = 0;
    renderReaderHost();
    logClient("info", `Page Tutor: ${safeKind}`);
    apiFetch("/api/ai/chat", { method: "POST", body: { model: "fast", messages: [{ role: "user", content: prompt }] }, timeoutMs: 95000, quiet: true }).then(res => {
      if (r.tutor !== t) return;
      t.busy = false;
      const wait = coolDownSec(res);
      if (wait) {
        t.answer = prevAnswer;
        t.error = "";
        t.cooldownKind = safeKind;
        t.cooldownUntil = Date.now() + wait * 1000;
        renderReaderHost();
        runCooldownCountdown(`reader-tutor:${r.target}:${safeKind}`, wait, (remaining) => {
          if (r.tutor !== t) return;
          if (remaining > 0) {
            t.cooldownUntil = Date.now() + remaining * 1000;
            updateReaderTutorTrackedUi(safeKind, remaining);
          } else {
            t.cooldownUntil = 0;
            t.cooldownKind = "";
            updateReaderTutorTrackedUi(safeKind, 0);
          }
        });
        return;
      }
      if (res.ok && res.data && res.data.ok) {
        t.answer = String(res.data.text || "The AI did not return an answer.");
        t.model = res.data.modelName || res.data.model || "AI";
        t.provider = res.data.provider || "";
        t.error = "";
        if (res.data.usage && state.user) { state.user.usage = state.user.usage || {}; state.user.usage.ai = res.data.usage; renderWorkspace(); }
      } else {
        const data = res.data || {};
        let message = data.error || (res.networkError ? "Could not reach the Worker. Check your connection and try again." : "The AI request failed. Try again.");
        if (data.retryAfter && !/try again in/i.test(message)) message += ` Try again in about ${data.retryAfter} seconds.`;
        if (data.usage && state.user) { state.user.usage = state.user.usage || {}; state.user.usage.ai = data.usage; renderWorkspace(); }
        t.error = message;
        t.answer = "";
      }
      renderReaderHost();
    });
  }
  function handleReaderAction(action, el) {
    const r = state.reader;
    if (action === "close") { closeReaderFor(r.target); return; }
    if (action === "retry") { if (r.cooldownUntil && r.cooldownUntil > Date.now()) return; openReader(r.url, r.target); return; }
    if (action === "original") {
      try { const w = window.open(r.url, "_blank", "noopener"); if (!w) window.location.href = r.url; } catch { window.location.href = r.url; }
      return;
    }
    if (action === "font-up") { r.fontSize = Math.min(1.6, Math.round(((r.fontSize || 1) + 0.1) * 10) / 10); renderReaderHost(); return; }
    if (action === "font-down") { r.fontSize = Math.max(0.8, Math.round(((r.fontSize || 1) - 0.1) * 10) / 10); renderReaderHost(); return; }
    if (action === "toggle-dark") { r.dark = !r.dark; renderReaderHost(); return; }
    if (action === "copy") { copyText(r.text || ""); return; }
    if (action === "speak") { readerSpeak(); return; }
    if (action === "pause-speech") { readerPauseSpeech(); return; }
    if (action === "stop-speech") { stopReaderSpeech(); return; }
    if (action === "tutor") { readerTutor(el && el.dataset ? el.dataset.kind || "summarize" : "summarize"); return; }
    if (action === "tutor-retry") { readerTutor(r.tutor.kind || "summarize"); return; }
  }

  function updateBrowserToolbar() {
    if (currentRoute() !== "proxies") return;
    const back = $("#browserBackBtn"), forward = $("#browserForwardBtn");
    if (back) back.disabled = state.browser.index <= 0;
    if (forward) forward.disabled = state.browser.index >= state.browser.stack.length - 1;
    const input = $("#browserAddressInput");
    if (input && document.activeElement !== input) input.value = state.browser.input || state.browser.currentUrl || "";
  }

  function openInNexusBrowser(input) {
    const clean = normalizeUrl(input);
    let target;
    try { target = new URL(clean); if (!/^https?:$/.test(target.protocol)) throw new Error("bad"); }
    catch { toast("That link is not a web address.", "warn"); return false; }
    if (!consumeLaunch("proxy")) return false;
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    if (state.settings.cloakAlways) return openCloak(target.href);
    if (currentRoute() === "proxies") return loadBrowserUrl(target.href);
    state.browser.pendingUrl = target.href;
    navigate("proxies");
    return true;
  }

  function loadBrowserUrl(url, options = {}) {
    stopReaderSpeech();
    if (state.reader.open && state.reader.target === "browser") {
      state.reader.open = false;
      state.reader.target = "";
      state.reader.url = "";
      state.reader.text = "";
      state.reader.images = [];
      state.reader.tutor = { busy: false, kind: "", answer: "", error: "", model: "", provider: "", cooldownUntil: 0, cooldownKind: "" };
    }
    const clean = normalizeUrl(url);
    let target;
    try { target = new URL(clean); if (!/^https?:$/.test(target.protocol)) throw new Error("bad protocol"); }
    catch { toast("Enter a valid http(s) URL.", "warn"); return false; }
    const href = target.href;
    if (state.settings.cloakAlways && !options.keepFrame && !options.frameOnly) {
      if (options.recordHistory !== false) {
        const stack = state.browser.stack.slice(0, state.browser.index + 1);
        stack.push(href);
        if (stack.length > 40) stack.shift();
        state.browser.stack = stack;
        state.browser.index = stack.length - 1;
      }
      return openCloak(href);
    }
    if (options.recordHistory !== false) {
      const stack = state.browser.stack.slice(0, state.browser.index + 1);
      stack.push(href);
      if (stack.length > 40) stack.shift();
      state.browser.stack = stack;
      state.browser.index = stack.length - 1;
    }
    const proxied = options.direct ? { url: href, node: null, direct: true } : getProxyUrl(href);
    state.browser.currentUrl = href;
    state.browser.input = href;
    state.browser.nodeId = proxied.node ? proxied.node.id : "";
    state.browser.proxyUrl = proxied.url;
    if (state.proxySearch.active) {
      state.proxySearch.active = false;
      state.proxySearch.loading = false;
      state.proxySearch.error = "";
    }
    if (currentRoute() === "proxies") {
      const frame = $("#browserFrame");
      if (frame) {
        frame.src = proxied.url;
        updateBrowserToolbar();
        const badge = $("#browserHostBadge");
        if (badge) { badge.textContent = hostLabel(href); badge.className = "badge badge-green"; }
        // Replace the compact route/status text without rebuilding the whole iframe.
        const info = $("#browserRouteInfo");
        if (info) info.innerHTML = proxied.node ? `Loaded through <strong>${esc(proxied.node.name)}</strong> (${esc(nodeLatencyLabel(proxied.node).text)}).` : (proxied.direct ? "Opened <strong>directly</strong> in the frame — no proxy, so the site runs its real app." : "No proxy token available — opened as a direct URL fallback. Frame headers may block this page.");
      } else {
        renderRoute({ preserveScroll: true });
      }
    }
    if (options.addRecent !== false && !options.fromHistory) addBrowserRecent(href, proxied.node ? proxied.node.name : (proxied.direct ? "Direct" : ""));
    state.browser.lastLoad = { at: Date.now(), nodeId: proxied.node?.id || "", nodeName: proxied.node?.name || "", direct: Boolean(proxied.direct) };
    logClient("info", `Browser ${options.fromHistory ? "history" : "opened"} ${hostLabel(href)} via ${proxied.node?.name || "direct URL"}`);
    return true;
  }

  function openBrowserWithUrl(input, options = {}) {
    const clean = normalizeUrl(input);
    if (!clean) { toast("Enter a URL first.", "warn"); return false; }
    let target;
    try { target = new URL(clean); if (!/^https?:$/.test(target.protocol)) throw new Error("bad protocol"); }
    catch { toast("Enter a valid http(s) URL.", "warn"); return false; }
    if (!options.skipLaunchCheck) {
      if (!consumeLaunch("proxy")) return false;
    }
    if (options.skipNavigate || currentRoute() === "proxies") {
      return loadBrowserUrl(target.href, { addRecent: true, recordHistory: true, direct: Boolean(options.direct) });
    }
    state.browser.pendingUrl = target.href;
    navigate("proxies");
    return true;
  }

  function handleBrowserGo() {
    const input = $("#browserAddressInput");
    const value = input ? input.value.trim() : String(state.browser.input || "").trim();
    if (!value) { toast("Enter a URL or search for something first.", "warn"); return; }
    if (looksLikeUrl(value)) {
      state.browser.input = value;
      openBrowserWithUrl(value, { skipNavigate: currentRoute() === "proxies" });
      return;
    }
    runProxySearch(value, false);
  }

  function browserBack() {
    if (state.browser.index <= 0) return;
    state.browser.index -= 1;
    const url = state.browser.stack[state.browser.index];
    loadBrowserUrl(url, { fromHistory: true, recordHistory: false, addRecent: false, frameOnly: true });
    logClient("info", `Browser back to ${hostLabel(url)}`);
  }
  function browserForward() {
    if (state.browser.index >= state.browser.stack.length - 1) return;
    state.browser.index += 1;
    const url = state.browser.stack[state.browser.index];
    loadBrowserUrl(url, { fromHistory: true, recordHistory: false, addRecent: false, frameOnly: true });
    logClient("info", `Browser forward to ${hostLabel(url)}`);
  }
  function reloadBrowser(reloadWithActive = false) {
    if (!state.browser.currentUrl) return;
    const proxied = getProxyUrl(state.browser.currentUrl);
    state.browser.proxyUrl = proxied.url;
    state.browser.nodeId = proxied.node ? proxied.node.id : "";
    const frame = $("#browserFrame");
    if (frame) {
      frame.src = "about:blank";
      setTimeout(() => {
        const currentFrame = $("#browserFrame");
        if (currentFrame) currentFrame.src = state.browser.proxyUrl;
      }, 35);
    } else {
      renderRoute({ preserveScroll: true });
    }
    if (reloadWithActive) toast(`Reloaded through ${proxied.node ? proxied.node.name : "direct URL"}`, "info", 2200);
  }
  function reloadBrowserWithActiveProxy() {
    if (!state.browser.currentUrl) return;
    reloadBrowser(true);
  }
  function browserDirectOpen() {
    if (!state.browser.currentUrl) return;
    const frame = $("#browserFrame");
    state.browser.proxyUrl = state.browser.currentUrl;
    state.browser.nodeId = "";
    if (frame) {
      frame.src = state.browser.currentUrl;
      toast("Opened directly inside Nexus (no proxy rewrite)", "info", 2400);
    } else {
      renderRoute({ preserveScroll: true });
    }
    updateBrowserToolbar();
  }
  function browserSnap() {
    if (!canUseAI()) { openAIDrawer(); return; }
    snapActiveTabToAI();
  }

  function openAddProxyModal() {
    openModal(modalShell({
      title: "Add custom proxy URL", subtitle: "Saved in this browser's localStorage. Use {url} or {raw} as the encoded target placeholder.", iconName: "plus", size: "",
      body: `
        <div class="field-row"><label class="field-label" for="proxyNameInput">Node name</label><input class="field" id="proxyNameInput" type="text" maxlength="48" placeholder="My Backup Worker" autocomplete="off"></div>
        <div class="field-row"><label class="field-label" for="proxyBaseInput">Proxy URL template</label><input class="field" id="proxyBaseInput" type="url" inputmode="url" placeholder="https://my-worker.workers.dev/api/proxy?url=" autocomplete="off"><p class="field-help">Must start with <span class="inline-code">https://</span>. If there is no placeholder, the app appends <span class="inline-code">url=…</span>. Examples: <span class="inline-code">https://api.allorigins.win/raw?url=</span> or <span class="inline-code">https://my-worker.workers.dev/api/proxy?url={url}</span>.</p></div>
        <div class="notice is-info">${icon("shield")}<div>Custom proxies are probed from your browser. If a proxy does not send CORS headers, it can still work in an iframe but its health badge may say Offline.</div></div>`,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="button" class="btn btn-primary" data-action="save-custom-proxy">${icon("plus")} Add proxy</button>`
    }), { type: "addProxy" });
  }

  async function saveCustomProxyFromModal() {
    const nameEl = $("#proxyNameInput"), baseEl = $("#proxyBaseInput");
    const name = clamp(nameEl ? nameEl.value.trim() : "", 48);
    const base = clamp(baseEl ? baseEl.value.trim() : "", 500);
    if (!name) { toast("Give this proxy a name.", "warn"); return; }
    if (!/^https:\/\//i.test(base) || /\s/.test(base)) { toast("Proxy URL must start with https:// and contain no spaces.", "warn"); return; }
    let testUrl;
    try { testUrl = new URL(base.replaceAll("{url}", encodeURIComponent("https://example.com/")).replaceAll("{raw}", "https://example.com/")); if (!/^https:$/.test(testUrl.protocol)) throw new Error("bad"); }
    catch { toast("That proxy URL template is not valid.", "warn"); return; }
    if (state.customProxies.length >= 20) { toast("You can store up to 20 custom proxies in this browser.", "warn"); return; }
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const node = { id, name, base, subtitle: "Custom proxy URL", custom: true, timeoutMs: 12000 };
    state.customProxies.push(node);
    lsSet(LS.customProxies, state.customProxies);
    state.activeProxyId = id;
    saveActiveProxy();
    closeModal();
    toast("Custom proxy added. Checking its health…", "info", 2600);
    const result = await probeProxyNode(node);
    state.health.results[`proxy:${id}`] = result;
    saveHealth();
    logClient(result.ok ? "ok" : "warn", `Custom proxy ${name} health: ${result.ok ? `${result.latencyMs} ms` : "offline"}`);
    if (["home", "proxies"].includes(currentRoute())) renderRoute({ preserveScroll: true });
    else renderSidebar();
  }

  function deleteCustomProxy(id) {
    const index = state.customProxies.findIndex(p => p.id === id);
    if (index < 0) return;
    const [removed] = state.customProxies.splice(index, 1);
    lsSet(LS.customProxies, state.customProxies);
    delete state.health.results[`proxy:${id}`];
    saveHealth();
    if (state.activeProxyId === id) {
      state.activeProxyId = "primary";
      if (!getProxyNodes().some(p => p.id === "primary")) {
        const first = sortProxyNodes(getProxyNodes())[0];
        state.activeProxyId = first ? first.id : "";
      }
      saveActiveProxy();
    }
    if (state.modal && state.modal.type === "proxyPicker") closeModal();
    toast(`Removed ${removed.name}`, "info", 2200);
    if (["home", "proxies"].includes(currentRoute())) renderRoute({ preserveScroll: true });
  }

  function openProxyPickerModal() {
    const nodes = sortProxyNodes(getProxyNodes());
    const rows = nodes.map(node => proxyNodeRow(node, { showDelete: true })).join("");
    openModal(modalShell({
      title: "Choose a proxy node", subtitle: "Working nodes are sorted fastest first. The active node handles Browser, YouTube Proxy, and TikTok Proxy modes.", iconName: "wifi", size: "",
      body: `<div class="quick-list">${rows || `<div class="empty-state" style="padding:18px 8px"><p>No proxy nodes found. Add a custom proxy URL or configure your Worker.</p></div>`}</div>
        <div class="notice mt-3">${icon("info")}<div>Health checks run on load and once a day. Dead nodes are kept here so you can inspect them, but hidden from quick lists.</div></div>`,
      footer: `<button type="button" class="btn" data-action="add-proxy">${icon("plus")} Add custom proxy</button><button type="button" class="btn" data-action="refresh-health">${icon("refresh-cw")} Check health</button><button type="button" class="btn btn-primary" data-modal-close>Done</button>`
    }), { type: "proxyPicker" });
  }


  /* ---------- Multi-AI assistant (shared by drawer + full view) ---------- */

  function aiModels() {
    const builtIn = state.catalog?.ai?.models;
    const base = Array.isArray(builtIn) && builtIn.length ? builtIn : minimalCatalog().ai.models;
    const extra = Array.isArray(state.aiCatalog) ? state.aiCatalog : [];
    if (!extra.length) return base;
    const out = [...base];
    const seen = new Set(base.map(m => m.id));
    extra.forEach(m => {
      if (!m || typeof m.id !== "string" || typeof m.name !== "string" || seen.has(m.id)) return;
      seen.add(m.id);
      out.push({
        id: m.id, name: m.name,
        kind: m.kind === "image" || m.kind === "vision" ? m.kind : "text",
        icon: "bot", description: m.description || "", provider: m.provider || "",
        needsKey: m.needsKey || "", free: m.free !== false
      });
    });
    return out;
  }
  async function loadAiCatalog(force = false) {
    if (!state.token || state.aiCatalogLoading) return;
    if (!force && state.aiCatalog.length && Date.now() - state.aiCatalogAt < 30 * 60 * 1000) return;
    state.aiCatalogLoading = true;
    try {
      const res = await apiFetch("/api/ai/models", { timeoutMs: 16000, quiet: true, skipAuthHandling: true });
      if (res.ok && res.data && res.data.ok && Array.isArray(res.data.models)) {
        state.aiCatalog = res.data.models.filter(m => m && typeof m.id === "string" && typeof m.name === "string").slice(0, 400);
        state.aiCatalogAt = Date.now();
        lsSet(LS.aiCatalog, { at: state.aiCatalogAt, models: state.aiCatalog });
        if (!aiModels().some(m => m.id === state.ai.model)) state.ai.model = "fast";
        renderAIPanels({ scroll: false });
        logClient("info", `Loaded ${state.aiCatalog.length} free AI models`);
      }
    } catch {}
    finally { state.aiCatalogLoading = false; }
  }
  function currentAIModel() {
    return aiModels().find(m => m.id === state.ai.model) || aiModels()[0] || { id: "fast", name: "Fast General AI", kind: "text", description: "" };
  }
  function aiQuotaText() {
    const def = tierDefinition(getUserTier());
    if (def.aiDaily == null) return `Unlimited AI • ${aiModels().length} free AIs • 0 credits needed`;
    const usage = state.user?.usage?.ai || {};
    const limit = Number(def.aiDaily);
    if (Number.isFinite(Number(usage.remaining))) return `${Math.max(0, Number(usage.remaining))} of ${limit} AI messages left today • resets 00:00 UTC`;
    if (Number.isFinite(Number(usage.used))) return `${Math.max(0, limit - Number(usage.used))} of ${limit} AI messages left today • resets 00:00 UTC`;
    return `Up to ${limit} AI messages per day • resets 00:00 UTC`;
  }
  function aiModelMetaText() {
    const model = currentAIModel();
    const bits = [model.description || model.short || ""];
    if (model.kind === "vision") {
      const hasServerAI = Boolean(state.workerHealth.data && state.workerHealth.data.aiBinding);
      if (!state.keys.gemini && !state.keys.hf && !state.keys.pollinations && !hasServerAI) bits.push("Tip: a free Google AI Studio key in Settings gives the most reliable screenshot reading; the no-key fallback may be rate-limited.");
    }
    if (model.kind === "image") bits.push("Free image generation — Cloudflare Workers AI first, Pollinations as backup. No credits, no key.");
    if (model.needsKey === "gemini") bits.push("Add a free Google AI Studio key in Settings (no billing) — otherwise the built-in free AIs answer instead.");
    if (model.needsKey === "pollinations") bits.push("Add a free Pollinations key in Settings (no credits needed for free models) — otherwise the built-in free AIs answer instead.");
    if (model.needsKey === "freebuff") bits.push(state.keys.freebuff ? "Freebuff has a per-token request limit — if it is busy, the other free AIs answer instead." : "Add a token from a free freebuff.com account in Settings — without it the built-in free AIs answer instead.");
    if (model.provider) bits.push(`${model.provider} • no credits needed`);
    if (getUserTier() === "C" && tierDefinition("C").aiDaily != null) bits.push(`C-Tier limit: ${tierDefinition("C").aiDaily} messages/day.`);
    return bits.filter(Boolean).join(" ");
  }
  function aiModelOptionsHtml() {
    const models = aiModels();
    const groups = new Map();
    models.forEach(model => {
      const key = model.provider || "Nexus";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(model);
    });
    const order = ["Nexus", "Cloudflare Workers AI", "Freebuff", "LLM7 Free", "Pollinations Free", "BlockRun", "Free.ai", "VLM Run", "Kilo Gateway", "FLM Free", "JarvisClaw", "AI Horde", "Google Gemini"];
    const keys = [...groups.keys()].sort((a, b) => {
      const ai = order.indexOf(a), bi = order.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.localeCompare(b);
    });
    return keys.map(key => {
      const opts = groups.get(key).map(model => {
        const tag = model.kind === "vision" ? " • Vision" : (model.kind === "image" ? " • Image" : "");
        const keyHint = model.needsKey ? " • free key" : "";
        return `<option value="${attr(model.id)}" ${state.ai.model === model.id ? "selected" : ""}>${esc(model.name)}${tag}${keyHint}</option>`;
      }).join("");
      return `<optgroup label="${attr(`${key} — free`)}">${opts}</optgroup>`;
    }).join("");
  }

  function renderInlineMarkdown(text) {
    let out = esc(text);
    out = out.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" data-ai-link="1">$1</a>');
    return out;
  }

  function renderMarkdown(markdown) {
    const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let i = 0;
    const isBlockStart = (line) => /^(```|#{1,4}\s|\s*[-*]\s+|\s*\d+[.)]\s+|>\s?)/.test(line);
    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();
      if (!trimmed) { i++; continue; }
      const fence = trimmed.match(/^```([\w+-]*)\s*$/);
      if (fence) {
        const lang = fence[1] || "code";
        const code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) { code.push(lines[i]); i++; }
        if (i < lines.length) i++;
        html += `<div class="code-block"><div class="code-head"><span>${esc(lang)}</span><button type="button" class="code-copy" data-copy-code>Copy</button></div><pre><code>${esc(code.join("\n"))}</code></pre></div>`;
        continue;
      }
      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = Math.min(4, heading[1].length);
        html += `<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`;
        i++;
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`);
          i++;
        }
        html += `<ul>${items.join("")}</ul>`;
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^\s*\d+[.)]\s+/, ""))}</li>`);
          i++;
        }
        html += `<ol>${items.join("")}</ol>`;
        continue;
      }
      if (/^>\s?/.test(line)) {
        const quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^>\s?/, ""));
          i++;
        }
        html += `<blockquote>${quote.map(q => `<p>${renderInlineMarkdown(q)}</p>`).join("")}</blockquote>`;
        continue;
      }
      const para = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
        para.push(lines[i]);
        i++;
      }
      html += `<p>${renderInlineMarkdown(para.join(" "))}</p>`;
    }
    return html || "<p></p>";
  }

  function simpleTextHtml(text) {
    return esc(text).replace(/\n/g, "<br>");
  }

  function aiWelcomeHtml() {
    const suggestions = [
      { label: "Explain a tricky concept", prompt: "Explain a tricky concept to me like I'm learning it for the first time. Ask me what topic I want to start with.", model: "fast", icon: "zap" },
      { label: "Step-by-step homework", prompt: "Help me solve a homework problem step by step. Ask me to paste the problem first.", model: "reasoning", icon: "graduation-cap" },
      { label: "Debug my code", prompt: "Review or debug my code. Ask me to paste the code and tell you what it should do.", model: "coding", icon: "code" },
      { label: "Imagine a cozy study desk", prompt: "A cozy study desk at night, warm lamp light, open notebooks, a cup of tea, soft rain on the window, clean illustration style", model: "image", icon: "image" }
    ];
    return `<div class="ai-welcome">
      <div class="ai-mark-lg">${icon("sparkles")}</div>
      <h3>Ask anything. Keep the video open.</h3>
      <p>Switch models, attach a screenshot, share your screen, or generate an image. Requests go through your Worker to free providers with automatic failover; optional keys in Settings make vision and heavy use more reliable.</p>
      <div class="ai-suggestions">${suggestions.map(s => `<button type="button" class="ai-suggestion" data-ai-action="suggestion" data-prompt="${attr(s.prompt)}" data-model="${attr(s.model)}">${icon(s.icon, "icon icon-sm")}${esc(s.label)}</button>`).join("")}</div>
    </div>`;
  }

  function aiMessagesHtml() {
    const messages = state.ai.messages;
    let html = "";
    if (!messages.length) html += aiWelcomeHtml();
    messages.forEach((msg, index) => {
      if (msg.role === "user") {
        html += `<div class="msg is-user"><div class="msg-bubble">${simpleTextHtml(msg.content || "")}${msg.image ? `<figure class="msg-image"><img src="${attr(msg.image)}" alt="Attached screenshot"></figure>` : ""}</div><div class="msg-meta">You</div></div>`;
        return;
      }
      if (msg.error) {
        html += `<div class="msg is-assistant is-error"><div class="msg-bubble"><p>${esc(msg.content || "The AI request failed.")}</p>${state.ai.lastRequest ? `<div class="msg-actions"><button type="button" class="btn btn-xs" data-ai-action="retry">${icon("refresh-cw")} Retry</button></div>` : ""}</div><div class="msg-meta">${icon("alert-triangle", "icon icon-sm")} Request failed</div></div>`;
        return;
      }
      if (msg.type === "image") {
        const images = Array.isArray(msg.images) ? msg.images : [];
        const figures = images.map((img, imgIndex) => {
          const url = String(img.url || "");
          const isData = /^data:/i.test(url);
          const downloadName = `nexus-image-${Date.now()}-${imgIndex + 1}.jpg`;
          const openLink = isData ? "" : `<a class="btn btn-xs" href="${attr(url)}" target="_blank" rel="noopener noreferrer">${icon("external-link")} Open</a>`;
          const downloadLink = isData
            ? `<a class="btn btn-xs" href="${attr(url)}" download="${attr(downloadName)}">${icon("download")} Download</a>`
            : `<a class="btn btn-xs" href="${attr(url)}" download target="_blank" rel="noopener noreferrer">${icon("download")} Download</a>`;
          return `<figure class="ai-result-image"><img src="${attr(url)}" alt="${attr(img.alt || "Generated image")}" loading="eager" decoding="async" data-ai-image-url="${attr(url)}"><div class="ai-image-fallback" hidden><p>Couldn't load this image yet. The free generator may be busy.</p><button type="button" class="btn btn-xs" data-ai-action="retry-image">${icon("refresh-cw")} Try again</button></div><figcaption><span>${esc(msg.provider || "Generated image")}</span><span class="cluster"><button type="button" class="btn btn-xs" data-ai-action="fullscreen-image">${icon("maximize")} Full screen</button>${openLink}${downloadLink}</span></figcaption></figure>`;
        }).join("");
        html += `<div class="msg is-assistant"><div class="msg-bubble">${msg.content ? `<p>${esc(msg.content)}</p>` : ""}${figures}</div><div class="msg-meta">${icon("image", "icon icon-sm")} ${esc(msg.provider || "Image Generator")}</div></div>`;
        return;
      }
      html += `<div class="msg is-assistant"><div class="msg-bubble">${renderMarkdown(msg.content || "")}</div><div class="msg-meta">${icon("sparkles", "icon icon-sm")} ${esc(msg.model || "AI")}${msg.provider ? ` • ${esc(msg.provider)}` : ""}</div></div>`;
    });
    if (state.ai.busy) {
      html += `<div class="msg is-assistant"><div class="msg-bubble"><span class="ai-typing"><i></i><i></i><i></i></span> ${esc(state.ai.typingLabel || "Thinking…")}</div></div>`;
    }
    return html;
  }

  function aiScreenPreviewHtml() {
    if (!state.screen.active) return "";
    return `<div class="ai-screen-preview">
      <video class="ai-screen-video" muted playsinline autoplay></video>
      <div class="ai-screen-bar"><span class="status-dot"></span><span>Screen live — capture a frame</span><button type="button" class="btn" data-ai-action="capture-screen">${icon("camera")} Capture &amp; Send</button><button type="button" class="btn btn-ghost-dark" data-ai-action="stop-screen" aria-label="Stop screen share">${icon("x")}</button></div>
    </div>`;
  }

  function aiAttachmentsHtml() {
    if (!state.ai.pendingImage) return "";
    return `<div class="ai-attachments">
      <div class="ai-attachment"><img src="${attr(state.ai.pendingImage)}" alt="Attached image preview"><span>${esc(state.ai.pendingName || "Image attached")}</span><button type="button" data-ai-action="remove-image" aria-label="Remove attached image">${icon("x", "icon icon-sm")}</button></div>
    </div>`;
  }

  function attachAIImageFeedback(scope) {
    if (!scope) return;
    $$(".ai-result-image", scope).forEach(figure => {
      const img = figure.querySelector("img[data-ai-image-url]");
      const fallback = figure.querySelector(".ai-image-fallback");
      if (!img || figure.dataset.aiImageBound === "1") return;
      figure.dataset.aiImageBound = "1";
      const show = () => { figure.classList.add("is-failed"); if (fallback) fallback.hidden = false; };
      const hide = () => { figure.classList.remove("is-failed"); if (fallback) fallback.hidden = true; };
      img.addEventListener("load", hide);
      img.addEventListener("error", show);
      if (img.complete) { if (img.naturalWidth > 0) hide(); else show(); }
      const timer = setTimeout(() => { if (!img.complete || img.naturalWidth === 0) show(); }, 90000);
      img.addEventListener("load", () => clearTimeout(timer), { once: true });
      img.addEventListener("error", () => clearTimeout(timer), { once: true });
    });
  }

  function aiCooldownRemaining() {
    const ms = Number(state.ai.cooldownUntil || 0) - Date.now();
    return ms > 0 ? Math.min(60, Math.max(1, Math.ceil(ms / 1000))) : 0;
  }
  function updateAISendButtons(overrideWait) {
    const waiting = Number.isFinite(overrideWait) ? Math.max(0, Number(overrideWait)) : aiCooldownRemaining();
    $$('[data-ai-action="send"]').forEach(btn => {
      if (waiting > 0) {
        btn.disabled = true;
        btn.innerHTML = `Wait ${waiting}s`;
        btn.setAttribute("aria-label", `Wait ${waiting}s`);
      } else if (state.ai.busy) {
        btn.disabled = true;
        btn.innerHTML = icon("loader", "icon spinner");
        btn.setAttribute("aria-label", "Send message");
      } else {
        btn.disabled = false;
        btn.innerHTML = icon("send");
        btn.setAttribute("aria-label", "Send message");
      }
    });
  }
  function aiComposerHtml() {
    const model = currentAIModel();
    const placeholder = state.ai.pendingImage ? "Ask about this screenshot…" : (model.kind === "image" ? "Describe the image you want to generate…" : (model.kind === "vision" ? "Ask about a screenshot, or attach one…" : "Message Multi-AI…"));
    const aiWait = aiCooldownRemaining();
    const sendLabel = aiWait > 0 ? `Wait ${aiWait}s` : icon(state.ai.busy ? "loader" : "send", state.ai.busy ? "icon spinner" : "icon");
    return `<div class="ai-composer-wrap">
      ${aiAttachmentsHtml()}${aiScreenPreviewHtml()}
      <div class="ai-composer">
        <textarea class="ai-input" data-ai-input rows="1" maxlength="4000" placeholder="${attr(placeholder)}" aria-label="Message Multi-AI">${esc(state.ai.draft)}</textarea>
        <div class="ai-composer-tools">
          <button type="button" class="ai-tool-btn ai-mic-btn" data-ai-action="mic" aria-pressed="false" title="Speak to Nexus AI — voice typing">${icon("mic")} <span class="ai-mic-label">Voice</span></button>
          <button type="button" class="ai-tool-btn" data-ai-action="attach" title="Attach an image or screenshot">${icon("paperclip")} Image</button>
          <button type="button" class="ai-tool-btn" data-ai-action="share-screen" title="Share a screen, window, or tab">${icon("monitor")} Share Screen</button>
          <button type="button" class="ai-tool-btn" data-ai-action="snap" title="Capture this tab or screen and send to AI">${icon("camera")} Snap Tab</button>
          <span class="spacer"></span>
          <button type="button" class="ai-send-btn" data-ai-action="send" aria-label="${attr(aiWait > 0 ? `Wait ${aiWait}s` : "Send message")}" ${state.ai.busy || aiWait > 0 ? "disabled" : ""}>${sendLabel}</button>
        </div>
      </div>
      <div class="ai-composer-note"><span>${esc(aiQuotaText())}</span><span class="quota">Enter to send • Shift+Enter for a new line</span></div>
    </div>`;
  }

  function aiPanelHeaderHtml(surface) {
    const isDrawer = surface === "drawer";
    const model = currentAIModel();
    return `<div class="ai-panel-head">
      <div class="ai-panel-title"><span class="ai-mark">${icon("sparkles")}</span><div><h2>Multi-AI Hub</h2><p>${esc(model.name)} • ${esc(state.user?.tierLabel || tierDefinition(getUserTier()).label || "Preview")}</p></div></div>
      <button type="button" class="icon-btn" data-ai-action="fullscreen" aria-label="Full screen AI" title="Full screen">${icon("maximize")}</button>
      <button type="button" class="icon-btn" data-ai-action="new-chat" aria-label="New AI chat" title="New chat">${icon("plus")}</button>
      ${isDrawer ? `<button type="button" class="icon-btn" data-ai-action="open-full" aria-label="Open full AI view" title="Open full view">${icon("maximize")}</button><button type="button" class="icon-btn" data-ai-action="close-drawer" aria-label="Close AI panel" title="Close">${icon("x")}</button>` : ""}
    </div>`;
  }

  function aiPanelHtml(surface) {
    const header = aiPanelHeaderHtml(surface);
    if (!canUseAI()) {
      return `<div class="ai-panel" data-ai-surface="${surface}">${header}
        <div class="ai-lock">${icon("lock")}<h3>Multi-AI is locked on F-Tier Preview</h3><p>F-Tier is a read-only preview tour with restricted launches and no AI access. Ask an owner for a C-Tier code (15 AI messages/day) or a B-Tier code (unlimited AI).</p><div class="cluster"><button type="button" class="btn" data-route="whats-new">${icon("sparkles")} See what's included</button><button type="button" class="btn" data-route="home">${icon("home")} Back to Home</button></div></div>
      </div>`;
    }
    return `<div class="ai-panel" data-ai-surface="${surface}">
      ${header}
      <div class="ai-model-bar">
        <select class="select" data-ai-model-select aria-label="AI model">${aiModelOptionsHtml()}</select>
        <div class="ai-model-meta">${esc(aiModelMetaText())}</div>
      </div>
      <div class="ai-messages">${aiMessagesHtml()}</div>
      ${aiComposerHtml()}
    </div>`;
  }

  function aiFullViewHtml() {
    return `<div class="ai-full-view">${aiPanelHtml("full")}</div>`;
  }

  function resizeAIInputs() {
    $$("[data-ai-input]").forEach(ta => {
      ta.style.height = "auto";
      ta.style.height = `${Math.min(150, Math.max(42, ta.scrollHeight))}px`;
    });
  }

  function attachScreenPreviews() {
    if (!state.screen.stream) return;
    $$(".ai-screen-video").forEach(video => {
      try {
        if (video.srcObject !== state.screen.stream) video.srcObject = state.screen.stream;
        video.muted = true;
        video.playsInline = true;
        video.play().catch(() => {});
      } catch {}
    });
  }

  function scrollAIMessages() {
    $$(".ai-messages").forEach(el => { el.scrollTop = el.scrollHeight; });
  }

  function syncAITextareas(except = null) {
    $$("[data-ai-input]").forEach(ta => {
      if (ta === except) return;
      if (ta.value !== state.ai.draft) ta.value = state.ai.draft;
    });
  }

  function renderAIPanels(options = {}) {
    cleanupFullscreenIn(dom.aiDrawer);
    cleanupFullscreenIn(dom.view);
    if (state.ai.drawerOpen && dom.aiDrawer) dom.aiDrawer.innerHTML = aiPanelHtml("drawer");
    if (currentRoute() === "ai" && dom.view) dom.view.innerHTML = aiFullViewHtml();
    attachAIImageFeedback(dom.aiDrawer);
    attachAIImageFeedback(dom.view);
    attachScreenPreviews();
    resizeAIInputs();
    if (options.scroll !== false) scrollAIMessages();
    if (options.focusInput) focusAIInput();
  }

  function focusAIInput() {
    const scope = state.ai.drawerOpen ? dom.aiDrawer : dom.view;
    const input = scope ? scope.querySelector("[data-ai-input]") : null;
    if (!input) return;
    try { input.focus(); const len = input.value.length; input.setSelectionRange(len, len); } catch {}
  }

  function openAIDrawer(options = {}) {
    if (!state.user) return;
    state.ai.drawerOpen = true;
    if (dom.aiBackdrop) dom.aiBackdrop.hidden = true;
    dom.aiDrawer.classList.add("is-open");
    dom.aiDrawer.setAttribute("aria-hidden", "false");
    cleanupFullscreenIn(dom.aiDrawer);
    dom.aiDrawer.innerHTML = aiPanelHtml("drawer");
    attachAIImageFeedback(dom.aiDrawer);
    attachScreenPreviews();
    resizeAIInputs();
    scrollAIMessages();
    if (options.focus !== false && canUseAI()) setTimeout(focusAIInput, 80);
  }

  function closeAIDrawer() {
    state.ai.drawerOpen = false;
    if (!dom.aiDrawer) return;
    cleanupFullscreenIn(dom.aiDrawer);
    dom.aiDrawer.classList.remove("is-open");
    dom.aiDrawer.setAttribute("aria-hidden", "true");
    dom.aiDrawer.innerHTML = "";
  }

  function toggleAIDrawerFromHeader() {
    if (currentRoute() === "ai") {
      if (!canUseAI()) { toast("Multi-AI is locked on F-Tier Preview.", "info", 2400); return; }
      focusAIInput();
      return;
    }
    if (state.ai.drawerOpen) closeAIDrawer();
    else openAIDrawer({ focus: true });
  }

  function newAIChat() {
    if (state.ai.busy) { toast("Wait for the current answer first.", "info", 1800); return; }
    state.ai.messages = [];
    state.ai.lastRequest = null;
    state.ai.draft = "";
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    state.ai.typingLabel = "";
    renderAIPanels({ scroll: true, focusInput: true });
  }

  function setAIModel(id) {
    if (!aiModels().some(m => m.id === id)) return;
    state.ai.model = id;
    renderAIPanels({ scroll: false, focusInput: true });
    logClient("info", `AI model set to ${currentAIModel().name}`);
  }

  async function sendAIMessage(promptText, options = {}) {
    if (state.ai.busy) return;
    if (!canUseAI()) {
      if (!state.ai.drawerOpen && currentRoute() !== "ai") openAIDrawer({ focus: false });
      toast("Multi-AI is locked on F-Tier Preview.", "info", 2400);
      return;
    }
    const prompt = clamp((promptText !== undefined ? String(promptText) : state.ai.draft).trim(), 4000);
    if (!prompt) { toast("Write a message first.", "warn"); return; }
    let image = state.ai.pendingImage || "";
    let model = state.ai.model;
    if (image && model !== "vision") { model = "vision"; state.ai.model = "vision"; }
    if (!image && model === "image" && promptText !== undefined && options.forceTextModel) model = "fast";
    if (model === "image" && image) { state.ai.model = "vision"; model = "vision"; }
    state.ai.draft = "";
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    const userMessage = { role: "user", content: prompt, image: image || "", at: Date.now() };
    state.ai.messages.push(userMessage);
    renderAIPanels({ scroll: true });
    const history = state.ai.messages
      .filter(m => m !== userMessage && !m.error && m.type !== "image" && (m.role === "user" || m.role === "assistant") && m.content)
      .slice(-10)
      .map(m => ({ role: m.role, content: m.content }));
    history.push({ role: "user", content: prompt });
    const payload = { model, messages: history };
    if (image) payload.image = image;
    performAIRequest(payload, { isRetry: false, userMessage, prompt });
  }

  async function performAIRequest(payload, options = {}) {
    if (state.ai.busy) return;
    if (options.isRetry) {
      const last = state.ai.messages[state.ai.messages.length - 1];
      if (last && last.role === "assistant" && last.error) state.ai.messages.pop();
      if (!state.ai.messages.some(m => m.role === "user")) { toast("Nothing to retry.", "warn"); return; }
    }
    state.ai.busy = true;
    state.ai.lastRequest = payload;
    state.ai.typingLabel = payload.model === "image" ? "Painting your image…" : (payload.image ? "Inspecting your screenshot…" : (payload.model === "reasoning" ? "Working through the steps…" : (payload.model === "coding" ? "Writing the code…" : "Thinking…")));
    renderAIPanels({ scroll: true });
    let res = await apiFetch("/api/ai/chat", { method: "POST", body: payload, timeoutMs: 95000, quiet: true });
    const retryable = !res.ok && !(res.data && (res.data.code === "DAILY_LIMIT" || res.data.code === "COOLDOWN")) && (res.networkError ? (res.data && res.data.code) !== "TIMEOUT" : [500, 502, 503, 504].includes(res.status));
    if (retryable) {
      await new Promise(resolve => setTimeout(resolve, 900));
      const retried = await apiFetch("/api/ai/chat", { method: "POST", body: payload, timeoutMs: 95000, quiet: true });
      res = retried;
    }
    state.ai.busy = false;
    state.ai.typingLabel = "";
    const wait = coolDownSec(res);
    if (wait) {
      if (options.userMessage) {
        const idx = state.ai.messages.lastIndexOf(options.userMessage);
        if (idx >= 0) state.ai.messages.splice(idx, 1);
      }
      const lastUser = Array.isArray(payload.messages) ? [...payload.messages].reverse().find(m => m && m.role === "user") : null;
      if (!String(state.ai.draft || "").trim()) state.ai.draft = options.prompt || (lastUser && lastUser.content) || "";
      state.ai.cooldownUntil = Date.now() + wait * 1000;
      state.ai.lastRequest = payload;
      renderAIPanels({ scroll: true, focusInput: canUseAI() });
      runCooldownCountdown("ai", wait, (remaining) => {
        state.ai.cooldownUntil = remaining > 0 ? Date.now() + remaining * 1000 : 0;
        updateAISendButtons(remaining);
      });
      return;
    }
    if (res.ok && res.data && res.data.ok) {
      state.ai.lastRequest = null;
      if (res.data.usage && state.user) {
        state.user.usage = state.user.usage || {};
        state.user.usage.ai = res.data.usage;
        renderWorkspace();
      }
      if (res.data.type === "image") {
        state.ai.messages.push({
          role: "assistant", type: "image", images: Array.isArray(res.data.images) ? res.data.images : [],
          content: res.data.prompt || "", provider: res.data.provider || "Image Generator", model: res.data.model || "Image Generator", at: Date.now()
        });
      } else {
        state.ai.messages.push({
          role: "assistant", content: res.data.text || "I could not produce an answer.",
          provider: res.data.provider || "", model: res.data.modelName || res.data.model || "AI", at: Date.now()
        });
        if (res.data.usage && state.user) { state.user.usage.ai = res.data.usage; renderWorkspace(); }
      }
      logClient("ok", `AI reply via ${res.data.provider || "provider"}`);
    } else {
      const data = res.data || {};
      let message = data.error || (res.networkError ? "Could not reach the Worker. Check your connection and try again." : "The AI request failed. Try again.");
      if (data.retryAfter && !/try again in/i.test(message)) message += ` Try again in about ${data.retryAfter} seconds.`;
      if (data.usage && state.user) { state.user.usage = state.user.usage || {}; state.user.usage.ai = data.usage; renderWorkspace(); }
      if (data.code === "DAILY_LIMIT") {
        state.ai.lastRequest = null;
        message = data.error || "Daily AI limit reached. B-Tier has unlimited AI.";
      }
      state.ai.messages.push({ role: "assistant", content: message, error: true, at: Date.now() });
      logClient("warn", `AI error: ${data.code || res.status || "network"}`);
    }
    renderAIPanels({ scroll: true, focusInput: canUseAI() });
  }

  function retryAI() {
    if (state.ai.busy || !state.ai.lastRequest) return;
    performAIRequest(state.ai.lastRequest, { isRetry: true });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Could not read the image file."));
      reader.readAsDataURL(file);
    });
  }

  async function prepareImageFile(file) {
    if (!file || !/^image\//i.test(file.type || "")) throw new Error("That file is not an image.");
    if (file.size > 14 * 1024 * 1024) throw new Error("Image is too large (14 MB max).");
    const original = await readFileAsDataUrl(file);
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not decode that image. Try PNG, JPEG, or WebP."));
      image.src = original;
    });
    const max = 1400;
    const scale = Math.min(1, max / Math.max(1, img.naturalWidth), max / Math.max(1, img.naturalHeight));
    if (file.type === "image/png" && scale === 1 && original.length < 1_100_000) return original;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return original;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const output = canvas.toDataURL("image/jpeg", 0.86);
    if (output.length > 4_800_000) throw new Error("Compressed image is still too large. Try a smaller screenshot.");
    return output;
  }

  async function attachAIFile(file) {
    try {
      const dataUrl = await prepareImageFile(file);
      state.ai.pendingImage = dataUrl;
      state.ai.pendingName = clamp(file.name || "Image attached", 60);
      if (state.ai.model !== "vision") state.ai.model = "vision";
      if (state.ai.drawerOpen || currentRoute() === "ai") renderAIPanels({ scroll: false, focusInput: true });
      else openAIDrawer({ focus: true });
      toast("Image attached. Ask a question about it.", "success", 2200);
      logClient("info", `Image attached (${Math.round(dataUrl.length / 1024)} KB)`);
    } catch (err) {
      toast(err.message || "Could not attach that image.", "error");
    }
  }

  function handleAIFiles(files) {
    const list = Array.from(files || []);
    const file = list.find(f => /^image\//i.test(f.type || ""));
    if (!file) { toast("Choose an image file.", "warn"); return; }
    attachAIFile(file);
  }

  function aiFileInput() {
    if (state.aiFileInput) return state.aiFileInput;
    const input = document.createElement("input");
    input.type = "file"; input.accept = "image/*"; input.hidden = true;
    input.addEventListener("change", () => {
      if (input.files && input.files.length) handleAIFiles(input.files);
      input.value = "";
    });
    document.body.appendChild(input);
    state.aiFileInput = input;
    return input;
  }

  async function startScreenShare() {
    if (!canUseAI()) { if (!state.ai.drawerOpen && currentRoute() !== "ai") openAIDrawer({ focus: false }); toast("Multi-AI is locked on F-Tier Preview.", "info", 2200); return; }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
      toast("Screen sharing needs HTTPS and a browser with getDisplayMedia support.", "warn", 3600);
      return;
    }
    if (state.screen.active) return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 8, max: 15 } }, audio: false,
        preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "include"
      });
      state.screen.stream = stream;
      state.screen.active = true;
      const track = stream.getVideoTracks()[0];
      if (track) track.addEventListener("ended", () => stopScreenShare(true));
      renderAIPanels({ scroll: false });
      attachScreenPreviews();
      logClient("info", "Screen share started");
    } catch (err) {
      if (err && err.name !== "NotAllowedError") toast(`Could not start screen share: ${err.message || "permission denied"}`, "error");
    }
  }

  function stopScreenShare(rerender = true) {
    if (state.screen.stream) {
      try { state.screen.stream.getTracks().forEach(t => t.stop()); } catch {}
    }
    state.screen.stream = null;
    state.screen.active = false;
    if (rerender && (state.ai.drawerOpen || currentRoute() === "ai")) renderAIPanels({ scroll: false });
  }

  function grabFrameFromStream(stream, options = {}) {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.muted = true; video.playsInline = true; video.srcObject = stream;
      let settled = false;
      const timer = setTimeout(() => { fail("Screen capture timed out. Try Share Screen again."); }, 5200);
      const cleanup = () => { try { video.pause(); video.srcObject = null; } catch {} };
      const fail = (message) => { if (settled) return; settled = true; clearTimeout(timer); cleanup(); reject(new Error(message)); };
      const capture = () => {
        if (settled) return;
        if (!video.videoWidth || !video.videoHeight) { setTimeout(capture, 120); return; }
        try {
          const maxWidth = options.maxWidth || 1280;
          const scale = Math.min(1, maxWidth / video.videoWidth);
          const width = Math.max(1, Math.round(video.videoWidth * scale));
          const height = Math.max(1, Math.round(video.videoHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas is not available.");
          ctx.drawImage(video, 0, 0, width, height);
          const data = canvas.toDataURL("image/jpeg", 0.86);
          settled = true; clearTimeout(timer); cleanup(); resolve(data);
        } catch (err) { fail(err.message || "Could not capture the shared screen."); }
      };
      const kick = () => { video.play().catch(() => {}); setTimeout(capture, 480); };
      video.addEventListener("loadedmetadata", kick, { once: true });
      video.addEventListener("error", () => fail("Could not read the shared screen."), { once: true });
      setTimeout(() => { if (!settled && !video.videoWidth) video.play().catch(() => {}); }, 180);
    });
  }

  async function captureScreenAndSend() {
    if (!state.screen.stream) { toast("Share a screen first, then capture a frame.", "warn"); return; }
    const stream = state.screen.stream;
    let data;
    try { data = await grabFrameFromStream(stream); }
    catch (err) { toast(err.message || "Could not capture the screen.", "error"); return; }
    stopScreenShare(false);
    state.ai.pendingImage = data;
    state.ai.pendingName = "Screen capture";
    state.ai.model = "vision";
    const typed = state.ai.draft.trim();
    state.ai.draft = "";
    sendAIMessage(typed || "Analyze this screenshot. Describe what is visible, transcribe key text or errors, and suggest what to do next.");
  }

  async function snapActiveTabToAI() {
    if (!canUseAI()) {
      if (!state.ai.drawerOpen && currentRoute() !== "ai") openAIDrawer({ focus: false });
      toast("Snap Active Tab is available on C-Tier and above.", "info", 2600);
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== "function") {
      toast("Snap Active Tab needs HTTPS and getDisplayMedia support.", "warn", 3600);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 8, max: 15 } }, audio: false,
        preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "include"
      });
      openAIDrawer({ focus: false });
      await new Promise(resolve => setTimeout(resolve, 460));
      const data = await grabFrameFromStream(stream);
      try { stream.getTracks().forEach(t => t.stop()); } catch {}
      state.ai.pendingImage = data;
      state.ai.pendingName = "Active tab capture";
      state.ai.model = "vision";
      state.ai.draft = "";
      sendAIMessage("Analyze this screenshot. Describe what is visible, transcribe key text or errors, and suggest what to do next.");
      toast("Screenshot sent to Multi-AI", "success", 2400);
    } catch (err) {
      if (err && err.name !== "NotAllowedError") toast(`Could not capture that tab: ${err.message || "capture failed"}`, "error");
    }
  }

  function explainLinkWithAI(prompt) {
    if (!canUseAI()) { if (!state.ai.drawerOpen) openAIDrawer({ focus: false }); return; }
    state.ai.draft = clamp(prompt, 2000);
    if (currentRoute() === "ai") { renderAIPanels({ scroll: true, focusInput: true }); }
    else openAIDrawer({ focus: true });
  }


  /* ---------- Meme soundboard (Web Audio synth + custom MP3 URLs) ---------- */

  function catalogSounds() { return Array.isArray(state.catalog?.soundboard?.sounds) ? state.catalog.soundboard.sounds : []; }
  function allSounds() { return [...catalogSounds(), ...state.customSounds.map(s => ({ ...s, category: "Custom", custom: true }))]; }
  function filteredSounds() {
    const q = state.soundboard.query.trim().toLowerCase();
    const cat = state.soundboard.category || "All";
    return allSounds().filter(s => {
      if (cat !== "All" && (s.category || "Custom") !== cat) return false;
      if (q && !`${s.name} ${s.category || ""} ${s.description || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function soundGridHtml() {
    const sounds = filteredSounds();
    if (!sounds.length) {
      return `<div class="empty-state">${icon("volume-2")}<h3>No sounds match</h3><p>Try another search or category. Built-in sounds are synthesized locally with the Web Audio API; custom sounds play from your direct MP3 URLs.</p></div>`;
    }
    return sounds.map(sound => `
      <button type="button" class="sound-tile ${state.soundboard.playingId === sound.id ? "is-playing" : ""}" data-sound-id="${attr(sound.id)}" aria-label="Play ${attr(sound.name)}">
        <span class="sound-icon">${icon(sound.icon || (sound.custom ? "link" : "volume-2"))}</span>
        <span class="sound-name">${esc(sound.name)}</span>
        <span class="sound-meta">${esc(sound.category || "Custom")}${sound.custom ? " • MP3 URL" : " • Web Audio"}</span>
      </button>`).join("");
  }

  function soundboardViewHtml() {
    const categories = ["All", ...(state.catalog?.soundboard?.categories || []).filter(c => c !== "All")];
    if (!categories.includes("Custom")) categories.push("Custom");
    const counts = allSounds().length;
    const customRows = state.customSounds.map(sound => `
      <div class="custom-sound-row">
        <span class="row-icon">${icon("music")}</span>
        <div class="row-text"><div class="row-title">${esc(sound.name)}</div><div class="row-sub">${esc(sound.url)}</div></div>
        <button type="button" class="btn btn-xs" data-sound-id="${attr(sound.id)}">${icon("play")} Play</button>
        <button type="button" class="icon-btn" data-sound-action="remove-custom" data-id="${attr(sound.id)}" aria-label="Remove ${attr(sound.name)}" title="Remove custom sound">${icon("trash-2")}</button>
      </div>`).join("");
    return `
      ${pageHeadHtml("Meme Soundboard", "Tap a pad for instant Web Audio playback. Search, filter, add your own direct MP3 URLs, or hit Stop All to silence everything.", `<button type="button" class="btn" data-action="stop-sounds">${icon("volume-x")} Stop All</button>`, "volume-2")}
      <div class="soundboard-shell">
      <section class="card mt-2" id="memeSoundsCard" aria-label="Real meme sounds">
        <div class="card-title">${icon("volume-2")} Real meme sounds <span class="spacer"></span><span class="muted small">MyInstants • press a button to play its title</span></div>
        <form class="input-group mt-2" id="memeSoundForm" autocomplete="off">
          <input class="field" id="memeSoundInput" type="search" maxlength="60" placeholder="Search real meme sounds: bruh, vine boom, among us..." aria-label="Search real meme sounds">
          <button type="submit" class="btn btn-primary">${icon("search")} Search</button>
        </form>
        <div class="sound-grid mt-3" id="memeSoundGrid">${memeSoundGridHtml()}</div>
      </section>
        <div class="card">
          <div class="filter-bar">
            <input class="field" id="soundSearchInput" type="search" placeholder="Search sounds..." value="${attr(state.soundboard.query)}" autocomplete="off" aria-label="Search sounds">
            <div class="chip-row">${categories.map(cat => `<button type="button" class="chip ${state.soundboard.category === cat ? "is-active" : ""}" data-sound-category="${attr(cat)}">${esc(cat)}</button>`).join("")}</div>
            <span class="badge">${counts} sound${counts === 1 ? "" : "s"}</span>
          </div>
          <div class="sound-grid" id="soundGrid">${soundGridHtml()}</div>
          <p class="proxy-help mt-3">Built-in sounds are original synthesized approximations that work offline. Custom sounds are not uploaded anywhere — only the direct URL is stored in this browser.</p>
        </div>
        <div class="card">
          <div class="card-title">${icon("plus")} Add a custom MP3 URL</div>
          <form id="customSoundForm" class="custom-sound-form" autocomplete="off">
            <div><label class="field-label" for="customSoundName">Sound name</label><input class="field" id="customSoundName" type="text" maxlength="40" placeholder="My sound" required></div>
            <div><label class="field-label" for="customSoundUrl">Direct audio URL</label><input class="field" id="customSoundUrl" type="url" inputmode="url" placeholder="https://example.com/sound.mp3" required></div>
            <button type="submit" class="btn btn-primary">${icon("plus")} Add sound</button>
          </form>
          <div class="mt-3">${customRows || `<p class="small muted">No custom sounds yet. Paste a direct <span class="inline-code">https://</span> audio link. The remote server must allow audio playback in your browser.</p>`}</div>
        </div>
      </div>`;
  }

  function renderSoundGrid() {
    const grid = $("#soundGrid");
    if (grid) grid.innerHTML = soundGridHtml();
  }

  function ensureAudioContext() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) throw new Error("Web Audio is not supported in this browser.");
    if (!state.soundboard.audioCtx || state.soundboard.audioCtx.state === "closed") {
      state.soundboard.audioCtx = new Ctor();
      state.soundboard.noiseBuffer = null;
    }
    if (state.soundboard.audioCtx.state === "suspended") state.soundboard.audioCtx.resume().catch(() => {});
    return state.soundboard.audioCtx;
  }

  function audioNoiseBuffer(audioCtx) {
    if (state.soundboard.noiseBuffer) return state.soundboard.noiseBuffer;
    const length = Math.floor(audioCtx.sampleRate * 2);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    state.soundboard.noiseBuffer = buffer;
    return buffer;
  }

  function synthHelpers(audioCtx) {
    const master = audioCtx.createGain();
    master.gain.value = 0.85;
    master.connect(audioCtx.destination);
    const now = audioCtx.currentTime + 0.015;
    const osc = ({ f0, f1, type = "sine", at = 0, dur = 0.3, gain = 0.18, filterType = "", filterFreq = 0, filterEnd = 0, q = 0.8, detune = 0, vibrato = 0, vibratoRate = 5.5 }) => {
      try {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(Math.max(20, f0), now + at);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + at + dur);
        if (detune) o.detune.value = detune;
        let tail = o;
        if (filterType && filterFreq) {
          const f = audioCtx.createBiquadFilter();
          f.type = filterType; f.Q.value = q;
          f.frequency.setValueAtTime(filterFreq, now + at);
          if (filterEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, filterEnd), now + at + dur);
          tail.connect(f); tail = f;
        }
        g.gain.setValueAtTime(0.0001, now + at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + at + Math.min(0.02, dur / 4));
        g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
        tail.connect(g); g.connect(master);
        if (vibrato) {
          const lfo = audioCtx.createOscillator();
          const lg = audioCtx.createGain();
          lfo.frequency.value = vibratoRate; lg.gain.value = vibrato;
          lfo.connect(lg); lg.connect(o.detune);
          lfo.start(now + at); lfo.stop(now + at + dur + 0.05);
        }
        o.start(now + at); o.stop(now + at + dur + 0.06);
      } catch {}
    };
    const noise = ({ at = 0, dur = 0.3, gain = 0.2, filterType = "lowpass", freq = 1200, endFreq = 0, q = 1 }) => {
      try {
        const src = audioCtx.createBufferSource();
        src.buffer = audioNoiseBuffer(audioCtx);
        const f = audioCtx.createBiquadFilter();
        f.type = filterType; f.Q.value = q;
        f.frequency.setValueAtTime(Math.max(40, freq), now + at);
        if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + at + dur);
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(0.0001, now + at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + at + Math.min(0.02, dur / 4));
        g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(now + at); src.stop(now + at + dur + 0.05);
      } catch {}
    };
    return { master, osc, noise };
  }

  function playSynthSound(id) {
    const audioCtx = ensureAudioContext();
    const { osc, noise } = synthHelpers(audioCtx);
    if (id === "vine-boom") {
      osc({ f0: 135, f1: 36, type: "sine", dur: 0.62, gain: 0.55 });
      osc({ f0: 78, f1: 30, type: "triangle", dur: 0.52, gain: 0.3 });
      noise({ dur: 0.42, gain: 0.24, filterType: "lowpass", freq: 210, endFreq: 80 });
    } else if (id === "bruh") {
      osc({ f0: 140, f1: 98, type: "sawtooth", dur: 0.15, gain: 0.22, filterType: "bandpass", filterFreq: 520, q: 2.2 });
      osc({ f0: 108, f1: 68, type: "sawtooth", at: 0.22, dur: 0.27, gain: 0.27, filterType: "bandpass", filterFreq: 430, q: 2.2 });
      noise({ at: 0.02, dur: 0.2, gain: 0.08, filterType: "bandpass", freq: 600, q: 1.2 });
    } else if (id === "metal-pipe") {
      noise({ dur: 0.82, gain: 0.45, filterType: "bandpass", freq: 2500, endFreq: 1900, q: 9 });
      noise({ at: 0.015, dur: 0.55, gain: 0.24, filterType: "bandpass", freq: 880, q: 6 });
      osc({ f0: 760, f1: 590, type: "triangle", dur: 0.52, gain: 0.17 });
      osc({ f0: 1270, f1: 980, type: "sine", dur: 0.42, gain: 0.09 });
      osc({ f0: 158, f1: 125, type: "sine", dur: 0.6, gain: 0.14 });
    } else if (id === "airhorn") {
      const blast = (at, dur, level = 0.15) => {
        [392, 494, 587].forEach((freq, i) => osc({ f0: freq, f1: freq * 1.015, type: "sawtooth", at, dur, gain: level, filterType: "lowpass", filterFreq: 2500, q: 0.9, detune: (i - 1) * 5 }));
        noise({ at, dur: dur * 0.7, gain: 0.035, filterType: "bandpass", freq: 1600, q: 0.8 });
      };
      blast(0, 0.15); blast(0.22, 0.15); blast(0.44, 0.15); blast(0.68, 0.92, 0.17);
    } else if (id === "xp-error") {
      const notes = [[784, 0, 0.13], [659, 0.14, 0.13], [587, 0.28, 0.14], [494, 0.43, 0.2], [330, 0.43, 0.22]];
      notes.forEach(([freq, at, dur]) => {
        osc({ f0: freq, f1: freq * 0.992, type: "sine", at, dur, gain: 0.2 });
        osc({ f0: freq * 2, type: "triangle", at, dur: dur * 0.8, gain: 0.06 });
      });
      noise({ dur: 0.08, gain: 0.05, filterType: "highpass", freq: 1800 });
    } else if (id === "sad-violin") {
      const phrase = [[440, 0, 0.62, 0.12], [349, 0.66, 0.62, 0.12], [293, 1.32, 0.68, 0.13], [261, 2.03, 1.08, 0.12]];
      phrase.forEach(([freq, at, dur, gain]) => {
        osc({ f0: freq, f1: freq * 0.997, type: "sawtooth", at, dur, gain, filterType: "lowpass", filterFreq: 1250, filterEnd: 780, q: 0.8, vibrato: 9, vibratoRate: 5.4 });
        osc({ f0: freq / 2, type: "triangle", at, dur, gain: gain * 0.3, filterType: "lowpass", filterFreq: 700 });
      });
    } else if (id === "nani") {
      osc({ f0: 500, f1: 800, type: "sawtooth", dur: 0.21, gain: 0.2, filterType: "bandpass", filterFreq: 1050, q: 3.4, vibrato: 12, vibratoRate: 8 });
      osc({ f0: 760, f1: 1320, type: "sawtooth", at: 0.27, dur: 0.36, gain: 0.23, filterType: "bandpass", filterFreq: 1500, q: 3.2, vibrato: 14, vibratoRate: 9 });
      noise({ at: 0.02, dur: 0.16, gain: 0.025, filterType: "bandpass", freq: 1700, q: 1.5 });
    } else if (id === "fnaf-ambience") {
      osc({ f0: 55, f1: 53, type: "sine", dur: 2.9, gain: 0.16 });
      osc({ f0: 82.4, f1: 80.8, type: "triangle", dur: 2.8, gain: 0.06, detune: 6 });
      noise({ dur: 2.85, gain: 0.09, filterType: "lowpass", freq: 190, endFreq: 300, q: 1.1 });
      noise({ at: 1.25, dur: 0.28, gain: 0.045, filterType: "bandpass", freq: 1100, q: 4.5 });
      osc({ f0: 95, f1: 120, type: "sine", at: 1.85, dur: 0.55, gain: 0.035, filterType: "lowpass", filterFreq: 500 });
    } else {
      osc({ f0: 660, f1: 440, type: "sine", dur: 0.28, gain: 0.16 });
      oscilloscopeFallbackTone(audioCtx);
    }
  }

  function oscilloscopeFallbackTone() {}

  function playCustomSound(sound) {
    try {
      const audio = new Audio(sound.url);
      audio.preload = "auto";
      audio.volume = 0.85;
      state.soundboard.activeAudios.add(audio);
      const finish = () => { state.soundboard.activeAudios.delete(audio); if (state.soundboard.playingId === sound.id) state.soundboard.playingId = ""; updateStopSoundsButton(); };
      audio.addEventListener("ended", finish, { once: true });
      audio.addEventListener("error", () => { finish(); toast("Could not play that MP3 URL. Check that it is a direct https audio link.", "error", 3800); }, { once: true });
      const promise = audio.play();
      if (promise && promise.catch) promise.catch(() => { finish(); toast("The browser blocked playback. Tap the sound again.", "warn"); });
      state.soundboard.playingId = sound.id;
      updateStopSoundsButton();
      markSoundPlaying(sound.id, 650);
    } catch {
      toast("Could not play that custom sound.", "error");
    }
  }

  function markSoundPlaying(id, ms = 600) {
    $$(".sound-pad, .sound-tile").forEach(el => {
      if (el.dataset.soundId === id) el.classList.add("is-playing");
      else el.classList.remove("is-playing");
    });
    clearTimeout(state.soundboard.playTimer);
    state.soundboard.playTimer = setTimeout(() => {
      if (!state.soundboard.activeAudios.size && !state.soundboard.audioCtx) return;
      $$(".sound-pad.is-playing, .sound-tile.is-playing").forEach(el => el.classList.remove("is-playing"));
      if (state.soundboard.playingId === id) state.soundboard.playingId = "";
      updateStopSoundsButton();
    }, ms);
  }

  function playSound(id) {
    const sound = allSounds().find(s => s.id === id);
    if (!sound) { toast("That sound is no longer in the catalog.", "warn"); return; }
    state.soundboard.playingId = id;
    updateStopSoundsButton();
    if (sound.custom) { playCustomSound(sound); return; }
    try {
      playSynthSound(id);
      markSoundPlaying(id, 2600);
      updateStopSoundsButton();
    } catch (err) {
      state.soundboard.playingId = "";
      updateStopSoundsButton();
      toast(err.message || "Could not play this sound.", "error");
    }
  }

  function stopAllSounds(silent = false) {
    if (state.soundboard.audioCtx) {
      try { state.soundboard.audioCtx.close(); } catch {}
      state.soundboard.audioCtx = null;
      state.soundboard.noiseBuffer = null;
    }
    for (const audio of state.soundboard.activeAudios) {
      try { audio.pause(); audio.currentTime = 0; } catch {}
    }
    state.soundboard.activeAudios.clear();
    state.soundboard.playingId = "";
    clearTimeout(state.soundboard.playTimer);
    $$(".sound-pad.is-playing, .sound-tile.is-playing").forEach(el => el.classList.remove("is-playing"));
    updateStopSoundsButton();
    if (!silent) toast("All sounds stopped", "info", 1500);
  }

  function addCustomSoundFromForm() {
    const nameEl = $("#customSoundName"), urlEl = $("#customSoundUrl");
    const name = clamp(nameEl ? nameEl.value.trim() : "", 40);
    let url = urlEl ? urlEl.value.trim() : "";
    if (!name) { toast("Give the sound a name.", "warn"); return; }
    if (!url) { toast("Paste a direct MP3 or audio URL.", "warn"); return; }
    url = normalizeUrl(url);
    try { const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw new Error("bad"); }
    catch { toast("Enter a valid http(s) audio URL.", "warn"); return; }
    if (state.customSounds.length >= 40) { toast("You can store up to 40 custom sounds in this browser.", "warn"); return; }
    const sound = { id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name, url, category: "Custom", icon: "music", custom: true };
    state.customSounds.push(sound);
    saveCustomSounds();
    toast(`Added "${name}"`, "success", 2200);
    if (currentRoute() === "soundboard") renderRoute({ preserveScroll: true });
  }

  function removeCustomSound(id) {
    const index = state.customSounds.findIndex(s => s.id === id);
    if (index < 0) return;
    const [removed] = state.customSounds.splice(index, 1);
    saveCustomSounds();
    toast(`Removed ${removed.name}`, "info", 1800);
    if (currentRoute() === "soundboard") renderRoute({ preserveScroll: true });
  }


  /* ---------- Quiz & study tools ---------- */

  function shuffleArray(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function quizSets() {
    const cat = state.catalog?.quiz || {};
    const defaults = [
      ...(Array.isArray(cat.trivia) ? cat.trivia : []).map(d => ({ ...d, type: "trivia", custom: false })),
      ...(Array.isArray(cat.flashcards) ? cat.flashcards : []).map(d => ({ ...d, type: "flashcards", custom: false }))
    ].filter(d => d && d.id && d.title);
    const custom = state.customQuiz.map(d => ({ ...d, custom: true })).filter(d => d && d.id && d.title);
    return [...defaults, ...custom];
  }
  function quizDecks(type) { return quizSets().filter(d => d.type === type); }
  function findQuizDeck(type, id) { return quizSets().find(d => d.type === type && d.id === id) || null; }

  function quizTabsHtml() {
    return `<div class="pill-toggle" role="tablist" aria-label="Study mode">
      <button type="button" class="${state.quiz.tab === "trivia" ? "is-active" : ""}" data-quiz-action="tab" data-tab="trivia" role="tab" aria-selected="${state.quiz.tab === "trivia"}">${icon("help-circle")} Solo Trivia</button>
      <button type="button" class="${state.quiz.tab === "flashcards" ? "is-active" : ""}" data-quiz-action="tab" data-tab="flashcards" role="tab" aria-selected="${state.quiz.tab === "flashcards"}">${icon("layers")} Flashcards</button>
    </div>`;
  }

  function quizDeckListHtml() {
    const type = state.quiz.tab;
    const decks = quizDecks(type);
    if (!decks.length) return `<div class="empty-state">${icon("book-open")}<h3>No ${type === "trivia" ? "trivia decks" : "flashcard decks"} yet</h3><p>Create a custom set to start practicing locally. Nothing is uploaded anywhere.</p><button type="button" class="btn btn-primary" data-quiz-action="create-set">${icon("plus")} Create a custom set</button></div>`;
    return `<div class="tool-grid tool-grid-3">${decks.map(deck => {
      const count = type === "trivia" ? (deck.questions?.length || 0) : (deck.cards?.length || 0);
      return `<div class="tool-card" style="cursor:default">
        <span class="tool-icon">${icon(type === "trivia" ? "help-circle" : "layers")}</span>
        <span class="tool-title">${esc(deck.title)}</span>
        <span class="tool-sub">${esc(deck.description || (type === "trivia" ? `${count} questions` : `${count} cards`))}</span>
        <span class="tool-reason">${icon(type === "trivia" ? "trophy" : "book-open", "icon icon-sm")}${count} ${type === "trivia" ? "question" : "card"}${count === 1 ? "" : "s"}${deck.custom ? " • Custom" : ""}</span>
        <span class="cluster" style="width:100%;margin-top:2px">
          <button type="button" class="btn btn-sm btn-primary" data-quiz-action="start" data-id="${attr(deck.id)}">${icon("play")} Start</button>
          ${deck.custom ? `<button type="button" class="btn btn-sm btn-danger" data-quiz-action="delete-set" data-id="${attr(deck.id)}">${icon("trash-2")} Delete</button>` : ""}
        </span>
      </div>`;
    }).join("")}</div>`;
  }

  function quizSessionHtml() {
    const s = state.quiz.session;
    if (!s) return quizDeckListHtml();
    if (s.type === "trivia") {
      const deck = findQuizDeck("trivia", s.deckId);
      if (!deck || !Array.isArray(deck.questions) || !deck.questions.length) return quizDeckListHtml();
      if (s.finished) {
        const total = deck.questions.length;
        const pct = total ? Math.round((s.score / total) * 100) : 0;
        return `<div class="quiz-stage"><div class="card"><div class="quiz-result"><div class="score">${s.score}/${total}</div><h3>${pct >= 80 ? "Strong work." : (pct >= 50 ? "Good practice run." : "Keep practicing.")}</h3><p>You scored ${pct}% on ${esc(deck.title)}. Review the deck or try another round.</p><div class="flash-controls"><button type="button" class="btn btn-primary" data-quiz-action="start" data-id="${attr(deck.id)}">${icon("rotate-ccw")} Try again</button><button type="button" class="btn" data-quiz-action="choose-deck">${icon("layout-grid")} Choose another deck</button></div></div></div></div>`;
      }
      const question = deck.questions[s.questionIndex];
      if (!question) return quizDeckListHtml();
      const options = Array.isArray(question.options) ? question.options : [];
      const correctDisplay = s.optionOrder.indexOf(Number(question.answer));
      const optionsHtml = s.optionOrder.map((originalIndex, displayIndex) => {
        const text = options[originalIndex];
        let cls = "";
        if (s.answered) {
          if (displayIndex === correctDisplay) cls = "is-correct";
          else if (displayIndex === s.selected) cls = "is-wrong";
        }
        return `<button type="button" class="quiz-option ${cls}" data-quiz-action="answer" data-index="${displayIndex}" ${s.answered ? "disabled" : ""}><span class="opt-letter">${String.fromCharCode(65 + displayIndex)}</span><span>${esc(text)}</span></button>`;
      }).join("");
      const progress = ((s.questionIndex + (s.answered ? 1 : 0)) / deck.questions.length) * 100;
      return `<div class="quiz-stage">
        <div class="row-between" style="flex-wrap:wrap"><div><div class="eyebrow">${icon("help-circle")} Solo Trivia</div><strong>${esc(deck.title)}</strong></div><button type="button" class="btn btn-sm" data-quiz-action="choose-deck">${icon("layout-grid")} Change deck</button></div>
        <div class="quiz-progress"><div class="quiz-progress-bar"><span style="width:${progress}%"></span></div><small>${s.questionIndex + 1} / ${deck.questions.length}</small></div>
        <div class="card">
          <h2 class="quiz-question">${esc(question.q || question.question || "")}</h2>
          <div class="quiz-options">${optionsHtml}</div>
          ${s.answered ? `<div class="notice ${s.selected === correctDisplay ? "is-success" : "is-warn"} quiz-explanation">${icon(s.selected === correctDisplay ? "check-circle" : "alert-triangle")}<div><strong>${s.selected === correctDisplay ? "Correct." : "Not quite."}</strong> ${esc(question.explanation || (s.selected === correctDisplay ? "Nice work." : `The correct answer is “${options[question.answer]}”.`))}</div></div><div class="cluster mt-3"><button type="button" class="btn btn-primary" data-quiz-action="next">${s.questionIndex + 1 >= deck.questions.length ? `${icon("trophy")} See score` : `${icon("arrow-right")} Next question`}</button></div>` : ""}
        </div>
      </div>`;
    }
    if (s.type === "flashcards") {
      const deck = findQuizDeck("flashcards", s.deckId);
      if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) return quizDeckListHtml();
      if (s.index >= s.order.length) {
        return `<div class="quiz-stage"><div class="card"><div class="quiz-result"><div class="score">${icon("check-circle")}</div><h3>Deck complete</h3><p>You reviewed all ${s.order.length} card${s.order.length === 1 ? "" : "s"} in ${esc(deck.title)}.</p><div class="flash-controls"><button type="button" class="btn btn-primary" data-quiz-action="start" data-id="${attr(deck.id)}">${icon("rotate-ccw")} Restart deck</button><button type="button" class="btn" data-quiz-action="choose-deck">${icon("layout-grid")} Choose another deck</button></div></div></div></div>`;
      }
      const card = deck.cards[s.order[s.index]];
      if (!card) return quizDeckListHtml();
      return `<div class="quiz-stage">
        <div class="row-between" style="flex-wrap:wrap"><div><div class="eyebrow">${icon("layers")} Flashcards</div><strong>${esc(deck.title)}</strong></div><div class="cluster"><span class="badge">${s.index + 1} / ${s.order.length}</span><button type="button" class="btn btn-sm" data-quiz-action="choose-deck">${icon("layout-grid")} Change deck</button></div></div>
        <div class="quiz-progress"><div class="quiz-progress-bar"><span style="width:${((s.index + 1) / s.order.length) * 100}%"></span></div></div>
        <div class="flashcard" data-quiz-action="flip" role="button" tabindex="0" aria-label="Flip flashcard">
          <div class="flash-kicker">${s.flipped ? "Answer" : "Term"}</div>
          <div class="${s.flipped ? "flash-def" : "flash-term"}">${esc(s.flipped ? card.back : card.front)}</div>
          <div class="flash-hint">${icon("rotate-ccw", "icon icon-sm")} Click or tap to ${s.flipped ? "see the term" : "reveal the answer"}</div>
        </div>
        <div class="flash-controls">
          <button type="button" class="btn" data-quiz-action="prev" ${s.index <= 0 ? "disabled" : ""}>${icon("arrow-left")} Previous</button>
          <button type="button" class="btn btn-primary" data-quiz-action="flip">${icon("refresh-cw")} Flip card</button>
          <button type="button" class="btn" data-quiz-action="next">${s.index + 1 >= s.order.length ? "Finish" : "Next"} ${icon("arrow-right")}</button>
          <button type="button" class="btn btn-soft" data-quiz-action="shuffle">${icon("refresh-cw")} Shuffle</button>
        </div>
      </div>`;
    }
    return quizDeckListHtml();
  }

  function quizViewHtml() {
    return `
      ${pageHeadHtml("Quiz & Study Tools", "Solo trivia, a flashcard trainer, and a study focus timer that run locally in this browser. Create your own quiz sets, shuffle cards, and practice at your own pace.", `<button type="button" class="btn btn-primary" data-quiz-action="create-set">${icon("plus")} Create custom set</button>`, "book-open")}
      <div class="quiz-shell">
        ${focusTimerPanelHtml()}
        <div class="row-between" style="flex-wrap:wrap;gap:10px">${quizTabsHtml()}<span class="badge">${quizDecks(state.quiz.tab).length} local deck${quizDecks(state.quiz.tab).length === 1 ? "" : "s"}</span></div>
        ${quizSessionHtml()}
        <section class="card" aria-label="More study tools">
          <div class="card-title">${icon("graduation-cap")} More study tools</div>
          <p class="field-help">Official study sites open in the Nexus browser. Some need a free account.</p>
          <div class="link-row mt-2">${STUDY_LINKS.map(link => `<button type="button" class="btn btn-sm" data-open-url="${attr(link.url)}">${icon("external-link", "icon icon-sm")} ${esc(link.label)}</button>`).join("")}</div>
        </section>
      </div>`;
  }

  function renderQuizView() {
    if (currentRoute() !== "quiz") return;
    dom.view.innerHTML = quizViewHtml();
  }

  function startQuizDeck(type, deckId) {
    const deck = findQuizDeck(type, deckId);
    if (!deck) { toast("That deck is no longer available.", "warn"); return; }
    if (type === "trivia") {
      const questions = Array.isArray(deck.questions) ? deck.questions : [];
      if (!questions.length) { toast("This trivia deck has no questions.", "warn"); return; }
      const optionOrder = questions[0].options ? shuffleArray(questions[0].options.map((_, i) => i)) : [];
      state.quiz.tab = "trivia";
      state.quiz.session = { type: "trivia", deckId, questionIndex: 0, score: 0, answered: false, selected: null, optionOrder, finished: false };
    } else {
      const cards = Array.isArray(deck.cards) ? deck.cards : [];
      if (!cards.length) { toast("This flashcard deck has no cards.", "warn"); return; }
      state.quiz.tab = "flashcards";
      state.quiz.session = { type: "flashcards", deckId, index: 0, flipped: false, order: shuffleArray(cards.map((_, i) => i)) };
    }
    renderQuizView();
  }

  function answerQuiz(displayIndex) {
    const s = state.quiz.session;
    if (!s || s.type !== "trivia" || s.answered) return;
    const deck = findQuizDeck("trivia", s.deckId);
    const question = deck && deck.questions[s.questionIndex];
    if (!question) return;
    const correctDisplay = s.optionOrder.indexOf(Number(question.answer));
    s.selected = Number(displayIndex);
    s.answered = true;
    if (Number(displayIndex) === correctDisplay) s.score += 1;
    renderQuizView();
  }

  function nextQuizQuestion() {
    const s = state.quiz.session;
    if (!s || s.type !== "trivia") return;
    const deck = findQuizDeck("trivia", s.deckId);
    if (!deck) return;
    if (!s.answered) { toast("Choose an answer first.", "info", 1500); return; }
    if (s.questionIndex + 1 >= deck.questions.length) { s.finished = true; renderQuizView(); return; }
    s.questionIndex += 1;
    const nextQuestion = deck.questions[s.questionIndex];
    s.optionOrder = nextQuestion.options ? shuffleArray(nextQuestion.options.map((_, i) => i)) : [];
    s.answered = false;
    s.selected = null;
    renderQuizView();
  }

  function flipFlashcard() {
    const s = state.quiz.session;
    if (!s || s.type !== "flashcards") return;
    if (s.index >= s.order.length) return;
    s.flipped = !s.flipped;
    renderQuizView();
  }
  function moveFlashcard(delta) {
    const s = state.quiz.session;
    if (!s || s.type !== "flashcards") return;
    s.index = Math.min(s.order.length, Math.max(0, s.index + delta));
    s.flipped = false;
    renderQuizView();
  }
  function shuffleFlashcards() {
    const s = state.quiz.session;
    if (!s || s.type !== "flashcards") return;
    const deck = findQuizDeck("flashcards", s.deckId);
    if (!deck) return;
    s.order = shuffleArray(deck.cards.map((_, i) => i));
    s.index = 0; s.flipped = false;
    renderQuizView();
    toast("Deck shuffled", "info", 1500);
  }

  function openCreateQuizSetModal() {
    const type = state.quiz.tab === "flashcards" ? "flashcards" : "trivia";
    const help = type === "flashcards"
      ? "One card per line: <span class=\"inline-code\">Term | Definition</span>"
      : "One question per line: <span class=\"inline-code\">Question | Correct answer | Wrong answer | Wrong answer</span> (add more wrong answers if you like)";
    openModal(modalShell({
      title: "Create a custom study set", subtitle: "Stored only in this browser's localStorage. Great for your own quiz and flashcard decks.", iconName: "book-open",
      body: `<div class="custom-set-form">
        <div class="field-row"><label class="field-label" for="customSetType">Set type</label><select class="select" id="customSetType"><option value="flashcards" ${type === "flashcards" ? "selected" : ""}>Flashcards</option><option value="trivia" ${type === "trivia" ? "selected" : ""}>Solo Trivia</option></select></div>
        <div class="field-row"><label class="field-label" for="customSetTitle">Deck title</label><input class="field" id="customSetTitle" type="text" maxlength="60" placeholder="My study deck" autocomplete="off" autofocus></div>
        <div class="field-row"><label class="field-label" for="customSetBody">Cards or questions (one per line)</label><textarea class="textarea" id="customSetBody" rows="8" placeholder="${type === "flashcards" ? "Mitochondria | The powerhouse of the cell" : "What planet is known as the Red Planet? | Mars | Venus | Jupiter"}" spellcheck="false"></textarea><p class="field-help" id="customSetHelp">${help}</p></div>
      </div>`,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="button" class="btn btn-primary" data-quiz-action="save-custom-set">${icon("plus")} Save set</button>`
    }), { type: "createQuizSet" });
  }

  function saveCustomSetFromForm() {
    const typeEl = $("#customSetType"), titleEl = $("#customSetTitle"), bodyEl = $("#customSetBody");
    const type = typeEl && typeEl.value === "trivia" ? "trivia" : "flashcards";
    const title = clamp(titleEl ? titleEl.value.trim() : "", 60);
    const body = bodyEl ? bodyEl.value : "";
    if (!title) { toast("Give this deck a title.", "warn"); return; }
    const lines = body.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) { toast("Add at least one line to the deck.", "warn"); return; }
    if (lines.length > 60) { toast("Keep a custom deck to 60 lines or fewer.", "warn"); return; }
    let set;
    if (type === "flashcards") {
      const cards = [];
      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].split("|").map(p => p.trim());
        if (parts.length < 2 || !parts[0] || !parts[1]) { toast(`Line ${i + 1} needs: Term | Definition`, "warn"); return; }
        cards.push({ front: clamp(parts[0], 240), back: clamp(parts.slice(1).join(" | "), 500) });
      }
      set = { id: `custom-fc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, type: "flashcards", title, description: `${cards.length} custom card${cards.length === 1 ? "" : "s"}`, cards };
    } else {
      const questions = [];
      for (let i = 0; i < lines.length; i++) {
        const parts = lines[i].split("|").map(p => p.trim()).filter(Boolean);
        if (parts.length < 3 || !parts[0]) { toast(`Line ${i + 1} needs: Question | Correct answer | Wrong answer`, "warn"); return; }
        questions.push({ q: clamp(parts[0], 300), options: [parts[1], ...parts.slice(2)].map(p => clamp(p, 180)).slice(0, 6), answer: 0, explanation: "" });
      }
      set = { id: `custom-tr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, type: "trivia", title, description: `${questions.length} custom question${questions.length === 1 ? "" : "s"}`, questions };
    }
    if (state.customQuiz.length >= 30) { toast("You can store up to 30 custom sets in this browser.", "warn"); return; }
    state.customQuiz.push(set);
    saveCustomQuiz();
    state.quiz.tab = type;
    state.quiz.session = null;
    closeModal();
    toast(`Saved "${title}"`, "success", 2200);
    if (currentRoute() === "quiz") renderQuizView();
  }

  function deleteCustomSet(type, id) {
    const index = state.customQuiz.findIndex(d => d.id === id && d.type === type);
    if (index < 0) return;
    if (!window.confirm("Delete this custom study set from this browser?")) return;
    const [removed] = state.customQuiz.splice(index, 1);
    saveCustomQuiz();
    if (state.quiz.session && state.quiz.session.deckId === id) state.quiz.session = null;
    toast(`Deleted "${removed.title}"`, "info", 1800);
    if (currentRoute() === "quiz") renderQuizView();
  }


  /* ---------- Admin Dev Tools ---------- */

  function codeMetaText(item) {
    const expiry = item.expiresAt ? `expires ${formatDateTime(item.expiresAt)}` : (item.expiresInHours === 0 || item.expiresAt === null || item.expiresAt === 0 ? "never expires" : "no expiry");
    return `${item.tierLabel || (item.tier === "admin" ? "Admin" : tierDefinition(item.tier).label) || item.tier} • ${expiry} • ${item.singleUse ? "single-use" : "multi-use"}`;
  }

  function devToolsViewHtml() {
    return `
      ${pageHeadHtml("Dev Tools", "Owner-only controls: live online users, one-click whitelist/blacklist, tier overrides, signed access codes, global broadcasts, and diagnostics.", `<button type="button" class="btn" data-dev-action="load-overview">${icon("refresh-cw")} Refresh data</button><button type="button" class="btn btn-primary" data-dev-action="force-refresh">${icon("zap")} Force daily refresh</button>`, "terminal")}
      <div class="card" style="padding:12px"><div class="stat-grid" id="devStats"><div class="stat-card"><div class="stat-label">Loading admin overview</div><div class="stat-value is-small">…</div><div class="stat-sub">Reading users, metrics, and KV state.</div></div></div></div>
      <div class="devtools-grid mt-4">
        <div class="stack">
          <section class="card" aria-label="Guest Mode preview" id="devGuestModeCard">
            <div class="card-title">${icon("eye")} Guest Mode <span class="spacer"></span><span class="badge badge-blue">Preview as a Guest</span></div>
            <p class="field-help" style="margin-bottom:10px">Add a friend as a Guest: type their email and enter Guest Mode. They can then sign in on their own device with just that email — no code — while this browser previews their Guest view. Guest Mode is everything except Dev Tools: unlimited AI, proxy pages, and launches, with no time limit.</p>
            <form class="input-group" id="devGuestForm" style="margin-bottom:8px" autocomplete="off">
              <input class="field" id="devGuestEmail" type="email" placeholder="name@example.com — friend's email for Guest Mode" aria-label="Email to add in Guest Mode" required>
              <button type="submit" class="btn btn-primary">${icon("sparkles")} Enter Guest Mode</button>
            </form>
            <p class="field-help">Works for any email — Dev emails and emails with a B, C, or F override still show the Guest view in Guest Mode. Tap <strong>Return to Dev</strong> in the bar at the top of the app to switch back. Remove Guest access any time from Live Users → click the email.</p>
          </section>
          <section class="card" aria-label="Live users">
            <div class="card-title">${icon("users")} Live Users &amp; Access <span class="spacer"></span><span class="badge" id="devUsersCount">—</span></div>
            <div class="input-group" style="margin-bottom:10px"><input class="field" id="manageEmailInput" type="email" placeholder="Add or manage an email manually..." autocomplete="off"><button type="button" class="btn" data-dev-action="manage-email">${icon("settings")} Open actions</button></div>
            <div id="devUsers"><p class="small muted">Loading users…</p></div>
            <p class="proxy-help">Click any email to open its quick action menu. Blacklisting immediately invalidates that user's next heartbeat; tier overrides apply to new and existing sessions.</p>
          </section>
          <section class="card" aria-label="Messages and calls (AI Data Center)">
            <div class="card-title">${icon("message-circle")} Messages &amp; Calls <span class="spacer"></span><span class="badge" id="aiDcStatusBadge">Not connected</span></div>
            <p class="field-help" style="margin-bottom:10px">Calls and messages run on the AI Data Center (self-hosted), not Nexus servers. Every email that signs in to Nexus is added automatically, so Devs can call or message anyone from here. Everything stays inside Nexus, so the cloak covers it too.</p>
            <div class="ai-dc-config">
              <label class="field-label" for="aiDcUrlInput">AI Data Center URL</label>
              <input class="field" id="aiDcUrlInput" type="url" placeholder="https://ai-data-center.example.com" value="${attr(aiDcConfig().url)}" autocomplete="off" spellcheck="false">
              <label class="field-label" for="aiDcKeyInput">Bridge key (optional)</label>
              <input class="field" id="aiDcKeyInput" type="password" placeholder="NEXUS_BRIDGE_SECRET, if you set one" value="${attr(aiDcConfig().key)}" autocomplete="off">
              <div class="cluster"><button type="button" class="btn btn-primary btn-sm" data-dev-action="save-aidc">${icon("check")} Save &amp; connect</button><button type="button" class="btn btn-sm" data-dev-action="open-aidc">${icon("eye")} Open cloaked</button></div>
            </div>
            <div id="aiDcCardBody"><p class="small muted">Connecting to the AI Data Center…</p></div>
          </section>
          <section class="card" aria-label="Lobby moderation">
            <div class="card-title">${icon("message-square")} Lobby <span class="spacer"></span><span class="badge" id="devLobbyReportCount">0 open</span></div>
            <p class="field-help" style="margin-bottom:10px">Public Lobby messages reported by members. <strong>Delete</strong> removes the message from its room and clears its reports; <strong>Dismiss</strong> only clears the report.</p>
            <div class="cluster" style="margin-bottom:10px"><button type="button" class="btn btn-sm" data-dev-action="lobby-reload">${icon("refresh-cw")} Refresh</button><button type="button" class="btn btn-sm btn-danger" data-dev-action="lobby-clear-all">${icon("x")} Dismiss all</button></div>
            <div id="devLobbyReports"><p class="small muted">Loading lobby reports…</p></div>
          </section>
          <section class="card" aria-label="Activity feed">
            <div class="card-title">${icon("activity")} Activity Feed <span class="spacer"></span><span class="badge">Live</span></div>
            <div class="activity-feed" id="devActivity"><p class="small muted">Loading activity…</p></div>
          </section>
          <section class="card" aria-label="Inspectors">
            <div class="card-title">${icon("terminal")} Console &amp; Network Inspector <span class="spacer"></span>
              <button type="button" class="btn btn-xs" data-dev-action="toggle-inspector" data-inspector="network">${icon("globe")} Network</button>
              <button type="button" class="btn btn-xs" data-dev-action="toggle-inspector" data-inspector="console">${icon("code")} Console</button>
            </div>
            <div id="devInspectors"></div>
          </section>
        </div>
        <aside class="stack">
          <section class="card" aria-label="Global broadcast">
            <div class="card-title">${icon("megaphone")} Global Broadcast</div>
            <div class="field-row"><label class="field-label" for="broadcastMessage">Announcement</label><textarea class="textarea" id="broadcastMessage" rows="3" maxlength="380" placeholder="Instantly show a banner to every online user..."></textarea></div>
            <div class="field-row" style="grid-template-columns:1fr 1fr;display:grid;gap:8px"><div><label class="field-label" for="broadcastTone">Tone</label><select class="select" id="broadcastTone"><option value="info">Info</option><option value="warning">Warning</option><option value="success">Success</option></select></div><div><label class="field-label" for="broadcastHours">Visible for</label><select class="select" id="broadcastHours"><option value="1">1 hour</option><option value="6">6 hours</option><option value="24" selected>24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></div></div>
            <div class="cluster"><button type="button" class="btn btn-primary" data-dev-action="send-broadcast">${icon("send")} Send broadcast</button></div>
            <div id="devBroadcastPreview" class="mt-3"><p class="small muted">No broadcast is live.</p></div>
          </section>
          <section class="card" aria-label="Make an access code">
            <div class="card-title">${icon("key")} Make a code <span class="spacer"></span><span class="badge">Dev emails only</span></div>
            <p class="field-help" style="margin-bottom:10px">Tap how long it should work, then <strong>Make code</strong>. The code is 8 easy characters like <span class="inline-code">ABCD-EFGH</span> — send it to the person; they enter their email and the code on the sign-in screen (spaces, dashes, and lowercase are fine).</p>
            <div class="code-tier-grid" role="radiogroup" aria-label="How long the code works">
              <button type="button" class="code-tier-option is-active" data-dev-action="pick-code-tier" data-code-tier="B" role="radio" aria-checked="true"><span class="code-tier-letter">B</span><span class="code-tier-text"><strong>Until I stop them</strong><span>Never expires — blacklist to end it</span></span></button>
              <button type="button" class="code-tier-option" data-dev-action="pick-code-tier" data-code-tier="C" role="radio" aria-checked="false"><span class="code-tier-letter">C</span><span class="code-tier-text"><strong>Today only</strong><span>Ends tonight at midnight</span></span></button>
              <button type="button" class="code-tier-option" data-dev-action="pick-code-tier" data-code-tier="F" role="radio" aria-checked="false"><span class="code-tier-letter">F</span><span class="code-tier-text"><strong>Preview</strong><span>Short test code</span></span></button>
            </div>
            <select class="select" id="codeTier" hidden aria-hidden="true" tabindex="-1"><option value="B">B — until I stop them</option><option value="C">C — today only</option><option value="F">F — preview</option></select>
            <div class="cluster mt-2"><button type="button" class="btn btn-primary btn-lg" data-dev-action="generate-codes">${icon("wand-2")} Make code</button><button type="button" class="btn" data-dev-action="copy-last-codes" id="copyLastCodesBtn" disabled>${icon("copy")} Copy last code</button></div>
            <p class="field-help mt-2" id="codeTierHint">B codes never expire and stay active until you blacklist the person.</p>
            <div class="code-output" id="devCodeOutput"></div>
            <details class="code-advanced">
              <summary>More options</summary>
              <div class="field-row" style="grid-template-columns:1fr 1fr;display:grid;gap:8px;margin-top:8px">
                <div><label class="field-label" for="codeCount">How many codes</label><input class="field" id="codeCount" type="number" min="1" max="10" value="1"></div>
                <div><label class="field-label" for="codeHours">Preview code lasts</label><select class="select" id="codeHours"><option value="0">Never</option><option value="1">1 hour</option><option value="24" selected>24 hours</option><option value="168">7 days</option><option value="720">30 days</option></select></div>
              </div>
              <label class="switch mt-2"><input type="checkbox" id="codeSingleUse"><span class="switch-track"></span><span>Single-use (only works once)</span></label>
              <p class="field-help mt-2">New codes are stored in <span class="inline-code">PORTAL_KV</span> so any request in any region accepts them; old PH1 signed codes still work. Single-use codes can be redeemed once.</p>
            </details>
          </section>
          <section class="card" aria-label="Recent generated codes">
            <div class="card-title">${icon("clipboard")} Codes made on this device <span class="spacer"></span><button type="button" class="btn btn-xs" data-dev-action="clear-recent-codes">Clear</button></div>
            <div id="devRecentCodes"><p class="small muted">No codes generated on this device yet.</p></div>
          </section>
          <section class="card" aria-label="Diagnostics">
            <div class="card-title">${icon("cpu")} System &amp; Proxy Diagnostics</div>
            <div id="devDiagnostics"><p class="small muted">Loading diagnostics…</p></div>
            <div class="panic-key-row mt-3">
              <label class="field-label" for="devPanicKeyInput">Panic key</label>
              <div class="input-group">
                <input class="field" id="devPanicKeyInput" type="text" maxlength="40" placeholder="Ctrl+Shift+X" autocomplete="off" value="${attr(state.settings.panicKey || "Ctrl+Shift+X")}">
                <button type="button" class="btn btn-sm" data-dev-action="save-panic-key">${icon("check")} Save key</button>
                <button type="button" class="btn btn-sm" data-dev-action="test-panic-page">${icon("eye")} Preview page</button>
              </div>
              <p class="field-help">Press this key on any Nexus page to show the plain Classroom page immediately. Escape or clicking a fake link restores the page. Alt+X also works on Chromebooks. Stored in this browser as <span class="inline-code">nexusPanicKey</span>.</p>
            </div>
          </section>
        </aside>
      </div>`;
  }

  function startDevToolsPolling() {
    stopDevToolsPolling();
    if (!isAdminUser()) return;
    state.devtoolsTimer = setInterval(() => {
      if (currentRoute() === "devtools" && isAdminUser() && !document.hidden && !state.devtools.loading) {
        loadAdminOverview({ silent: true });
      }
    }, 60000);
  }

  function lobbyReportRowsHtml() {
    const reports = state.devtools.lobbyReports || [];
    if (state.devtools.lobbyReportsLoading && !reports.length) return `<p class="small muted">Loading lobby reports…</p>`;
    if (state.devtools.lobbyReportsError) return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Lobby reports could not be loaded.</strong> ${esc(state.devtools.lobbyReportsError)} <button type="button" class="text-btn" data-dev-action="lobby-reload">Retry</button></div></div>`;
    if (!reports.length) return `<p class="small muted">No lobby reports. Reported messages will appear here.</p>`;
    return `<div class="lobby-report-list">${reports.slice().reverse().map(r => `<div class="lobby-report-row">
      <div class="lobby-report-main">
        <div><strong>${esc(lobbyRoomName(r.room))}</strong> • ${esc(r.author || "Member")} <span class="muted small">• reported by ${esc(r.by || "Member")}${r.at ? ` • ${esc(formatDateTime(r.at))}` : ""}</span></div>
        <div class="lobby-report-preview">${esc(r.preview || "")}</div>
        <div class="small muted">Reason: ${esc(r.reason || "Reported by a member")}</div>
      </div>
      <div class="cluster">
        <button type="button" class="btn btn-xs btn-danger" data-dev-action="lobby-delete" data-room="${attr(r.room || "")}" data-msg-id="${attr(r.messageId || "")}">${icon("trash-2")} Delete</button>
        <button type="button" class="btn btn-xs" data-dev-action="lobby-dismiss" data-report-id="${attr(r.id || "")}">${icon("x")} Dismiss</button>
      </div>
    </div>`).join("")}</div>`;
  }
  function renderLobbyReports() {
    const host = document.getElementById("devLobbyReports");
    if (host) host.innerHTML = lobbyReportRowsHtml();
    const badge = document.getElementById("devLobbyReportCount");
    if (badge) badge.textContent = `${(state.devtools.lobbyReports || []).length} open`;
  }
  async function loadLobbyReports(options = {}) {
    if (!isAdminUser() || state.devtools.lobbyReportsLoading) return;
    state.devtools.lobbyReportsLoading = true;
    state.devtools.lobbyReportsError = "";
    renderLobbyReports();
    const res = await apiFetch("/api/lobby/reports", { timeoutMs: 12000, quiet: true });
    state.devtools.lobbyReportsLoading = false;
    if (res.ok && res.data && Array.isArray(res.data.reports)) {
      state.devtools.lobbyReports = res.data.reports;
      state.devtools.lobbyReportsLoaded = true;
      state.devtools.lobbyReportsError = "";
    } else {
      state.devtools.lobbyReportsError = (res.data && res.data.error) || (res.networkError ? "Check your connection and try again." : "Could not load lobby reports.");
    }
    renderLobbyReports();
    if (!options.silent && state.devtools.lobbyReportsError) toast(state.devtools.lobbyReportsError, "warn", 3200);
  }
  async function lobbyAdminDismiss(reportId) {
    if (!isAdminUser() || !reportId) return;
    const res = await apiFetch("/api/lobby/reports/clear", { method: "POST", body: { id: reportId }, timeoutMs: 12000, quiet: true });
    if (res.ok && res.data && Array.isArray(res.data.reports)) {
      state.devtools.lobbyReports = res.data.reports;
      renderLobbyReports();
      toast("Report dismissed", "info", 1800);
    } else {
      toast((res.data && res.data.error) || "Could not dismiss the report.", "warn", 3200);
    }
  }
  async function lobbyAdminClearReports() {
    if (!isAdminUser()) return;
    const res = await apiFetch("/api/lobby/reports/clear", { method: "POST", body: { all: true }, timeoutMs: 12000, quiet: true });
    if (res.ok && res.data && Array.isArray(res.data.reports)) {
      state.devtools.lobbyReports = res.data.reports;
      renderLobbyReports();
      toast("Lobby reports cleared", "info", 1800);
    } else {
      toast((res.data && res.data.error) || "Could not clear the reports.", "warn", 3200);
    }
  }
  async function lobbyAdminDeleteMessage(room, messageId) {
    if (!isAdminUser() || !room || !messageId) return;
    const res = await apiFetch("/api/lobby/messages", { method: "DELETE", body: { room, id: messageId }, timeoutMs: 12000, quiet: true });
    if (res.ok && res.data && res.data.ok) {
      state.devtools.lobbyReports = Array.isArray(res.data.reports)
        ? res.data.reports
        : (state.devtools.lobbyReports || []).filter(r => !(r.room === room && r.messageId === messageId));
      renderLobbyReports();
      toast("Message deleted from the lobby", "success", 2200);
      if (room === state.lobby.room && state.lobby.messages.some(m => m.id === messageId)) {
        state.lobby.messages = state.lobby.messages.filter(m => m.id !== messageId);
        if (currentRoute() === "messages" && state.lobby.tab === "lobby") updateLobbyMessageList(false);
      }
    } else {
      toast((res.data && res.data.error) || "Could not delete the message.", "warn", 3200);
    }
  }

  async function loadAdminOverview(options = {}) {
    if (!isAdminUser() || state.devtools.loading) return;
    state.devtools.loading = true;
    if (currentRoute() === "devtools") refreshDevToolsDynamic();
    const res = await apiFetch("/api/admin/overview", { timeoutMs: 20000, quiet: Boolean(options.silent) });
    state.devtools.loading = false;
    if (res.ok && res.data && res.data.ok) {
      state.devtools.data = res.data;
      state.devtools.lastLoadedAt = Date.now();
      if (currentRoute() === "devtools") refreshDevToolsDynamic();
    } else {
      const message = res.data && res.data.error ? res.data.error : "Could not load the admin overview.";
      if (!options.silent) toast(message, "error", 3600);
      logClient("warn", `Admin overview: ${message}`);
      if (currentRoute() === "devtools") {
        const host = $("#devStats");
        if (host && !state.devtools.data) host.innerHTML = `<div class="stat-card"><div class="stat-label">Admin overview unavailable</div><div class="stat-value is-small">Error</div><div class="stat-sub">${esc(message)}</div></div>`;
      }
    }
  }

  function statusBadgeHtml(status) {
    const cls = status === "online" ? "" : (status === "idle" ? "is-idle" : "is-down");
    return `<span class="badge ${status === "online" ? "badge-green" : (status === "idle" ? "badge-yellow" : "")}"><span class="status-dot ${cls}" style="animation:none"></span>${esc(status === "online" ? "Online" : (status === "idle" ? "Idle" : "Offline"))}</span>`;
  }

  function userFlagsHtml(user) {
    const flags = [];
    if (user.isAdmin) flags.push(`<span class="badge badge-yellow">Owner</span>`);
    if (user.guest) flags.push(`<span class="badge badge-blue">Guest Mode</span>`);
    if (user.blacklisted) flags.push(`<span class="badge badge-red">Blacklisted</span>`);
    if (user.whitelisted) flags.push(`<span class="badge badge-green">Whitelisted</span>`);
    if (user.override) flags.push(`<span class="badge badge-blue">Override ${esc(user.override)}</span>`);
    return flags.join(" ");
  }

  function refreshDevToolsDynamic() {
    const data = state.devtools.data;
    const statsHost = $("#devStats");
    if (statsHost) {
      if (!data) {
        statsHost.innerHTML = `<div class="stat-card"><div class="stat-label">${state.devtools.loading ? "Loading admin overview…" : "No overview loaded"}</div><div class="stat-value is-small">${state.devtools.loading ? "…" : "—"}</div><div class="stat-sub">Online users, activity, codes, and diagnostics appear here.</div></div>`;
      } else {
        const online = data.users.filter(u => u.status === "online").length;
        const idle = data.users.filter(u => u.status === "idle").length;
        const known = data.users.length;
        const p50 = data.metrics?.p50Ms ?? 0;
        statsHost.innerHTML = `
          <div class="stat-card"><div class="stat-label">Online now</div><div class="stat-value">${online}</div><div class="stat-sub">${idle} idle • ${known} known email${known === 1 ? "" : "s"}</div></div>
          <div class="stat-card"><div class="stat-label">AI calls today</div><div class="stat-value">${data.activity.filter(a => a.type === "ai" && localDay(a.at) === localDay()).length}</div><div class="stat-sub">Recent events in this Worker isolate</div></div>
          <div class="stat-card"><div class="stat-label">Worker latency p50</div><div class="stat-value">${Math.round(Number(p50) || 0)} ms</div><div class="stat-sub">p95 ${Math.round(Number(data.metrics?.p95Ms) || 0)} ms • ${Number(data.metrics?.totalRequests) || 0} requests</div></div>
          <div class="stat-card"><div class="stat-label">Storage mode</div><div class="stat-value is-small">${data.worker?.kv ? "PORTAL_KV" : "In-memory"}</div><div class="stat-sub">${data.worker?.kv ? "Global blacklist, broadcast, presence" : "Bind PORTAL_KV for global persistence"}</div></div>`;
      }
    }

    const usersHost = $("#devUsers");
    const usersCount = $("#devUsersCount");
    if (usersHost) {
      if (!data) {
        usersHost.innerHTML = `<p class="small muted">${state.devtools.loading ? "Loading users…" : "No overview loaded."}</p>`;
      } else if (!data.users.length) {
        usersHost.innerHTML = `<div class="empty-state" style="padding:22px 10px">${icon("users")}<h3>No users seen yet</h3><p>Users appear after sign-in or after an admin adds them to a list.</p></div>`;
      } else {
        usersHost.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Email</th><th>Tier</th><th>Status</th><th>Section</th><th>Last seen</th><th>Flags</th></tr></thead><tbody>${data.users.map(user => `
          <tr>
            <td><div class="user-cell"><span class="avatar">${esc(String(user.email || "?").slice(0, 1).toUpperCase())}</span><button type="button" class="email-btn" data-dev-action="open-user" data-email="${attr(user.email)}" title="Open user actions">${esc(user.email)}</button></div></td>
            <td>${user.tier && ["admin", "B", "C", "F", "guest"].includes(user.tier) ? tierBadge(user.tier, user.tierLabel) : `<span class="badge">${esc(user.tierLabel || user.tier || "—")}</span>`}</td>
            <td>${statusBadgeHtml(user.status)}</td>
            <td>${esc(user.section || "—")}</td>
            <td>${user.lastSeen ? `<span title="${attr(formatDateTime(user.lastSeen))}">${esc(formatRelative(user.lastSeen))}</span>` : "—"}</td>
            <td>${userFlagsHtml(user) || `<span class="muted small">—</span>`}</td>
          </tr>`).join("")}</tbody></table></div>`;
      }
      if (usersCount) usersCount.textContent = data ? `${data.users.length} known` : "—";
    }

    const activityHost = $("#devActivity");
    if (activityHost) {
      if (!data) activityHost.innerHTML = `<p class="small muted">Loading activity…</p>`;
      else if (!data.activity.length) activityHost.innerHTML = `<div class="empty-state" style="padding:20px 8px">${icon("activity")}<h3>No activity yet</h3><p>Sign-ins, sections opened, AI requests, admin actions, and broadcasts will show here.</p></div>`;
      else activityHost.innerHTML = data.activity.map(ev => {
        const iconName = ev.type === "ai" ? "sparkles" : (ev.type === "login" ? "log-out" : (ev.type === "broadcast" ? "megaphone" : (ev.type === "admin" ? "shield" : (ev.type === "codes" ? "key" : (ev.type === "presence" || ev.type === "section" ? "activity" : "clock")))));
        return `<div class="activity-item"><span class="activity-icon">${icon(iconName, "icon icon-sm")}</span><div class="activity-text">${esc(ev.text)}${ev.email && !String(ev.text).includes(ev.email) ? ` <span class="muted">(${esc(ev.email)})</span>` : ""}</div><time datetime="${new Date(ev.at || Date.now()).toISOString()}" title="${attr(formatDateTime(ev.at))}">${esc(formatRelative(ev.at))}</time></div>`;
      }).join("");
    }

    const broadcastHost = $("#devBroadcastPreview");
    if (broadcastHost) {
      if (!data) broadcastHost.innerHTML = `<p class="small muted">Loading broadcast state…</p>`;
      else if (!data.broadcast) broadcastHost.innerHTML = `<p class="small muted">No broadcast is live. Connected users receive the next one on their heartbeat.</p>`;
      else {
        const toneClass = data.broadcast.tone === "warning" ? "is-warn" : (data.broadcast.tone === "success" ? "is-success" : "is-info");
        broadcastHost.innerHTML = `<div class="notice ${toneClass}">${icon("megaphone")}<div><strong>Live now:</strong> ${esc(data.broadcast.message)}<div class="small mt-2">${esc(formatDateTime(data.broadcast.createdAt))} • expires ${esc(formatDateTime(data.broadcast.expiresAt))}</div><div class="cluster mt-2"><button type="button" class="btn btn-xs btn-danger" data-dev-action="clear-broadcast">${icon("x")} Clear broadcast</button></div></div></div>`;
      }
    }

    const devKv = data?.worker?.kv;
    const diagHost = $("#devDiagnostics");
    if (diagHost) {
      if (!data) diagHost.innerHTML = `<p class="small muted">Loading diagnostics…</p>`;
      else {
        const h = data.health;
        const healthy = h && Array.isArray(h.results) ? h.results.filter(r => r.ok).length : 0;
        const totalH = h && Array.isArray(h.results) ? h.results.length : 0;
        const routes = Array.isArray(data.metrics?.routes) ? data.metrics.routes.slice(0, 5) : [];
        diagHost.innerHTML = `
          <div class="diag-grid">
            <div class="diag-box"><span>Online / idle</span><strong>${data.users.filter(u => u.status === "online").length} / ${data.users.filter(u => u.status === "idle").length}</strong></div>
            <div class="diag-box"><span>Worker avg / p95</span><strong>${Math.round(Number(data.metrics?.avgMs) || 0)} / ${Math.round(Number(data.metrics?.p95Ms) || 0)} ms</strong></div>
            <div class="diag-box"><span>Health sources</span><strong>${healthy} / ${totalH} up</strong></div>
            <div class="diag-box"><span>KV persistence</span><strong>${devKv ? "Bound" : "Optional"}</strong></div>
          </div>
          <label class="switch mt-3"><input type="checkbox" id="devWhitelistMode" ${data.whitelistMode ? "checked" : ""}><span class="switch-track"></span><span>Whitelist-only login mode — only whitelisted emails and owners can enter</span></label>
          ${!devKv ? `<div class="notice is-warn mt-3">${icon("alert-triangle")}<div><strong>PORTAL_KV is not bound.</strong> Blacklists, whitelists, broadcasts, presence, and usage counters fall back to this Worker isolate's memory. Bind the free <span class="inline-code">PORTAL_KV</span> namespace in Cloudflare to make them global and persistent. Setup steps are in the README.</div></div>` : ""}
          ${data.worker?.setupMode ? `<div class="notice is-warn mt-3">${icon("key")}<div><strong>Default admin credentials are active.</strong> Change <span class="inline-code">ADMIN_EMAILS</span> and <span class="inline-code">ADMIN_DEV_CODE</span> in <span class="inline-code">wrangler.toml</span> before sharing the site.</div></div>` : ""}
          <div class="small muted mt-3">Worker v${esc(data.worker?.version || "?")} • region ${esc(data.worker?.colo || "—")} • AI binding ${data.worker?.aiBinding ? "on" : "optional"} • last health check ${h?.checkedAt ? esc(formatDateTime(h.checkedAt)) : "not run"} • uptime ${Math.round(Number(data.metrics?.uptimeSeconds) || 0)}s</div>
          ${routes.length ? `<div class="mt-3"><div class="field-label">Top Worker routes</div>${routes.map(r => `<div class="row-between small" style="padding:4px 0;border-bottom:1px solid var(--border)"><span class="mono">${esc(r.route)}</span><span class="muted">${r.count} req • avg ${r.avgMs} ms • p95 ${r.p95Ms} ms</span></div>`).join("")}</div>` : ""}
          <div class="mt-3"><div class="field-label">Stored lists</div><div class="emails-list">${(data.lists.blacklist || []).map(e => `<span class="email-chip">${icon("ban", "icon icon-sm")}${esc(e)}</span>`).join("")}${(data.lists.whitelist || []).map(e => `<span class="email-chip">${icon("check", "icon icon-sm")}${esc(e)}</span>`).join("")}${(data.lists.guests || []).map(e => `<span class="email-chip">${icon("sparkles", "icon icon-sm")}${esc(e)}</span>`).join("")}${(data.lists.overrides || []).map(o => `<span class="email-chip">${esc(o.email)} → ${esc(o.tier)}</span>`).join("")}${!(data.lists.blacklist?.length || data.lists.whitelist?.length || data.lists.guests?.length || data.lists.overrides?.length) ? `<span class="small muted">No blacklist, whitelist, Guest Mode emails, or tier overrides yet.</span>` : ""}</div></div>`;
      }
    }
    const copyLast = $("#copyLastCodesBtn");
    if (copyLast) copyLast.disabled = !state.devtools.lastCodes.length;
    syncCodeTierFields();
    renderCodeOutputUI();
    renderRecentGeneratedCodesUI();
    renderAiDcCard();
    renderLobbyReports();
    if (currentRoute() === "devtools" && isAdminUser() && state.devtools.data) {
      if (!aiReadySafe() && (state.aiDc.status === "idle" || state.aiDc.status === "unconfigured")) aiDcConnect();
      aiDcSyncKnownEmails(state.devtools.data.users.map(u => u.email));
    }
    refreshInspectorPanels();
  }

  function syncCodeTierFields() {
    const tierEl = $("#codeTier"), hoursEl = $("#codeHours"), hint = $("#codeTierHint");
    if (!tierEl) return;
    const tier = ["B", "C", "F"].includes(state.devtools.codeTier) ? state.devtools.codeTier : "B";
    state.devtools.codeTier = tier;
    tierEl.value = tier;
    $$("[data-code-tier]").forEach(btn => {
      const on = btn.dataset.codeTier === tier;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-checked", String(on));
    });
    if (hoursEl) hoursEl.disabled = tier !== "F";
    if (hint) {
      hint.textContent = tier === "B"
        ? "B codes never expire. The person stays signed in until you blacklist or stop them."
        : (tier === "C"
          ? "C codes are only for today. The code and the person's session both end tonight at midnight."
          : "F preview codes use the “Preview code lasts” setting under More options. All tiers are unlimited.");
    }
  }

  function renderCodeOutputUI() {
    const host = $("#devCodeOutput");
    if (!host) return;
    const codes = state.devtools.lastCodes || [];
    if (!codes.length) { host.innerHTML = ""; return; }
    host.innerHTML = codes.map((item, index) => `<div class="code-ready">
        <div class="code-ready-label">${icon("check-circle")} ${codes.length > 1 ? `Code ${index + 1} of ${codes.length} — ready to send` : "Code ready — send this to the person"}</div>
        <button type="button" class="code-ready-value" data-copy="${attr(item.code)}" data-copy-label="Code copied" title="Tap to copy">${esc(item.code)}</button>
        <div class="code-ready-meta">${esc(codeMetaText(item))}</div>
        <button type="button" class="btn btn-sm" data-copy="${attr(item.code)}" data-copy-label="Code copied">${icon("copy")} Copy code</button>
      </div>`).join("");
  }

  function renderRecentGeneratedCodesUI() {
    const host = $("#devRecentCodes");
    if (!host) return;
    const list = Array.isArray(state.generatedCodes) ? state.generatedCodes : [];
    if (!list.length) { host.innerHTML = `<p class="small muted">No codes generated on this device yet.</p>`; return; }
    host.innerHTML = `<div class="code-output">${list.slice(0, 12).map(item => `<div class="code-output-row"><span class="code-pill">${esc(item.code)}</span><span class="meta">${esc(codeMetaText(item))}</span><button type="button" class="btn btn-xs" data-copy="${attr(item.code)}">${icon("copy")}</button></div>`).join("")}</div>${list.length > 12 ? `<p class="field-help">Showing the 12 newest of ${list.length} saved codes on this device.</p>` : ""}`;
  }

  function refreshInspectorPanels() {
    const host = $("#devInspectors");
    $$('[data-dev-action="toggle-inspector"]').forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.inspector === state.devtools.inspector);
    });
    if (!host) return;
    if (state.devtools.inspector === "none") { host.innerHTML = `<p class="small muted">Choose Network or Console above to inspect this browser's recent calls and app logs.</p>`; return; }
    const isNetwork = state.devtools.inspector === "network";
    const lines = isNetwork ? state.apiLog : state.clientLog;
    const title = isNetwork ? "Network inspector" : "Client console";
    if (!lines.length) { host.innerHTML = `<div class="inspector-panel"><div class="inspector-panel-head"><span>${title}</span><span>0 entries</span></div><div class="inspector-log">No entries captured yet.</div></div>`; return; }
    const body = lines.map(entry => {
      if (isNetwork) {
        const cls = entry.ok ? "log-ok" : "log-err";
        return `<span class="${cls}">${esc(new Date(entry.at).toLocaleTimeString())} ${esc(entry.method)} ${esc(entry.path)} → ${esc(entry.status || "ERR")} (${esc(entry.ms)} ms)</span>`;
      }
      const cls = entry.level === "error" ? "log-err" : (entry.level === "warn" ? "log-warn" : (entry.level === "ok" ? "log-ok" : ""));
      return `<span class="${cls}">${esc(new Date(entry.at).toLocaleTimeString())} [${esc(entry.level)}] ${esc(entry.message)}</span>`;
    }).join("\n");
    host.innerHTML = `<div class="inspector-panel"><div class="inspector-panel-head"><span>${title} • newest first</span><span>${lines.length} entries</span></div><div class="inspector-log">${body}</div></div>`;
  }

  function openUserActionModal(email) {
    const clean = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { toast("Enter a valid email address.", "warn"); return; }
    const data = state.devtools.data;
    let user = data?.users?.find(u => u.email === clean);
    if (!user) {
      const override = data?.lists?.overrides?.find(o => o.email === clean);
      user = {
        email: clean, tier: override ? override.tier : "—", tierLabel: override ? (tierDefinition(override.tier).label || override.tier) : "—",
        status: "offline", section: "—", lastSeen: 0, blacklisted: Boolean(data?.lists?.blacklist?.includes(clean)),
        whitelisted: Boolean(data?.lists?.whitelist?.includes(clean)), guest: Boolean(data?.lists?.guests?.includes(clean)),
        override: override?.tier || null,
        isAdmin: Boolean(Array.isArray(data?.ownerEmails) && data.ownerEmails.includes(clean))
      };
    }
    state.userAction = clean;
    openModal(modalShell({
      title: clean, subtitle: "One-click user actions apply immediately. Existing sessions pick up changes on their next heartbeat.", iconName: "user", size: "",
      body: `
        <div class="cluster" style="margin-bottom:12px">${statusBadgeHtml(user.status)}${user.tier && ["admin", "B", "C", "F", "guest"].includes(user.tier) ? tierBadge(user.tier, user.tierLabel) : `<span class="badge">${esc(user.tierLabel || user.tier || "No tier")}</span>`}${userFlagsHtml(user)}</div>
        <div class="diag-grid" style="margin-bottom:12px"><div class="diag-box"><span>Section</span><strong style="font-size:13px">${esc(user.section || "—")}</strong></div><div class="diag-box"><span>Last seen</span><strong style="font-size:13px">${user.lastSeen ? esc(formatRelative(user.lastSeen)) : "—"}</strong></div></div>
        <div class="field-label">Whitelist / blacklist</div>
        <div class="user-action-list">
          ${user.blacklisted
            ? `<button type="button" data-dev-action="unblacklist" data-email="${attr(clean)}">${icon("unlock")} Remove from blacklist</button>`
            : `<button type="button" class="is-danger" data-dev-action="blacklist" data-email="${attr(clean)}">${icon("ban")} Blacklist — instant ban and kick</button>`}
          ${user.whitelisted
            ? `<button type="button" data-dev-action="unwhitelist" data-email="${attr(clean)}">${icon("user-minus")} Remove from whitelist</button>`
            : `<button type="button" data-dev-action="whitelist" data-email="${attr(clean)}">${icon("user-check")} Whitelist this email</button>`}
        </div>
        <div class="field-label mt-3">Guest Mode (no-code sign-in)</div>
        ${user.isAdmin
          ? `<p class="field-help">Dev emails skip the code and always sign in as Admin. Use Dev Tools → Guest Mode to preview their Guest view.</p>`
          : `<div class="user-action-list">
          ${user.guest
            ? `<button type="button" data-dev-action="remove-guest" data-email="${attr(clean)}">${icon("user-minus")} Remove Guest Mode access</button>`
            : `<button type="button" data-dev-action="add-guest" data-email="${attr(clean)}">${icon("sparkles")} Add to Guest Mode — sign in with no code</button>`}
        </div>
        <p class="field-help mt-2">Guest Mode gets everything except Dev Tools: unlimited AI, proxy pages, and launches with no time limit. Removing it ends their Guest session on the next heartbeat.</p>`}
        <div class="field-label mt-3">Tier override</div>
        <div class="tier-select-row">
          <button type="button" class="btn btn-sm" data-dev-action="set-tier" data-email="${attr(clean)}" data-tier="B">${icon("crown")} Set B-Tier</button>
          <button type="button" class="btn btn-sm" data-dev-action="set-tier" data-email="${attr(clean)}" data-tier="C">${icon("book-open")} Set C-Tier</button>
          <button type="button" class="btn btn-sm" data-dev-action="set-tier" data-email="${attr(clean)}" data-tier="F">${icon("eye")} Set F-Tier</button>
          <button type="button" class="btn btn-sm btn-soft" data-dev-action="clear-tier" data-email="${attr(clean)}" ${user.override ? "" : "disabled"}>${icon("rotate-ccw")} Clear override</button>
        </div>
        <p class="field-help mt-2">Overrides win over the tier in the access code used at sign-in. Owner emails always stay Admin.</p>`,
      footer: `<button type="button" class="btn" data-copy="${attr(clean)}">${icon("copy")} Copy email</button><button type="button" class="btn" data-call-action="message" data-email="${attr(clean)}">${icon("message-circle")} Message ${esc(clean)}</button><button type="button" class="btn btn-primary" data-call-action="call" data-email="${attr(clean)}">${icon("mic")} Call ${esc(clean)}</button><span class="spacer"></span><button type="button" class="btn" data-modal-close>Done</button>`
    }), { type: "userAction" });
  }

  async function performAdminAction(payload, options = {}) {
    if (state.devtools.busy) return;
    state.devtools.busy = true;
    const res = await apiFetch("/api/admin/action", { method: "POST", body: payload, timeoutMs: 18000 });
    state.devtools.busy = false;
    if (res.ok && res.data && res.data.ok) {
      if (!options.quietSuccess) toast(options.successMessage || "Admin action applied", "success", 2200);
      if (options.closeModal) closeModal();
      await loadAdminOverview({ silent: true });
      return true;
    }
    toast(res.data && res.data.error ? res.data.error : "The admin action failed.", "error", 3800);
    return false;
  }

  async function generateAdminCodes() {
    if (state.devtools.busy) return;
    const tierEl = $("#codeTier"), hoursEl = $("#codeHours"), countEl = $("#codeCount"), singleEl = $("#codeSingleUse");
    const tier = ["B", "C", "F"].includes(state.devtools.codeTier) ? state.devtools.codeTier : (tierEl ? tierEl.value : "B");
    const expiresInHours = Number(hoursEl ? hoursEl.value : 24);
    const count = Math.max(1, Math.min(10, Math.floor(Number(countEl ? countEl.value : 1) || 1)));
    const singleUse = Boolean(singleEl && singleEl.checked);
    let timeZone = "";
    try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
    state.devtools.busy = true;
    const res = await apiFetch("/api/admin/codes", { method: "POST", body: { tier, expiresInHours, singleUse, count, timeZone }, timeoutMs: 18000 });
    state.devtools.busy = false;
    if (res.ok && res.data && res.data.ok) {
      const codes = Array.isArray(res.data.codes) ? res.data.codes : [];
      state.devtools.lastCodes = codes;
      const recent = codes.map(item => ({ ...item, createdAt: Date.now() }));
      state.generatedCodes = [...recent, ...state.generatedCodes].slice(0, 30);
      saveGeneratedCodes();
      renderCodeOutputUI();
      renderRecentGeneratedCodesUI();
      const copyLast = $("#copyLastCodesBtn");
      if (copyLast) copyLast.disabled = !codes.length;
      const text = codes.map(item => item.code).join("\n");
      let copied = false;
      try { if (navigator.clipboard && navigator.clipboard.writeText && text) { await navigator.clipboard.writeText(text); copied = true; } } catch {}
      toast(`${copied ? "Code copied to clipboard — " : ""}${codes.length} ${tierDefinition(tier).label} code${codes.length === 1 ? "" : "s"} ready`, "success", 2600);
      logClient("ok", `Generated ${codes.length} access code${codes.length === 1 ? "" : "s"}`);
      loadAdminOverview({ silent: true });
    } else {
      toast(res.data && res.data.error ? res.data.error : "Could not generate access codes.", "error", 3600);
    }
  }

  async function sendAdminBroadcast() {
    const msgEl = $("#broadcastMessage"), toneEl = $("#broadcastTone"), hoursEl = $("#broadcastHours");
    const message = msgEl ? msgEl.value.trim() : "";
    if (message.length < 2) { toast("Write a broadcast message first.", "warn"); return; }
    const ok = await performAdminAction({ action: "broadcast", message, tone: toneEl ? toneEl.value : "info", expiresInHours: Number(hoursEl ? hoursEl.value : 24) }, { successMessage: "Broadcast sent", closeModal: false });
    if (ok && msgEl) msgEl.value = "";
  }

  async function forceAdminRefresh() {
    if (state.devtools.busy) return;
    state.devtools.busy = true;
    toast("Running daily health refresh…", "info", 2200);
    const res = await apiFetch("/api/admin/refresh", { method: "POST", timeoutMs: 40000 });
    state.devtools.busy = false;
    if (res.ok && res.data && res.data.ok) {
      mergeHealthResults(res.data.health?.results || []);
      state.health.lastCheckedAt = Date.now();
      state.health.date = localDay();
      saveHealth();
      toast(`Force refresh complete — ${res.data.health?.results?.filter(r => r.ok).length || 0} sources online`, "success", 3000);
      logClient("ok", "Admin forced daily refresh");
      await loadAdminOverview({ silent: true });
      if (["home", "proxies", "whats-new"].includes(currentRoute())) renderRoute({ preserveScroll: true });
    } else {
      toast(res.data && res.data.error ? res.data.error : "Force refresh failed.", "error", 3600);
    }
  }


  /* ---------- Opening actions, favorites, recents, and PS5 Port ---------- */

  const PS5_PORT_FALLBACK_URL = "https://psclaud.com/";

  function ps5PortTarget() {
    const item = (state.catalog?.games?.items || []).find(g => g.id === "ps5-port" || g.route === "ps5");
    const target = item && (item.targetUrl || item.url) ? String(item.targetUrl || item.url) : PS5_PORT_FALLBACK_URL;
    return /^https?:\/\//i.test(target) ? target : PS5_PORT_FALLBACK_URL;
  }

  function ps5PortViewHtml() {
    const proxied = getProxyUrl(ps5PortTarget());
    return `
      ${pageHeadHtml("PS5 Port", "Arcade game • browser play", `<button type="button" class="btn" data-action="ps5-reload">${icon("refresh-cw")} Reload game</button><button type="button" class="btn btn-primary" data-action="ps5-blank">${icon("external-link")} Open in about:blank</button>`, "gamepad")}
      <div class="viewer-shell">
        <div class="viewer-toolbar">
          <span class="badge badge-green">${icon("gamepad")} PS5 Port</span>
          <span class="badge">${proxied.node ? `Via ${esc(proxied.node.name)}` : "Browser"}</span>
          <span class="spacer"></span>
          <button type="button" class="btn btn-sm" data-action="stop-sounds">${icon("volume-x")} Stop All Sounds</button>
          <button type="button" class="btn btn-sm" data-action="ps5-fullscreen">${icon("maximize")} Full screen</button>
        </div>
        <div class="viewer-frame-wrap" id="ps5FrameWrap">
          <iframe class="viewer-frame" id="ps5Frame" src="${attr(proxied.url)}" title="PS5 Port game" style="height:clamp(420px, calc(100vh - 250px), 900px);aspect-ratio:auto" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-read; clipboard-write; encrypted-media; gamepad; gyroscope; accelerometer; pointer-lock; picture-in-picture; web-share" allowfullscreen></iframe>
        </div>
        <div class="viewer-meta"><p>PS5 Port runs inside the browser. If the game needs a fresh frame, press Reload game or open it in a cloaked about:blank tab.</p><span class="badge">Game</span></div>
      </div>`;
  }

  function reloadPs5Port() {
    if (currentRoute() !== "ps5") return;
    const frame = $("#ps5Frame");
    if (!frame) return;
    const proxied = getProxyUrl(ps5PortTarget());
    frame.src = "about:blank";
    setTimeout(() => { const f = $("#ps5Frame"); if (f) f.src = proxied.url; }, 35);
    toast("Reloading PS5 Port…", "info", 1600);
  }

  function openPs5PortInAboutBlank() {
    openPortalInAboutBlank({ route: "ps5", redirectOriginal: false });
  }

  function triggerAction(actionId, options = {}) {
    const action = state.actionsById.get(actionId);
    if (!action) { toast("That item is no longer available in the catalog.", "warn"); return false; }
    if (action.kind === "sound") {
      playSound(action.soundId);
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    if (action.kind === "music") {
      const song = findMusicSong(action.songKey || "") || normalizeMusicSong(action.song);
      if (!song) { toast("That song is no longer available.", "warn"); return false; }
      playSongNow(song);
      toast(`Playing ${song.title} — ${song.artist || musicSourceLabel(song.source)}`, "info", 2400);
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    if (action.kind === "ai") {
      if (!canUseAI()) {
        if (!state.ai.drawerOpen && currentRoute() !== "ai") openAIDrawer({ focus: false });
        else if (currentRoute() !== "ai") navigate("ai");
        toast("Multi-AI is locked on F-Tier Preview.", "info", 2400);
      } else if (currentRoute() === "ai") {
        setAIModel(action.aiModel);
      } else {
        state.ai.model = action.aiModel;
        openAIDrawer({ focus: true });
      }
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    if (action.kind === "movie") {
      state.movies.pending = action.movieId || (String(action.id || "").startsWith("movie:") ? String(action.id).slice(6) : "");
      navigate("movies");
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    if (action.kind === "route") {
      if (action.route === "ps5") {
        if (!consumeLaunch("proxy")) return false;
      }
      navigate(action.route || "home", options.params || {});
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    if (action.kind === "url") {
      if (!action.url) { toast("This item has no destination URL.", "warn"); return false; }
      if (/^(game|trending-game):/.test(String(action.id || ""))) {
        openCloudGameOverlay({ id: action.id, name: action.title, url: normalizeUrl(action.url), proxy: false });
        if (options.recordRecent !== false) addRecentAction(action);
        return true;
      }
      if (state.settings.cloakAlways) {
        if (!consumeLaunch("proxy")) return false;
        openCloak(normalizeUrl(action.url));
        if (options.recordRecent !== false) addRecentAction(action);
        return true;
      }
      if (action.open === "direct") {
        if (!consumeLaunch("proxy")) return false;
        state.browser.pendingUrl = normalizeUrl(action.url);
        state.browser.pendingDirect = true;
        navigate("proxies");
      } else if (action.open === "proxy") {
        if (!consumeLaunch("proxy")) return false;
        state.browser.pendingUrl = normalizeUrl(action.url);
        state.browser.pendingDirect = false;
        navigate("proxies");
      } else {
        if (!openInNexusBrowser(action.url)) return false;
      }
      if (options.recordRecent !== false) addRecentAction(action);
      return true;
    }
    return false;
  }

  function executeRecent(index) {
    const recent = state.recents[Number(index)];
    if (!recent) return;
    if (recent.actionId && state.actionsById.has(recent.actionId)) {
      triggerAction(recent.actionId);
      return;
    }
    if (recent.kind === "browser" && recent.url) {
      openBrowserWithUrl(recent.url, {});
      return;
    }
    if (recent.kind === "youtube" && recent.videoId) {
      openYouTubeVideo(recent.videoId, { title: recent.title, author: recent.subtitle, consume: true });
      return;
    }
    if (recent.kind === "tiktok" && recent.url) {
      state.tiktok.paramKey = "";
      navigate("tiktok", { url: recent.url });
      return;
    }
    toast("That recent item is no longer available.", "warn");
  }

  function clearRecents() {
    state.recents = [];
    saveRecents();
    toast("Recents cleared", "info", 1800);
    if (currentRoute() === "recents") renderRoute({ preserveScroll: true });
  }


  /* ---------- Settings + customizable Website Cloak ---------- */

  function websiteCloakFieldsHtml() {
    const s = state.settings;
    const preset = s.cloakPreset || "docs";
    const presetLabels = [
      ["docs", "Google Docs"], ["drive", "Google Drive"], ["calculator", "Calculator"],
      ["wikipedia", "Wikipedia"], ["classroom", "Google Classroom"], ["khan", "Khan Academy"], ["newtab", "New Tab"],
      ["school", "Princeton ISD (Drive)"], ["ixl", "IXL"],
      ["custom", "Custom title + favicon"]
    ];
    return `<section class="settings-section" aria-label="Website cloak settings">
      <h3>${icon("shield")} Website Cloak</h3>
      <div class="field-row"><label class="field-label" for="cloakMethodSelect">Cloak method</label>
        <select class="select" id="cloakMethodSelect">
          <option value="tab" ${s.cloakMethod === "tab" ? "selected" : ""}>Tab Disguise — change this tab's title and favicon</option>
          <option value="blank" ${s.cloakMethod === "blank" ? "selected" : ""}>about:blank Embed — open in a blank iframe and redirect this tab</option>
          <option value="off" ${s.cloakMethod === "off" ? "selected" : ""}>Off / Reset — restore the original title and favicon</option>
        </select>
        <p class="field-help">Tab Disguise stays on this page. about:blank Embed opens a new tab with the site in a full-screen iframe and sends this tab to your safe URL.</p>
      </div>
      <div class="field-row"><label class="field-label" for="cloakPresetSelect">Appearance preset</label>
        <select class="select" id="cloakPresetSelect">${presetLabels.map(([value, label]) => `<option value="${value}" ${preset === value ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>
      </div>
      <div id="cloakCustomFields" ${preset === "custom" ? "" : "hidden"}>
        <div class="field-row"><label class="field-label" for="cloakCustomTitle">Custom tab title</label><input class="field" id="cloakCustomTitle" type="text" maxlength="80" value="${attr(s.cloakCustomTitle)}" placeholder="My custom tab title" autocomplete="off"></div>
        <div class="field-row"><label class="field-label" for="cloakCustomFavicon">Custom favicon image URL</label><input class="field" id="cloakCustomFavicon" type="text" maxlength="500" value="${attr(s.cloakCustomFavicon)}" placeholder="https://example.com/favicon.png or data:image/..." autocomplete="off"><p class="field-help">Paste any https:// image URL, or a data:image/... URL. If it fails to load, the browser keeps the last valid favicon.</p></div>
      </div>
      <div class="field-row"><label class="field-label" for="cloakSafeUrl">Safe URL for about:blank redirect</label><input class="field" id="cloakSafeUrl" type="url" inputmode="url" value="${attr(s.cloakSafeUrl)}" placeholder="https://www.google.com/" autocomplete="off"><p class="field-help">The original tab is sent here after the cloaked about:blank tab opens. Default: Google.</p></div>
      <div class="field-row"><label class="field-label" for="cloakPanicKey">Panic key shortcut</label><input class="field" id="cloakPanicKey" type="text" maxlength="40" value="${attr(s.panicKey)}" placeholder="Ctrl+Shift+X" autocomplete="off"><p class="field-help">Press this key anywhere on Nexus to instantly show a plain white Classroom-style page with the tab title <strong>Classroom</strong> and a green document favicon. Press <span class="inline-code">Escape</span> or click any fake link to restore the page. Default: <span class="inline-code">Ctrl+Shift+X</span>; <span class="inline-code">Alt+X</span> also works on Chromebooks. Saved in this browser as <span class="inline-code">nexusPanicKey</span>.</p></div>
      <div class="field-row"><label class="field-label" for="cloakPanicUrl">Panic safe URL (optional)</label><input class="field" id="cloakPanicUrl" type="url" inputmode="url" value="${attr(s.panicUrl)}" placeholder="https://www.google.com/" autocomplete="off"><p class="field-help">Saved with your cloak settings for your own reference; the panic page stays on Nexus until you close it.</p></div>
      <div class="field-row"><label class="field-label">Quick cloak pages</label><div class="chip-row"><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="classroom">Classroom</button><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="docs">Docs</button><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="school">Princeton ISD</button><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="ixl">IXL</button><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="khan">Khan Academy</button><button type="button" class="chip" data-settings-action="show-cloak-page" data-preset="newtab">New Tab</button></div><p class="field-help">Opens a simple fake page (with its own title and favicon) over Nexus. Press Escape or click any fake link to come back.</p></div>
      <label class="switch" style="margin-top:4px"><input type="checkbox" id="cloakAutoBlank" ${s.autoBlank ? "checked" : ""}><span class="switch-track"></span><span>Auto-launch about:blank when opening a <span class="inline-code">?cloak=1</span> link</span></label>
      <div class="cluster mt-3"><button type="button" class="btn btn-sm" data-settings-action="apply-cloak-now">${icon("wand-2")} Apply cloak now</button><button type="button" class="btn btn-sm" data-settings-action="open-blank-from-modal">${icon("external-link")} Open about:blank now</button></div>
    </section>`;
  }

  function readCloakFieldsFromDom() {
    const methodEl = $("#cloakMethodSelect"), presetEl = $("#cloakPresetSelect");
    const titleEl = $("#cloakCustomTitle"), favEl = $("#cloakCustomFavicon");
    const safeEl = $("#cloakSafeUrl"), panicKeyEl = $("#cloakPanicKey"), panicUrlEl = $("#cloakPanicUrl"), autoEl = $("#cloakAutoBlank");
    const cloakChanged = Boolean(methodEl || presetEl);
    const method = methodEl && ["off", "tab", "blank"].includes(methodEl.value) ? methodEl.value : state.settings.cloakMethod;
    const preset = presetEl && (DISGUISES[presetEl.value] || presetEl.value === "custom") ? presetEl.value : state.settings.cloakPreset;
    const customTitle = clamp(titleEl ? titleEl.value.trim() : state.settings.cloakCustomTitle, 80);
    const customFavicon = clamp(favEl ? favEl.value.trim() : state.settings.cloakCustomFavicon, 500);
    if (customFavicon && !/^(https?:\/\/|data:image\/)/i.test(customFavicon)) return { ok: false, error: "Custom favicon must start with https:// or data:image/." };
    const safeRaw = safeEl ? safeEl.value.trim() : state.settings.cloakSafeUrl;
    const safeUrl = safeRaw ? safeRaw : "https://www.google.com/";
    if (!/^https?:\/\//i.test(safeUrl)) return { ok: false, error: "Safe URL for about:blank must start with http:// or https://." };
    const panicKey = clamp((panicKeyEl ? panicKeyEl.value.trim() : state.settings.panicKey) || "Ctrl+Shift+X", 40);
    const panicRaw = panicUrlEl ? panicUrlEl.value.trim() : state.settings.panicUrl;
    const panicUrl = panicRaw ? panicRaw : "https://www.google.com/";
    if (!/^https?:\/\//i.test(panicUrl)) return { ok: false, error: "Panic URL must start with http:// or https://." };
    const autoBlank = autoEl ? Boolean(autoEl.checked) : Boolean(state.settings.autoBlank);
    return {
      ok: true, cloakChanged, values: {
        cloakMethod: method, cloakPreset: preset, disguise: DISGUISES[preset] ? preset : state.settings.disguise,
        cloakCustomTitle: customTitle, cloakCustomFavicon: customFavicon, cloakSafeUrl: safeUrl,
        panicKey, panicUrl, autoBlank
      }
    };
  }

  function persistCloakValues(values) {
    Object.assign(state.settings, values);
    state.settings.disguise = DISGUISES[state.settings.cloakPreset] ? state.settings.cloakPreset : "docs";
    saveSettings();
  }

  function applyCloakMethod(method) {
    const selected = ["off", "tab", "blank"].includes(method) ? method : state.settings.cloakMethod;
    state.settings.cloakMethod = selected;
    saveSettings();
    if (selected === "off") {
      restoreTabDisguise();
      toast("Cloak off — original tab title and favicon restored.", "info", 2400);
      return;
    }
    if (selected === "tab") {
      const d = applyTabDisguise();
      toast(`Tab disguise applied: ${d.title}`, "success", 2400);
      return;
    }
    if (selected === "blank") {
      const opened = openPortalInAboutBlank({ redirectOriginal: true });
      if (!opened) logClient("warn", "about:blank cloak was blocked by the browser popup blocker");
    }
  }

  function openCloakModal() {
    openModal(modalShell({
      title: "Tab Cloak / Panic Mode", subtitle: "Choose how Nexus is cloaked, customize the title and favicon, and set a panic key. Everything is stored in this browser only.", iconName: "shield", size: "wide",
      body: `${websiteCloakFieldsHtml()}`,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="button" class="btn" data-settings-action="restore-cloak">${icon("rotate-ccw")} Off / Reset</button><button type="button" class="btn btn-primary" data-settings-action="save-cloak">${icon("check")} Save &amp; apply</button>`
    }), { type: "cloak" });
    syncCloakCustomFields();
  }

  function openShortcutsModal() {
    const chromeos = shortcutPlatform() === "chromeos";
    const groupsHtml = SHORTCUT_GROUPS.map(group => `
      <section class="shortcut-group" aria-label="${attr(group.title)}">
        <h3 class="shortcut-group-title">${esc(group.title)}</h3>
        <div class="shortcut-list">
          ${group.items.map(def => `
            <div class="shortcut-row">
              <div class="shortcut-main">
                <strong>${esc(def.label)}</strong>
                <p class="field-help">${esc(def.detail)}</p>
              </div>
              <div class="shortcut-keys">${shortcutKeysHtml(def)}</div>
              ${def.note ? `<p class="field-help shortcut-note">${esc(def.note)}</p>` : ""}
            </div>`).join("")}
        </div>
      </section>`).join("");
    const body = `
      <div class="shortcut-platform">${icon(chromeos ? "laptop" : "keyboard", "icon icon-sm")}<span>${chromeos ? "Showing the Chromebook keys Nexus uses on ChromeOS." : "Showing the keys for this device. On a Chromebook, Nexus shows the Chromebook keys instead."}</span></div>
      ${groupsHtml}
      <div class="shortcut-browser-note">${icon("info", "icon icon-sm")}<span>Some shortcuts depend on the browser: if the browser or ChromeOS uses a key first — such as Alt+1–9 on a Chromebook, or the browser's own full screen — Nexus never sees it.</span></div>`;
    openModal(modalShell({
      title: "Keyboard Shortcuts",
      subtitle: "Every keyboard shortcut Nexus really handles. Keys adapt to this device automatically.",
      iconName: "keyboard",
      size: "wide",
      label: "Keyboard Shortcuts",
      body,
      footer: `<button type="button" class="btn btn-primary" data-modal-close>Close</button>`
    }), { type: "shortcuts" });
  }

  function syncCloakCustomFields() {
    const preset = $("#cloakPresetSelect");
    const fields = $("#cloakCustomFields");
    if (preset && fields) fields.hidden = preset.value !== "custom";
  }

  function saveCloakFromModal(options = {}) {
    const read = readCloakFieldsFromDom();
    if (!read.ok) { toast(read.error, "error", 3600); return false; }
    const { values } = read;
    if (options.forceOff) { values.cloakMethod = "off"; values.disguise = "off"; }
    persistCloakValues(values);
    closeModal();
    if (options.forceOff) {
      state.settings.cloakMethod = "off";
      saveSettings();
      restoreTabDisguise();
      toast("Cloak off — original tab title and favicon restored.", "info", 2400);
      return true;
    }
    if (options.openBlank) {
      state.settings.cloakMethod = "blank";
      saveSettings();
      openPortalInAboutBlank({ redirectOriginal: true });
      return true;
    }
    applyCloakMethod(state.settings.cloakMethod);
    return true;
  }

  function panicKeyParts(shortcut) {
    const raw = String(shortcut || "Ctrl+Shift+X").trim() || "Ctrl+Shift+X";
    const bits = raw.split("+").map(b => b.trim()).filter(Boolean);
    const key = bits.length ? bits[bits.length - 1] : raw;
    const mods = new Set(bits.slice(0, -1).map(b => b.toLowerCase()));
    return { raw, key, mods };
  }

  function isChromebookDevice() {
    try { return /CrOS/i.test(navigator.userAgent || ""); } catch { return false; }
  }

  function panicKeyMatches(event) {
    if (event.repeat) return false;
    const eventKey = String(event.key || "");
    const lower = eventKey.toLowerCase();
    if (isChromebookDevice() && event.altKey && !event.ctrlKey && !event.metaKey && lower === "x") return true;
    const { key, mods } = panicKeyParts(state.settings.panicKey || "Ctrl+Shift+X");
    const hasCtrl = mods.has("ctrl") || mods.has("control");
    const hasAlt = mods.has("alt") || mods.has("option");
    const hasShift = mods.has("shift");
    const hasMeta = mods.has("meta") || mods.has("cmd") || mods.has("command") || mods.has("win");
    if (hasCtrl !== event.ctrlKey || hasAlt !== event.altKey || hasMeta !== event.metaKey) return false;
    if (hasShift && !event.shiftKey) return false;
    const target = key.toLowerCase();
    if (key === "~") {
      if (eventKey === "~" || eventKey === "`") return hasShift ? event.shiftKey : true;
      return false;
    }
    if (target === "escape" || target === "esc") return eventKey === "Escape" && (!hasShift || event.shiftKey);
    if (target === "space" || target === "spacebar") return (eventKey === " " || lower === "spacebar") && (!hasShift || event.shiftKey);
    if (target === "backtick") return eventKey === "`" || eventKey === "~";
    if (!hasShift && /^[a-z]$/.test(key)) return lower === target;
    return lower === target || eventKey === key;
  }

  function panicPreset(key) {
    return PANIC_PRESETS[key] || PANIC_PRESETS.classroom;
  }

  function showPanicPage(presetKey = "classroom") {
    if (state.panic.active) return;
    const key = PANIC_PRESETS[presetKey] ? presetKey : "classroom";
    const preset = panicPreset(key);
    state.panic.active = true;
    state.panic.preset = key;
    state.panic.previousTitle = document.title;
    state.panic.previousFavicon = dom.appFavicon ? (dom.appFavicon.getAttribute("href") || state.defaultFavicon) : state.defaultFavicon;
    document.title = preset.title;
    if (dom.appFavicon) dom.appFavicon.href = preset.favicon;
    const logoHtml = preset.logo && DISGUISE_LOGOS[preset.logo] ? `<span class="panic-logo" aria-hidden="true">${DISGUISE_LOGOS[preset.logo]}</span>` : "";
    const classHtml = preset.classLink ? `<a class="panic-class-link" href="${attr(preset.classLink)}" data-panic-open="${attr(preset.classLink)}" target="_blank" rel="noopener">${icon("users", "icon icon-sm")} Class</a>` : "";
    const folderIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#5f6368" d="M3.5 6A1.5 1.5 0 0 1 5 4.5h4.6l1.8 2H19A1.5 1.5 0 0 1 20.5 8v9.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5V6Z"/></svg>`;
    const rowIcon = preset.rowLogo && DISGUISE_LOGOS[preset.rowLogo] ? DISGUISE_LOGOS[preset.rowLogo] : (preset.rowFolder ? folderIcon : "");
    const rows = preset.rows.map(row => `<div class="panic-row">
      <span class="panic-dot ${rowIcon ? "is-logo" : ""}" aria-hidden="true">${rowIcon}</span>
      <div class="panic-info"><strong>${esc(row.name)}</strong><span>${esc(row.meta)}</span></div>
      <a href="#" data-panic-restore>Open</a>
    </div>`).join("");
    const overlay = document.createElement("div");
    overlay.id = "nexusPanicPage";
    overlay.className = "panic-page";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", preset.heading);
    overlay.innerHTML = `<header class="panic-head ${logoHtml ? "has-logo" : ""}">${logoHtml}${preset.brand ? `<span class="panic-brand">${esc(preset.brand)}</span>` : ""}${preset.logo ? `<span class="panic-search" aria-hidden="true">${icon("search", "icon icon-sm")} Search</span>` : ""}<span class="spacer"></span>${classHtml}</header>
      <main class="panic-main">
        <h1>${esc(preset.heading)}</h1>
        ${preset.sub ? `<p class="panic-sub">${esc(preset.sub)}</p>` : ""}
        <div class="panic-card">${rows}</div>
        <p class="panic-foot">Everything is up to date.</p>
      </main>`;
    (document.fullscreenElement || document.body).appendChild(overlay);
    logClient("info", `Panic page shown (${key})`);
  }

  function restorePanicPage() {
    if (!state.panic.active) return;
    const overlay = document.getElementById("nexusPanicPage");
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    const previousTitle = state.panic.previousTitle;
    const previousFavicon = state.panic.previousFavicon;
    state.panic.active = false;
    state.panic.preset = "";
    state.panic.previousTitle = "";
    state.panic.previousFavicon = "";
    if (previousTitle) document.title = previousTitle;
    else if (state.disguiseApplied) document.title = getActiveDisguise().title;
    if (dom.appFavicon) dom.appFavicon.href = previousFavicon || state.defaultFavicon;
    logClient("info", "Panic page closed — previous page restored");
  }

  function handlePanicKeydown(event) {
    if (event.isComposing || event.keyCode === 229) return;
    const targetEl = event.target instanceof Element ? event.target : null;
    if (state.panic.active) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        restorePanicPage();
      }
      return;
    }
    if (targetEl && targetEl.id === "devPanicKeyInput") return;
    if (panicKeyMatches(event)) {
      event.preventDefault();
      event.stopPropagation();
      showPanicPage("classroom");
    }
  }

  function performPanicRedirect() {
    showPanicPage("classroom");
  }

  function openSettingsModal(options = {}) {
    const fromGate = Boolean(options.fromGate);
    const s = state.settings, k = state.keys;
    const body = `
      <div class="settings-grid">
        ${fromGate ? `<section class="settings-section">
          <h3>${icon("server")} Worker connection</h3>
          <div class="field-row"><label class="field-label" for="settingApiBase">Worker API Base URL</label><input class="field" id="settingApiBase" type="url" inputmode="url" value="${attr(state.apiBase)}" placeholder="https://nexus-api.yourname.workers.dev" autocomplete="off"><p class="field-help">Use your free Cloudflare Worker URL (no trailing slash). Leave blank only when the site and API share the same origin or when using local preview.</p></div>
          <div class="cluster"><button type="button" class="btn btn-sm" data-settings-action="test-connection">${icon("wifi")} Test connection</button><span id="settingsTestResult" class="field-help"></span></div>
        </section>` : ""}
        <section class="settings-section">
          <h3>${icon("sparkles")} Optional AI keys</h3>
          <p class="field-help" style="margin-bottom:10px">No login required for the free fallbacks. Keys are stored in this browser's localStorage and sent only to your Worker via headers — never committed. Leave blank to use the free chain.</p>
          <div class="field-row"><label class="field-label" for="settingKeyGemini">Google AI Studio key (best for free vision)</label><input class="field" id="settingKeyGemini" type="password" autocomplete="off" value="${attr(k.gemini)}" placeholder="AIza..."></div>
          <div class="field-row"><label class="field-label" for="settingKeyHf">Hugging Face token (optional)</label><input class="field" id="settingKeyHf" type="password" autocomplete="off" value="${attr(k.hf)}" placeholder="hf_..."></div>
          <div class="field-row"><label class="field-label" for="settingKeyPollinations">Pollinations key (optional)</label><input class="field" id="settingKeyPollinations" type="password" autocomplete="off" value="${attr(k.pollinations)}" placeholder="Optional enter.pollinations.ai key"></div>
          <div class="field-row"><label class="field-label" for="settingKeyLlm7">LLM7 token (optional)</label><input class="field" id="settingKeyLlm7" type="password" autocomplete="off" value="${attr(k.llm7)}" placeholder="Optional token from token.llm7.io"></div>
          <div class="field-row"><label class="field-label" for="settingKeyFreebuff">Freebuff token (optional — for Freebuff models)</label><input class="field" id="settingKeyFreebuff" type="password" autocomplete="off" value="${attr(k.freebuff)}" placeholder="Token from a free freebuff.com account"></div>
          <p class="field-help">Freebuff has a per-token request limit. If a Freebuff model is at its limit, Nexus uses the other free AI providers instead.</p>
        </section>
        <section class="settings-section">
          <h3>${icon("sliders")} Preferences &amp; data</h3>
          <div class="field-row"><label class="switch"><input type="checkbox" id="settingAutoHealth" ${s.autoHealth ? "checked" : ""}><span class="switch-track"></span><span>Auto-check proxy health on load and once a day</span></label></div>
          <div class="field-row"><label class="switch"><input type="checkbox" id="settingMusicMini" ${s.musicMini ? "checked" : ""}><span class="switch-track"></span><span>Show the mini music player on other pages</span></label></div>
          <div class="field-row"><label class="switch"><input type="checkbox" id="settingCloakAlways" ${s.cloakAlways ? "checked" : ""}><span class="switch-track"></span><span>Always use Internet Cloak — open every web link in the full-window cloak</span></label></div>
                    <div class="field-row"><label class="field-label" for="settingAccent">Color pattern</label><select class="select" id="settingAccent">${Object.keys(ACCENT_THEMES).map(key => `<option value="${key}" ${accentKey() === key ? "selected" : ""}>${esc(ACCENT_THEMES[key].label)}</option>`).join("")}</select><p class="field-help">Changes only the accent color used for primary buttons, links, the active sidebar row and focus rings. Saved in this browser and reset by Clear local data.</p></div>
          <div class="field-row"><label class="field-label" for="settingTheme">Theme</label><select class="select" id="settingTheme"><option value="light" ${s.theme !== "dark" ? "selected" : ""}>Light</option><option value="dark" ${s.theme === "dark" ? "selected" : ""}>Dark</option></select><p class="field-help">Dark theme switches every surface, card and text colour. You can also flip it from the account menu at the top of the sidebar.</p></div>
          <div class="field-row"><label class="field-label" for="settingLayout">Layout</label><select class="select" id="settingLayout"><option value="classic" ${s.layout !== "compact" ? "selected" : ""}>Classic — comfortable spacing</option><option value="compact" ${s.layout === "compact" ? "selected" : ""}>Compact — more on screen</option></select><p class="field-help">Compact shrinks the sidebar, top bar, cards and page padding so more fits on a small screen.</p></div>
          <div class="field-row"><label class="field-label" for="settingHomeStyle">Home page</label><select class="select" id="settingHomeStyle"><option value="nexus" ${s.homeStyle !== "classroom" ? "selected" : ""}>Nexus home</option><option value="classroom" ${s.homeStyle === "classroom" ? "selected" : ""}>Classroom home page</option></select><p class="field-help">Classroom home shows a school-style welcome page with announcements, upcoming assignments, this week's calendar and subject resources. The gear on that page opens settings.</p></div>
          <div class="field-row"><label class="field-label" for="settingPerfMode">Performance</label><select class="select" id="settingPerfMode"><option value="lite" ${perfMode() === "lite" ? "selected" : ""}>Lite — fewer effects for school Chromebooks</option><option value="full" ${perfMode() === "full" ? "selected" : ""}>Full — blur, shadows and animations</option></select><p class="field-help">Lite turns on by itself on Chromebooks, 4 GB-or-less memory or 4-or-fewer cores. Add <span class="inline-code">?perf=lite</span> or <span class="inline-code">?perf=full</span> to the address to force one.</p></div>
          <div class="field-row"><label class="field-label" for="settingSearchEngine">Search engine</label><select class="select" id="settingSearchEngine">${Object.keys(SEARCH_ENGINES).map(key => `<option value="${key}" ${searchEngineKey() === key ? "selected" : ""}>${esc(SEARCH_ENGINES[key].label)}</option>`).join("")}</select><p class="field-help">Used when you type words into the Home box, Internet Cloak, New Tabs, and Simulations. Bing works best through the proxy; Google and DuckDuckGo can show a captcha.</p></div>
          <p class="field-help" style="margin-bottom:10px">Favorites, recents, custom proxy URLs, custom sounds, custom study sets, and generated codes are all stored locally in this browser. Sign out clears the session, not these preferences.</p>
          <div class="cluster"><button type="button" class="btn btn-sm btn-danger" data-settings-action="clear-local-data">${icon("trash-2")} Clear local data</button></div>
        </section>
        ${websiteCloakFieldsHtml()}
        <section class="settings-section">
          <h3>${icon("info")} About</h3>
          <p class="field-help">Nexus v${esc(state.catalog?.version || "1.0.0")} • Frontend on Cloudflare Pages • API on a free Cloudflare Worker. ${state.catalogSource === "worker" ? "Daily feed loaded from the Worker." : "Using the local catalog fallback."}</p>
          <div class="emails-list"><span class="email-chip">${icon("check", "icon icon-sm")}Pages free tier</span><span class="email-chip">${icon("check", "icon icon-sm")}Workers free tier</span><span class="email-chip">${icon("check", "icon icon-sm")}Static-first</span></div>
        </section>
      </div>`;
    openModal(modalShell({
      title: fromGate ? "Connection settings" : "Settings", subtitle: fromGate ? "Point the login gate at your free Cloudflare Worker, or use the local preview below." : "Search engine, optional AI keys, Website Cloak, and local data.", iconName: "settings", size: "xl",
      body,
      footer: `<button type="button" class="btn" data-modal-close>Cancel</button><button type="button" class="btn btn-primary" data-settings-action="save">${icon("check")} Save settings</button>`
    }), { type: "settings", fromGate });
    syncCloakCustomFields();
    if (fromGate) state.modalFromGate = true;
  }

  function testSettingsConnection() {
    const input = $("#settingApiBase");
    const out = $("#settingsTestResult");
    const base = String(input ? input.value.trim() : state.apiBase).replace(/\/+$/, "");
    if (base && !/^https?:\/\//i.test(base)) { if (out) out.textContent = "Enter a URL starting with https://"; return; }
    if (out) out.textContent = "Checking…";
    const started = performance.now();
    fetchWithTimeout(`${base}/api/health`, { cache: "no-store", headers: { "Accept": "application/json" } }, 6500)
      .then(async res => {
        const data = safeJson(await res.text(), null);
        const ms = Math.round(performance.now() - started);
        if (!out) return;
        if (res.ok && data && data.ok) out.innerHTML = `<span class="health-pill">${icon("check-circle", "icon icon-sm")} Connected • ${ms} ms • v${esc(data.version || "?")}</span>`;
        else out.innerHTML = `<span class="health-pill is-bad">${icon("alert-triangle", "icon icon-sm")} Worker answered HTTP ${res.status}</span>`;
      })
      .catch(() => { if (out) out.innerHTML = `<span class="health-pill is-bad">${icon("x-circle", "icon icon-sm")} Could not reach that Worker</span>`; });
  }

  async function saveSettingsFromModal() {
    const baseEl = $("#settingApiBase");
    const oldBase = state.apiBase;
    let newBase = String(baseEl ? baseEl.value.trim() : state.apiBase).replace(/\/+$/, "");
    if (newBase && !/^https?:\/\//i.test(newBase)) { toast("Worker API Base URL must start with http:// or https://.", "warn"); return; }
    const oldCloak = JSON.stringify({ m: state.settings.cloakMethod, p: state.settings.cloakPreset, t: state.settings.cloakCustomTitle, f: state.settings.cloakCustomFavicon, s: state.settings.cloakSafeUrl, k: state.settings.panicKey, u: state.settings.panicUrl, a: state.settings.autoBlank });
    state.apiBase = newBase;
    lsSet(LS.apiBase, state.apiBase);
    CLIENT_KEYS.forEach(k => {
      const el = $(`#settingKey${k === "gemini" ? "Gemini" : k === "hf" ? "Hf" : k === "pollinations" ? "Pollinations" : k === "freebuff" ? "Freebuff" : "Llm7"}`);
      state.keys[k] = clamp(el ? el.value.trim() : state.keys[k], k === "freebuff" ? 2048 : 512);
    });
    saveKeys();
    const autoHealth = $("#settingAutoHealth");
    state.settings.autoHealth = autoHealth ? Boolean(autoHealth.checked) : state.settings.autoHealth;
    const musicMini = $("#settingMusicMini");
    state.settings.musicMini = musicMini ? Boolean(musicMini.checked) : state.settings.musicMini;
    const cloakAlways = $("#settingCloakAlways");
    state.settings.cloakAlways = cloakAlways ? Boolean(cloakAlways.checked) : state.settings.cloakAlways;
    const perfEl = $("#settingPerfMode");
    if (perfEl && (perfEl.value === "lite" || perfEl.value === "full")) {
      try { localStorage.setItem(LS.perf, perfEl.value); } catch {}
      applyPerfMode();
    }
    const accentEl = $("#settingAccent");
    if (accentEl && ACCENT_THEMES[accentEl.value]) {
      try { localStorage.setItem(LS.accent, accentEl.value); } catch {}
      applyAccentTheme(accentEl.value);
    }
    const engineEl = $("#settingSearchEngine");
    state.settings.searchEngine = engineEl && SEARCH_ENGINES[engineEl.value] ? engineEl.value : state.settings.searchEngine;
    const themeEl = $("#settingTheme");
    state.settings.theme = applyThemeMode(themeEl && themeEl.value === "dark" ? "dark" : "light");
    const layoutEl = $("#settingLayout");
    state.settings.layout = applyLayoutMode(layoutEl && layoutEl.value === "compact" ? "compact" : "classic");
    const homeStyleEl = $("#settingHomeStyle");
    const oldHomeStyle = state.settings.homeStyle;
    state.settings.homeStyle = homeStyleEl && homeStyleEl.value === "classroom" ? "classroom" : "nexus";
    saveSettings();
    renderMiniPlayer();
    let cloakRead = null;
    if ($("#cloakMethodSelect")) {
      cloakRead = readCloakFieldsFromDom();
      if (!cloakRead.ok) { toast(cloakRead.error, "error", 3600); return; }
      persistCloakValues(cloakRead.values);
    }
    const fromGate = state.modalFromGate;
    const cloakChanged = cloakRead ? (JSON.stringify({ m: state.settings.cloakMethod, p: state.settings.cloakPreset, t: state.settings.cloakCustomTitle, f: state.settings.cloakCustomFavicon, s: state.settings.cloakSafeUrl, k: state.settings.panicKey, u: state.settings.panicUrl, a: state.settings.autoBlank }) !== oldCloak) : false;
    closeModal();
    toast("Settings saved", "success", 2000);
    if (fromGate || !state.user || dom.app.hidden) {
      await checkWorkerHealth();
      updateGateConnection();
      return;
    }
    if (oldBase !== newBase) {
      await checkWorkerHealth();
      if (newBase && state.token) {
        const me = await apiFetch("/api/auth/me", { skipAuthHandling: true, timeoutMs: 12000, quiet: true });
        if (me.ok && me.data && me.data.ok) {
          applySession(me.data);
          const loaded = await loadCatalog({ preferLocal: Boolean(state.user && state.user.localPreview) });
          logClient("ok", "Reconnected with the new Worker URL");
          if (currentRoute() === "devtools") startDevToolsPolling();
          renderWorkspace();
          if (loaded) renderRoute({ preserveScroll: true });
          return;
        }
      }
      clearStoredSession();
      state.token = "";
      state.proxyToken = "";
      state.user = null;
      showGate("Worker URL changed. Sign in again on the new Worker.");
      return;
    }
    if (cloakChanged) applyCloakMethod(state.settings.cloakMethod);
    if (currentRoute() === "home" || oldHomeStyle !== state.settings.homeStyle) renderRoute({ preserveScroll: true });
    else if (currentRoute() === "ai" || state.ai.drawerOpen) renderAIPanels({ scroll: false });
  }

  function clearLocalData() {
    if (!window.confirm("Clear all local Nexus data in this browser, including settings, AI keys, favorites, proxies, sounds, and custom study sets? You will be signed out.")) return;
    try {
      Object.values(LS).forEach(key => localStorage.removeItem(key));
      sessionStorage.clear();
    } catch {}
    try { window.location.href = window.location.pathname + window.location.search; window.location.reload(); } catch {}
  }


  /* ---------- Command palette ---------- */

  function openPalette(prefill = "") {
    if (!state.user) return;
    state.palette.open = true;
    state.palette.query = String(prefill || "");
    state.palette.activeIndex = 0;
    dom.paletteRoot.hidden = false;
    document.body.classList.add("no-scroll");
    renderPalette();
    setTimeout(() => { const input = $("#paletteInput"); if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }, 30);
  }

  function closePalette() {
    if (!dom.paletteRoot) return;
    state.palette.open = false;
    dom.paletteRoot.hidden = true;
    dom.paletteRoot.innerHTML = "";
    if ((!dom.modalRoot || dom.modalRoot.hidden) && !dom.sidebar.classList.contains("is-open")) document.body.classList.remove("no-scroll");
  }

  function renderPalette() {
    dom.paletteRoot.innerHTML = `<div class="palette" role="dialog" aria-modal="true" aria-label="Quick search">
      <div class="palette-search">${icon("search")}<input id="paletteInput" type="search" placeholder="Jump to a tool, game, sound, or page..." value="${attr(state.palette.query)}" autocomplete="off" spellcheck="false" aria-label="Quick search"><kbd>Esc</kbd></div>
      <div class="palette-results" id="paletteResults"></div>
      <div class="palette-foot"><span>${icon("corner-down-left")} Open</span><span>${icon("arrow-up")} ${icon("arrow-down")} Navigate</span><span><kbd>Esc</kbd> Close</span></div>
    </div>`;
    renderPaletteResults();
  }

  function renderPaletteResults() {
    const host = $("#paletteResults");
    if (!host) return;
    const results = searchActions(state.palette.query, 50);
    state.palette.results = results;
    if (!results.length) {
      host.innerHTML = `<div class="empty-state" style="padding:26px 12px">${icon("search")}<h3>No matches</h3><p>Try a game name, “YouTube”, “proxy”, or a page like “What's New”.</p></div>`;
      return;
    }
    state.palette.activeIndex = Math.max(0, Math.min(results.length - 1, state.palette.activeIndex));
    host.innerHTML = results.map((action, index) => `<button type="button" class="search-option ${index === state.palette.activeIndex ? "is-active" : ""}" data-palette-index="${index}">
      <span class="icon-box">${icon(action.icon)}</span>
      <span class="opt-text"><span class="opt-title">${esc(action.title)}</span>${action.subtitle ? `<span class="opt-sub">${esc(action.subtitle)}</span>` : ""}</span>
      <span class="opt-meta">${esc(action.group)}</span>
      ${icon("corner-down-left", "icon icon-sm")}
    </button>`).join("");
    const active = host.querySelector(".is-active");
    if (active && active.scrollIntoView) { try { active.scrollIntoView({ block: "nearest" }); } catch {} }
  }

  function movePalette(delta) {
    const results = state.palette.results || [];
    if (!results.length) return;
    state.palette.activeIndex = (state.palette.activeIndex + delta + results.length) % results.length;
    renderPaletteResults();
  }

  function executePaletteIndex(index) {
    const action = (state.palette.results || [])[Number(index)];
    if (!action) return;
    closePalette();
    triggerAction(action.id);
  }

  /* ---------- Main hero search ---------- */

  function closeSearchPanel() {
    state.search.open = false;
    const panel = $("#heroSearchPanel");
    if (panel) { panel.hidden = true; panel.innerHTML = ""; }
  }

  function buildMainSearchResults(rawQuery) {
    const query = String(rawQuery || "").trim();
    const q = query.toLowerCase();
    if (!q) return [];
    const results = [];
    const actionMatches = searchActions(q, 5);
    actionMatches.forEach(action => results.push({
      kind: "action", actionId: action.id, title: action.title, subtitle: action.subtitle, icon: action.icon, meta: action.group
    }));
    const ytId = extractYouTubeId(query);
    if (ytId && (looksLikeUrl(query) || /^[A-Za-z0-9_-]{11}$/.test(query))) {
      results.push({ kind: "youtube-direct", videoId: ytId, title: "Play on YouTube", subtitle: query, icon: "play", meta: "YouTube player" });
    }
    const tiktokLink = /tiktok\.com/i.test(query) && looksLikeUrl(query);
    if (tiktokLink) {
      results.push({ kind: "tiktok-direct", title: "Open in TikTok viewer", subtitle: query, icon: "music", meta: "TikTok modes" });
    }
    const isUrl = looksLikeUrl(query);
    if (isUrl && !ytId && !tiktokLink) {
      results.push({ kind: "url", title: "Open in Browser via proxy", subtitle: query, icon: "globe", meta: "Proxied page" });
    }
    if (!isUrl) {
      results.push({ kind: "web", title: `Search the web for “${query}”`, subtitle: "Bing through your active proxy", icon: "globe", meta: "Web search" });
      results.push({ kind: "yt", title: `Search YouTube for “${query}”`, subtitle: "Automatic Piped + Invidious fallback", icon: "play", meta: "YouTube" });
      results.push({ kind: "tt", title: `Open TikTok search for “${query}”`, subtitle: "Opens in the built-in proxy viewer", icon: "music", meta: "TikTok" });
      if (canUseAI()) {
        results.push({ kind: "ai", title: `Ask AI: ${query}`, subtitle: `${currentAIModel().name} • Multi-AI drawer`, icon: "sparkles", meta: "Multi-AI" });
      }
    }
    return results.slice(0, 8);
  }

  function renderSearchPanel() {
    const panel = $("#heroSearchPanel");
    if (!panel) return;
    const results = state.search.results || [];
    if (!state.search.open || !state.search.query.trim() || !results.length) {
      panel.hidden = true;
      panel.innerHTML = "";
      return;
    }
    panel.hidden = false;
    panel.innerHTML = `<div class="search-panel-group">${results.some(r => r.kind === "action") ? "Tools & matches" : "Actions"}</div>` + results.map((r, index) => `
      <button type="button" class="search-option ${index === state.search.activeIndex ? "is-active" : ""}" data-search-index="${index}">
        <span class="icon-box">${icon(r.icon || "search")}</span>
        <span class="opt-text"><span class="opt-title">${esc(r.title)}</span>${r.subtitle ? `<span class="opt-sub">${esc(r.subtitle)}</span>` : ""}</span>
        <span class="opt-meta">${esc(r.meta || "")}</span>
        ${icon(r.kind === "action" ? "corner-down-left" : "arrow-up-right", "icon icon-sm")}
      </button>`).join("");
    const active = panel.querySelector(".is-active");
    if (active && active.scrollIntoView) { try { active.scrollIntoView({ block: "nearest" }); } catch {} }
  }

  function updateMainSearchResults() {
    state.search.results = buildMainSearchResults(state.search.query);
    state.search.activeIndex = state.search.results.length ? 0 : -1;
    state.search.open = Boolean(state.search.query.trim());
    renderSearchPanel();
  }

  function executeSearchResult(result) {
    if (!result) return;
    const query = state.search.query.trim();
    closeSearchPanel();
    if (result.kind === "action") { triggerAction(result.actionId); return; }
    if (result.kind === "youtube-direct") { openYouTubeVideo(result.videoId, { title: "YouTube video", author: "YouTube", consume: true, query }); return; }
    if (result.kind === "tiktok-direct") {
      state.tiktok.paramKey = "";
      navigate("tiktok", { url: query });
      return;
    }
    if (result.kind === "url") { openBrowserWithUrl(query, {}); return; }
    if (result.kind === "web") {
      openBrowserWithUrl(searchEngineUrl(query), {});
      return;
    }
    if (result.kind === "yt") { navigate("youtube", { q: query }); return; }
    if (result.kind === "tt") { state.tiktok.paramKey = ""; navigate("tiktok", { q: query }); return; }
    if (result.kind === "ai") { askAIFromSearch(query); return; }
  }

  function askAIFromSearch(query) {
    const prompt = clamp(String(query || "").trim(), 1000);
    if (!prompt) return;
    if (!canUseAI()) {
      if (currentRoute() !== "ai") openAIDrawer({ focus: false });
      toast("Multi-AI is locked on F-Tier Preview.", "info", 2400);
      return;
    }
    state.ai.model = "fast";
    state.ai.draft = "";
    state.ai.pendingImage = "";
    if (currentRoute() !== "ai") openAIDrawer({ focus: false });
    sendAIMessage(prompt);
  }


  /* ---------- Event handlers ---------- */

  function closeWorkspaceMenu() {
    if (dom.workspaceMenu) dom.workspaceMenu.hidden = true;
    if (dom.workspaceBtn) dom.workspaceBtn.setAttribute("aria-expanded", "false");
  }

  /* ---------- Voice typing (microphone) ---------- */

  function voiceSpeechCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }
  function voiceTargetInput(sourceEl) {
    if (sourceEl) {
      const surface = sourceEl.closest("[data-ai-surface]");
      if (surface) {
        const inSurface = surface.querySelector("[data-ai-input]");
        if (inSurface) return inSurface;
      }
    }
    if (state.ai.drawerOpen) {
      const inDrawer = document.querySelector("#aiDrawer [data-ai-input]");
      if (inDrawer) return inDrawer;
    }
    if (currentRoute() === "ai") {
      const inFull = document.querySelector(".ai-full-view [data-ai-input]");
      if (inFull) return inFull;
    }
    return document.querySelector("#homeAiInput");
  }
  function updateVoiceButtons() {
    const active = Boolean(state.ai.voice && state.ai.voice.active);
    $$('[data-ai-action="mic"], [data-ai-action="mic-home"]').forEach(btn => {
      btn.classList.toggle("is-listening", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      const label = btn.querySelector(".ai-mic-label");
      if (label) label.textContent = active ? "Listening…" : "Voice";
      btn.setAttribute("title", active ? "Stop listening" : "Speak to Nexus AI — voice typing");
    });
  }
  function stopVoiceInput() {
    const voice = state.ai.voice;
    if (!voice) return;
    try { if (voice.rec) voice.rec.stop(); } catch {}
  }
  function applyVoiceText(text) {
    const voice = state.ai.voice;
    if (!voice) return;
    const input = voice.input || voiceTargetInput();
    if (!input) return;
    const spoken = String(text || "").trim();
    const base = voice.base || "";
    input.value = base ? (spoken ? `${base} ${spoken}` : base) : spoken;
    if (input.hasAttribute("data-ai-input")) {
      state.ai.draft = input.value;
      resizeAIInputs();
    }
  }
  function startVoiceInput(sourceEl) {
    if (!state.ai.voice) state.ai.voice = { active: false, rec: null, input: null, base: "" };
    const voice = state.ai.voice;
    if (voice.active) { stopVoiceInput(); return; }
    const Ctor = voiceSpeechCtor();
    if (!Ctor) {
      toast("Voice typing needs a browser with speech recognition — Chrome on a Chromebook or Safari.", "warn", 4200);
      return;
    }
    const input = voiceTargetInput(sourceEl);
    if (!input) { toast("Open Multi-AI or the Home AI box, then tap Voice.", "warn", 3000); return; }
    let rec;
    try { rec = new Ctor(); }
    catch { toast("Couldn't start the microphone.", "error", 3200); return; }
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    voice.rec = rec;
    voice.input = input;
    voice.base = String(input.value || "").replace(/\s+$/, "");
    let heard = false;
    rec.onstart = () => {
      voice.active = true;
      updateVoiceButtons();
      toast("Listening… speak now.", "info", 1800);
    };
    rec.onresult = (event) => {
      let interim = "";
      let finalText = "";
      try {
        for (let i = event.resultIndex || 0; i < event.results.length; i++) {
          const res = event.results[i];
          const piece = res && res[0] ? String(res[0].transcript || "") : "";
          if (!piece) continue;
          if (res.isFinal) finalText += piece; else interim += piece;
        }
      } catch {}
      const spoken = (finalText || interim).trim();
      if (spoken) { heard = true; applyVoiceText(spoken); }
    };
    rec.onerror = (event) => {
      const code = event && event.error ? String(event.error) : "";
      let message = "Voice typing stopped.";
      if (code === "not-allowed" || code === "service-not-allowed") message = "Microphone permission is blocked. Allow the microphone for this site, then tap Voice again.";
      else if (code === "no-speech") message = "Didn't hear anything — tap Voice and try again.";
      else if (code === "audio-capture") message = "No microphone was found on this device.";
      else if (code === "network") message = "Voice typing needs a network connection for speech recognition.";
      else if (code === "aborted") message = "";
      if (message) toast(message, "warn", 3800);
    };
    rec.onend = () => {
      voice.active = false;
      voice.rec = null;
      updateVoiceButtons();
      if (heard) { try { input.focus(); } catch {} }
    };
    try { rec.start(); }
    catch {
      voice.active = false; voice.rec = null;
      updateVoiceButtons();
      toast("Couldn't start the microphone. Tap Voice again.", "warn", 3200);
    }
  }

  function handleAiAction(action, el) {
    if (action === "mic" || action === "mic-home") { startVoiceInput(el); return; }
    if (action === "fullscreen") {
      const panel = el.closest(".ai-panel");
      const target = panel ? (panel.closest(".ai-drawer") || panel) : null;
      if (target) toggleFullscreenElement(target);
      return;
    }
    if (action === "send") {
      stopVoiceInput();
      const scope = el.closest("[data-ai-surface]");
      const input = scope ? scope.querySelector("[data-ai-input]") : null;
      if (input) state.ai.draft = input.value;
      sendAIMessage(input ? input.value : undefined);
      return;
    }
    if (action === "attach") { aiFileInput().click(); return; }
    if (action === "share-screen") { startScreenShare(); return; }
    if (action === "capture-screen") { captureScreenAndSend(); return; }
    if (action === "stop-screen") { stopScreenShare(true); return; }
    if (action === "remove-image") {
      state.ai.pendingImage = ""; state.ai.pendingName = "";
      renderAIPanels({ scroll: false, focusInput: true });
      return;
    }
    if (action === "retry-image") {
      const figure = el.closest(".ai-result-image");
      const img = figure ? figure.querySelector("img[data-ai-image-url]") : null;
      if (!img) return;
      const base = img.dataset.aiImageUrl || img.src;
      const fallback = figure.querySelector(".ai-image-fallback");
      figure.classList.remove("is-failed");
      if (fallback) fallback.hidden = true;
      if (/^data:/i.test(base)) { img.src = base; return; }
      try { const u = new URL(base, location.href); u.searchParams.set("retry", String(Date.now())); img.src = u.href; }
      catch { img.src = base; }
      return;
    }
    if (action === "fullscreen-image") {
      const figure = el.closest(".ai-result-image");
      toggleFullscreenElement(figure);
      return;
    }
    if (action === "close-drawer") { closeAIDrawer(); return; }
    if (action === "open-full") { closeAIDrawer(); navigate("ai"); return; }
    if (action === "new-chat") { newAIChat(); return; }
    if (action === "retry") { retryAI(); return; }
    if (action === "suggestion") {
      const prompt = el.dataset.prompt || "";
      const model = el.dataset.model || "fast";
      if (!canUseAI()) { toast("Multi-AI is locked on F-Tier Preview.", "info", 2400); return; }
      state.ai.model = aiModels().some(m => m.id === model) ? model : state.ai.model;
      state.ai.draft = "";
      state.ai.pendingImage = ""; state.ai.pendingName = "";
      if (currentRoute() !== "ai" && !state.ai.drawerOpen) openAIDrawer({ focus: false });
      sendAIMessage(prompt);
      return;
    }
    if (action === "snap") {
      if (!canUseAI()) { if (!state.ai.drawerOpen && currentRoute() !== "ai") openAIDrawer({ focus: false }); toast("Snap Tab is available on C-Tier and above.", "info", 2400); return; }
      snapActiveTabToAI();
      return;
    }
    if (action === "explain-video") {
      const id = el.dataset.ytId || state.yt.videoId || "";
      const url = id ? ytWatchUrl(id) : (state.yt.currentUrl || "");
      explainLinkWithAI(`I'm watching this YouTube video: ${url}\nHelp me take notes: summarize what I should look for, make a short study guide, and suggest questions to check my understanding.`);
      return;
    }
    if (action === "explain-tiktok") {
      const url = state.tiktok.info?.watchUrl || state.tiktok.currentUrl || "";
      explainLinkWithAI(`I'm looking at this TikTok link: ${url}\nHelp me take notes, check any claims carefully, and suggest a short summary.`);
      return;
    }
  }

  /* ---------- Viewer fullscreen (works on phones, tablets, and Chromebooks) ---------- */

  function fullscreenActive() {
    return $$("[data-fs-active]").length > 0;
  }

  function nativeFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function unlockOrientation(el) {
    if (!el || el.dataset.fsOrientLock !== "1") return;
    delete el.dataset.fsOrientLock;
    try { if (screen.orientation && typeof screen.orientation.unlock === "function") screen.orientation.unlock(); } catch {}
  }

  function exitFullscreenElement(el) {
    if (!el) return;
    el.classList.remove("is-fullscreen");
    el.classList.remove("is-yt-fullscreen");
    delete el.dataset.fsActive;
    unlockOrientation(el);
    const card = el.closest ? el.closest(".card") : null;
    if (card) card.classList.remove("fs-ancestor");
    const host = el.closest(".ai-drawer");
    if (host) host.classList.remove("fs-host");
    const exit = el.querySelector(".viewer-fs-exit");
    if (exit) exit.remove();
    if (!$$("[data-fs-active]").length) document.documentElement.classList.remove("viewer-fs-open");
    if (nativeFullscreenElement() === el) {
      try {
        if (document.exitFullscreen) {
          const p = document.exitFullscreen();
          if (p && p.catch) p.catch(() => {});
        } else if (typeof document.webkitExitFullscreen === "function") {
          document.webkitExitFullscreen();
        }
      } catch {}
    }
  }

  function cleanupFullscreenIn(root) {
    if (!root) return;
    $$("[data-fs-active]").forEach(exitFullscreenElement);
  }

  function ensureFullscreenExit(el) {
    if (!el) return null;
    let exit = el.querySelector(".viewer-fs-exit");
    if (!exit) {
      exit = document.createElement("button");
      exit.type = "button";
      exit.className = "viewer-fs-exit btn btn-sm";
      exit.setAttribute("aria-label", "Exit full screen");
      exit.innerHTML = `${icon("minimize")} Exit full screen`;
      exit.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); exitFullscreenElement(el); });
      el.appendChild(exit);
    }
    return exit;
  }

  function toggleFullscreenElement(el, options = {}) {
    if (!el) return;
    if (el.dataset.fsActive === "1" || nativeFullscreenElement() === el) { exitFullscreenElement(el); return; }
    $$("[data-fs-active]").forEach(other => { if (other !== el) exitFullscreenElement(other); });
    el.classList.add("is-fullscreen");
    el.classList.toggle("is-yt-fullscreen", Boolean(options.youtube));
    el.dataset.fsActive = "1";
    const card = el.closest ? el.closest(".card") : null;
    if (card) card.classList.add("fs-ancestor");
    document.documentElement.classList.add("viewer-fs-open");
    const host = el.closest(".ai-drawer");
    if (host) host.classList.add("fs-host");
    const exit = ensureFullscreenExit(el);
    if (!nativeFullscreenElement()) {
      const useStandard = typeof el.requestFullscreen === "function";
      const useWebkit = !useStandard && typeof el.webkitRequestFullscreen === "function";
      if (useStandard || useWebkit) {
        try {
          const result = useStandard ? el.requestFullscreen({ navigationUI: "hide" }) : el.webkitRequestFullscreen();
          if (result && typeof result.then === "function") {
            result.then(() => {
              if (el.dataset.fsActive !== "1" || !options.youtube) return;
              if (!screen.orientation || typeof screen.orientation.lock !== "function") return;
              try {
                const lock = screen.orientation.lock("landscape");
                if (lock && typeof lock.then === "function") lock.then(() => { if (el.dataset.fsActive === "1") el.dataset.fsOrientLock = "1"; }).catch(() => {});
              } catch {}
            }).catch(() => {});
          }
        } catch {}
      }
    }
    try { if (exit) exit.focus({ preventScroll: true }); } catch {}
  }

  function youtubeStageWrap() {
    if (currentRoute() !== "youtube" || !dom.view) return null;
    const wrap = dom.view.querySelector(".viewer-shell .viewer-frame-wrap");
    return wrap && wrap.querySelector(".viewer-frame") ? wrap : null;
  }

  function toggleYouTubeFullscreen(wrap) {
    if (!wrap) return;
    toggleFullscreenElement(wrap, { youtube: true });
  }

  function togglePageFullscreen(view) {
    const ytWrap = youtubeStageWrap();
    if (ytWrap) { toggleYouTubeFullscreen(ytWrap); return; }
    if (view) toggleFullscreenElement(view);
  }

  function handleFullscreenAction(action, el) {
    if (action === "page") { togglePageFullscreen(dom.view); return; }
    if (action === "modal") {
      const root = document.getElementById("modalRoot");
      if (root) toggleFullscreenElement(root);
      return;
    }
    if (action === "ai") {
      const panel = el.closest(".ai-panel");
      if (!panel) return;
      toggleFullscreenElement(panel.closest(".ai-drawer") || panel);
      return;
    }
    if (action === "element") {
      const card = el.closest(".card, .quick-card, .tool-grid, .devtools-grid, .music-dock");
      if (card) toggleFullscreenElement(card);
      return;
    }
  }

  function fullscreenButtonHtml(extraClass = "") {
    return `<button type="button" class="icon-btn card-fs-btn ${extraClass}" data-fs-action="element" aria-label="Full screen" title="Full screen">${icon("maximize")}</button>`;
  }

  function decorateFullscreenTargets(root) {
    if (!root) return;
    $$(".card", root).forEach(card => {
      if (card.dataset.fsSkip === "1" || card.querySelector(":scope > [data-fs-action='element']")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-btn card-fs-btn";
      btn.dataset.fsAction = "element";
      btn.setAttribute("aria-label", "Full screen");
      btn.title = "Full screen";
      btn.innerHTML = icon("maximize");
      const title = card.querySelector(":scope > .card-title");
      if (title) title.appendChild(btn);
      else btn.classList.add("is-floating"), card.appendChild(btn);
    });
    $$(".quick-card", root).forEach(card => {
      if (card.querySelector(":scope > [data-fs-action='element'], .quick-card-head [data-fs-action='element']")) return;
      const head = card.querySelector(":scope > .quick-card-head");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-btn card-fs-btn";
      btn.dataset.fsAction = "element";
      btn.setAttribute("aria-label", "Full screen");
      btn.title = "Full screen";
      btn.innerHTML = icon("maximize");
      if (head) {
        const aside = head.querySelector(".quick-card-more");
        if (aside) head.insertBefore(btn, aside); else head.appendChild(btn);
      } else {
        btn.classList.add("is-floating");
        card.appendChild(btn);
      }
    });
  }

  function viewerFrameFor(el) {
    if (!el) return null;
    const scope = el.closest(".viewer-shell") || el.closest(".proxy-grid") || el.closest(".card") || document;
    return scope.querySelector(".viewer-frame-wrap") || null;
  }

  function handleYtAction(action, el) {
    if (action === "fullscreen") { toggleYouTubeFullscreen(viewerFrameFor(el)); return; }
    if (action === "search") {
      const input = $("#ytSearchInput");
      const q = input ? input.value : state.yt.query;
      state.yt.query = q;
      runYouTubeSearch(q);
      return;
    }
    if (action === "suggest") { runYouTubeSearch(el.dataset.q || ""); return; }
    if (action === "play") {
      const result = findYouTubeResult(el.dataset.id);
      if (!result) { toast("That result is no longer available. Search again.", "warn"); return; }
      openYouTubeVideo(result.id, { title: result.title, author: result.author, consume: true, query: state.yt.query });
      return;
    }
    if (action === "mode") { switchYouTubeMode(el.dataset.mode); return; }
    if (action === "next-mirror") { nextYouTubeMirror(); return; }
    if (action === "retry") {
      if (state.yt.query) runYouTubeSearch(state.yt.query);
      else if (state.yt.videoId) { state.yt.error = ""; renderYouTubeView(); }
      return;
    }
    if (action === "open-external") { openYouTubeExternal(); return; }
    if (action === "snap") { snapActiveTabToAI(); return; }
    if (action === "open-blank") {
      openPortalInAboutBlank({ route: "youtube", params: state.yt.videoId ? { v: state.yt.videoId } : { url: state.yt.currentUrl }, redirectOriginal: false });
      return;
    }
  }

  function handleTtAction(action, el) {
    if (action === "fullscreen") { toggleFullscreenElement(viewerFrameFor(el)); return; }
    if (action === "retry-proxy") {
      state.tiktok.autoRetried = false;
      const notice = $("#ttGlitchNotice");
      if (notice) notice.hidden = true;
      reloadTikTokFrame();
      return;
    }
    if (action === "search") {
      const input = $("#ttInput");
      const q = input ? input.value : state.tiktok.query;
      if (el.dataset.ttSearch === "videos") handleTikTokSubmit(q);
      else runTikTokMainSearch(q);
      return;
    }
    if (action === "search-chip") { searchTikTokVideos(el.dataset.q || "", false); return; }
    if (action === "result-video") {
      const resultId = String(el.dataset.id || "");
      if (!/^\d{8,25}$/.test(resultId)) return;
      state.tiktok.id = resultId;
      state.tiktok.profile = "";
      state.tiktok.info = null;
      state.tiktok.error = "";
      state.tiktok.loading = false;
      state.tiktok.currentUrl = ttWatchUrl(resultId);
      state.tiktok.mode = "embed";
      state.tiktok.consumedLaunch = "";
      state.tiktok.consumedProxy = "";
      processTikTokEntry();
      return;
    }
    if (action === "result-profile") {
      const handleName = String(el.dataset.handle || "").replace(/^@/, "");
      if (!/^[A-Za-z0-9_.]{2,24}$/.test(handleName)) return;
      state.tiktok.id = null;
      state.tiktok.profile = handleName;
      state.tiktok.info = null;
      state.tiktok.error = "";
      state.tiktok.loading = false;
      state.tiktok.currentUrl = `https://www.tiktok.com/@${handleName}`;
      state.tiktok.query = `@${handleName}`;
      state.tiktok.mode = "embed";
      renderTikTokView();
      return;
    }
    if (action === "back-results") {
      state.tiktok.id = null;
      state.tiktok.profile = "";
      state.tiktok.info = null;
      state.tiktok.error = "";
      state.tiktok.loading = false;
      state.tiktok.currentUrl = "";
      state.tiktok.query = state.tiktok.searchQuery || "";
      state.tiktok.mode = "embed";
      renderTikTokView();
      return;
    }
    if (action === "more-results") { searchTikTokVideos(state.tiktok.searchQuery || "", true); return; }
    if (action === "retry-search") { searchTikTokVideos(state.tiktok.searchQuery || "", false); return; }
    if (action === "clear-search") {
      clearTikTokSearchState();
      state.tiktok.query = "";
      state.tiktok.id = null;
      state.tiktok.profile = "";
      state.tiktok.currentUrl = "";
      state.tiktok.mode = "embed";
      renderTikTokView();
      return;
    }
    if (action === "profile") {
      const name = String(el.dataset.profile || "").replace(/^@/, "");
      if (name) runTikTokSearch(`@${name}`, "accounts");
      return;
    }
    if (action === "video") {
      const videoId = String(el.dataset.id || "");
      if (/^\d{8,25}$/.test(videoId)) {
        state.tiktok.query = "";
        state.tiktok.profile = "";
        state.tiktok.id = videoId;
        state.tiktok.currentUrl = ttWatchUrl(videoId);
        state.tiktok.mode = "embed";
        state.tiktok.info = null;
        state.tiktok.error = "";
        state.tiktok.loading = false;
        state.tiktok.consumedLaunch = "";
        state.tiktok.consumedProxy = "";
        processTikTokEntry();
      }
      return;
    }
    if (action === "suggest") {
      const q = el.dataset.q || "";
      if (/^@/.test(q)) runTikTokSearch(q, "accounts");
      else handleTikTokSubmit(q);
      return;
    }
    if (action === "mode") { switchTikTokMode(el.dataset.mode); return; }
    if (action === "signin" || action === "signup") {
      const tt = state.tiktok;
      tt.mode = "proxy";
      tt.currentUrl = action === "signup" ? "https://www.tiktok.com/signup" : "https://www.tiktok.com/login";
      tt.id = null;
      tt.profile = "";
      tt.info = null;
      tt.query = "";
      tt.loading = false;
      tt.error = "";
      tt.autoRetried = false;
      renderTikTokView();
      return;
    }
    if (action === "open-external") { openTikTokExternal(); return; }
    if (action === "open-media") {
      const raw = el.dataset.url || "";
      if (!raw) return;
      const url = ttMediaUrl(raw);
      try { const w = window.open(url, "_blank", "noopener"); if (!w) window.location.href = url; } catch { window.location.href = url; }
      return;
    }
    if (action === "snap") {
      if (!canUseAI()) { toast("Snap Active Tab is available on C-Tier and above.", "info", 2400); return; }
      snapActiveTabToAI();
      return;
    }
    if (action === "resolve-mirror") {
      const id = state.tiktok.id || state.tiktok.info?.id || null;
      if (id) {
        if (!ensureTikTokLaunch(state.tiktok.currentUrl || ttWatchUrl(id))) return;
        resolveTikTokInfo(id, state.tiktok.currentUrl || ttWatchUrl(id), { modeAfter: "mirror" });
      } else renderTikTokView();
      return;
    }
    if (action === "open-blank") {
      const target = state.tiktok.info?.watchUrl || state.tiktok.currentUrl;
      openPortalInAboutBlank({ route: "tiktok", params: target ? { url: target } : {}, redirectOriginal: false });
      return;
    }
  }

  function handleBrowserAction(action, el) {
    if (action === "fullscreen") { toggleFullscreenElement(viewerFrameFor(el)); return; }
    if (action === "clean") {
      state.browser.clean = !state.browser.clean;
      lsSet(LS.browserClean, state.browser.clean);
      if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
      return;
    }
    if (action === "go") { handleBrowserGo(); return; }
    if (action === "back") { browserBack(); return; }
    if (action === "forward") { browserForward(); return; }
    if (action === "reload") { reloadBrowser(false); return; }
    if (action === "direct") { browserDirectOpen(); return; }
    if (action === "original") {
      const url = state.browser.currentUrl;
      if (!url) return;
      try { const w = window.open(url, "_blank", "noopener"); if (!w) window.location.href = url; } catch { window.location.href = url; }
      return;
    }
    if (action === "reader") {
      const url = state.browser.currentUrl;
      if (url) openReader(url, "browser");
      return;
    }
    if (action === "cloak") { openCloak(state.browser.currentUrl || state.browser.input || ""); return; }
    if (action === "snap") { browserSnap(); return; }
    if (action === "quick") { openBrowserWithUrl(el.dataset.url || "", {}); return; }
    if (action === "search-lucky") { runProxySearch(state.proxySearch.query || "", true); return; }
    if (action === "search-retry") { runProxySearch(state.proxySearch.query || "", Boolean(state.proxySearch.lucky)); return; }
    if (action === "search-open") {
      const url = el.dataset.url || "";
      if (/^https?:\/\//i.test(url)) openBrowserWithUrl(url, { skipNavigate: currentRoute() === "proxies" });
      return;
    }
    if (action === "search-close") {
      state.proxySearch.active = false;
      state.proxySearch.loading = false;
      state.proxySearch.error = "";
      if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
      return;
    }
  }

  function handleQuizAction(action, el) {
    if (action === "tab") {
      state.quiz.tab = el.dataset.tab === "flashcards" ? "flashcards" : "trivia";
      state.quiz.session = null;
      renderQuizView();
      return;
    }
    if (action === "start") { startQuizDeck(state.quiz.tab, el.dataset.id || ""); return; }
    if (action === "choose-deck") { state.quiz.session = null; renderQuizView(); return; }
    if (action === "answer") { answerQuiz(Number(el.dataset.index)); return; }
    if (action === "next") {
      const s = state.quiz.session;
      if (s && s.type === "flashcards") moveFlashcard(1);
      else nextQuizQuestion();
      return;
    }
    if (action === "prev") { moveFlashcard(-1); return; }
    if (action === "flip") { flipFlashcard(); return; }
    if (action === "shuffle") { shuffleFlashcards(); return; }
    if (action === "create-set") { openCreateQuizSetModal(); return; }
    if (action === "save-custom-set") { saveCustomSetFromForm(); return; }
    if (action === "delete-set") {
      const id = el.dataset.id || "";
      const set = state.customQuiz.find(d => d.id === id);
      if (set) deleteCustomSet(set.type, id);
      return;
    }
  }

  async function enterDevGuestMode(rawEmail) {
    if (!isAdminUser() || state.devtools.busy || state.user.localPreview) return;
    const email = String(rawEmail || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast("Enter a valid email address to preview in Guest mode.", "error", 3400); return; }
    state.devtools.busy = true;
    const res = await apiFetch("/api/admin/guest-mode", { method: "POST", body: { email }, timeoutMs: 18000 });
    state.devtools.busy = false;
    if (!res.ok || !res.data || !res.data.ok || !res.data.token || !res.data.user) {
      toast(res.data && res.data.error ? res.data.error : "Could not enter Guest mode.", "error", 3800);
      return;
    }
    state.guestPreview = {
      email: res.data.user.email || email,
      adminToken: state.token,
      adminProxyToken: state.proxyToken || "",
      adminUser: { email: state.user.email, tier: state.user.tier, tierLabel: state.user.tierLabel, isAdmin: state.user.isAdmin },
      at: Date.now()
    };
    saveGuestPreview();
    try { localStorage.setItem(LS.session, res.data.token); } catch {}
    state.token = res.data.token;
    state.proxyToken = res.data.proxyToken || "";
    state.user = mergeUser(res.data.user);
    state.ai.messages = [];
    state.ai.draft = "";
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    state.ai.lastRequest = null;
    state.devtools.data = null;
    state.devtools.lastCodes = [];
    stopDevToolsPolling();
    stopHeartbeat();
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    closeSidebar();
    try { sessionStorage.removeItem("nexus.guestUnlockSeen"); } catch {}
    logClient("info", `Guest Mode on — previewing as ${state.user.email}`);
    rebuildActionIndex();
    renderSidebar();
    renderWorkspace();
    updateTopbarStatus();
    navigate("home");
    handleRouteChange();
    startHeartbeat();
    maybeDailyHealthCheck();
    playGuestUnlockAnimation();
    toast(`Guest Mode — previewing as ${state.user.email}`, "info", 3600);
  }

  async function exitDevGuestMode(options = {}) {
    const parked = state.guestPreview;
    if (!parked || !parked.adminToken) return;
    stopHeartbeat();
    stopDevToolsPolling();
    state.token = parked.adminToken;
    state.proxyToken = parked.adminProxyToken || "";
    state.user = mergeUser(parked.adminUser);
    state.guestPreview = null;
    lsRemove(LS.guestPreview);
    try { localStorage.setItem(LS.session, state.token); } catch {}
    try { sessionStorage.removeItem("nexus.guestUnlockSeen"); } catch {}
    state.ai.messages = [];
    state.ai.draft = "";
    state.ai.pendingImage = "";
    state.ai.pendingName = "";
    state.ai.lastRequest = null;
    state.devtools.data = null;
    state.devtools.lastCodes = [];
    const res = await apiFetch("/api/auth/me", { timeoutMs: 12000, quiet: true, skipAuthHandling: true });
    if (res.ok && res.data && res.data.ok && res.data.user) {
      applySession(res.data);
    } else {
      clearStoredSession();
      state.token = "";
      state.proxyToken = "";
      state.user = null;
      renderGuestPreviewBar();
      logClient("warn", "Dev session could not be restored; sign in again with a Dev email.");
      showGate("Your Dev session ended. Sign in again with your Dev email.");
      return;
    }
    rebuildActionIndex();
    renderSidebar();
    renderWorkspace();
    updateTopbarStatus();
    startHeartbeat();
    if (currentRoute() === "devtools") {
      startDevToolsPolling();
      renderRoute({ preserveScroll: true });
    }
    logClient("ok", `Returned to Dev as ${state.user.email}`);
    toast(options.message ? `Guest Mode ended — ${options.message} Back to Dev.` : "Back to Dev.", options.message ? "warn" : "success", options.message ? 4400 : 2400);
  }

  function handleDevAction(action, el) {
    const email = el.dataset.email || "";
    if (action === "load-overview") { loadAdminOverview(); if (isAdminUser()) loadLobbyReports({ silent: true }); return; }
    if (action === "lobby-reload") { loadLobbyReports(); return; }
    if (action === "lobby-clear-all") { lobbyAdminClearReports(); return; }
    if (action === "lobby-dismiss") { lobbyAdminDismiss(el.dataset.reportId || ""); return; }
    if (action === "lobby-delete") { lobbyAdminDeleteMessage(el.dataset.room || "", el.dataset.msgId || ""); return; }
    if (action === "save-aidc") { saveAiDcConfig(); return; }
    if (action === "reconnect-aidc" || action === "refresh-aidc") { aiDcReconnect(); return; }
    if (action === "open-aidc") { openAiDcCloaked(); return; }
    if (action === "open-user") { openUserActionModal(email); return; }
    if (action === "manage-email") {
      const input = $("#manageEmailInput");
      openUserActionModal(input ? input.value : "");
      return;
    }
    if (["blacklist", "unblacklist", "whitelist", "unwhitelist", "add-guest", "remove-guest"].includes(action)) {
      const messages = {
        blacklist: "User blacklisted and kicked", unblacklist: "User removed from blacklist",
        whitelist: "User whitelisted", unwhitelist: "User removed from whitelist",
        "add-guest": "Added to Guest Mode — they can now sign in with no code",
        "remove-guest": "Guest Mode access removed"
      };
      performAdminAction({ action, email }, { closeModal: true, successMessage: messages[action] });
      return;
    }
    if (action === "set-tier") {
      const tier = el.dataset.tier || "";
      performAdminAction({ action: "set-tier", email, tier }, { closeModal: true, successMessage: `Tier override set to ${tierDefinition(tier).label || tier}` });
      return;
    }
    if (action === "clear-tier") {
      performAdminAction({ action: "clear-tier", email }, { closeModal: true, successMessage: "Tier override cleared" });
      return;
    }
    if (action === "send-broadcast") { sendAdminBroadcast(); return; }
    if (action === "clear-broadcast") {
      performAdminAction({ action: "clear-broadcast" }, { successMessage: "Broadcast cleared" });
      state.broadcast = null;
      renderBroadcast();
      return;
    }
    if (action === "pick-code-tier") {
      const tier = ["B", "C", "F"].includes(el.dataset.codeTier) ? el.dataset.codeTier : "B";
      state.devtools.codeTier = tier;
      syncCodeTierFields();
      return;
    }
    if (action === "generate-codes") { generateAdminCodes(); return; }
    if (action === "copy-last-codes") { copyText((state.devtools.lastCodes || []).map(c => c.code).join("\n"), "Copied last code batch"); return; }
    if (action === "clear-recent-codes") {
      state.generatedCodes = [];
      saveGeneratedCodes();
      renderRecentGeneratedCodesUI();
      toast("Recent codes cleared from this device", "info", 1800);
      return;
    }
    if (action === "toggle-inspector") {
      const next = el.dataset.inspector === "network" ? "network" : "console";
      state.devtools.inspector = state.devtools.inspector === next ? "none" : next;
      refreshInspectorPanels();
      return;
    }
    if (action === "force-refresh") { forceAdminRefresh(); return; }
    if (action === "save-panic-key") {
      const input = $("#devPanicKeyInput");
      const raw = clamp((input ? input.value.trim() : "") || "Ctrl+Shift+X", 40) || "Ctrl+Shift+X";
      state.settings.panicKey = raw;
      saveSettings();
      try { localStorage.setItem(LS.panicKey, raw); } catch {}
      toast(`Panic key saved: ${raw}`, "success", 2200);
      return;
    }
    if (action === "test-panic-page") { showPanicPage("classroom"); return; }
  }

  function handleSettingsAction(action, el) {
    if (action === "save") { saveSettingsFromModal(); return; }
    if (action === "test-connection") { testSettingsConnection(); return; }
    if (action === "clear-local-data") { clearLocalData(); return; }
    if (action === "apply-cloak-now") {
      const read = readCloakFieldsFromDom();
      if (!read.ok) { toast(read.error, "error", 3400); return; }
      persistCloakValues(read.values);
      closeModal();
      applyCloakMethod(state.settings.cloakMethod);
      return;
    }
    if (action === "open-blank-from-modal") {
      const read = readCloakFieldsFromDom();
      if (!read.ok) { toast(read.error, "error", 3400); return; }
      persistCloakValues(read.values);
      state.settings.cloakMethod = "blank";
      saveSettings();
      closeModal();
      openPortalInAboutBlank({ redirectOriginal: true });
      return;
    }
    if (action === "save-cloak") { saveCloakFromModal(); return; }
    if (action === "restore-cloak") { saveCloakFromModal({ forceOff: true }); return; }
    if (action === "show-cloak-page") {
      const preset = el && el.dataset ? el.dataset.preset || "classroom" : "classroom";
      closeModal();
      showPanicPage(preset);
      return;
    }
  }

  function handleGenericAction(action) {
    if (action === "settings") { closeWorkspaceMenu(); openSettingsModal(); return; }
    if (action === "signout") { closeWorkspaceMenu(); signOut(); return; }
    if (action === "blank-launcher") { openPortalInAboutBlank({ redirectOriginal: true }); return; }
    if (action === "cloak") { closeWorkspaceMenu(); openCloakModal(); return; }
    if (action === "shortcuts") { closeWorkspaceMenu(); openShortcutsModal(); return; }
    if (action === "proxy-menu") { openProxyPickerModal(); return; }
    if (action === "add-proxy") { openAddProxyModal(); return; }
    if (action === "save-custom-proxy") { saveCustomProxyFromModal(); return; }
    if (action === "open-browser") {
      navigate("proxies");
      setTimeout(() => { const input = $("#browserAddressInput"); if (input) input.focus(); }, 180);
      return;
    }
    if (action === "refresh-health") {
      refreshHealth({ force: true });
      toast("Checking proxy and mirror health…", "info", 2200);
      return;
    }
    if (action === "clear-recents") { clearRecents(); return; }
    if (action === "stop-sounds") { stopAllSounds(); return; }
    if (action === "open-blank-generic") {
      if (openPortalInAboutBlank({ redirectOriginal: false })) toast("Opened in a cloaked about:blank tab.", "info", 2200);
      return;
    }
    if (action === "ps5-reload") { reloadPs5Port(); return; }
    if (action === "ps5-blank") { openPs5PortInAboutBlank(); return; }
    if (action === "ps5-fullscreen") {
      toggleFullscreenElement($("#ps5FrameWrap"));
      return;
    }
  }

  function handleGlobalClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (state.panic.active) {
      const panicOpen = target.closest("[data-panic-open]");
      if (panicOpen) {
        event.preventDefault();
        const openUrl = panicOpen.getAttribute("data-panic-open") || "";
        restorePanicPage();
        if (/^https?:\/\//i.test(openUrl)) openInNexusBrowser(openUrl);
        return;
      }
      const panicLink = target.closest("[data-panic-restore]") || target.closest("#nexusPanicPage a[href]");
      if (panicLink) { event.preventDefault(); restorePanicPage(); return; }
    }
    const externalBlank = target.closest('a[href][target="_blank"]:not([download])');
    if (externalBlank && !state.panic.active) {
      const blankHref = externalBlank.getAttribute("href") || "";
      if (/^https?:\/\//i.test(blankHref)) {
        let blankHost = "";
        try { blankHost = new URL(blankHref).hostname.toLowerCase(); } catch {}
        const nexusOwned = blankHost === location.hostname || blankHost.endsWith(".freemilk.app") || blankHost.endsWith(".workers.dev");
        if (blankHost && !nexusOwned) {
          event.preventDefault();
          openInNexusBrowser(blankHref);
          return;
        }
      }
    }
    if (!target.closest(".hero-search-wrap")) closeSearchPanel();
    if (!target.closest(".workspace-switcher") && !target.closest(".workspace-menu")) closeWorkspaceMenu();

    const modalClose = target.closest("[data-modal-close]");
    if (modalClose) { closeModal(); return; }
    const readerActionEl = target.closest("[data-reader-action]");
    if (readerActionEl) { handleReaderAction(readerActionEl.dataset.readerAction || "", readerActionEl); return; }
    const homeArcadeEl = target.closest("[data-home-arcade]");
    if (homeArcadeEl) { openInstantGame(homeArcadeEl.dataset.homeArcade || "2048"); return; }

    const codeCopy = target.closest("[data-copy-code]");
    if (codeCopy) {
      const block = codeCopy.closest(".code-block");
      const code = block ? block.querySelector("code") : null;
      if (code) copyText(code.textContent || "", "Code copied");
      return;
    }
    const copyEl = target.closest("[data-copy]");
    if (copyEl) { copyText(copyEl.dataset.copy || "", copyEl.dataset.copyLabel || "Copied to clipboard"); return; }

    if (target.closest("[data-broadcast-dismiss]")) { dismissBroadcast(); return; }
    const guestPreviewAction = target.closest("[data-guest-preview-action]");
    if (guestPreviewAction) {
      if (guestPreviewAction.dataset.guestPreviewAction === "exit") exitDevGuestMode();
      return;
    }

    const favEl = target.closest("[data-fav-id]");
    if (favEl) { toggleFavorite(favEl.dataset.favId || ""); return; }

    const sbTerm = target.closest("[data-sb-term]");
    if (sbTerm) { sbSearch(sbTerm.dataset.sbTerm || ""); return; }
    const sbMore = target.closest("[data-sb-more]");
    if (sbMore) { sbLoadMore(); return; }
    const sbRemove = target.closest("[data-sb-remove]");
    if (sbRemove) { sbRemoveCustom(sbRemove.dataset.sbRemove || ""); return; }
    const sbEl = target.closest("[data-sb-id]");
    if (sbEl) { playSbSound(sbEl.dataset.sbId || ""); return; }
    const sbRetry = target.closest("[data-sb-retry]");
    if (sbRetry) {
      const sb = state.soundboard;
      if (sb.activeQuery) sbSearch(sb.activeQuery);
      else { sb.loading = false; sb.error = ""; sb.loadingMore = false; sb.items = []; initSoundboardPage(); }
      return;
    }
    const openMsgEl = target.closest("[data-open-msg]");
    if (openMsgEl) { openAiDcMessagePanel(openMsgEl.dataset.openMsg || ""); return; }
    const msgTabEl = target.closest("[data-msg-tab]");
    if (msgTabEl) { switchMessagesTab(msgTabEl.dataset.msgTab === "lobby" ? "lobby" : "direct"); return; }
    const lobbyRoomEl = target.closest("[data-lobby-room]");
    if (lobbyRoomEl) { selectLobbyRoom(lobbyRoomEl.dataset.lobbyRoom || "general"); return; }
    const lobbyActionEl = target.closest("[data-lobby-action]");
    if (lobbyActionEl) {
      const action = lobbyActionEl.dataset.lobbyAction || "";
      if (action === "report") reportLobbyMessage(lobbyActionEl.dataset.room || state.lobby.room, lobbyActionEl.dataset.msgId || "");
      else if (action === "retry") { state.lobby.error = ""; loadLobby(); }
      return;
    }

    const soundEl = target.closest("[data-sound-id]");
    if (soundEl) { playSound(soundEl.dataset.soundId || ""); return; }
    const soundCat = target.closest("[data-sound-category]");
    if (soundCat) {
      state.soundboard.category = soundCat.dataset.soundCategory || "All";
      if (currentRoute() === "soundboard") renderRoute();
      return;
    }
    const gameCat = target.closest("[data-games-category]");
    if (gameCat) {
      state.gamesFilter.category = gameCat.dataset.gamesCategory || "All";
      updateOnlineGamesGrid();
      return;
    }
    if (target.closest("[data-games-clear]")) {
      state.gamesFilter.q = ""; state.gamesFilter.category = "All";
      const gi = document.getElementById("gamesSearchInput");
      if (gi) gi.value = "";
      updateOnlineGamesGrid();
      return;
    }
    const gameFavEl = target.closest("[data-game-fav]");
    if (gameFavEl) { toggleGameFavorite(gameFavEl.dataset.gameFav || ""); return; }
    const gamesTabEl = target.closest("[data-games-tab]");
    if (gamesTabEl) { switchGameLibraryTab(gamesTabEl.dataset.gamesTab || "local"); return; }
    if (target.closest("[data-games-more]")) { showMoreAchromaGames(); return; }
    if (target.closest("[data-games-fav-only]")) { toggleAchromaFavFilter(); return; }
    const gamesSourceEl = target.closest("[data-games-source]");
    if (gamesSourceEl) { setAchromaSource(gamesSourceEl.dataset.gamesSource || "all"); return; }
    if (target.closest("[data-achroma-games-retry]")) { loadAchromaGames(true); return; }
    const achromaPlayEl = target.closest("[data-achroma-play]");
    if (achromaPlayEl) { openAchromaGame(achromaPlayEl.dataset.achromaPlay || ""); return; }
    const cloudGameEl = target.closest("[data-cloud-game-action]");
    if (cloudGameEl) { handleCloudGameAction(cloudGameEl.dataset.cloudGameAction || ""); return; }
    const moviePlayActionEl = target.closest("[data-movie-play-action]");
    if (moviePlayActionEl) { handleMoviePlayAction(moviePlayActionEl.dataset.moviePlayAction || ""); return; }
    const moviePlayProviderEl = target.closest("[data-movie-play-provider]");
    if (moviePlayProviderEl) { setMoviePlayProvider(moviePlayProviderEl.dataset.moviePlayProvider || ""); return; }
    const movieResumeEl = target.closest("[data-movie-resume]");
    if (movieResumeEl) { resumeMovieFromProgress(movieResumeEl.dataset.movieResume || ""); return; }
    const movieProgressRemoveEl = target.closest("[data-movie-progress-remove]");
    if (movieProgressRemoveEl) {
      movieProgressRemove(movieProgressRemoveEl.dataset.movieProgressRemove || "");
      if (currentRoute() === "movies") renderRoute({ preserveScroll: true });
      return;
    }
    const watchNowEl = target.closest("[data-achroma-watch-now]");
    if (watchNowEl) {
      const watchId = watchNowEl.dataset.achromaWatchNow || "";
      const watchItem = (state.achromaMovies.current && String(state.achromaMovies.current.id) === String(watchId))
        ? state.achromaMovies.current
        : achromaMovieById(watchId);
      if (!watchItem) { toast("That title is no longer available.", "warn"); return; }
      state.achromaMovies.current = watchItem;
      openAchromaMoviePlayer(watchItem, watchNowEl.dataset.achromaStartOver ? { startOver: true } : null);
      return;
    }
    const achromaMovieEl = target.closest("[data-achroma-movie]");
    if (achromaMovieEl) { openAchromaMovieModal(achromaMovieEl.dataset.achromaMovie || ""); return; }
    const achromaGenreEl = target.closest("[data-achroma-genre]");
    if (achromaGenreEl) { setAchromaMovieGenre(achromaGenreEl.dataset.achromaGenre || ""); return; }
    const achromaTypeEl = target.closest("[data-achroma-movies-type]");
    if (achromaTypeEl) { setAchromaMoviesType(achromaTypeEl.dataset.achromaMoviesType || "movie"); return; }
    const achromaProviderEl = target.closest("[data-achroma-play-provider]");
    if (achromaProviderEl) { playAchromaProvider(achromaProviderEl.dataset.achromaPlayProvider || ""); return; }
    if (target.closest("[data-achroma-movies-retry]")) { retryAchromaMovies(); return; }
    if (target.closest("[data-achroma-search-clear]")) { clearAchromaMovieSearch(); return; }
    const shortcutOpenEl = target.closest("[data-shortcut-open]");
    if (shortcutOpenEl) { openPinnedShortcut(shortcutOpenEl.dataset.shortcutOpen || "0"); return; }
    if (target.closest("[data-shortcut-edit]")) { openPinnedShortcutsModal(); return; }
    const shortcutRemoveEl = target.closest("[data-shortcut-remove]");
    if (shortcutRemoveEl) { removePinnedShortcut(shortcutRemoveEl.dataset.shortcutRemove || "0"); return; }
    const soundAction = target.closest("[data-sound-action]");
    if (soundAction) {
      if (soundAction.dataset.soundAction === "remove-custom") removeCustomSound(soundAction.dataset.id || "");
      return;
    }

    const workspaceAction = target.closest("[data-workspace-action]");
    if (workspaceAction) {
      const action = workspaceAction.dataset.workspaceAction;
      if (action === "settings") { closeWorkspaceMenu(); openSettingsModal(); }
      else if (action === "theme") { closeWorkspaceMenu(); toggleThemeFromMenu(); }
      else if (action === "layout") { closeWorkspaceMenu(); toggleLayoutFromMenu(); }
      else if (action === "copy-email") { closeWorkspaceMenu(); copyText(getUserEmail()); }
      else if (action === "signout") { closeWorkspaceMenu(); signOut(); }
      return;
    }

    const proxyAction = target.closest("[data-proxy-action]");
    if (proxyAction) {
      const action = proxyAction.dataset.proxyAction;
      const id = proxyAction.dataset.proxyId || "";
      if (action === "select") setActiveProxy(id);
      else if (action === "delete") deleteCustomProxy(id);
      return;
    }

    const devEl = target.closest("[data-dev-action]");
    if (devEl) { handleDevAction(devEl.dataset.devAction || "", devEl); return; }
    const fsEl = target.closest("[data-fs-action]");
    if (fsEl) { handleFullscreenAction(fsEl.dataset.fsAction || "", fsEl); return; }
    const musicEl = target.closest("[data-music-action]");
    if (musicEl) { handleMusicAction(musicEl.dataset.musicAction || "", musicEl); return; }
    const simEl = target.closest("[data-sim-action]");
    if (simEl) { handleSimAction(simEl.dataset.simAction || "", simEl); return; }
    const robloxEl = target.closest("[data-roblox-action]");
    if (robloxEl) { handleRobloxAction(robloxEl.dataset.robloxAction || "", robloxEl); return; }
    const callEl = target.closest("[data-call-action]");
    if (callEl) { handleCallAction(callEl.dataset.callAction || "", callEl); return; }
    const friendEl = target.closest("[data-friends-action]");
    if (friendEl) { handleFriendsAction(friendEl.dataset.friendsAction || "", friendEl); return; }
    const aiLink = target.closest("[data-ai-link]");
    if (aiLink) {
      const href = aiLink.getAttribute("href") || "";
      if (/^https?:\/\//i.test(href)) { event.preventDefault(); openInNexusBrowser(href); return; }
    }
    const quizEl = target.closest("[data-quiz-action]");
    if (quizEl) { handleQuizAction(quizEl.dataset.quizAction || "", quizEl); return; }
    const ytEl = target.closest("[data-yt-action]");
    if (ytEl) { handleYtAction(ytEl.dataset.ytAction || "", ytEl); return; }
    const ttEl = target.closest("[data-tt-action]");
    if (ttEl) { handleTtAction(ttEl.dataset.ttAction || "", ttEl); return; }
    const movieEl = target.closest("[data-movie-action]");
    if (movieEl) {
      if (movieEl.closest("form")) event.preventDefault();
      handleMovieAction(movieEl.dataset.movieAction || "", movieEl);
      return;
    }
    const browserEl = target.closest("[data-browser-action]");
    if (browserEl) {
      if (browserEl.tagName === "A") event.preventDefault();
      handleBrowserAction(browserEl.dataset.browserAction || "", browserEl);
      return;
    }
    const aiEl = target.closest("[data-ai-action]");
    if (aiEl) { handleAiAction(aiEl.dataset.aiAction || "", aiEl); return; }
    const settingsEl = target.closest("[data-settings-action]");
    if (settingsEl) { handleSettingsAction(settingsEl.dataset.settingsAction || "", settingsEl); return; }
    const actionEl = target.closest("[data-action]");
    if (actionEl) { handleGenericAction(actionEl.dataset.action || ""); return; }

    const notesActionEl = target.closest("[data-notes-action]");
    if (notesActionEl) { handleNotesAction(notesActionEl.dataset.notesAction || "", notesActionEl); return; }
    const focusActionEl = target.closest("[data-focus-action]");
    if (focusActionEl) { handleFocusAction(focusActionEl.dataset.focusAction || ""); return; }
    const openUrlEl = target.closest("[data-open-url]");
    if (openUrlEl) {
      event.preventDefault();
      const openUrl = openUrlEl.dataset.openUrl || "";
      if (/^https?:\/\//i.test(openUrl)) openInNexusBrowser(openUrl);
      return;
    }
    const routeEl = target.closest("[data-route]");
    if (routeEl) {
      const route = routeEl.dataset.route || "home";
      if (state.tabs.ready && routeEl.closest("#sidebarNav, #sidebarBottom")) tabOpenApp(route);
      else navigate(route);
      return;
    }
    const openItem = target.closest("[data-open-item]");
    if (openItem) { triggerAction(openItem.dataset.openItem || ""); return; }
    const recentEl = target.closest("[data-open-recent]");
    if (recentEl) { executeRecent(Number(recentEl.dataset.openRecent)); return; }
    const searchOpt = target.closest("[data-search-index]");
    if (searchOpt) { executeSearchResult(state.search.results[Number(searchOpt.dataset.searchIndex)]); return; }
    const paletteOpt = target.closest("[data-palette-index]");
    if (paletteOpt) { executePaletteIndex(Number(paletteOpt.dataset.paletteIndex)); return; }
  }

  const inputDebounces = new Map();
  function debouncedInput(key, fn, wait = 120) {
    const prev = inputDebounces.get(key);
    if (prev) clearTimeout(prev.timer);
    const timer = setTimeout(() => { inputDebounces.delete(key); fn(); }, wait);
    inputDebounces.set(key, { timer, fn });
  }
  function flushInputDebounce(key) {
    const entry = inputDebounces.get(key);
    if (!entry) return;
    clearTimeout(entry.timer);
    inputDebounces.delete(key);
    entry.fn();
  }

  function handleGlobalInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const id = target.id;
    if (id === "heroSearchInput") {
      state.search.query = target.value;
      debouncedInput("mainSearch", updateMainSearchResults);
      return;
    }
    if (id === "paletteInput") {
      state.palette.query = target.value;
      state.palette.activeIndex = 0;
      debouncedInput("palette", renderPaletteResults);
      return;
    }
    if (id === "ytSearchInput") { state.yt.query = target.value; return; }
    if (id === "ttInput") { state.tiktok.query = target.value; return; }
    if (id === "loginEmail") { scheduleGateCheck(); return; }
    if (id === "loginCode") { syncGateDevHint(); return; }
    if (id === "browserAddressInput") { state.browser.input = target.value; return; }
    if (id === "robloxSearchInput") { state.roblox.query = clamp(target.value, 80); return; }
    if (id === "musicSearchInput") { state.music.query = target.value; return; }
    if (id === "notesSearchInput") {
      state.notesQuery = clamp(target.value, 160);
      debouncedInput("notesSearch", () => {
        if (currentRoute() !== "notes") return;
        const host = document.getElementById("notesBody");
        if (host) host.innerHTML = notesBodyHtml();
        const clearBtn = document.querySelector('[data-notes-action="clear-filters"]');
        if (clearBtn) clearBtn.disabled = !String(state.notesQuery || "").trim() && state.notesColor === "All";
      }, 90);
      return;
    }
    if (id === "musicPlaylistName") { state.music.newPlaylistName = target.value; return; }
    if (id === "musicSeek") {
      const value = Math.max(0, Number(target.value) || 0);
      state.player.currentTime = value;
      const curEl = $("#musicCurrentTime");
      if (curEl) curEl.textContent = formatMusicTime(value);
      return;
    }
    if (id === "musicVolume") {
      const value = Math.max(0, Math.min(1, Number(target.value) || 0));
      state.player.volume = value;
      state.player.muted = value === 0;
      if (musicAudio) { musicAudio.volume = value; musicAudio.muted = state.player.muted; }
      scheduleMusicSave();
      return;
    }
    if (id === "soundSearchInput") { state.soundboard.query = target.value; debouncedInput("soundSearch", renderSoundGrid); return; }
    if (id === "gamesSearchInput") { state.gamesFilter.q = target.value; debouncedInput("gamesFilter", updateOnlineGamesGrid); return; }
    if (id === "achromaGamesSearch") {
      state.achromaGames.query = clamp(target.value, 80);
      state.achromaGames.visible = 60;
      debouncedInput("achromaGamesSearch", refreshAchromaGamesGrid, 120);
      return;
    }
    if (id === "achromaMovieSearchInput") { state.achromaMovies.query = clamp(target.value, 80); return; }
    if (id === "sbSearchInput") {
      const value = target.value;
      state.soundboard.query = value;
      state.soundboard.activeQuery = "";
      state.soundboard.results = [];
      state.soundboard.resultHasMore = false;
      state.soundboard.resultPage = 0;
      state.soundboard.loading = false;
      debouncedInput("sbSearch", renderSbGrid);
      return;
    }
    if (id === "sbVolume") {
      const value = Math.max(0, Math.min(1, Number(target.value) || 0));
      state.soundboard.volume = value;
      if (sbAudio) sbAudio.volume = value;
      return;
    }
    if (id === "simVolume") {
      const value = Math.max(0, Math.min(1, Number(target.value) || 0));
      simPostToFrame({ type: "nexus-sim-volume", value, muted: value === 0 });
      return;
    }
    if (target.matches("[data-ai-input]")) {
      state.ai.draft = target.value;
      syncAITextareas(target);
      target.style.height = "auto";
      target.style.height = `${Math.min(150, Math.max(42, target.scrollHeight))}px`;
      return;
    }
  }

  function handleGlobalChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === "notesImportInput") {
      const file = target.files && target.files[0];
      importNotesFromFile(file);
      target.value = "";
      return;
    }
    if (target.matches("[data-focus-setting]")) { handleFocusSetting(target); return; }
    if (target.matches("[data-ai-model-select]")) { setAIModel(target.value); return; }
    if (target.id === "musicSeek") {
      const value = Math.max(0, Number(target.value) || 0);
      state.player.currentTime = value;
      if (musicAudio) { try { musicAudio.currentTime = value; } catch {} }
      updateMusicProgress();
      scheduleMusicSave();
      return;
    }
    if (target.id === "musicVolume") {
      const value = Math.max(0, Math.min(1, Number(target.value) || 0));
      state.player.volume = value;
      state.player.muted = value === 0;
      if (musicAudio) { musicAudio.volume = value; musicAudio.muted = state.player.muted; }
      saveMusicQueue();
      return;
    }
    if (target.id === "simSizeSelect") {
      const dev = simDevice();
      const value = String(target.value || "");
      if (dev.sizes.some(s => s.id === value)) {
        state.sim.sizes[dev.id] = value;
        state.sim.zoom = 100;
        const badge = $("#simZoomBadge");
        if (badge) badge.textContent = "100%";
        saveSimState();
        renderRoute({ preserveScroll: true });
        setTimeout(() => { fitSimulation(); bindSimFrameEvents(); }, 0);
      }
      return;
    }
    if (target.id === "settingMusicMini") {
      state.settings.musicMini = Boolean(target.checked);
      saveSettings();
      renderMiniPlayer();
      return;
    }
    if (target.id === "settingCloakAlways") {
      state.settings.cloakAlways = Boolean(target.checked);
      saveSettings();
      toast(state.settings.cloakAlways ? "Internet Cloak is always on — web links open in the cloak" : "Web links open in the Proxy Browser again", "info", 2400);
      return;
    }
    if (target.id === "settingAccent") {
      const value = String(target.value || "");
      if (ACCENT_THEMES[value]) {
        try { localStorage.setItem(LS.accent, value); } catch {}
        applyAccentTheme(value);
        toast(`Color pattern set to ${ACCENT_THEMES[value].label}`, "success", 2000);
      }
      return;
    }
    if (target.id === "settingSearchEngine") {
      const value = String(target.value || "");
      if (SEARCH_ENGINES[value]) {
        state.settings.searchEngine = value;
        saveSettings();
        toast(`Search engine set to ${SEARCH_ENGINES[value].label}`, "success", 2000);
      }
      return;
    }
    if (target.id === "robloxSortSelect") {
      const value = String(target.value || "top-trending");
      state.roblox.sort = ["top-trending", "top-playing-now", "up-and-coming", "fun-with-friends", "top-revisited"].includes(value) ? value : "top-trending";
      state.roblox.query = "";
      const input = $("#robloxSearchInput");
      if (input) input.value = "";
      loadRobloxGames(true);
      return;
    }
    if (target.id === "showOfflineProxies") {
      state.showOfflineProxies = Boolean(target.checked);
      if (currentRoute() === "proxies") renderRoute({ preserveScroll: true });
      return;
    }
    if (target.id === "devPanicKeyInput") {
      const raw = clamp(target.value.trim() || "Ctrl+Shift+X", 40) || "Ctrl+Shift+X";
      state.settings.panicKey = raw;
      saveSettings();
      try { localStorage.setItem(LS.panicKey, raw); } catch {}
      return;
    }
    if (target.id === "cloakPresetSelect") { syncCloakCustomFields(); return; }
    if (target.id === "codeTier") { syncCodeTierFields(); return; }
    if (target.id === "devWhitelistMode") {
      const enabled = Boolean(target.checked);
      performAdminAction({ action: "whitelist-mode", enabled }, { successMessage: `Whitelist-only mode ${enabled ? "enabled" : "disabled"}`, closeModal: false });
      return;
    }
  }

  function handleGlobalSubmit(event) {
    const target = event.target;
    if (!(target instanceof HTMLFormElement)) return;
    if (target.id === "gateQuickProxyForm") {
      event.preventDefault();
      submitGateQuickProxy();
      return;
    }
    if (target.id === "noteForm") {
      event.preventDefault();
      saveNoteFromForm();
      return;
    }
    if (target.id === "callsDialForm") {
      event.preventDefault();
      const input = $("#callsDialEmail");
      const email = String(input ? input.value : "").trim();
      if (!email) { toast("Enter an email address to call.", "warn"); return; }
      nexusCallStart(email);
      return;
    }
    if (target.id === "friendsAddForm") {
      event.preventDefault();
      submitFriendRequest();
      return;
    }
    if (target.matches("[data-sim-form='omnibox']")) {
      event.preventDefault();
      submitSimOmnibox(target);
      return;
    }
    if (target.matches("[data-home-form='proxy']")) {
      event.preventDefault();
      const input = $("#homeProxyInput");
      const raw = String(input ? input.value : "").trim();
      if (!raw) { toast("Enter a web address first.", "warn"); return; }
      openHomeProxy(raw);
      return;
    }
    if (target.matches("[data-home-form='ai']")) {
      event.preventDefault();
      const field = $("#homeAiInput");
      const prompt = clamp(field ? field.value : "", 4000).trim();
      if (!prompt) { toast("Write a question first.", "warn"); return; }
      if (!canUseAI()) { toast("Multi-AI is locked on F-Tier Preview.", "info", 2400); return; }
      state.ai.model = "fast";
      state.ai.draft = "";
      state.ai.pendingImage = "";
      state.ai.pendingName = "";
      navigate("ai");
      setTimeout(() => sendAIMessage(prompt), 40);
      return;
    }
    if (target.id === "sbSearchForm") {
      event.preventDefault();
      const input = $("#sbSearchInput");
      sbSearch(input ? input.value : "");
      return;
    }
    if (target.id === "sbAddForm") {
      event.preventDefault();
      sbAddCustomFromForm();
      return;
    }
    if (target.id === "messagesStartForm") {
      event.preventDefault();
      const input = $("#messagesStartEmail");
      const email = String(input ? input.value : "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast("Enter a valid email address to message.", "warn"); return; }
      if (email === aiDcEmail()) { toast("That is your own email address.", "info", 2200); return; }
      if (input) input.value = "";
      msgRemember(email, "");
      renderMessagesPage();
      openAiDcMessagePanel(email);
      return;
    }
    if (target.id === "lobbySendForm") {
      event.preventDefault();
      sendLobbyMessage();
      return;
    }
    if (target.id === "memeSoundForm") {
      event.preventDefault();
      const ms = document.getElementById("memeSoundInput");
      searchMemeSounds(ms ? ms.value : "");
      return;
    }
    if (target.id === "achromaGamesSearchForm") {
      event.preventDefault();
      const input = $("#achromaGamesSearch");
      state.achromaGames.query = clamp(input ? input.value : "", 80);
      state.achromaGames.visible = 60;
      if (!state.achromaGames.loaded && !state.achromaGames.loading) loadAchromaGames();
      else refreshAchromaGamesGrid();
      return;
    }
    if (target.id === "shortcutAddForm") {
      event.preventDefault();
      addPinnedShortcutFromForm();
      return;
    }
    if (target.id === "achromaMovieSearchForm") {
      event.preventDefault();
      const input = $("#achromaMovieSearchInput");
      runAchromaMovieSearch(input ? input.value : state.achromaMovies.query);
      return;
    }
    if (target.id === "newTabForm") {
      event.preventDefault();
      submitNewTabSearch();
      return;
    }
    if (target.id === "movieSearchForm") {
      event.preventDefault();
      handleMovieAction("search", null);
      return;
    }
    if (target.id === "robloxSearchForm") {
      event.preventDefault();
      handleRobloxAction("search", null);
      return;
    }
    if (target.id === "customSoundForm") {
      event.preventDefault();
      addCustomSoundFromForm();
      return;
    }
    if (target.id === "musicSearchForm") {
      event.preventDefault();
      const input = $("#musicSearchInput");
      runMusicSearch(input ? input.value : state.music.query);
      return;
    }
    if (target.id === "musicPlaylistForm") {
      event.preventDefault();
      const input = $("#musicPlaylistName");
      const name = input ? input.value.trim() : "";
      state.music.newPlaylistName = "";
      if (createMusicPlaylist(name)) {
        if (currentRoute() === "music") renderRoute({ preserveScroll: true });
      }
      return;
    }
    if (target.id === "musicNewPlaylistForm") {
      event.preventDefault();
      const input = $("#musicNewPlaylistName");
      const created = createMusicPlaylist(input ? input.value.trim() : "", state.music.playlistSong || null);
      if (created) {
        state.music.playlistSong = null;
        if (state.modal && state.modal.type === "musicPlaylist") closeModal();
        if (currentRoute() === "music") renderRoute({ preserveScroll: true });
      }
      return;
    }
    if (target.id === "musicRenameForm") {
      event.preventDefault();
      const btn = document.querySelector('[data-music-action="save-rename-playlist"]');
      if (btn) btn.click();
      return;
    }
    if (target.id === "devGuestForm") {
      event.preventDefault();
      const input = $("#devGuestEmail");
      enterDevGuestMode(input ? input.value : "");
      return;
    }
  }

  function handleGlobalKeydown(event) {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape" && state.moviePlay.open) {
      event.preventDefault();
      closeMoviePlayOverlay();
      return;
    }
    if (event.key === "Escape" && state.cloudGame.open) {
      event.preventDefault();
      closeCloudGameOverlay();
      return;
    }
    if (event.key === "Escape" && fullscreenActive() && !nativeFullscreenElement()) {
      event.preventDefault();
      $$("[data-fs-active]").forEach(exitFullscreenElement);
      return;
    }
    const target = event.target;
    const targetEl = target instanceof Element ? target : null;
    const isEditable = Boolean(targetEl && (targetEl.closest("input, textarea, select, [contenteditable='true']")));

    if (shortcutById("palette").matches(event)) {
      event.preventDefault();
      if (!state.user || dom.app.hidden) return;
      if (state.palette.open) { const input = $("#paletteInput"); if (input) input.focus(); }
      else openPalette();
      return;
    }

    if (event.key === "Enter" && currentRoute() === "chromebook" && state.sim.locked) {
      event.preventDefault();
      handleSimAction("unlock", null);
      return;
    }

    if (event.key === "Escape") {
      if (state.palette.open) { event.preventDefault(); closePalette(); return; }
      if (dom.modalRoot && !dom.modalRoot.hidden) { event.preventDefault(); closeModal(); return; }
      if (state.ai.drawerOpen) { event.preventDefault(); closeAIDrawer(); return; }
      if (dom.workspaceMenu && !dom.workspaceMenu.hidden) { closeWorkspaceMenu(); return; }
      if (state.search.open) { closeSearchPanel(); return; }
      if (dom.sidebar && dom.sidebar.classList.contains("is-open")) { closeSidebar(); return; }
      if (currentRoute() === "chromebook" && (state.sim.launcher || state.sim.panel)) { event.preventDefault(); closeSimOverlays(); return; }
      return;
    }

    if (targetEl) {
      if (targetEl.id === "paletteInput") {
        if (event.key === "ArrowDown") { event.preventDefault(); flushInputDebounce("palette"); movePalette(1); return; }
        if (event.key === "ArrowUp") { event.preventDefault(); flushInputDebounce("palette"); movePalette(-1); return; }
        if (event.key === "Enter") { event.preventDefault(); flushInputDebounce("palette"); executePaletteIndex(state.palette.activeIndex); return; }
      }
      if (targetEl.id === "heroSearchInput") {
        if (event.key === "ArrowDown") { event.preventDefault(); flushInputDebounce("mainSearch"); if (state.search.results.length) { state.search.activeIndex = (state.search.activeIndex + 1 + state.search.results.length) % state.search.results.length; renderSearchPanel(); } return; }
        if (event.key === "ArrowUp") { event.preventDefault(); flushInputDebounce("mainSearch"); if (state.search.results.length) { state.search.activeIndex = (state.search.activeIndex - 1 + state.search.results.length) % state.search.results.length; renderSearchPanel(); } return; }
        if (event.key === "Enter") {
          event.preventDefault();
          flushInputDebounce("mainSearch");
          const result = state.search.results[state.search.activeIndex] || state.search.results[0];
          if (result) executeSearchResult(result);
          return;
        }
      }
      if (targetEl.id === "ytSearchInput" && event.key === "Enter") {
        event.preventDefault();
        state.yt.query = targetEl.value;
        runYouTubeSearch(targetEl.value);
        return;
      }
      if (targetEl.id === "ttInput" && event.key === "Enter") {
        event.preventDefault();
        state.tiktok.query = targetEl.value;
        runTikTokSearch(targetEl.value, "accounts");
        return;
      }
      if (targetEl.id === "browserAddressInput" && event.key === "Enter") {
        event.preventDefault();
        state.browser.input = targetEl.value;
        handleBrowserGo();
        return;
      }
      if (targetEl.matches("[data-ai-input]") && event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        const scope = targetEl.closest("[data-ai-surface]");
        const input = scope ? scope.querySelector("[data-ai-input]") : targetEl;
        state.ai.draft = input ? input.value : state.ai.draft;
        sendAIMessage(input ? input.value : undefined);
        return;
      }
    }

    if ((event.key === "Enter" || event.key === " ") && targetEl && !isEditable) {
      const pressable = targetEl.closest("[data-open-item], [data-open-recent], [data-sound-id], [data-proxy-action='select'], .flashcard[data-quiz-action='flip']");
      if (pressable) { event.preventDefault(); pressable.click(); return; }
    }
  }

  function handleGlobalPaste(event) {
    if (!state.ai.drawerOpen && currentRoute() !== "ai") return;
    const data = event.clipboardData;
    if (!data || !data.items) return;
    for (const item of data.items) {
      if (item.kind === "file" && /^image\//i.test(item.type)) {
        const file = item.getAsFile();
        if (file) { event.preventDefault(); handleAIFiles([file]); return; }
      }
    }
  }

  function aiDropZone(target) {
    return target instanceof Element ? target.closest(".ai-panel, .ai-full-view, .ai-drawer") : null;
  }

  function handleGlobalDragOver(event) {
    if (!aiDropZone(event.target)) return;
    if (state.ai.busy) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }

  function handleGlobalDrop(event) {
    if (!aiDropZone(event.target)) return;
    event.preventDefault();
    if (state.ai.busy) return;
    if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length) handleAIFiles(event.dataTransfer.files);
  }

  /* ---------- Guest sessions (same as B-Tier, no email needed) ---------- */

  function isGuestSessionUser() {
    return Boolean(state.user && state.user.tier === "guest" && /@guest\.local$/i.test(String(state.user.email || "")));
  }
  function guestBarDismissed() {
    try { return sessionStorage.getItem("nexus.guestBarOff") === "1"; } catch { return false; }
  }
  function renderGuestBar() {
    const slot = document.getElementById("guestBarSlot");
    if (!slot) return;
    if (!isGuestSessionUser() || guestBarDismissed()) { slot.hidden = true; slot.innerHTML = ""; return; }
    slot.hidden = false;
    slot.innerHTML = `<div class="guest-bar" role="status">
      <span class="guest-bar-text">${icon("sparkles", "icon icon-sm")} <strong>Guest mode (same as B-Tier)</strong> · Sign in with an email to save your account across devices</span>
      <button type="button" class="btn btn-sm btn-primary" id="guestBarSignIn">Sign in</button>
      <button type="button" class="icon-btn" id="guestBarClose" aria-label="Dismiss guest bar" title="Dismiss">${icon("x", "icon icon-sm")}</button>
    </div>`;
    const signIn = document.getElementById("guestBarSignIn");
    if (signIn) signIn.addEventListener("click", () => signOut("Signed out of Guest mode."));
    const close = document.getElementById("guestBarClose");
    if (close) close.addEventListener("click", () => {
      try { sessionStorage.setItem("nexus.guestBarOff", "1"); } catch {}
      renderGuestBar();
    });
  }

  function showGuestCooldown(message, seconds) {
    state.guestCooldownUntil = Date.now() + seconds * 1000;
    const btn = document.getElementById("guestSessionBtn");
    if (dom.gateHint) {
      dom.gateHint.hidden = false;
      dom.gateHint.textContent = message;
      dom.gateHint.dataset.guestCooldown = "1";
    }
    if (btn) { btn.classList.remove("is-loading"); btn.disabled = true; }
    runCooldownCountdown("guest-start", seconds, (remaining) => {
      if (remaining > 0) {
        state.guestCooldownUntil = Date.now() + remaining * 1000;
        if (btn) btn.disabled = true;
        return;
      }
      state.guestCooldownUntil = 0;
      if (btn) btn.disabled = false;
      if (dom.gateHint && dom.gateHint.dataset.guestCooldown === "1") {
        dom.gateHint.hidden = true;
        dom.gateHint.textContent = "";
        delete dom.gateHint.dataset.guestCooldown;
        updateGateConnection();
      }
    });
  }

  function submitGateQuickProxy() {
    const input = $("#gateQuickUrl");
    const raw = String(input ? input.value : "").trim();
    if (!raw) { showLoginError("Paste a link or type what to search for."); return; }
    const target = looksLikeUrl(raw) ? normalizeUrl(raw) : (/^https?:\/\//i.test(raw) ? raw : searchEngineUrl(raw));
    if (!/^https?:\/\//i.test(target)) { showLoginError("That does not look like a link."); return; }
    if (state.guestCooldownUntil && state.guestCooldownUntil > Date.now()) {
      const wait = Math.max(1, Math.ceil((state.guestCooldownUntil - Date.now()) / 1000));
      showLoginError(`Slow down a moment. Try again in ${wait}s.`);
      return;
    }
    if (dom.loginError) { dom.loginError.hidden = true; dom.loginError.textContent = ""; }
    state.pendingGateUrl = target;
    startGuestSession();
  }

  async function startGuestSession() {
    const btn = document.getElementById("guestSessionBtn");
    if (state.guestCooldownUntil && state.guestCooldownUntil > Date.now()) return;
    if (btn && btn.classList.contains("is-loading")) return;
    if (btn) { btn.classList.add("is-loading"); btn.disabled = true; }
    if (dom.loginError) dom.loginError.hidden = true;
    let res;
    try {
      res = await apiFetch("/api/auth/guest-session", {
        method: "POST", body: {}, skipAuthHandling: true, noAuth: true, noKeys: true, timeoutMs: 18000, quiet: true
      });
    } finally {
      if (btn) btn.classList.remove("is-loading");
    }
    const gateCooldown = coolDownSec(res);
    if (gateCooldown) {
      const message = (res && res.data && res.data.error) || `Slow down a moment. Try again in ${gateCooldown}s.`;
      state.pendingGateUrl = "";
      logClient("warn", `Guest sign-in waiting: ${message}`);
      showGuestCooldown(message, gateCooldown);
      return;
    }
    if (btn) btn.disabled = false;
    if (!res || !res.ok || !res.data || !res.data.ok) {
      const message = res && res.data && res.data.error ? res.data.error : (res && res.networkError ? "Could not reach the Worker. Check Connection settings or use local preview." : "Guest sign-in failed.");
      state.pendingGateUrl = "";
      showLoginError(message);
      return;
    }
    try { localStorage.setItem(LS.session, res.data.token); } catch {}
    try { sessionStorage.removeItem("nexus.guestBarOff"); } catch {}
    applySession(res.data);
    logClient("ok", "Started a Guest session (same as B-Tier)");
    const loaded = await loadCatalog();
    await enterApp({ catalogLoaded: loaded });
  }

  /* ---------- Instant Play arcade, offline mode, and the Check-up ---------- */

  const ARCADE_ONLINE_ROUTES = ["ai", "youtube", "tiktok", "roblox", "movies", "music", "proxies", "social", "portals", "cloud", "ps5", "devtools"];
  let swReloading = false;

  let arcadeLoadPromise = null;
  function ensureArcadeScript() {
    if (window.NexusArcade) return Promise.resolve(true);
    if (arcadeLoadPromise) return arcadeLoadPromise;
    arcadeLoadPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = new URL("arcade.js", document.baseURI).href;
      script.async = true;
      script.onload = () => resolve(Boolean(window.NexusArcade));
      script.onerror = () => { arcadeLoadPromise = null; resolve(false); };
      document.head.appendChild(script);
    });
    return arcadeLoadPromise;
  }
  async function startArcadeGame(id, opts) {
    if (!opts || !opts.fromRoom) {
      if (state.arcadeRoom && state.arcadeRoom.code && state.arcadeRoom.game !== id) stopArcadeRoom(true);
    }
    const gameMeta = arcadeListView().find(g => String(g.id) === String(id));
    recordGameSave(`arcade:${id}`, gameMeta ? gameMeta.title : String(id), { best: arcadeBestScore(id) });
    const activeRoom = state.arcadeRoom && state.arcadeRoom.code && state.arcadeRoom.game === id ? arcadeRoomBridge(state.arcadeRoom) : null;
    const stage = document.getElementById("arcadeStage");
    if (!stage) return;
    if (!window.NexusArcade) {
      stage.hidden = false;
      stage.innerHTML = `<div class="empty-state">${icon("loader", "icon spinner")}<p>Loading Instant Play…</p></div>`;
      const ok = await ensureArcadeScript();
      if (!ok) {
        stage.innerHTML = `<div class="empty-state">${icon("alert-triangle")}<h3>Instant Play did not load</h3><p>Check your connection and try again.</p><div class="cluster"><button type="button" class="btn btn-primary" data-arcade-game="${attr(id)}">${icon("refresh-cw")} Retry</button></div></div>`;
        return;
      }
      const liveStage = document.getElementById("arcadeStage");
      if (!liveStage) return;
      liveStage.textContent = "";
    }
    const mountStage = document.getElementById("arcadeStage");
    if (!mountStage || !window.NexusArcade) return;
    mountStage.hidden = false;
    window.NexusArcade.mount(mountStage, id, { back() { stopArcadeGame(); }, room: activeRoom || undefined });
    try { mountStage.scrollIntoView({ behavior: "smooth", block: "start" }); } catch {}
  }
  function stopArcadeGame() {
    if (window.NexusArcade) window.NexusArcade.stop();
    if (state.arcadeRoom && state.arcadeRoom.code) stopArcadeRoom(true);
    const stage = document.getElementById("arcadeStage");
    if (stage && !stage.hidden) { stage.hidden = true; stage.textContent = ""; }
  }
  function roomStatusLine() {
    const ar = state.arcadeRoom;
    if (!ar || !ar.code) return "No room open. Create one, or enter the 5-letter code your friend shares.";
    const room = ar.room || {};
    const gameName = ar.game === "connect4" ? "Connect Four" : "Tic-Tac-Toe";
    const marks = ar.game === "connect4" ? ["Red", "Yellow"] : ["X", "O"];
    const you = marks[ar.seat] || "—";
    let st = "Waiting for opponent to join…";
    if (room.status === "playing") st = room.turnSeat === ar.seat ? "Your turn" : "Opponent's turn";
    else if (room.status === "won") st = room.winnerSeat === ar.seat ? "You won!" : "Opponent won";
    else if (room.status === "draw") st = "Draw";
    const opp = room.playerCount >= 2 ? (room.opponentOnline ? "Opponent online" : "Opponent offline — waiting") : "Waiting for opponent";
    return `Room ${ar.code} · ${gameName} · You are ${you} · ${st} · ${opp}${ar.error ? " · " + ar.error : ""}`;
  }
  function updateArcadeRoomUi() {
    const box = document.getElementById("arcadeRoomStatus");
    if (box) box.textContent = roomStatusLine();
  }
  function stopArcadeRoom(leave) {
    const ar = state.arcadeRoom;
    if (!ar) return;
    if (ar.timer) clearInterval(ar.timer);
    const code = ar.code, playerId = ar.playerId;
    state.arcadeRoom = { code: "", playerId: "", game: "", seat: 0, room: null, timer: null, polling: false, error: "", bridge: null, onUpdate: null };
    if (leave && code && playerId) {
      try { apiFetch("/api/arcade/room/leave", { method: "POST", body: JSON.stringify({ code, playerId }), quiet: true, timeoutMs: 8000 }).catch(() => {}); } catch {}
    }
    updateArcadeRoomUi();
  }
  async function pollArcadeRoom(ar) {
    if (!ar || state.arcadeRoom !== ar || !ar.code || ar.polling) return;
    ar.polling = true;
    let res = null;
    try { res = await apiFetch(`/api/arcade/room/state?code=${encodeURIComponent(ar.code)}&playerId=${encodeURIComponent(ar.playerId)}`, { quiet: true, timeoutMs: 8000 }); } catch {}
    ar.polling = false;
    if (state.arcadeRoom !== ar) return;
    if (res && res.ok && res.data && res.data.ok && res.data.room) {
      ar.error = "";
      ar.seat = res.data.room.seat;
      const before = JSON.stringify(ar.room);
      ar.room = res.data.room;
      if (before !== JSON.stringify(ar.room) && typeof ar.onUpdate === "function") { try { ar.onUpdate(ar.room); } catch {} }
    } else if (res && res.data && res.data.error) {
      ar.error = res.data.error;
    } else {
      ar.error = "Connection lost — retrying…";
    }
    updateArcadeRoomUi();
  }
  function startArcadeRoomPolling(ar) {
    if (ar.timer) clearInterval(ar.timer);
    ar.timer = setInterval(() => pollArcadeRoom(ar), 1100);
    pollArcadeRoom(ar);
  }
  function setRoomError(msg) {
    const ar = state.arcadeRoom;
    if (!ar) return;
    ar.error = msg || "";
    updateArcadeRoomUi();
  }
  function arcadeRoomBridge(ar) {
    if (ar.bridge) return ar.bridge;
    const post = async (path, body) => {
      let res = null;
      try { res = await apiFetch(path, { method: "POST", body: JSON.stringify({ code: ar.code, playerId: ar.playerId, ...(body || {}) }), quiet: true, timeoutMs: 10000 }); } catch {}
      if (res && res.ok && res.data && res.data.ok) {
        if (res.data.room && state.arcadeRoom === ar) {
          ar.room = res.data.room;
          ar.seat = res.data.room.seat;
          if (typeof ar.onUpdate === "function") { try { ar.onUpdate(ar.room); } catch {} }
        }
        setRoomError("");
        return { ok: true, room: res && res.data ? res.data.room : null };
      }
      const msg = (res && res.data && res.data.error) || "Connection dropped. Try again in a moment.";
      setRoomError(msg);
      return { ok: false, error: msg };
    };
    ar.bridge = {
      seat: ar.seat,
      initial: ar.room,
      get current() { return ar.room; },
      code: ar.code,
      game: ar.game,
      onUpdate(fn) { ar.onUpdate = fn; },
      send(move) { return post("/api/arcade/room/move", { move }); },
      rematch() { return post("/api/arcade/room/rematch", {}); },
      leave() { stopArcadeGame(); }
    };
    return ar.bridge;
  }
  async function createArcadeRoom() {
    const sel = document.getElementById("arcadeRoomGame");
    const game = sel && sel.value === "connect4" ? "connect4" : "tictactoe";
    const box = document.getElementById("arcadeRoomStatus");
    const btn = document.querySelector('[data-room-action="create"]');
    if (btn) btn.disabled = true;
    if (box) box.textContent = "Creating room…";
    let res;
    try {
      res = await apiFetch("/api/arcade/room/create", { method: "POST", body: JSON.stringify({ game }), quiet: true, timeoutMs: 10000 });
    } finally {
      if (btn) btn.disabled = false;
    }
    if (!(res && res.ok && res.data && res.data.ok)) { if (box) box.textContent = (res && res.data && res.data.error) || "Could not create a room. Check your connection and try again."; return; }
    beginArcadeRoomSession(res.data);
  }
  async function joinArcadeRoom() {
    const input = document.getElementById("arcadeRoomCodeInput");
    const box = document.getElementById("arcadeRoomStatus");
    const code = String(input ? input.value : "").trim().toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(code)) { if (box) box.textContent = "Enter the 5-letter room code from your friend."; return; }
    const btn = document.querySelector('[data-room-action="join"]');
    if (btn) btn.disabled = true;
    if (box) box.textContent = "Joining room " + code + "…";
    let res;
    try {
      res = await apiFetch("/api/arcade/room/join", { method: "POST", body: JSON.stringify({ code }), quiet: true, timeoutMs: 10000 });
    } finally {
      if (btn) btn.disabled = false;
    }
    if (!(res && res.ok && res.data && res.data.ok)) { if (box) box.textContent = (res && res.data && res.data.error) || "Could not join that room. Check the code and try again."; return; }
    if (input) input.value = "";
    beginArcadeRoomSession(res.data);
  }
  function beginArcadeRoomSession(data) {
    if (!data || !data.code || !data.playerId || !data.game) return;
    if (state.arcadeRoom && state.arcadeRoom.code) stopArcadeRoom(true);
    const ar = {
      code: data.code, playerId: data.playerId, game: data.game,
      seat: Number(data.seat) || 0, room: data.room || null,
      timer: null, polling: false, error: "", bridge: null, onUpdate: null
    };
    state.arcadeRoom = ar;
    updateArcadeRoomUi();
    startArcadeRoomPolling(ar);
    startArcadeGame(data.game, { fromRoom: true });
  }
  function initArcade() {
    if (state.arcadeReady) return;
    state.arcadeReady = true;
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const roomAction = target.closest("[data-room-action]");
      if (roomAction) {
        const action = roomAction.dataset.roomAction || "";
        if (action === "create") createArcadeRoom();
        else if (action === "join") joinArcadeRoom();
        return;
      }
      const card = target.closest("[data-arcade-game]");
      if (card) { startArcadeGame(card.dataset.arcadeGame || ""); return; }
      const retry = target.closest("[data-offline-retry]");
      if (retry) { renderRoute({ preserveScroll: true }); return; }
      const cup = target.closest("[data-checkup-run]");
      if (cup) { runCheckup(); return; }
      const devcheck = target.closest("[data-device-check]");
      if (devcheck) { runDeviceCheck(); return; }
      const memoSnd = target.closest("[data-meme-sound]");
      if (memoSnd) { playMemeSound(memoSnd.dataset.memeSound || ""); return; }
      const inst = target.closest("[data-install-nexus]");
      if (inst) {
        if (state.installPrompt) { try { state.installPrompt.prompt(); } catch {} state.installPrompt = null; }
        else toast("On iPad: tap Share, then Add to Home Screen.", "info", 4000);
      }
    });
  }

  function offlineViewHtml(route) {
    return `<div class="empty-state offline-card">${icon("wifi")}<h3>You need internet for this</h3><p><strong>${esc(ROUTE_TITLES[route] || "This page")}</strong> needs a connection. Instant Play games, Notes, Quiz, the focus timer, and your saved tabs still work offline.</p><div class="cluster"><button type="button" class="btn btn-primary" data-route="games">${icon("zap")} Instant Play</button><button type="button" class="btn" data-route="notes">${icon("clipboard")} Notes</button><button type="button" class="btn" data-route="quiz">${icon("book-open")} Quiz</button><button type="button" class="btn" data-offline-retry="1">${icon("refresh-cw")} Retry</button></div></div>`;
  }
  function updateOfflineBar() {
    const offline = navigator.onLine === false;
    let bar = document.getElementById("offlineBar");
    if (!offline) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "offlineBar";
      bar.className = "offline-bar";
      bar.setAttribute("role", "status");
      bar.textContent = "Offline — Instant Play, Quiz, and your saved tabs still work.";
      document.body.appendChild(bar);
    }
  }
  function serviceWorkerReloadSafe() {
    if (document.querySelector("#arcadeStage:not([hidden])") || document.querySelector(".arcade-shell")) return false;
    if (state.arcadeRoom && state.arcadeRoom.code) return false;
    if (state.call && state.call.phase && state.call.phase !== "idle") return false;
    if (document.querySelector(".web-tab-pane")) return false;
    if (currentRoute() === "proxies" && document.querySelector("#browserFrame")) return false;
    if (currentRoute() === "tiktok" && document.querySelector(".viewer-frame")) return false;
    if (currentRoute() === "youtube" && document.querySelector(".viewer-frame")) return false;
    return true;
  }
  function initOffline() {
    const registerServiceWorker = () => {
      try {
        if ("serviceWorker" in navigator && window.location.protocol === "https:") {
          const swUrl = new URL("sw.js", document.baseURI).href;
          const swScope = new URL("./", document.baseURI).pathname;
          navigator.serviceWorker.register(swUrl, { scope: swScope }).then((reg) => {
            if (reg.waiting) { try { reg.waiting.postMessage("SKIP_WAITING"); } catch {} }
            reg.addEventListener("updatefound", () => {
              const sw = reg.installing;
              if (!sw) return;
              sw.addEventListener("statechange", () => {
                if (sw.state === "installed" && navigator.serviceWorker.controller) {
                  toast("New Nexus version ready — it will apply the next time you reload Nexus.", "info", 6000);
                  try { sw.postMessage("SKIP_WAITING"); } catch {}
                }
              });
            });
          }).catch(() => {});
          navigator.serviceWorker.addEventListener("controllerchange", () => {
            if (swReloading) return;
            if (!serviceWorkerReloadSafe()) {
              if (!state.swUpdatePending) {
                state.swUpdatePending = true;
                toast("Update ready — it will apply on your next full reload, so your game, call, or open page stays live.", "info", 5200);
              }
              return;
            }
            swReloading = true;
            try { window.location.reload(); } catch {}
          });
        }
      } catch {}
    };
    // Registration waits for the load event so it never competes with the first paint.
    if (document.readyState === "complete") afterPaint(registerServiceWorker);
    else window.addEventListener("load", () => afterPaint(registerServiceWorker), { once: true });
    window.addEventListener("offline", updateOfflineBar);
    window.addEventListener("online", updateOfflineBar);
    window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); state.installPrompt = event; });
    updateOfflineBar();
  }
  const CORE_STATUS_KEYS = [
    ["youtube", "YouTube"], ["tiktok", "TikTok"], ["roblox", "Roblox"],
    ["ai", "AI"], ["proxy", "Proxy"], ["calls", "Calls"]
  ];
  function coreStatusProbeDefs() {
    const apiProbe = (key, name, path, options, detailFn) => ({
      key, name,
      run: async () => {
        const r = await apiFetch(path, { timeoutMs: 14000, quiet: true, skipAuthHandling: true, ...options });
        if (r.ok && r.data && r.data.ok !== false) {
          const detail = detailFn ? detailFn(r.data) : "";
          return { state: "working", detail: detail || "Working" };
        }
        const status = Number(r.status) || 0;
        const down = r.networkError || status === 0 || status >= 500 || status === 401 || status === 403;
        return { state: down ? "down" : "limited", detail: (r.data && r.data.error) || (r.networkError ? "No answer" : `HTTP ${status}`) };
      }
    });
    return [
      { key: "worker", name: "Worker health", run: async () => {
        const r = await apiFetch("/api/health", { timeoutMs: 10000, quiet: true, noAuth: true, noKeys: true, skipAuthHandling: true });
        if (r.ok && r.data && r.data.ok) return { state: "working", detail: "v" + (r.data.version || "") };
        return { state: r.networkError ? "down" : "limited", detail: r.networkError ? "No answer" : `HTTP ${r.status || "error"}` };
      } },
      { key: "catalog", name: "Catalog feed", run: async () => {
        const r = await apiFetch("/api/daily-feed", { timeoutMs: 12000, quiet: true, noAuth: true, noKeys: true, skipAuthHandling: true });
        if (r.ok && r.data && r.data.version) return { state: "working", detail: "v" + r.data.version };
        return { state: r.networkError ? "down" : "limited", detail: r.networkError ? "No answer" : `HTTP ${r.status || "error"}` };
      } },
      apiProbe("ai", "AI models", "/api/ai/models", { timeoutMs: 12000 }, d => String(d.total || (d.models || []).length) + " models"),
      { key: "movies", name: "Movies", run: async () => {
        const r = await apiFetch("/api/movies/featured", { timeoutMs: 12000, quiet: true, skipAuthHandling: true });
        if (r.ok && r.data && r.data.ok) return { state: "working", detail: String(r.data.total || (r.data.items || []).length) + " films" };
        return { state: r.networkError ? "down" : "limited", detail: r.networkError ? "No answer" : `HTTP ${r.status || "error"}` };
      } },
      apiProbe("roblox", "Roblox", "/api/roblox/games?sort=top-trending", { timeoutMs: 14000 }, d => String((d.items || []).length) + " games"),
      apiProbe("youtube", "YouTube", `/api/youtube/search?q=${encodeURIComponent("music")}`, { timeoutMs: 14000 }, d => (Array.isArray(d.results) && d.results.length ? `${d.results.length} results` : "Working")),
      apiProbe("tiktok", "TikTok", `/api/tiktok/search?q=${encodeURIComponent("video")}`, { timeoutMs: 14000 }, d => (Array.isArray(d.items) && d.items.length ? `${d.items.length} results` : "Working")),
      { key: "calls", name: "Calls", run: async () => {
        const r = await apiFetch("/api/call", { method: "POST", body: { action: "incoming" }, timeoutMs: 10000, quiet: true, skipAuthHandling: true });
        if (r.ok && r.data && r.data.ok) return { state: "working", detail: "Ready" };
        const status = Number(r.status) || 0;
        return { state: (r.networkError || status === 0 || status >= 500) ? "down" : "limited", detail: (r.data && r.data.error) || `HTTP ${status}` };
      } },
      { key: "proxy", name: "Proxy", run: async () => {
        const picked = getProxyUrl("https://example.com/", {});
        if (!picked || !picked.url) return { state: "down", detail: "No proxy token" };
        try {
          const r = await fetchWithTimeout(picked.url, { cache: "no-store" }, 10000);
          return r && r.ok ? { state: "working", detail: "HTTP " + r.status } : { state: "limited", detail: r ? "HTTP " + r.status : "No answer" };
        } catch { return { state: "down", detail: "No answer" }; }
      } }
    ];
  }
  function coreStatusLabel(s) { return s === "working" ? "Working" : (s === "limited" ? "Limited" : "Down"); }
  function coreStatusClass(s) { return s === "working" ? "badge-green" : (s === "limited" ? "badge-yellow" : "badge-red"); }
  function coreStatusHtml() {
    const cs = state.coreStatus;
    const items = cs.items || {};
    const cells = CORE_STATUS_KEYS.map(([key, label]) => {
      const hit = items[key];
      const st = hit && hit.state ? hit.state : "";
      const text = st ? coreStatusLabel(st) : (cs.checking ? "Checking…" : "Not checked");
      return `<span class="core-status-item" title="${attr(hit && hit.detail ? hit.detail : "")}"><span>${esc(label)}</span><span class="badge ${st ? coreStatusClass(st) : ""}">${esc(text)}</span></span>`;
    }).join("");
    const checked = cs.at ? `Checked ${esc(formatRelative(cs.at))}` : (cs.checking ? "Checking now…" : "Loads from the Check-up");
    return `<div class="card-title">${icon("activity")} Core status <span class="spacer"></span><span class="small muted">${checked}</span><button type="button" class="text-btn" data-route="whats-new">Open Check-up</button></div><div class="core-status-row">${cells}</div>`;
  }
  function updateHomeCoreStatus() {
    const host = document.getElementById("homeCoreStatus");
    if (host) host.innerHTML = coreStatusHtml();
  }
  async function refreshCoreStatus() {
    if (state.coreStatus.checking) return;
    state.coreStatus.checking = true;
    updateHomeCoreStatus();
    const defs = coreStatusProbeDefs();
    const results = await Promise.all(defs.map(async def => {
      const started = performance.now();
      try {
        const out = await def.run();
        return [def.key, { state: out.state, detail: out.detail, ms: Math.round(performance.now() - started) }];
      } catch (err) {
        return [def.key, { state: "down", detail: (err && err.message) || "failed", ms: Math.round(performance.now() - started) }];
      }
    }));
    const items = Object.fromEntries(results);
    state.coreStatus = { at: Date.now(), items, checking: false };
    lsSet(LS.coreStatus, { at: state.coreStatus.at, items });
    updateHomeCoreStatus();
  }
  function ensureCoreStatusFresh() {
    if (state.coreStatus.checking) return;
    if (!state.coreStatus.items || Date.now() - (state.coreStatus.at || 0) > 10 * 60 * 1000) refreshCoreStatus();
  }
  function openInstantGame(id) {
    const gameId = String(id || "2048");
    if (currentRoute() === "games") { startArcadeGame(gameId); return; }
    navigate("games");
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      const stage = document.getElementById("arcadeStage");
      if (stage) { clearInterval(timer); startArcadeGame(gameId); }
      else if (tries > 25) clearInterval(timer);
    }, 60);
  }
  function injectWhatsNewTools() {
    const view = dom.view;
    if (!view || view.querySelector("#whatsNewTools")) return;
    const box = document.createElement("section");
    box.id = "whatsNewTools";
    box.className = "card mt-3";
    box.innerHTML = `<div class="card-title">${icon("activity")} Check-up <span class="spacer"></span><button type="button" class="btn btn-sm" data-install-nexus="1">${icon("download")} Install Nexus</button><button type="button" class="btn btn-sm" data-device-check="1">${icon("monitor")} Device check</button><button type="button" class="btn btn-sm btn-primary" data-checkup-run="1">${icon("refresh-cw")} Run check-up</button></div>
      <p class="field-help">Checks the Worker, catalog feed, AI models, movies, YouTube, TikTok, Roblox, Calls and the proxy live. Core status on Home uses these same results and stays cached for 10 minutes. Install Nexus to your home screen (on iPad: Share → Add to Home Screen).</p>
      <div class="checkup-list" id="checkupList"><div class="checkup-row"><span>Not checked yet</span><span>—</span></div></div>`;
    view.insertBefore(box, view.firstChild);
  }
  async function runCheckup() {
    const list = document.getElementById("checkupList");
    if (!list) return;
    const probes = coreStatusProbeDefs();
    list.innerHTML = `<div class="checkup-row"><span>Running the check-up…</span><span>…</span></div>`;
    const rows = [];
    const coreItems = {};
    for (const probe of probes) {
      const started = performance.now();
      let out;
      try { out = await probe.run(); } catch (err) { out = { state: "down", detail: (err && err.message) || "failed" }; }
      const ms = Math.round(performance.now() - started);
      const ok = out.state === "working";
      coreItems[probe.key] = { state: out.state, detail: out.detail || "", ms };
      const detail = out.detail ? esc(out.detail) + " · " : "";
      rows.push(`<div class="checkup-row ${ok ? "is-ok" : "is-bad"}"><span>${esc(probe.name)}</span><span>${detail}${ms} ms ${ok ? "✓" : "✗"}</span></div>`);
    }
    list.innerHTML = rows.join("");
    const saved = {};
    for (const [key] of CORE_STATUS_KEYS) if (coreItems[key]) saved[key] = coreItems[key];
    state.coreStatus = { at: Date.now(), items: { ...(state.coreStatus.items || {}), ...saved }, checking: false };
    lsSet(LS.coreStatus, { at: state.coreStatus.at, items: state.coreStatus.items });
    updateHomeCoreStatus();
  }

  async function runDeviceCheck() {
    const list = document.getElementById("checkupList");
    if (!list) return;
    list.innerHTML = `<div class="checkup-row"><span>Running the device check…</span><span>…</span></div>`;
    const rows = [];
    const add = (name, ok, detail) => rows.push(`<div class="checkup-row ${ok ? "is-ok" : "is-bad"}"><span>${esc(name)}</span><span>${esc(detail)} ${ok ? "✓" : "✗"}</span></div>`);
    // Styles loaded
    let cssOk = false, cssDetail = "no style sheet loaded";
    try {
      const sheets = Array.from(document.styleSheets || []);
      cssOk = sheets.length > 0;
      cssDetail = cssOk ? `${sheets.length} style sheet${sheets.length === 1 ? "" : "s"}` : cssDetail;
    } catch {}
    add("Styles loaded", cssOk, cssDetail);
    // app.js loaded + version
    let appOk = false, appDetail = "app.js has not run";
    try {
      const src = Array.from(document.scripts || []).map(s => s.src || "").find(s => /(^|\/)app\.js/.test(s)) || "";
      const m = /[?&]v=([0-9.]+)/.exec(src);
      const v = m ? m[1] : (state.catalog && state.catalog.version) || "";
      appOk = Boolean(document.getElementById("app") && v);
      appDetail = appOk ? `app.js v${v}` : "app.js not found";
    } catch {}
    add("app.js loaded", appOk, appDetail);
    // API health
    let apiOk = false, apiDetail = "unreachable";
    try {
      const r = await apiFetch("/api/health", { timeoutMs: 9000, quiet: true, noAuth: true, noKeys: true });
      apiOk = Boolean(r.ok && r.data && r.data.ok);
      apiDetail = apiOk ? `v${(r.data && r.data.version) || "?"}` : `HTTP ${r.status || "error"}`;
    } catch {}
    add("API /api/health", apiOk, apiDetail);
    // Service worker
    let swOk = false, swDetail = "not supported here";
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        swOk = Boolean(reg && (reg.active || reg.waiting || reg.installing));
        swDetail = swOk ? (reg.active ? "active" : "installing") : "not registered";
      }
    } catch { swDetail = "blocked"; }
    add("Service worker", swOk, swDetail);
    // localStorage
    let lsOk = false;
    try { localStorage.setItem("nexus.check", "1"); lsOk = localStorage.getItem("nexus.check") === "1"; localStorage.removeItem("nexus.check"); } catch {}
    add("localStorage", lsOk, lsOk ? "writable" : "blocked");
    // Popups
    let popOk = false;
    try {
      const w = window.open("about:blank", "_blank", "width=320,height=240");
      popOk = Boolean(w);
      if (w) { try { w.close(); } catch {} }
    } catch {}
    add("Popups", popOk, popOk ? "allowed" : "blocked");
    list.innerHTML = rows.join("");
    if (!apiOk) {
      const note = document.createElement("div");
      note.className = "notice is-warn mt-2";
      note.innerHTML = `${icon("alert-triangle")}<div><strong>The API did not answer.</strong> Your school network may block <code>workers.dev</code>. Instant Play games, Quiz and saved tabs still work without it.</div>`;
      list.appendChild(note);
    }
  }

  /* ---------- Real meme sounds (MyInstants) ---------- */

  const memeSounds = { query: "", items: [], loading: false, error: "" };
  let memeSoundAudio = null;

  function memeSoundGridHtml() {
    const s = memeSounds;
    if (s.loading) return `<div class="empty-state"><span class="spinner"></span><p>Searching MyInstants…</p></div>`;
    if (s.error) return `<div class="notice is-warn">${icon("alert-triangle")}<div>${esc(s.error)}</div></div>`;
    if (!s.items.length) return `<p class="field-help">Type a word and press Search to load real meme sounds from MyInstants. Press any button to play its title.</p>`;
    return s.items.map(it => `<button type="button" class="sound-pad" data-meme-sound="${attr(it.url || "")}" title="${attr(it.title || "")}"><span class="pad-name">${icon("volume-2", "icon icon-sm")} ${esc(clamp(it.title || "", 34))}</span><span class="pad-tag">Tap to play</span></button>`).join("");
  }
  function renderMemeSounds() {
    const grid = document.getElementById("memeSoundGrid");
    if (grid) grid.innerHTML = memeSoundGridHtml();
  }
  async function searchMemeSounds(q) {
    const query = clamp(String(q || "").trim(), 60);
    memeSounds.query = query;
    memeSounds.error = "";
    if (!query) { memeSounds.items = []; renderMemeSounds(); return; }
    memeSounds.loading = true;
    renderMemeSounds();
    const res = await apiFetch(`/api/sounds/search?q=${encodeURIComponent(query)}`, { timeoutMs: 15000, quiet: true });
    memeSounds.loading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.items)) {
      memeSounds.items = res.data.items;
      memeSounds.error = "";
    } else {
      memeSounds.items = [];
      memeSounds.error = (res.data && res.data.error) || "MyInstants did not answer. Try again.";
    }
    renderMemeSounds();
  }
  function playMemeSound(url) {
    const src = String(url || "");
    if (!/^https:\/\/www\.myinstants\.com\/media\/sounds\//.test(src)) return;
    try {
      if (memeSoundAudio) { try { memeSoundAudio.pause(); } catch (e) {} }
      memeSoundAudio = new Audio(src);
      const p = memeSoundAudio.play();
      if (p && p.catch) p.catch(() => toast("That sound could not play.", "warn"));
    } catch (e) { toast("That sound could not play.", "warn"); }
  }

  /* ---------- Tabs (up to 6 at once: Nexus pages and proxied websites) ---------- */

  // No cap like Safari: tabs keep stacking. MAX_TABS is only a sanity guard so a broken store can never restore thousands.
  const MAX_TABS = 200;
  const TAB_STORE = "portal.tabs.v1";
  const TAB_SNAPSHOT_KEYS = ["ai", "yt", "tiktok", "roblox", "movies", "proxySearch", "browser", "music", "quiz", "soundboard", "search"];

  function tabList() { return state.tabs.list; }
  function tabById(id) { return tabList().find(t => t.id === String(id || "")) || null; }
  function tabActive() { return tabById(state.tabs.activeId) || tabList()[0] || null; }
  function tabCount() { return tabList().length; }
  function tabAtLimit() { return tabCount() >= MAX_TABS; }
  function tabRouteTitle(route) { return ROUTE_TITLES[route] || "Nexus"; }
  function tabId() { return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`; }
  function tabWebHost() { return document.getElementById("webTabHost"); }
  function tabWebPane(tab) {
    if (!tab || !tab.id) return null;
    return document.querySelector(`.web-tab-pane[data-web-tab="${tab.id}"]`);
  }

  function tabStripHtml() {
    const tabs = tabList();
    const active = tabActive();
    const items = tabs.map(tab => {
      const isActive = Boolean(active && tab.id === active.id);
      const label = tab.kind === "web" ? (tab.title || hostLabel(tab.url) || "Web") : tabRouteTitle(tab.route);
      const iconName = tab.kind === "web" ? "globe" : (ROUTE_ICONS[tab.route] || "layout-grid");
      return `<span class="page-tab ${isActive ? "is-active" : ""}${tab.kind === "web" ? " is-web" : ""}" role="tab" aria-selected="${isActive ? "true" : "false"}">
        <button type="button" class="page-tab-main" data-page-tab="${attr(tab.id)}" title="${attr(label)}" aria-label="${attr(label)} tab"${isActive ? ' aria-current="page"' : ""}>${icon(iconName, "icon icon-sm")}<span class="page-tab-title">${esc(clamp(label, 26))}</span></button>
        <button type="button" class="page-tab-close" data-page-tab-close="${attr(tab.id)}" aria-label="Close ${attr(label)} tab" title="Close tab">${icon("x", "icon icon-sm")}</button>
      </span>`;
    }).join("");
    return `<div class="page-tabs-scroll">${items}</div>
      <div class="page-tabs-end">
        <button type="button" class="page-tab-add" data-page-tab-new="1" aria-label="New tab" title="New tab (Ctrl+Alt+T; Alt+1 to Alt+9 switch tabs)">${icon("plus", "icon icon-sm")}</button>
        <span class="page-tab-count" aria-live="polite" title="Open tabs">${tabs.length}</span>
      </div>`;
  }
  function tabRenderStrip() {
    const host = document.getElementById("tabStrip");
    if (!host) return;
    host.innerHTML = tabStripHtml();
  }

  function tabSave() {
    try {
      const tabs = tabList().map(t => ({
        id: t.id, kind: t.kind, route: t.route || "", title: t.title || "",
        url: t.url || "", nodeId: t.nodeId || "", direct: Boolean(t.direct),
        stack: Array.isArray(t.stack) ? t.stack.slice(-40) : [],
        index: Number.isInteger(t.index) ? t.index : -1
      }));
      localStorage.setItem(TAB_STORE, JSON.stringify({ v: 1, activeId: state.tabs.activeId, tabs: tabs.slice(0, MAX_TABS) }));
    } catch {}
  }
  function tabLoadSaved() {
    try {
      const raw = localStorage.getItem(TAB_STORE);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.tabs)) return null;
      const tabs = [];
      for (const t of data.tabs) {
        if (!t || typeof t.id !== "string" || tabs.length >= MAX_TABS) continue;
        if (t.kind === "web") {
          if (!/^https?:\/\//i.test(String(t.url || ""))) continue;
          tabs.push({
            id: t.id, kind: "web", route: "", title: clamp(String(t.title || hostLabel(t.url) || "Web"), 80),
            url: String(t.url), proxyUrl: "", nodeId: String(t.nodeId || ""), direct: Boolean(t.direct),
            stack: Array.isArray(t.stack) ? t.stack.filter(u => /^https?:\/\//i.test(String(u))).slice(-40) : [String(t.url)],
            index: Number.isInteger(t.index) ? Math.min(Math.max(0, t.index), 39) : 0,
            snapshot: null, scroll: 0
          });
        } else if (ROUTE_TITLES[t.route]) {
          tabs.push({
            id: t.id, kind: "app", route: String(t.route), title: tabRouteTitle(t.route),
            url: "", proxyUrl: "", nodeId: "", direct: false, stack: [], index: -1, snapshot: null, scroll: 0
          });
        }
      }
      if (!tabs.length) return null;
      tabs.forEach(t => {
        if (t.kind === "web" && t.index >= t.stack.length) t.index = t.stack.length - 1;
        if (t.kind === "web" && !t.stack.length) { t.stack = [t.url]; t.index = 0; }
      });
      const activeId = tabs.some(t => t.id === data.activeId) ? data.activeId : tabs[0].id;
      return { tabs, activeId };
    } catch { return null; }
  }

  function tabSnapshotSave(tab) {
    if (!tab || tab.kind !== "app") return;
    const shot = {};
    for (const key of TAB_SNAPSHOT_KEYS) {
      try { shot[key] = key in state ? JSON.parse(JSON.stringify(state[key])) : null; } catch { shot[key] = null; }
    }
    tab.snapshot = shot;
    tab.scroll = window.scrollY || 0;
  }
  function tabSnapshotLoad(tab) {
    if (!tab || tab.kind !== "app" || !tab.snapshot) return;
    for (const key of TAB_SNAPSHOT_KEYS) {
      if (tab.snapshot[key] != null) {
        try { state[key] = JSON.parse(JSON.stringify(tab.snapshot[key])); } catch {}
      }
    }
    const top = Number(tab.scroll) || 0;
    setTimeout(() => { try { window.scrollTo(0, top); } catch {} }, 0);
  }

  function isRobloxUrl(url) {
    try { return /^https:\/\/(?:www\.)?roblox\.com(?:\/|$)/i.test(new URL(String(url || "")).href); } catch { return false; }
  }
  function setWebTabStatus(tab, mode, message = "") {
    const pane = tabWebPane(tab);
    if (!pane) return;
    const status = pane.querySelector(".web-tab-status");
    if (!status) return;
    if (mode === "hide") { status.hidden = true; status.innerHTML = ""; return; }
    status.hidden = false;
    if (mode === "loading") {
      status.innerHTML = `<div class="web-tab-status-box">${icon("loader", "icon spinner")}<strong>Checking Roblox…</strong><p>${esc(message || "Waiting for Roblox to finish loading.")}</p></div>`;
    } else {
      status.innerHTML = `<div class="web-tab-status-box">${icon("alert-triangle")}<strong>Roblox did not finish loading</strong><p>${esc(message || "Roblox may be slow or blocking the proxy right now.")}</p><div class="cluster"><button type="button" class="btn btn-sm btn-primary" data-page-tab-action="retry-load">${icon("refresh-cw")} Retry</button><button type="button" class="btn btn-sm" data-page-tab-action="original">${icon("external-link")} Open original site</button></div></div>`;
    }
  }
  function armRobloxReadiness(tab) {
    if (!tab || tab.kind !== "web") return;
    if (!isRobloxUrl(tab.url)) { setWebTabStatus(tab, "hide"); return; }
    if (tab._readyTimer) { clearTimeout(tab._readyTimer); tab._readyTimer = null; }
    tab._robxLoaded = false;
    setWebTabStatus(tab, "loading");
    tab._readyTimer = setTimeout(() => {
      tab._readyTimer = null;
      if (tab._robxLoaded || !state.tabs.list.includes(tab)) return;
      setWebTabStatus(tab, "error", "Roblox has not answered after 25 seconds. Check your connection or try the original site.");
    }, 25000);
  }
  function updateWebTabProxyState(origin, source, stateName) {
    if (origin !== workerOrigin()) return;
    document.querySelectorAll(".web-tab-pane").forEach(pane => {
      const frame = pane.querySelector("iframe");
      if (!frame || frame.contentWindow !== source) return;
      const tab = tabById(pane.dataset.webTab || "");
      if (!tab || !isRobloxUrl(tab.url)) return;
      if (stateName === "loaded") {
        tab._robxLoaded = true;
        if (tab._readyTimer) { clearTimeout(tab._readyTimer); tab._readyTimer = null; }
        setWebTabStatus(tab, "hide");
      } else if (stateName === "error") {
        // Roblox fires harmless error messages while its own scripts settle; only keep
        // the full-screen error if the page never reported that it loaded at all.
        if (tab._robxLoaded) { setWebTabStatus(tab, "hide"); return; }
        if (tab._readyTimer) { clearTimeout(tab._readyTimer); tab._readyTimer = null; }
        setWebTabStatus(tab, "hide");
      }
    });
  }
  function openRobloxTab(url) {
    const clean = normalizeUrl(url);
    if (!/^https:\/\/(?:www\.)?roblox\.com(?:\/|$)/i.test(clean)) { toast("That is not a roblox.com link.", "warn"); return; }
    const existing = tabList().find(t => t.kind === "web" && t.url === clean);
    if (existing) { tabSwitch(existing.id); return; }
    tabOpenWeb(clean);
  }

  function tabWebBarInnerHtml(tab) {
    const node = tab.nodeId ? getProxyNodes().find(n => n.id === tab.nodeId) : null;
    const badge = tab.direct ? "Direct" : (node ? node.name : "Proxy");
    const latency = node && !tab.direct ? nodeLatencyLabel(node).text : "";
    return `<button type="button" class="icon-btn" data-page-tab-action="back" aria-label="Back" title="Back" ${tab.index > 0 ? "" : "disabled"}>${icon("arrow-left")}</button>
      <button type="button" class="icon-btn" data-page-tab-action="forward" aria-label="Forward" title="Forward" ${tab.index < tab.stack.length - 1 ? "" : "disabled"}>${icon("arrow-right")}</button>
      <button type="button" class="icon-btn" data-page-tab-action="reload" aria-label="Reload page" title="Reload page">${icon("refresh-cw")}</button>
      <div class="viewer-address">${icon("globe-2", "icon icon-sm")}<input class="web-tab-input" type="text" inputmode="url" value="${attr(tab.url || "")}" aria-label="Web tab address" autocomplete="off" spellcheck="false"></div>
      <button type="button" class="btn btn-sm btn-primary" data-page-tab-action="go">Go</button>
      <button type="button" class="btn btn-sm" data-page-tab-action="reader" title="Read this page as clean text with Read aloud and Page Tutor">${icon("book-open")} Reader</button>
      <button type="button" class="btn btn-sm" data-page-tab-action="original" title="Open the original site in a new tab">${icon("external-link")} Open original</button>
      <button type="button" class="btn btn-sm" data-page-tab-action="direct">${icon("external-link")} ${tab.direct ? "Proxy" : "Direct"}</button>
      <button type="button" class="btn btn-sm" data-page-tab-action="fullscreen">${icon("maximize")} Full screen</button>
      <span class="badge ${tab.direct ? "badge-yellow" : "badge-green"}" title="${attr(latency ? `Latency ${latency}` : "")}">${esc(clamp(badge, 24))}</span>`;
  }
  function tabWebSyncBar(tab) {
    const pane = tabWebPane(tab);
    if (!pane) return;
    const bar = pane.querySelector(".web-tab-bar");
    if (bar) bar.innerHTML = tabWebBarInnerHtml(tab);
  }
  function tabEnsureWebPane(tab) {
    const host = tabWebHost();
    if (!host || !tab || tab.kind !== "web") return null;
    let pane = tabWebPane(tab);
    if (pane) return pane;
    if (!tab.proxyUrl) {
      const picked = getProxyUrl(tab.url, { nodeId: tab.nodeId || "" });
      tab.proxyUrl = (picked && picked.url) || tab.url;
      tab.direct = Boolean(picked && picked.direct);
      tab.nodeId = picked && picked.node ? picked.node.id : "";
    }
    pane = document.createElement("div");
    pane.className = "web-tab-pane";
    pane.dataset.webTab = tab.id;
    pane.hidden = true;
    pane.innerHTML = `<div class="web-tab-bar">${tabWebBarInnerHtml(tab)}</div><iframe class="web-tab-frame" src="${attr(tab.proxyUrl || tab.url)}" title="${attr(tab.title || "Web page")}" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen; autoplay; clipboard-write; clipboard-read; encrypted-media; picture-in-picture; web-share; geolocation; pointer-lock; gamepad" allowfullscreen></iframe><div class="web-tab-reader" hidden></div><div class="web-tab-status" hidden></div>`;
    host.appendChild(pane);
    armRobloxReadiness(tab);
    return pane;
  }
  function removeWebPane(tab) {
    if (!tab) return;
    const pane = tabWebPane(tab);
    if (pane) pane.remove();
    const host = tabWebHost();
    if (host && !host.querySelector(".web-tab-pane")) host.hidden = true;
  }

  function tabApplyWebView(tab) {
    const host = tabWebHost();
    if (!host) return;
    const isWeb = Boolean(tab && tab.kind === "web");
    host.hidden = !isWeb;
    if (dom.view) dom.view.hidden = isWeb;
    host.querySelectorAll(".web-tab-pane").forEach(p => {
      const visible = isWeb && p.dataset.webTab === tab.id;
      p.hidden = !visible;
      const frame = p.querySelector("iframe");
      if (!frame) return;
      const paneTab = tabById(p.dataset.webTab || "");
      const keepAlive = paneTab && /^https:\/\/(?:www\.)?roblox\.com(?:\/|$)/i.test(paneTab.url || "");
      if (visible) {
        if (frame.dataset.unloaded === "1") {
          delete frame.dataset.unloaded;
          const restore = frame.dataset.src || "";
          if (restore && frame.getAttribute("src") !== restore) frame.src = restore;
        }
      } else if (keepAlive) {
        frame.dataset.keepAlive = "1";
      } else if (frame.dataset.unloaded !== "1") {
        // Keep at most one heavy page live: unload hidden tabs and rebuild on return.
        const current = frame.getAttribute("src") || "";
        if (current && current !== "about:blank") frame.dataset.src = current;
        frame.dataset.unloaded = "1";
        try { frame.src = "about:blank"; } catch {}
      }
    });
  }

  function tabDepart() {
    stopReaderSpeech();
    const active = tabActive();
    if (active && active.kind === "app") tabSnapshotSave(active);
    const host = tabWebHost();
    if (host) host.querySelectorAll(".web-tab-pane").forEach(p => { p.hidden = true; });
  }

  function tabEnter(tab) {
    if (!tab) return;
    state.tabs.activeId = tab.id;
    if (tab.kind === "web") {
      const pane = tabEnsureWebPane(tab);
      if (pane) {
        const frame = pane.querySelector("iframe");
        if (frame && frame.dataset.unloaded === "1") {
          delete frame.dataset.unloaded;
          if (tab.proxyUrl) frame.src = tab.proxyUrl;
        } else if (frame && frame.getAttribute("src") !== tab.proxyUrl) {
          frame.setAttribute("src", tab.proxyUrl);
        }
        tabWebSyncBar(tab);
      }
      tabApplyWebView(tab);
      if (dom.topbarTitle) dom.topbarTitle.textContent = tab.title || "Web";
      if (!state.disguiseApplied) document.title = `${tab.title || "Web"} — Nexus`;
    } else {
      tabApplyWebView(tab);
      tabSnapshotLoad(tab);
      const route = ROUTE_TITLES[tab.route] ? tab.route : "home";
      const hash = buildHash(route, new URLSearchParams());
      if (window.location.hash !== hash) {
        window.location.hash = hash;
      } else {
        state.currentRoute = route;
        state.currentParams = new URLSearchParams();
        state.view = { route, params: state.currentParams };
        renderRoute({ applyParams: true });
      }
    }
    tabRenderStrip();
    tabSave();
    updateActiveNav();
  }

  function tabSwitch(id) {
    const next = tabById(id);
    if (!next) return;
    const active = tabActive();
    if (active && active.id === next.id) { tabRenderStrip(); return; }
    tabDepart();
    tabEnter(next);
  }

  function tabAdd(tab) {
    if (tabAtLimit()) return null;
    const record = Object.assign({
      id: tabId(), kind: "app", route: "home", title: "", url: "", proxyUrl: "", nodeId: "",
      direct: false, stack: [], index: -1, snapshot: null, scroll: 0
    }, tab || {});
    if (record.kind === "app") { record.title = tabRouteTitle(record.route); record.url = ""; record.proxyUrl = ""; record.direct = false; }
    else {
      record.title = clamp(record.title || hostLabel(record.url) || "Web", 80);
      if (!record.stack.length) { record.stack = [record.url]; record.index = 0; }
    }
    state.tabs.list.push(record);
    return record;
  }
  function tabAddApp(route) {
    if (!ROUTE_TITLES[route]) route = "home";
    if (tabAtLimit()) return null;
    tabDepart();
    const tab = tabAdd({ kind: "app", route });
    if (!tab) return null;
    tabEnter(tab);
    return tab;
  }
  function tabAddWeb(href) {
    if (tabAtLimit()) return null;
    tabDepart();
    const picked = getProxyUrl(href, {});
    const tab = tabAdd({
      kind: "web", url: href, title: hostLabel(href) || "Web",
      nodeId: picked && picked.node ? picked.node.id : "",
      direct: Boolean(picked && picked.direct),
      proxyUrl: (picked && picked.url) || href,
      stack: [href], index: 0
    });
    if (!tab) return null;
    tabEnter(tab);
    return tab;
  }

  function openTabLimitDialog(pending) {
    state.tabs.pending = pending || null;
    const what = pending && pending.kind === "web" ? (hostLabel(pending.value) || "that website") : tabRouteTitle(pending ? pending.value : "home");
    openModal(modalShell({
      title: "Tab limit reached (6 of 6)",
      subtitle: "Close a tab first, or replace the current tab.",
      iconName: "layers", size: "",
      body: `<p class="field-help">Nexus keeps up to ${MAX_TABS} tabs open at once. <strong>Replace this tab</strong> turns the tab you are on into ${esc(what)}. Nothing is dropped without your say.</p>`,
      footer: `<button type="button" class="btn" data-page-tab-action="cancel-replace">Cancel</button><button type="button" class="btn btn-primary" data-page-tab-action="replace-tab">Replace this tab</button>`
    }));
  }

  function tabOpenApp(route) {
    if (!ROUTE_TITLES[route]) route = "home";
    const existing = tabList().find(t => t.kind === "app" && t.route === route);
    if (existing) { tabSwitch(existing.id); return true; }
    if (tabAtLimit()) { openTabLimitDialog({ kind: "app", value: route }); return false; }
    return Boolean(tabAddApp(route));
  }
  function tabOpenWeb(input) {
    const clean = normalizeUrl(input);
    let target;
    try { target = new URL(clean); if (!/^https?:$/.test(target.protocol)) throw new Error("bad"); } catch { toast("Enter a valid http(s) address.", "warn"); return null; }
    const href = target.href;
    const existing = tabList().find(t => t.kind === "web" && t.url === href);
    if (existing) { tabSwitch(existing.id); return existing; }
    if (tabAtLimit()) { openTabLimitDialog({ kind: "web", value: href }); return null; }
    return tabAddWeb(href);
  }

  function tabNewStart() {
    tabAddApp("newtab");
  }

  function tabReplaceActiveApp(route) {
    if (!ROUTE_TITLES[route]) route = "home";
    const active = tabActive();
    if (!active) return;
    if (active.kind === "web") removeWebPane(active);
    active.kind = "app";
    active.route = route;
    active.title = tabRouteTitle(route);
    active.url = ""; active.proxyUrl = ""; active.nodeId = ""; active.direct = false;
    active.stack = []; active.index = -1; active.snapshot = null; active.scroll = 0;
    tabEnter(active);
  }
  function tabReplaceActiveWeb(href) {
    const active = tabActive();
    if (!active) return;
    if (active.kind === "web") removeWebPane(active);
    const picked = getProxyUrl(href, {});
    active.kind = "web";
    active.url = href;
    active.title = hostLabel(href) || "Web";
    active.nodeId = picked && picked.node ? picked.node.id : "";
    active.direct = Boolean(picked && picked.direct);
    active.proxyUrl = (picked && picked.url) || href;
    active.stack = [href];
    active.index = 0;
    active.snapshot = null;
    active.scroll = 0;
    tabEnter(active);
  }

  function closePageTab(id) {
    const list = tabList();
    const index = list.findIndex(t => t.id === String(id || ""));
    if (index < 0) return;
    const tab = list[index];
    const wasActive = tab.id === state.tabs.activeId;
    stopReaderSpeech();
    closeReaderFor(tab.id);
    if (tab._readyTimer) { clearTimeout(tab._readyTimer); tab._readyTimer = null; }
    if (tab.kind === "web") removeWebPane(tab);
    state.tabs.list = list.filter(t => t.id !== tab.id);
    if (!state.tabs.list.length) {
      const fresh = tabAdd({ kind: "app", route: "newtab" });
      if (fresh) tabEnter(fresh);
      tabRenderStrip(); tabSave();
      return;
    }
    if (wasActive) {
      const next = state.tabs.list[Math.min(index, state.tabs.list.length - 1)];
      tabEnter(next);
    } else {
      tabRenderStrip();
      tabSave();
    }
  }

  function tabRouteArrived(route) {
    if (!state.tabs.ready || !state.user) return;
    const active = tabActive();
    if (active && active.kind === "app") {
      const next = ROUTE_TITLES[route] ? route : "home";
      if (active.route !== next) { active.route = next; active.title = tabRouteTitle(next); }
      tabRenderStrip();
      tabSave();
      return;
    }
    if (!ROUTE_TITLES[route]) return;
    const existing = tabList().find(t => t.kind === "app" && t.route === route);
    if (existing) { tabSwitch(existing.id); return; }
    if (tabAtLimit() && active) {
      removeWebPane(active);
      state.tabs.list = tabList().filter(t => t.id !== active.id);
    }
    const tab = tabAdd({ kind: "app", route });
    if (tab) tabEnter(tab);
  }

  function tabWebLoad(tab, url, options = {}) {
    if (!tab || !/^https?:\/\//i.test(String(url || ""))) return;
    stopReaderSpeech();
    closeReaderFor(tab.id);
    tab.url = url;
    tab.title = hostLabel(url) || "Web";
    if (options.direct != null) tab.direct = Boolean(options.direct);
    const picked = tab.direct ? { url, node: null, direct: true } : getProxyUrl(url, { nodeId: tab.nodeId || "" });
    tab.proxyUrl = (picked && picked.url) || url;
    if (!tab.direct) tab.nodeId = picked && picked.node ? picked.node.id : tab.nodeId;
    const pane = tabEnsureWebPane(tab);
    if (pane) {
      const frame = pane.querySelector("iframe");
      if (frame) { delete frame.dataset.unloaded; frame.setAttribute("src", tab.proxyUrl); }
      tabWebSyncBar(tab);
      armRobloxReadiness(tab);
    }
    if (tab.kind === "web" && tab.id === state.tabs.activeId) {
      if (dom.topbarTitle) dom.topbarTitle.textContent = tab.title;
      if (!state.disguiseApplied) document.title = `${tab.title} — Nexus`;
    }
    tabRenderStrip();
    tabSave();
  }
  function tabWebNavigate(tab, raw) {
    if (!tab) return;
    const clean = normalizeUrl(raw);
    let target;
    try { target = new URL(clean); if (!/^https?:$/.test(target.protocol)) throw new Error("bad"); } catch { toast("Enter a valid http(s) address.", "warn"); return; }
    const href = target.href;
    const stack = tab.stack.slice(0, Math.max(0, tab.index + 1));
    stack.push(href);
    while (stack.length > 40) stack.shift();
    tab.stack = stack;
    tab.index = stack.length - 1;
    tabWebLoad(tab, href, { direct: false });
  }
  function tabWebBack(tab) {
    if (!tab || tab.index <= 0) return;
    tab.index -= 1;
    tabWebLoad(tab, tab.stack[tab.index], { direct: false });
  }
  function tabWebForward(tab) {
    if (!tab || tab.index >= tab.stack.length - 1) return;
    tab.index += 1;
    tabWebLoad(tab, tab.stack[tab.index], { direct: false });
  }

  function handlePageTabAction(action, el) {
    if (action === "replace-tab") {
      const pending = state.tabs.pending;
      state.tabs.pending = null;
      closeModal();
      if (!pending) return;
      if (pending.kind === "app") tabReplaceActiveApp(pending.value);
      else tabReplaceActiveWeb(pending.value);
      return;
    }
    if (action === "cancel-replace") { state.tabs.pending = null; closeModal(); return; }
    const pane = el instanceof Element ? el.closest(".web-tab-pane") : null;
    if (!pane) return;
    const tab = tabById(pane.dataset.webTab || "");
    if (!tab || tab.kind !== "web") return;
    if (action === "back") { tabWebBack(tab); return; }
    if (action === "forward") { tabWebForward(tab); return; }
    if (action === "reload") { tabWebLoad(tab, tab.url); return; }
    if (action === "go") {
      const input = pane.querySelector(".web-tab-input");
      const raw = input ? input.value.trim() : "";
      if (!raw) return;
      if (looksLikeUrl(raw)) tabWebNavigate(tab, raw);
      else tabWebNavigate(tab, searchEngineUrl(raw));
      return;
    }
    if (action === "direct") { tabWebLoad(tab, tab.url, { direct: !tab.direct }); return; }
    if (action === "reader") { if (tab.url) openReader(tab.url, tab.id); return; }
    if (action === "original") {
      try { const w = window.open(tab.url, "_blank", "noopener"); if (!w) window.location.href = tab.url; } catch { window.location.href = tab.url; }
      return;
    }
    if (action === "retry-load") { tabWebLoad(tab, tab.url); return; }
    if (action === "fullscreen") {
      const frame = pane.querySelector("iframe");
      if (frame) toggleFullscreenElement(frame);
      return;
    }
  }

  function pageTabActionClick(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const actionEl = target.closest("[data-page-tab-action]");
    if (actionEl) { handlePageTabAction(actionEl.dataset.pageTabAction || "", actionEl); return; }
    const closeEl = target.closest("[data-page-tab-close]");
    if (closeEl) { event.preventDefault(); closePageTab(closeEl.dataset.pageTabClose || ""); return; }
    const tabEl = target.closest("[data-page-tab]");
    if (tabEl) { tabSwitch(tabEl.dataset.pageTab || ""); return; }
    const addEl = target.closest("[data-page-tab-new]");
    if (addEl) { tabNewStart(); return; }
    const webEl = target.closest("[data-page-tab-web]");
    if (webEl) { tabOpenWeb(webEl.dataset.pageTabWeb || ""); return; }
  }

  function pageTabKeydown(event) {
    if (!state.tabs.ready || !state.user) return;
    const switchDef = shortcutById("tab-switch");
    if (switchDef && switchDef.matches(event)) {
      const tab = tabList()[switchDef.tabIndex(event) - 1];
      if (tab) { event.preventDefault(); tabSwitch(tab.id); }
      return;
    }
    const newDef = shortcutById("tab-new");
    if (newDef && newDef.matches(event)) {
      event.preventDefault();
      tabNewStart();
    }
  }

  function initPageTabs() {
    if (state.tabs.ready) return;
    state.tabs.ready = true;
    document.addEventListener("click", pageTabActionClick);
    document.addEventListener("keydown", pageTabKeydown);
    const saved = tabLoadSaved();
    const startRoute = ROUTE_TITLES[state.currentRoute] ? state.currentRoute : "home";
    if (saved) {
      state.tabs.list = saved.tabs;
      state.tabs.activeId = saved.activeId;
      const deep = saved.tabs.find(t => t.kind === "app" && t.route === startRoute);
      if (deep) state.tabs.activeId = deep.id;
      else if (startRoute !== "home" && !tabAtLimit()) {
        const tab = tabAdd({ kind: "app", route: startRoute });
        if (tab) state.tabs.activeId = tab.id;
      }
    } else {
      const tab = tabAdd({ kind: "app", route: startRoute });
      if (tab) state.tabs.activeId = tab.id;
    }
    if (!tabList().length) {
      const tab = tabAdd({ kind: "app", route: startRoute });
      if (tab) state.tabs.activeId = tab.id;
    }
    const active = tabActive();
    if (active) {
      if (active.kind === "web") tabEnter(active);
      else { tabApplyWebView(active); tabRenderStrip(); tabSave(); }
    } else {
      tabRenderStrip();
    }
  }

  function resetPageTabs() {
    try { localStorage.removeItem(TAB_STORE); } catch {}
    const host = tabWebHost();
    if (host) { host.innerHTML = ""; host.hidden = true; }
    if (dom.view) dom.view.hidden = false;
    state.tabs = { list: [], activeId: "", ready: false, pending: null };
    const strip = document.getElementById("tabStrip");
    if (strip) strip.innerHTML = "";
  }

  function newTabStartHtml() {
    const recents = (state.recents || []).filter(r => r && r.kind === "browser" && /^https?:\/\//i.test(String(r.url || ""))).slice(0, 8);
    const tiles = [
      { route: "ai", label: "AI", icon: "bot" },
      { route: "proxies", label: "Browser", icon: "globe" },
      { route: "youtube", label: "YouTube", icon: "play" },
      { route: "tiktok", label: "TikTok", icon: "music" },
      { route: "roblox", label: "Roblox", icon: "box" },
      
      { route: "music", label: "Music", icon: "headphones" },
      { route: "games", label: "Games", icon: "gamepad" }
    ];
    return `
      ${shortcutBarHtml()}
      ${pageHeadHtml("New Tab", "Search Nexus and the web, or open a quick tile. Keep as many tabs open as you like.", "", "plus")}
      <section class="card" aria-label="New tab search">
        <form class="input-group" id="newTabForm" autocomplete="off">
          <input class="field" id="newTabInput" type="search" maxlength="300" placeholder="Search Nexus, the web, or paste a link" aria-label="Search Nexus, the web, or paste a link">
          <button type="submit" class="btn btn-primary">${icon("search")} Go</button>
        </form>
        <div class="tool-grid tool-grid-2 mt-3">
          ${tiles.map(t => `<button type="button" class="tool-card" data-route="${attr(t.route)}"><span class="tool-icon">${icon(t.icon)}</span><span class="tool-title">${esc(t.label)}</span></button>`).join("")}
        </div>
        ${recents.length ? `<div class="card-title mt-4">${icon("clock")} Recent sites</div><div class="chip-row">${recents.map(r => `<button type="button" class="chip" data-page-tab-web="${attr(r.url || "")}">${icon("globe", "icon icon-sm")} ${esc(clamp(hostLabel(r.url) || r.title || "Site", 30))}</button>`).join("")}</div>` : ""}
      </section>`;
  }

  function submitNewTabSearch() {
    const input = document.getElementById("newTabInput");
    const raw = clamp(String(input ? input.value : "").trim(), 300);
    if (!raw) return;
    if (looksLikeUrl(raw)) {
      if (!tabOpenWeb(raw)) return;
      return;
    }
    if (!state.token) { toast("Sign in to search the web.", "warn"); return; }
    runProxySearch(raw, false);
  }

  /* ---------- Pinned shortcuts, classroom home, theme & layout (3.4.0) ---------- */

  function sanitizeShortcut(raw) {
    if (!raw || typeof raw !== "object") return null;
    const label = clamp(String(raw.label || "").trim(), 30);
    const urlRaw = String(raw.url || "").trim();
    if (!label || !urlRaw) return null;
    let url = "";
    if (/^route:[a-z0-9-]+$/i.test(urlRaw)) url = urlRaw.toLowerCase();
    else if (/^https?:\/\//i.test(urlRaw)) url = urlRaw;
    else if (looksLikeUrl(urlRaw)) url = normalizeUrl(urlRaw);
    if (!url) return null;
    const iconRaw = String(raw.icon || "bookmark").trim().toLowerCase();
    const iconName = /^[a-z0-9-]+$/.test(iconRaw) ? iconRaw : "bookmark";
    return { label, url, icon: iconName };
  }
  function loadShortcutsState() {
    const saved = lsGet(LS.shortcuts, null);
    state.shortcuts = Array.isArray(saved)
      ? saved.map(sanitizeShortcut).filter(Boolean).slice(0, 12)
      : DEFAULT_SHORTCUTS.map(sanitizeShortcut).filter(Boolean);
  }
  function saveShortcutsState() {
    lsSet(LS.shortcuts, state.shortcuts.slice(0, 12));
  }
  const SHORTCUT_ICON_CHOICES = ["bookmark", "globe", "play", "search", "message-circle", "headphones", "camera", "gamepad", "music", "film", "graduation-cap", "sparkles", "monitor", "laptop"];
  function shortcutBarHtml() {
    const list = state.shortcuts || [];
    const tiles = list.map((s, index) => `<button type="button" class="pin-shortcut" data-shortcut-open="${index}" title="${attr(s.url.startsWith("route:") ? "Open in Nexus" : s.url)}">${icon(s.icon)}<span>${esc(s.label)}</span></button>`).join("");
    return `<section class="pin-bar" id="shortcutBar" data-shortcut-bar aria-label="Pinned shortcuts">
      <div class="pin-bar-head"><span class="pin-bar-title">${icon("bookmark", "icon icon-sm")} Pinned</span><button type="button" class="text-btn" data-shortcut-edit>${icon("settings", "icon icon-sm")} Edit shortcuts</button></div>
      <div class="pin-row">${tiles}<button type="button" class="pin-shortcut pin-add" data-shortcut-edit aria-label="Add a pinned shortcut">${icon("plus")}<span>Add</span></button></div>
    </section>`;
  }
  function refreshShortcutBars() {
    const bar = $("#shortcutBar");
    if (bar) bar.outerHTML = shortcutBarHtml();
  }
  function openPinnedShortcut(index) {
    const item = state.shortcuts[Number(index)];
    if (!item) return;
    if (item.url.startsWith("route:")) { navigate(item.url.slice(6)); return; }
    openInNexusBrowser(item.url);
  }
  function openPinnedShortcutsModal() {
    const rows = state.shortcuts.map((s, index) => `<div class="pin-manage-row">
        <span class="pin-manage-icon">${icon(s.icon)}</span>
        <span class="pin-manage-text"><strong>${esc(s.label)}</strong><span class="field-help">${esc(s.url.startsWith("route:") ? `Nexus page: ${s.url.slice(6)}` : s.url)}</span></span>
        <button type="button" class="btn btn-sm btn-danger" data-shortcut-remove="${index}">${icon("trash-2", "icon icon-sm")} Remove</button>
      </div>`).join("");
    const body = `
      <p class="field-help">Pin up to 12 sites or Nexus pages to your Home and New Tab. Use a <span class="inline-code">route:games</span> style address for Nexus pages, or a normal https:// address for a website.</p>
      <div class="pin-manage-list mt-3">${rows || `<div class="field-help">No pinned shortcuts yet. Add one below.</div>`}</div>
      <form id="shortcutAddForm" class="pin-add-form mt-3" autocomplete="off">
        <div class="field-row"><label class="field-label" for="shortcutLabel">Name</label><input class="field" id="shortcutLabel" type="text" maxlength="30" placeholder="e.g. YouTube"></div>
        <div class="field-row"><label class="field-label" for="shortcutUrl">Address or Nexus page</label><input class="field" id="shortcutUrl" type="text" maxlength="300" placeholder="https://www.youtube.com/ or route:games"></div>
        <div class="field-row"><label class="field-label" for="shortcutIcon">Icon</label><select class="select" id="shortcutIcon">${SHORTCUT_ICON_CHOICES.map(n => `<option value="${n}">${esc(n)}</option>`).join("")}</select></div>
        <button type="submit" class="btn btn-primary" ${state.shortcuts.length >= 12 ? "disabled" : ""}>${icon("plus")} Add shortcut</button>
      </form>`;
    openModal(modalShell({ title: "Pinned shortcuts", subtitle: "The quick row at the top of Home and New Tab.", iconName: "bookmark", size: "", label: "Pinned shortcuts", body, footer: `<button type="button" class="btn" data-modal-close>Done</button>` }), { type: "pins" });
  }
  function addPinnedShortcutFromForm() {
    if (state.shortcuts.length >= 12) { toast("You can pin up to 12 shortcuts.", "warn"); return; }
    const labelEl = $("#shortcutLabel"), urlEl = $("#shortcutUrl"), iconEl = $("#shortcutIcon");
    const item = sanitizeShortcut({ label: labelEl ? labelEl.value : "", url: urlEl ? urlEl.value : "", icon: iconEl ? iconEl.value : "bookmark" });
    if (!item) { toast("Add a name and a valid address (or route: page).", "warn"); return; }
    state.shortcuts.push(item);
    saveShortcutsState();
    if (currentRoute() === "home" || currentRoute() === "newtab") renderRoute({ preserveScroll: true });
    else refreshShortcutBars();
    openPinnedShortcutsModal();
    toast("Shortcut pinned", "success", 1800);
  }
  function removePinnedShortcut(index) {
    const idx = Number(index);
    if (!Number.isFinite(idx) || idx < 0 || idx >= state.shortcuts.length) return;
    state.shortcuts.splice(idx, 1);
    saveShortcutsState();
    if (currentRoute() === "home" || currentRoute() === "newtab") renderRoute({ preserveScroll: true });
    else refreshShortcutBars();
    openPinnedShortcutsModal();
  }
  function toggleThemeFromMenu() {
    const next = applyThemeMode(themeKey() === "dark" ? "light" : "dark");
    state.settings.theme = next;
    saveSettings();
    toast(next === "dark" ? "Dark theme on" : "Light theme on", "success", 1800);
  }
  function toggleLayoutFromMenu() {
    const next = applyLayoutMode(layoutKey() === "compact" ? "classic" : "compact");
    state.settings.layout = next;
    saveSettings();
    toast(next === "compact" ? "Compact layout on" : "Classic layout on", "success", 1800);
  }

  function classroomRelativeDue(daysAhead, timeLabel) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const dateText = d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    return `${dateText}${timeLabel ? ` • ${timeLabel}` : ""}`;
  }
  function classroomWeekDays() {
    const today = new Date();
    const mondayOffset = (today.getDay() + 6) % 7;
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayOffset);
    return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map((name, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        name,
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        isToday: d.toDateString() === today.toDateString()
      };
    });
  }
  function classroomHomeHtml() {
    const todayText = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    const days = classroomWeekDays();
    const announcements = [
      { who: "Mr. Carter", when: "Today, 8:05 AM", text: "Chapter 7 quiz is Friday. Bring your formula sheet — a blank copy is posted under Algebra II resources." },
      { who: "Mrs. Nguyen", when: "Yesterday, 3:40 PM", text: "Lab groups for Thursday's titration lab are posted. Read the pre-lab before class." },
      { who: "Front Office", when: "Monday, 9:15 AM", text: "Picture day is next Tuesday during 2nd period. Order forms are in the main office." }
    ];
    const assignments = [
      { subject: "Algebra II", title: "Quadratic functions review", due: classroomRelativeDue(0, "11:59 PM"), status: "Due today", tone: "is-urgent" },
      { subject: "Chemistry", title: "Titration pre-lab questions", due: classroomRelativeDue(1, "8:00 AM"), status: "Due tomorrow", tone: "is-soon" },
      { subject: "English 10", title: "The Great Gatsby reading guide ch. 4–5", due: classroomRelativeDue(2, "11:59 PM"), status: "Due in 2 days", tone: "is-soon" },
      { subject: "World History", title: "Industrial Revolution timeline", due: classroomRelativeDue(4, "11:59 PM"), status: "Due this week", tone: "" },
      { subject: "Computer Science", title: "Loops practice set 3", due: classroomRelativeDue(6, "11:59 PM"), status: "Next week", tone: "" }
    ];
    const weekPlan = [
      { day: "Monday", items: ["Quadratic graphs warm-up", "Lab safety review", "Vocabulary set 8"] },
      { day: "Tuesday", items: ["Completing the square", "Molarity notes", "Reading circle"] },
      { day: "Wednesday", items: ["Quadratic formula", "Titration lab prep", "Timed essay outline"] },
      { day: "Thursday", items: ["Review stations", "Titration lab", "Peer review workshop"] },
      { day: "Friday", items: ["Chapter 7 quiz", "Lab data analysis", "Reading quiz ch. 4–5"] }
    ];
    const resources = [
      { label: "Khan Academy", url: "https://www.khanacademy.org/" },
      { label: "IXL", url: "https://www.ixl.com/" },
      { label: "Classroom", url: "https://classroom.google.com/" },
      { label: "Desmos", url: "https://www.desmos.com/calculator" },
      { label: "Quizlet", url: "https://quizlet.com/" },
      { label: "World History Encyclopedia", url: "https://www.worldhistory.org/" }
    ];
    return `<div class="classroom-home">
      <header class="classroom-banner">
        <div>
          <div class="classroom-kicker">${icon("graduation-cap", "icon icon-sm")} Nexus Classroom</div>
          <h1>Welcome to your classroom home page</h1>
          <p>${esc(todayText)} • Period 2 advisory • Room 114</p>
        </div>
        <button type="button" class="icon-btn classroom-settings-btn" data-action="settings" aria-label="Open settings" title="Home settings">${icon("settings")}</button>
      </header>
      <div class="classroom-grid">
        <div class="classroom-main">
          <section class="classroom-card" aria-label="Announcements">
            <div class="classroom-card-head">${icon("megaphone")} <h2>Announcements</h2></div>
            <div class="classroom-list">
              ${announcements.map(a => `<div class="classroom-announce"><span class="classroom-avatar" aria-hidden="true">${esc(a.who.slice(0, 1))}</span><div><div class="classroom-announce-head"><strong>${esc(a.who)}</strong><span>${esc(a.when)}</span></div><p>${esc(a.text)}</p></div></div>`).join("")}
            </div>
          </section>
          <section class="classroom-card" aria-label="Upcoming assignments">
            <div class="classroom-card-head">${icon("clipboard")} <h2>Upcoming</h2><span class="classroom-head-note">${assignments.length} assignments</span></div>
            <div class="classroom-list">
              ${assignments.map(a => `<div class="classroom-assignment">
                <span class="classroom-subject-badge">${esc(a.subject)}</span>
                <div class="classroom-assignment-body"><strong>${esc(a.title)}</strong><span>Due ${esc(a.due)}</span></div>
                <span class="classroom-status ${a.tone}">${esc(a.status)}</span>
              </div>`).join("")}
            </div>
          </section>
          <section class="classroom-card" aria-label="Weekly plan">
            <div class="classroom-card-head">${icon("list")} <h2>Weekly plan</h2></div>
            <div class="classroom-week-plan">
              ${weekPlan.map(day => `<div class="classroom-plan-day"><strong>${esc(day.day)}</strong><ul>${day.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}
            </div>
          </section>
        </div>
        <aside class="classroom-side">
          <section class="classroom-card" aria-label="This week">
            <div class="classroom-card-head">${icon("clock")} <h2>This week</h2></div>
            <div class="classroom-calendar">
              ${days.map(d => `<div class="classroom-day ${d.isToday ? "is-today" : ""}"><span>${esc(d.name.slice(0, 3))}</span><strong>${esc(d.date)}</strong>${d.isToday ? `<em>Today</em>` : ""}</div>`).join("")}
            </div>
          </section>
          <section class="classroom-card" aria-label="Subject resources">
            <div class="classroom-card-head">${icon("book-open")} <h2>Subject resources</h2></div>
            <div class="classroom-resources">
              ${resources.map(r => `<button type="button" class="classroom-resource" data-open-url="${attr(r.url)}">${icon("external-link", "icon icon-sm")} ${esc(r.label)}</button>`).join("")}
            </div>
            <p class="classroom-note">Sample classroom page for Nexus — nothing here is sent to a school.</p>
          </section>
        </aside>
      </div>
    </div>`;
  }

  /* ---------- Game favorites and saves tied to the account ---------- */

  function sanitizeLocalGameData(raw) {
    const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const favorites = [];
    for (const id of Array.isArray(src.favorites) ? src.favorites : []) {
      const clean = clamp(String(id || "").trim(), 120);
      if (clean && !favorites.includes(clean)) favorites.push(clean);
      if (favorites.length >= 600) break;
    }
    const saves = {};
    let count = 0;
    for (const [rawId, rawSave] of Object.entries(src.saves && typeof src.saves === "object" && !Array.isArray(src.saves) ? src.saves : {})) {
      if (count >= 600) break;
      const id = clamp(String(rawId || "").trim(), 120);
      if (!id || !rawSave || typeof rawSave !== "object") continue;
      const entry = { lastPlayed: Math.max(0, Number(rawSave.lastPlayed) || 0), plays: Math.max(0, Math.floor(Number(rawSave.plays) || 0)) };
      const name = clamp(String(rawSave.name || ""), 90);
      if (name) entry.name = name;
      const best = Number(rawSave.best);
      if (Number.isFinite(best) && best > 0) entry.best = Math.round(best);
      saves[id] = entry;
      count += 1;
    }
    return {
      favorites,
      saves,
      updatedAt: Math.max(0, Number(src.updatedAt) || 0),
      owner: typeof src.owner === "string" ? clamp(src.owner.trim().toLowerCase(), 120) : ""
    };
  }
  function resetGameDataSync() {
    const gd = state.gameData;
    if (gd.pushTimer) { clearTimeout(gd.pushTimer); gd.pushTimer = null; }
    gd.syncing = false;
    gd.syncState = "device";
    gd.pendingLocal = false;
    refreshGameSyncLabels();
  }
  function loadGameDataState() {
    const saved = sanitizeLocalGameData(lsGet(LS.gameData, null));
    state.gameData.favorites = saved.favorites;
    state.gameData.saves = saved.saves;
    state.gameData.updatedAt = saved.updatedAt;
    state.gameData.owner = saved.owner;
    state.gameData.syncState = "device";
    state.gameData.syncAt = 0;
    state.gameData.syncing = false;
    state.gameData.pushTimer = null;
    state.gameData.pendingLocal = false;
  }
  function saveGameDataLocal() {
    const payload = { favorites: state.gameData.favorites.slice(0, 600), saves: state.gameData.saves, updatedAt: Date.now(), owner: state.gameData.owner || "" };
    state.gameData.updatedAt = payload.updatedAt;
    lsSet(LS.gameData, payload);
  }
  function accountGameDataKey() {
    const favs = [...state.gameData.favorites].sort();
    const saves = {};
    for (const id of Object.keys(state.gameData.saves).sort()) saves[id] = state.gameData.saves[id];
    return JSON.stringify({ favorites: favs, saves });
  }
  function gameDataFromPayload(data) {
    return sanitizeLocalGameData({ favorites: data && data.favorites, saves: data && data.saves, updatedAt: data && data.updatedAt });
  }
  function mergeGameDataLocal(base, incoming) {
    const favorites = [...base.favorites];
    for (const id of incoming.favorites) if (!favorites.includes(id)) favorites.push(id);
    const saves = { ...base.saves };
    for (const [id, entry] of Object.entries(incoming.saves)) {
      const cur = saves[id];
      if (!cur) { saves[id] = entry; continue; }
      const next = { lastPlayed: Math.max(cur.lastPlayed || 0, entry.lastPlayed || 0), plays: Math.max(cur.plays || 0, entry.plays || 0) };
      const name = entry.name || cur.name || "";
      if (name) next.name = name;
      const best = Math.max(Number(cur.best) || 0, Number(entry.best) || 0);
      if (best > 0) next.best = best;
      saves[id] = next;
    }
    return { favorites: favorites.slice(0, 600), saves, updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0), owner: base.owner || incoming.owner || "" };
  }
  function gameSaveStatusLabel() {
    const gd = state.gameData;
    if (!state.user || !state.token || state.user.localPreview) return "Saved on this device";
    if (gd.syncing) return "Syncing…";
    if (gd.syncState === "synced") return "Saved to your account";
    if (gd.syncState === "pending") return "Saving…";
    if (gd.syncState === "error") return "Saved on this device — sync failed";
    return "Saved on this device";
  }
  function refreshGameSyncLabels() {
    const text = gameSaveStatusLabel();
    $$("[data-game-sync]").forEach(el => { el.textContent = text; });
  }
  function isGameFavorite(id) {
    return state.gameData.favorites.includes(String(id || ""));
  }
  function refreshGameFavoriteButtons() {
    $$("[data-game-fav]").forEach(btn => {
      const id = btn.dataset.gameFav || "";
      const fav = isGameFavorite(id);
      btn.classList.toggle("is-fav", fav);
      btn.setAttribute("aria-pressed", fav ? "true" : "false");
      btn.setAttribute("aria-label", fav ? "Remove from favorites" : "Add to favorites");
    });
  }
  function markGameDataDirty() {
    state.gameData.pendingLocal = true;
    saveGameDataLocal();
    refreshGameSyncLabels();
    scheduleGameDataPush();
  }
  function scheduleGameDataPush() {
    const gd = state.gameData;
    if (!state.user || !state.token || state.user.localPreview) {
      gd.syncState = "device";
      refreshGameSyncLabels();
      return;
    }
    if (gd.pushTimer) clearTimeout(gd.pushTimer);
    gd.syncState = "pending";
    refreshGameSyncLabels();
    gd.pushTimer = setTimeout(() => { gd.pushTimer = null; pushGameDataToAccount(); }, 1800);
  }
  async function pushGameDataToAccount() {
    const gd = state.gameData;
    if (!state.user || !state.token || state.user.localPreview) {
      gd.syncState = "device";
      refreshGameSyncLabels();
      return;
    }
    if (gd.syncing) { scheduleGameDataPush(); return; }
    gd.syncing = true;
    refreshGameSyncLabels();
    const sentKey = accountGameDataKey();
    const res = await apiFetch("/api/games/saves", {
      method: "POST",
      body: { favorites: gd.favorites, saves: gd.saves },
      timeoutMs: 15000, quiet: true, skipAuthHandling: true
    });
    if (res.ok && res.data && res.data.ok) {
      const server = gameDataFromPayload(res.data);
      gd.owner = String(state.user.email || "").toLowerCase();
      if (accountGameDataKey() === sentKey) {
        gd.favorites = server.favorites;
        gd.saves = server.saves;
        gd.pendingLocal = false;
      } else {
        const merged = mergeGameDataLocal({ favorites: gd.favorites, saves: gd.saves, updatedAt: 0, owner: gd.owner }, server);
        gd.favorites = merged.favorites;
        gd.saves = merged.saves;
        saveGameDataLocal();
        gd.pushTimer = setTimeout(() => { gd.pushTimer = null; pushGameDataToAccount(); }, 1200);
      }
      gd.syncState = gd.pushTimer ? "pending" : "synced";
      gd.syncAt = Number(res.data.updatedAt) || Date.now();
      if (!gd.pendingLocal) saveGameDataLocal();
    } else {
      const waitSec = coolDownSec(res);
      if (waitSec) {
        gd.syncState = "pending";
        if (gd.pushTimer) clearTimeout(gd.pushTimer);
        gd.pushTimer = setTimeout(() => { gd.pushTimer = null; pushGameDataToAccount(); }, waitSec * 1000 + 200);
      } else {
        gd.syncState = "error";
      }
    }
    gd.syncing = false;
    refreshGameSyncLabels();
  }
  async function syncGameDataFromAccount() {
    const gd = state.gameData;
    if (!state.user || !state.token || state.user.localPreview) {
      gd.syncState = "device";
      refreshGameSyncLabels();
      return;
    }
    if (gd.syncing) return;
    gd.syncing = true;
    gd.syncState = "pending";
    refreshGameSyncLabels();
    const email = String(state.user.email || "").toLowerCase();
    const res = await apiFetch("/api/games/saves", { timeoutMs: 15000, quiet: true, skipAuthHandling: true });
    if (!(res.ok && res.data && res.data.ok)) {
      gd.syncing = false;
      gd.syncState = "error";
      refreshGameSyncLabels();
      return;
    }
    const server = gameDataFromPayload(res.data);
    const serverKey = JSON.stringify({ favorites: [...server.favorites].sort(), saves: Object.fromEntries(Object.keys(server.saves).sort().map(id => [id, server.saves[id]])) });
    const next = gd.owner && gd.owner !== email
      ? { favorites: server.favorites, saves: server.saves }
      : mergeGameDataLocal({ favorites: gd.favorites, saves: gd.saves, updatedAt: 0, owner: email }, server);
    gd.owner = email;
    gd.favorites = next.favorites;
    gd.saves = next.saves;
    gd.syncAt = Number(res.data.updatedAt) || Date.now();
    gd.syncing = false;
    const localKey = accountGameDataKey();
    if (localKey !== serverKey) {
      gd.pendingLocal = true;
      saveGameDataLocal();
      gd.syncState = "pending";
      refreshGameSyncLabels();
      if (gd.pushTimer) clearTimeout(gd.pushTimer);
      gd.pushTimer = setTimeout(() => { gd.pushTimer = null; pushGameDataToAccount(); }, 600);
    } else {
      gd.pendingLocal = false;
      gd.syncState = "synced";
      saveGameDataLocal();
      refreshGameSyncLabels();
    }
    if (currentRoute() === "games") refreshAchromaGamesGrid();
  }
  function toggleGameFavorite(id) {
    const key = clamp(String(id || "").trim(), 120);
    if (!key) return;
    const idx = state.gameData.favorites.indexOf(key);
    if (idx >= 0) {
      state.gameData.favorites.splice(idx, 1);
      toast("Removed from game favorites", "info", 1600);
    } else {
      state.gameData.favorites.push(key);
      toast("Added to game favorites", "success", 1600);
    }
    markGameDataDirty();
    refreshGameFavoriteButtons();
    if (currentRoute() === "games") refreshAchromaGamesGrid();
  }
  function recordGameSave(id, name, extra = {}) {
    const key = clamp(String(id || "").trim(), 120);
    if (!key) return null;
    const cur = state.gameData.saves[key] && typeof state.gameData.saves[key] === "object" ? state.gameData.saves[key] : {};
    const entry = { lastPlayed: Date.now(), plays: Math.max(0, Math.floor(Number(cur.plays) || 0)) + 1 };
    const cleanName = clamp(String(name || cur.name || ""), 90);
    if (cleanName) entry.name = cleanName;
    const best = Math.max(Number(cur.best) || 0, Number(extra.best) || 0);
    if (best > 0) entry.best = Math.round(best);
    state.gameData.saves[key] = entry;
    markGameDataDirty();
    if (currentRoute() === "games") refreshAchromaGamesGrid();
    return entry;
  }
  function arcadeBestScore(id) {
    try { return Math.max(0, Number(localStorage.getItem("nexus.arcade." + id) || 0) || 0); } catch { return 0; }
  }

  /* ---------- Achroma local game library (Local tab) ---------- */

  const ACHROMA_SOURCE_LABELS = { selenite: "Selenite", quasar: "Quasar", truffled: "Truffled", web: "Web", other: "Other" };
  function achromaGameFavId(id) { return `achroma:${id}`; }
  function achromaGameById(id) {
    return (state.achromaGames.items || []).find(g => String(g.id) === String(id)) || null;
  }
  function achromaSourceBadge(source) {
    const key = ACHROMA_SOURCE_LABELS[source] ? source : "other";
    return `<span class="achroma-source is-${key}">${esc(ACHROMA_SOURCE_LABELS[key])}</span>`;
  }
  async function loadAchromaGames(force = false) {
    const ag = state.achromaGames;
    if (ag.loading) return;
    if (ag.loaded && !force) return;
    ag.loading = true;
    ag.error = "";
    if (force) { ag.items = []; ag.loaded = false; }
    refreshAchromaGamesGrid();
    const res = await apiFetch("/api/achroma/games", { timeoutMs: 22000, quiet: true, skipAuthHandling: true });
    ag.loading = false;
    if (res.ok && res.data && res.data.ok && Array.isArray(res.data.items)) {
      ag.items = res.data.items.map(g => ({
        id: clamp(String(g.id || ""), 90),
        name: clamp(String(g.name || ""), 120),
        image: /^https?:\/\//i.test(String(g.image || "")) ? String(g.image) : "",
        launch: /^https?:\/\//i.test(String(g.launch || "")) ? String(g.launch) : "",
        source: ACHROMA_SOURCE_LABELS[g.source] ? g.source : "other",
        cloud: Boolean(g.cloud)
      })).filter(g => g.id && g.name && g.launch);
      ag.loaded = true;
      ag.error = "";
    } else {
      ag.error = (res.data && res.data.error) || "The local game library could not load. Check the Worker and try again.";
    }
    refreshAchromaGamesGrid();
    updateGameLibraryTabs();
  }
  function achromaGamesFiltered() {
    const ag = state.achromaGames;
    const q = String(ag.query || "").trim().toLowerCase();
    const source = ag.source || "all";
    return ag.items.filter(g => {
      if (source !== "all" && g.source !== source) return false;
      if (ag.favOnly && !isGameFavorite(achromaGameFavId(g.id))) return false;
      if (!q) return true;
      return `${g.name} ${g.id} ${g.source}`.toLowerCase().includes(q);
    });
  }
  function achromaGameCardHtml(g) {
    const favId = achromaGameFavId(g.id);
    const fav = isGameFavorite(favId);
    const save = state.gameData.saves[favId];
    const plays = save && Number(save.plays) > 0 ? `<span class="achroma-game-plays">${Math.floor(Number(save.plays))} play${Math.floor(Number(save.plays)) === 1 ? "" : "s"}</span>` : "";
    const cover = g.image
      ? `<img src="${attr(g.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="achroma-game-fallback" aria-hidden="true">${icon("gamepad")}</span>`
      : `<span class="achroma-game-fallback is-shown" aria-hidden="true">${icon("gamepad")}</span>`;
    return `<article class="achroma-game-card" data-achroma-card="${attr(g.id)}">
      <button type="button" class="achroma-game-open" data-achroma-play="${attr(g.id)}" aria-label="Play ${attr(g.name)}">
        <span class="achroma-game-cover">${cover}</span>
        <span class="achroma-game-name">${esc(g.name)}</span>
      </button>
      <span class="achroma-game-foot">
        ${achromaSourceBadge(g.source)}
        ${plays}
        <button type="button" class="fav-btn achroma-game-fav ${fav ? "is-fav" : ""}" data-game-fav="${attr(favId)}" aria-label="${fav ? "Remove from favorites" : "Add to favorites"}" aria-pressed="${fav ? "true" : "false"}" title="Favorite">${icon("heart", "icon icon-sm")}</button>
      </span>
    </article>`;
  }
  function achromaGamesGridHtml() {
    const ag = state.achromaGames;
    if (ag.loading && !ag.items.length) {
      return `<div class="empty-state">${icon("loader", "icon spinner")}<h3>Loading the local game library…</h3><p>Fetching the hosted games.</p></div>`;
    }
    if (ag.error && !ag.items.length) {
      return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Game library did not load:</strong> ${esc(ag.error)} <button type="button" class="text-btn" data-achroma-games-retry>Retry</button></div></div>`;
    }
    if (!ag.loaded) return `<div class="empty-state">${icon("gamepad")}<h3>Loading games…</h3></div>`;
    const all = achromaGamesFiltered();
    if (!all.length) {
      return `<div class="empty-state">${icon("search")}<h3>No games match</h3><p>Try another search word or source, or turn off the favorites filter.</p></div>`;
    }
    const visible = Math.max(60, Number(ag.visible) || 60);
    const shown = all.slice(0, visible);
    const remaining = all.length - shown.length;
    return `<div class="achroma-games-grid-inner">${shown.map(achromaGameCardHtml).join("")}</div>
      <div class="achroma-games-foot">
        <span class="field-help">Showing ${shown.length.toLocaleString()} of ${all.length.toLocaleString()} games</span>
        ${remaining > 0 ? `<button type="button" class="btn btn-sm" data-games-more>${icon("plus", "icon icon-sm")} Show ${Math.min(60, remaining)} more</button>` : ""}
      </div>`;
  }
  function refreshAchromaGamesGrid() {
    const host = document.getElementById("achromaGamesGrid");
    if (host) host.innerHTML = achromaGamesGridHtml();
    const count = document.getElementById("achromaGamesCount");
    if (count) count.textContent = state.achromaGames.loaded ? state.achromaGames.items.length.toLocaleString() : (state.achromaGames.loading ? "Loading…" : "1,035");
    const favBtn = document.querySelector("[data-games-fav-only]");
    if (favBtn) {
      favBtn.classList.toggle("is-active", Boolean(state.achromaGames.favOnly));
      favBtn.setAttribute("aria-pressed", state.achromaGames.favOnly ? "true" : "false");
    }
    document.querySelectorAll("[data-games-source]").forEach(btn => {
      btn.classList.toggle("is-active", (btn.dataset.gamesSource || "all") === (state.achromaGames.source || "all"));
    });
    refreshGameSyncLabels();
  }
  function updateGameLibraryTabs() {
    const ag = state.achromaGames;
    const tab = ag.tab === "cloud" ? "cloud" : "local";
    document.querySelectorAll("[data-games-tab]").forEach(btn => {
      const active = btn.dataset.gamesTab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    const localPane = document.getElementById("gameLibLocal");
    const cloudPane = document.getElementById("gameLibCloud");
    if (localPane) localPane.hidden = true;
    if (cloudPane) cloudPane.hidden = false;
    const localTab = document.querySelector('[data-games-tab="local"]');
    const cloudTab = document.querySelector('[data-games-tab="cloud"]');
    if (localTab) localTab.textContent = `Local · ${ag.loaded ? ag.items.length.toLocaleString() : "1,035"}`;
    if (cloudTab) cloudTab.textContent = `Cloud · ${onlineGameEntries().length}`;
  }
  function ensureAchromaGamesLoaded() {
    updateGameLibraryTabs();
  }
  function switchGameLibraryTab(tab) {
    state.achromaGames.tab = tab === "cloud" ? "cloud" : "local";
    updateGameLibraryTabs();
    if (state.achromaGames.tab === "local") ensureAchromaGamesLoaded();
    else updateOnlineGamesGrid();
  }
  function showMoreAchromaGames() {
    state.achromaGames.visible = Math.max(60, Number(state.achromaGames.visible) || 60) + 60;
    refreshAchromaGamesGrid();
  }
  function toggleAchromaFavFilter() {
    state.achromaGames.favOnly = !state.achromaGames.favOnly;
    state.achromaGames.visible = 60;
    refreshAchromaGamesGrid();
  }
  function setAchromaSource(source) {
    state.achromaGames.source = ACHROMA_SOURCE_LABELS[source] ? source : "all";
    state.achromaGames.visible = 60;
    refreshAchromaGamesGrid();
  }
  function openAchromaGame(id) {
    const game = achromaGameById(id);
    if (!game) { toast("That game is no longer in the library.", "warn"); return; }
    if (!game.launch) { toast("This game does not have a launch link.", "warn"); return; }
    recordGameSave(achromaGameFavId(game.id), game.name);
    openCloudGameOverlay({ id: achromaGameFavId(game.id), name: game.name, url: game.launch, proxy: false });
  }
  function cloudGameFrameUrl() {
    const cg = state.cloudGame;
    if (!cg.open) return "";
    if (cg.proxy) {
      const built = getProxyUrl(cg.url, { ua: "desktop" });
      if (built && built.url && !built.direct) return built.url;
    }
    return cg.url;
  }
  let cloudGameSeq = 0;
  function cloudGameNoteHtml(cg) {
    if (cg.proxy) {
      if (cg.autoProxy) return `${icon("globe", "icon icon-sm")}<span>This game site does not allow embedding, so Nexus opened it through its own proxy. If it still looks blank, tap <strong>Browser</strong> to open it full page.</span>`;
      return `${icon("globe", "icon icon-sm")}<span>Loading through the Nexus proxy. If the page stays blank, switch back to direct.</span>`;
    }
    if (cg.probe && cg.probe.frameable === false) {
      return `${icon("alert-triangle", "icon icon-sm")}<span>This site refuses to be embedded${cg.probe.reason ? ` (${esc(cg.probe.reason)})` : ""}. Tap <strong>Via proxy</strong> to load it through the Nexus proxy, or <strong>Browser</strong> to play it full page.</span>`;
    }
    return `${icon("info", "icon icon-sm")}<span>Direct embed. Some games refuse to be embedded — tap <strong>Via proxy</strong> if this stays blank.</span>`;
  }
  function updateCloudGameNote() {
    const cg = state.cloudGame;
    const note = document.getElementById("cloudGameNote");
    if (note && cg.open) note.innerHTML = cloudGameNoteHtml(cg);
  }
  function probeCloudGameFrame(seq, target) {
    if (!/^https?:\/\//i.test(target)) return;
    apiFetch(`/api/games/frame?url=${encodeURIComponent(target)}`, { timeoutMs: 11000, quiet: true, skipAuthHandling: true }).then(res => {
      if (seq !== cloudGameSeq || !state.cloudGame.open || state.cloudGame.url !== target) return;
      if (!res.ok || !res.data || !res.data.ok) return;
      const data = res.data;
      state.cloudGame.probe = data;
      if (data.frameable === false && !state.cloudGame.proxy && !state.cloudGame.manualProxy) {
        const built = getProxyUrl(state.cloudGame.url, { ua: "desktop" });
        if (built && built.url && !built.direct) {
          state.cloudGame.proxy = true;
          state.cloudGame.autoProxy = true;
          applyCloudGameFrame();
          return;
        }
      }
      updateCloudGameNote();
    }).catch(() => {});
  }
  function applyCloudGameFrame() {
    const cg = state.cloudGame;
    const frame = document.getElementById("cloudGameFrame");
    const note = document.getElementById("cloudGameNote");
    if (!frame) return;
    const loading = document.getElementById("cloudGameLoading");
    if (loading) loading.hidden = false;
    if (!frame.dataset.loadBound) {
      frame.dataset.loadBound = "1";
      frame.addEventListener("load", () => {
        const l = document.getElementById("cloudGameLoading");
        if (l) l.hidden = true;
        if (window._cgFallback) { clearTimeout(window._cgFallback); window._cgFallback = null; }
      });
    }
    if (window._cgFallback) { clearTimeout(window._cgFallback); window._cgFallback = null; }
    if (!state.cloudGame.proxy) {
      window._cgFallback = setTimeout(() => {
        if (!state.cloudGame.open || state.cloudGame.proxy) return;
        const l = document.getElementById("cloudGameLoading");
        if (l && l.hidden) return;
        state.cloudGame.proxy = true;
        state.cloudGame.autoProxy = true;
        applyCloudGameFrame();
      }, 14000);
    }
    frame.src = cloudGameFrameUrl();
    if (note) note.innerHTML = cloudGameNoteHtml(cg);
    const proxyBtn = document.querySelector('[data-cloud-game-action="proxy"]');
    if (proxyBtn) {
      proxyBtn.setAttribute("aria-pressed", cg.proxy ? "true" : "false");
      proxyBtn.classList.toggle("is-active", cg.proxy);
    }
  }
  function openCloudGameOverlay(opts) {
    const info = opts || {};
    const target = String(info.url || "");
    if (!/^https?:\/\//i.test(target)) { toast("This game has no launch link.", "warn"); return; }
    closeCloudGameOverlay(true);
    const seq = ++cloudGameSeq;
    state.cloudGame = { open: true, id: String(info.id || ""), name: clamp(String(info.name || "Game"), 90), url: target, proxy: Boolean(info.proxy), manualProxy: Boolean(info.proxy), autoProxy: false, probe: null };
    const overlay = document.createElement("div");
    overlay.id = "cloudGameOverlay";
    overlay.className = "cloud-game-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", state.cloudGame.name);
    overlay.innerHTML = `<div class="cloud-game-shell">
      <div class="cloud-game-bar">
        <button type="button" class="btn btn-sm" data-cloud-game-action="close">${icon("arrow-left")} Close</button>
        <span class="cloud-game-title">${icon("gamepad", "icon icon-sm")} ${esc(state.cloudGame.name)}</span>
        <span class="cloud-game-tools">
          <button type="button" class="btn btn-sm" data-cloud-game-action="proxy" aria-pressed="${state.cloudGame.proxy ? "true" : "false"}">${icon("globe", "icon icon-sm")} Via proxy</button>
          <button type="button" class="fav-btn ${isGameFavorite(state.cloudGame.id) ? "is-fav" : ""}" data-game-fav="${attr(state.cloudGame.id)}" aria-label="Favorite game" aria-pressed="${isGameFavorite(state.cloudGame.id) ? "true" : "false"}">${icon("heart", "icon icon-sm")}</button>
          <button type="button" class="btn btn-sm" data-cloud-game-action="browser">${icon("external-link", "icon icon-sm")} Browser</button>
        </span>
      </div>
      <div class="cloud-game-frame-wrap"><iframe id="cloudGameFrame" class="cloud-game-frame" title="${attr(state.cloudGame.name)}" allow="autoplay; fullscreen; gamepad; clipboard-write" allowfullscreen referrerpolicy="no-referrer"></iframe><div class="cloud-game-loading" id="cloudGameLoading">${icon("loader", "icon spinner")} Loading ${esc(state.cloudGame.name)}…</div></div>
      <div class="cloud-game-note" id="cloudGameNote"></div>
    </div>`;
    document.body.appendChild(overlay);
    document.body.classList.add("no-scroll");
    applyCloudGameFrame();
    probeCloudGameFrame(seq, target);
    overlay.addEventListener("click", event => { if (event.target === overlay) closeCloudGameOverlay(); });
  }
  function closeCloudGameOverlay(silent) {
    const existing = document.getElementById("cloudGameOverlay");
    if (existing) existing.remove();
    cloudGameSeq++;
    if (window._cgFallback) { clearTimeout(window._cgFallback); window._cgFallback = null; }
    const wasOpen = state.cloudGame.open;
    state.cloudGame = { open: false, id: "", name: "", url: "", proxy: false, manualProxy: false, autoProxy: false, probe: null };
    if (!silent && wasOpen && (!dom.modalRoot || dom.modalRoot.hidden)) document.body.classList.remove("no-scroll");
  }
  function handleCloudGameAction(action) {
    if (action === "close") { closeCloudGameOverlay(); return; }
    if (action === "proxy") {
      if (!state.cloudGame.open) return;
      if (!state.cloudGame.proxy) {
        const built = getProxyUrl(state.cloudGame.url, { ua: "desktop" });
        if (!built || built.direct || !state.proxyToken) { toast("Proxy is not available. Sign in or pick a proxy node first.", "warn"); return; }
      }
      state.cloudGame.proxy = !state.cloudGame.proxy;
      state.cloudGame.manualProxy = true;
      state.cloudGame.autoProxy = false;
      applyCloudGameFrame();
      return;
    }
    if (action === "browser") {
      const url = state.cloudGame.url;
      closeCloudGameOverlay();
      if (url) openInNexusBrowser(url);
    }
  }

  /* ---------- Movie shelf helpers (catalog metadata only) ---------- */

  function achromaMovieById(id) {
    const want = String(id || "");
    const am = state.achromaMovies;
    const pools = [am.hero || [], am.top10 || [], am.results || [], ...(am.rows || []).map(r => r.items || [])];
    for (const pool of pools) {
      const found = pool.find(item => item && String(item.id) === want);
      if (found) return found;
    }
    return null;
  }
  async function loadAchromaMovies(force = false) {
    const am = state.achromaMovies;
    const type = am.type === "tv" ? "tv" : "movie";
    if (!force && am.mode === "home" && am.loaded && am.loadedType === type) return;
    if (am.mode === "search" && !force) return;
    if (am.loading && am.loadingType === type && !force) return;
    const token = (am.loadSeq || 0) + 1;
    am.loadSeq = token;
    am.loadingType = type;
    am.loading = true;
    am.error = "";
    if (am.loadedType !== type) { am.hero = []; am.top10 = []; am.rows = []; am.loaded = false; }
    renderAchromaMoviesIntoDom();
    const res = await apiFetch(`/api/movies/catalog?mode=home&type=${type}`, { timeoutMs: 22000, quiet: true, skipAuthHandling: true });
    if (am.loadSeq !== token) return;
    am.loading = false;
    if (am.type !== type) return;
    if (res.ok && res.data && res.data.ok) {
      am.hero = Array.isArray(res.data.hero) ? res.data.hero : [];
      am.top10 = Array.isArray(res.data.top10) ? res.data.top10 : [];
      am.rows = Array.isArray(res.data.rows) ? res.data.rows.filter(r => r && Array.isArray(r.items) && r.items.length) : [];
      if (am.genre && !am.rows.some(r => String(r.key || "") === am.genre)) am.genre = "";
      am.loaded = true;
      am.loadedType = type;
      am.error = "";
    } else {
      am.error = (res.data && res.data.error) || "Movies & TV could not load. Check the Worker and try again.";
      if (!am.rows.length) { am.hero = []; am.top10 = []; }
    }
    renderAchromaMoviesIntoDom();
  }
  async function runAchromaMovieSearch(rawQuery) {
    const am = state.achromaMovies;
    const q = clamp(String(rawQuery == null ? am.query : rawQuery).trim(), 80);
    am.query = q;
    if (!q) {
      am.mode = "home";
      am.results = [];
      am.searchError = "";
      am.searchLoading = false;
      renderAchromaMoviesIntoDom();
      loadAchromaMovies();
      return;
    }
    const type = am.type === "tv" ? "tv" : "movie";
    am.mode = "search";
    am.searchLoading = true;
    am.searchError = "";
    am.results = [];
    renderAchromaMoviesIntoDom();
    const res = await apiFetch(`/api/movies/catalog?mode=search&type=${type}&q=${encodeURIComponent(q)}`, { timeoutMs: 22000, quiet: true, skipAuthHandling: true });
    if (am.mode !== "search" || am.query !== q || am.type !== type) return;
    am.searchLoading = false;
    if (res.ok && res.data && res.data.ok) {
      am.results = Array.isArray(res.data.results) ? res.data.results : [];
      am.searchError = "";
    } else {
      am.results = [];
      am.searchError = (res.data && res.data.error) || "Search failed. Check the Worker and try again.";
    }
    renderAchromaMoviesIntoDom();
  }
  function setAchromaMoviesType(type) {
    const am = state.achromaMovies;
    const next = type === "tv" ? "tv" : "movie";
    if (am.type === next) return;
    am.type = next;
    am.loaded = false;
    am.loadedType = "";
    am.hero = []; am.top10 = []; am.rows = []; am.results = [];
    am.searchError = ""; am.searchLoading = false; am.error = "";
    am.genre = "";
    const wasSearch = am.mode === "search" && am.query;
    if (!wasSearch) am.mode = "home";
    renderAchromaMoviesIntoDom();
    if (wasSearch) runAchromaMovieSearch(am.query);
    else loadAchromaMovies(true);
  }
  function clearAchromaMovieSearch() {
    const am = state.achromaMovies;
    am.query = "";
    am.mode = "home";
    am.results = [];
    am.searchError = "";
    am.searchLoading = false;
    const input = document.getElementById("achromaMovieSearchInput");
    if (input) input.value = "";
    renderAchromaMoviesIntoDom();
    loadAchromaMovies();
  }
  function retryAchromaMovies() {
    const am = state.achromaMovies;
    if (am.mode === "search" && am.query) runAchromaMovieSearch(am.query);
    else loadAchromaMovies(true);
  }
  function achromaRowLabel(key) {
    const raw = String(key || "").trim();
    if (!raw) return "More to watch";
    if (/\s/.test(raw)) return raw;
    return raw.replace(/[_-]+/g, " ").replace(/\b\w/g, ch => ch.toUpperCase());
  }
  function achromaMovieRows() {
    return (state.achromaMovies.rows || [])
      .map(row => ({ key: String(row && row.key || ""), items: Array.isArray(row && row.items) ? row.items.filter(item => item && item.id) : [] }))
      .filter(row => row.items.length);
  }
  function achromaDedupeItems(items, seen, cap = 60) {
    const out = [];
    for (const item of items || []) {
      if (!item || !item.id) continue;
      const id = String(item.id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push(item);
      if (out.length >= cap) break;
    }
    return out;
  }
  function achromaMovieMixItems(limit = 48) {
    const am = state.achromaMovies;
    const pools = [achromaDedupeItems([...(am.hero || []), ...(am.top10 || [])], new Set(), 30)];
    for (const row of achromaMovieRows()) pools.push((row.items || []).slice());
    const seen = new Set();
    const out = [];
    let addedAny = true;
    while (out.length < limit && addedAny) {
      addedAny = false;
      for (const pool of pools) {
        let item = null;
        while (pool.length) {
          const nextItem = pool.shift();
          if (nextItem && nextItem.id && !seen.has(String(nextItem.id))) { item = nextItem; break; }
        }
        if (!item) continue;
        seen.add(String(item.id));
        out.push(item);
        addedAny = true;
        if (out.length >= limit) break;
      }
    }
    return out;
  }
  function achromaRowChipsHtml() {
    const rows = achromaMovieRows();
    if (!rows.length) return "";
    const am = state.achromaMovies;
    const active = rows.some(row => row.key === am.genre) ? am.genre : "";
    const chip = (key, label) => `<button type="button" class="chip ${active === key ? "is-active" : ""}" data-achroma-genre="${attr(key)}" aria-pressed="${active === key ? "true" : "false"}">${esc(label)}</button>`;
    return `<div class="achroma-genre-row mt-2" role="group" aria-label="${state.achromaMovies.type === "tv" ? "TV categories" : "Movie categories"}">
      ${chip("", "Variety mix")}
      ${rows.map(row => chip(row.key, achromaRowLabel(row.key))).join("")}
    </div>`;
  }
  function achromaMovieCardHtml(item) {
    if (!item || !item.id) return "";
    const meta = [item.year, item.rating ? `★ ${Number(item.rating).toFixed(1)}` : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="achroma-movie-card" data-achroma-movie="${attr(item.id)}" aria-label="Open ${attr(item.title)}">
      <span class="achroma-movie-poster"><img src="${attr(item.poster || "")}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="achroma-movie-fallback" aria-hidden="true">${icon(item.media === "tv" ? "tv" : "film")}</span></span>
      <span class="achroma-movie-title">${esc(clamp(item.title, 70))}</span>
      ${meta ? `<span class="achroma-movie-meta">${esc(meta)}</span>` : ""}
    </button>`;
  }
  function achromaMovieHeroHtml(item) {
    if (!item || !item.id) return "";
    const genres = Array.isArray(item.genres) ? item.genres.slice(0, 3).join(" • ") : "";
    return `<div class="achroma-hero">
      <div class="achroma-hero-art"><img src="${attr(item.backdrop || item.poster || "")}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken')"></div>
      <div class="achroma-hero-body">
        <span class="badge badge-orange">${icon("flame", "icon icon-sm")} Featured ${item.media === "tv" ? "show" : "movie"}</span>
        <h3>${esc(item.title)}</h3>
        <p class="achroma-hero-meta">${esc([item.year, item.rating ? `★ ${Number(item.rating).toFixed(1)}` : "", genres].filter(Boolean).join(" · "))}</p>
        ${item.overview ? `<p class="achroma-hero-overview">${esc(clamp(item.overview, 220))}</p>` : ""}
        <div class="cluster"><button type="button" class="btn btn-primary" data-achroma-watch-now="${attr(item.id)}">${icon("play")} Watch now</button></div>
      </div>
    </div>`;
  }
  function achromaMoviesBodyHtml() {
    const am = state.achromaMovies;
    if (am.mode === "search") {
      if (am.searchLoading) return `<div class="empty-state movie-state">${icon("loader", "icon spinner")}<h3>Searching…</h3><p>Looking up “${esc(am.query)}”.</p></div>`;
      if (am.searchError) return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Search did not load:</strong> ${esc(am.searchError)} <button type="button" class="text-btn" data-achroma-movies-retry>Retry</button></div></div>`;
      if (!am.results.length) return `<div class="empty-state movie-state">${icon("search")}<h3>No results for “${esc(am.query)}”</h3><p>Try a different title, or switch between Movies and TV Shows.</p><button type="button" class="btn" data-achroma-search-clear>${icon("x")} Clear search</button></div>`;
      return `<div class="row-between" style="flex-wrap:wrap"><div class="eyebrow">${icon("search")} Results for “${esc(am.query)}”</div><button type="button" class="text-btn" data-achroma-search-clear>${icon("x", "icon icon-sm")} Clear</button></div>
        <div class="achroma-movie-grid mt-2">${am.results.map(achromaMovieCardHtml).join("")}</div>`;
    }
    if (am.loading && !am.rows.length && !am.hero.length && !am.top10.length) {
      return `<div class="empty-state movie-state">${icon("loader", "icon spinner")}<h3>Loading Nexus Movies…</h3><p>Fetching the movie shelf.</p></div>`;
    }
    if (am.error && !am.rows.length && !am.hero.length && !am.top10.length) {
      return `<div class="notice is-warn">${icon("alert-triangle")}<div><strong>Nexus Movies did not load:</strong> ${esc(am.error)} <button type="button" class="text-btn" data-achroma-movies-retry>Retry</button></div></div>`;
    }
    const seen = new Set();
    const all = [];
    for (const item of [...(am.hero || []), ...(am.top10 || []), ...achromaMovieRows().flatMap(row => row.items || [])]) {
      if (!item || !item.id) continue;
      const id = String(item.id);
      if (seen.has(id)) continue;
      seen.add(id);
      all.push(item);
    }
    if (!all.length) {
      return `<div class="empty-state movie-state">${icon("film")}<h3>Nothing to show yet</h3><p>Try searching for a movie or show above.</p></div>`;
    }
    return `<div class="achroma-row-head"><h3 class="achroma-row-title">${icon("film", "icon icon-sm")} ${am.type === "tv" ? "TV shows" : "Movies"} <span class="achroma-row-note">${all.length} title${all.length === 1 ? "" : "s"} — tap one to watch in Nexus</span></h3></div>
      <div class="achroma-movie-grid mt-3">${all.map(achromaMovieCardHtml).join("")}</div>`;
  }
  function renderAchromaMoviesIntoDom() {
    const am = state.achromaMovies;
    const host = document.getElementById("achromaMoviesBody");
    if (host) host.innerHTML = achromaMoviesBodyHtml();
    document.querySelectorAll("[data-achroma-movies-type]").forEach(btn => {
      const active = (btn.dataset.achromaMoviesType === "tv" ? "tv" : "movie") === am.type;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const toolbarClear = document.querySelector(".achroma-movies-search [data-achroma-search-clear]");
    if (toolbarClear) toolbarClear.disabled = !String(am.query || "").trim() && am.mode !== "search";
  }
  function setAchromaMovieGenre(key) {
    const am = state.achromaMovies;
    const next = String(key || "");
    am.genre = achromaMovieRows().some(row => row.key === next) ? next : "";
    renderAchromaMoviesIntoDom();
  }
  function openAchromaMovieModal(id) {
    const item = achromaMovieById(id);
    if (!item) { toast("That title is no longer available.", "warn"); return; }
    state.achromaMovies.current = item;
    const isTv = item.media === "tv";
    const genres = Array.isArray(item.genres) ? item.genres : [];
    const seasonFields = isTv ? `<div class="achroma-tv-fields"><div class="field-row"><label class="field-label" for="achromaTvSeason">Season</label><input class="field" id="achromaTvSeason" type="number" min="1" max="99" value="1" inputmode="numeric"></div><div class="field-row"><label class="field-label" for="achromaTvEpisode">Episode</label><input class="field" id="achromaTvEpisode" type="number" min="1" max="999" value="1" inputmode="numeric"></div></div>` : "";
    const resumeEntry = isTv ? null : movieProgressGet(movieProgressKey("movie", item.id));
    const watchButtons = resumeEntry
      ? `<div class="cluster mt-2"><button type="button" class="btn btn-primary btn-lg" data-achroma-watch-now="${attr(item.id)}">${icon("play")} Resume at ${esc(formatMovieClock(resumeEntry.time))}</button><button type="button" class="btn btn-lg" data-achroma-watch-now="${attr(item.id)}" data-achroma-start-over="1">${icon("rotate-ccw")} Start over</button></div>`
      : `<div class="cluster mt-2"><button type="button" class="btn btn-primary btn-lg" data-achroma-watch-now="${attr(item.id)}">${icon("play")} Watch now — plays inside Nexus</button></div>`;
    const body = `<div class="achroma-detail">
      <div class="achroma-detail-poster"><img src="${attr(item.poster || "")}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="achroma-movie-fallback" aria-hidden="true">${icon(isTv ? "tv" : "film")}</span></div>
      <div class="achroma-detail-body">
        <p class="achroma-detail-meta">${esc([item.year, item.rating ? `★ ${Number(item.rating).toFixed(1)}` : "", isTv ? "TV Show" : "Movie"].filter(Boolean).join(" · "))}</p>
        ${genres.length ? `<div class="chip-row">${genres.map(g => `<span class="chip">${esc(g)}</span>`).join("")}</div>` : ""}
        ${item.overview ? `<p class="field-help achroma-detail-overview">${esc(item.overview)}</p>` : ""}
        ${seasonFields}
        ${watchButtons}
        <p class="field-help">Plays the whole film in Nexus's own video player from its video file stream — a plain video file only, so no third-party pages, scripts, ads or pop-ups load while you watch. Press Watch now and it opens; Reload fetches a fresh file if it ever stalls.${resumeEntry ? ` Nexus saved your spot at ${esc(formatMovieClock(resumeEntry.time))} on this device.` : ""}</p>
      </div>
    </div>`;
    openModal(modalShell({ title: item.title, subtitle: isTv ? "TV Show" : "Movie", iconName: isTv ? "tv" : "film", size: "wide", label: item.title, body, footer: `<button type="button" class="btn" data-modal-close>Close</button>` }), { type: "achromaMovie" });
  }
  function playAchromaProvider() {
    const item = state.achromaMovies.current;
    if (!item) { toast("Open a movie or show first.", "warn"); return; }
    openAchromaMoviePlayer(item);
  }
  const MOVIE_PROGRESS_MAX = 24;
  function movieProgressKey(type, id, season, episode) {
    return type === "tv"
      ? `tv:${id}:${Math.max(1, Number(season) || 1)}:${Math.max(1, Number(episode) || 1)}`
      : `movie:${id}`;
  }
  function loadMovieProgress() {
    const saved = lsGet(LS.movieProgress, null);
    const entries = saved && typeof saved === "object" && saved.entries && typeof saved.entries === "object" && !Array.isArray(saved.entries) ? saved.entries : {};
    state.movieProgress = { entries };
  }
  function saveMovieProgress() {
    try { lsSet(LS.movieProgress, { v: 1, entries: state.movieProgress.entries }); } catch {}
  }
  function movieProgressValid(entry) {
    if (!entry || typeof entry !== "object") return false;
    const time = Number(entry.time), duration = Number(entry.duration);
    return Number.isFinite(time) && Number.isFinite(duration) && duration > 60 && time >= 10 && time <= duration - 15;
  }
  function movieProgressGet(key) {
    const entry = state.movieProgress.entries[key];
    return movieProgressValid(entry) ? entry : null;
  }
  function movieProgressList(limit = 6) {
    return Object.entries(state.movieProgress.entries || {})
      .filter(([, entry]) => movieProgressValid(entry) && entry.id)
      .sort((a, b) => Number(b[1].updatedAt || 0) - Number(a[1].updatedAt || 0))
      .slice(0, limit)
      .map(([key, entry]) => ({ key, ...entry }));
  }
  function movieProgressRemove(key) {
    if (!key || !state.movieProgress.entries[key]) return;
    delete state.movieProgress.entries[key];
    saveMovieProgress();
  }
  function movieProgressSave(key, mp, video) {
    if (!key || !mp || !video) return;
    const duration = Number(video.duration);
    const time = Number(video.currentTime);
    if (!Number.isFinite(duration) || duration <= 60 || !Number.isFinite(time)) return;
    if (time < 10) return;
    if (time > duration - 15) { movieProgressRemove(key); return; }
    const item = mp.item || {};
    const media = mp.progressKey && mp.progressKey.startsWith("tv:") ? "tv" : "movie";
    state.movieProgress.entries[key] = {
      type: media, id: String(mp.itemId || item.id || ""), media,
      season: Math.max(1, Number(mp.season) || 1), episode: Math.max(1, Number(mp.episode) || 1),
      title: clamp(String(mp.title || item.title || "Movie"), 90),
      poster: /^https?:\/\//i.test(String(item.poster || "")) ? String(item.poster) : "",
      backdrop: /^https?:\/\//i.test(String(item.backdrop || "")) ? String(item.backdrop) : "",
      year: item.year ? String(item.year) : "",
      rating: item.rating != null ? item.rating : "",
      genres: Array.isArray(item.genres) ? item.genres.slice(0, 4).map(g => String(g)) : [],
      overview: item.overview ? clamp(String(item.overview), 300) : "",
      time: Math.round(time), duration: Math.round(duration), updatedAt: Date.now()
    };
    const keys = Object.keys(state.movieProgress.entries);
    if (keys.length > MOVIE_PROGRESS_MAX) {
      keys.sort((a, b) => Number(state.movieProgress.entries[a].updatedAt || 0) - Number(state.movieProgress.entries[b].updatedAt || 0));
      for (const stale of keys.slice(0, keys.length - MOVIE_PROGRESS_MAX)) delete state.movieProgress.entries[stale];
    }
    saveMovieProgress();
  }
  function movieProgressSaveArchive(movie, video) {
    if (!movie || !movie.id || !video) return;
    const key = movieProgressKey("movie", movie.id);
    const duration = Number(video.duration);
    const time = Number(video.currentTime);
    if (!Number.isFinite(duration) || duration <= 60 || !Number.isFinite(time)) return;
    if (time < 10) return;
    if (time > duration - 15) { movieProgressRemove(key); return; }
    state.movieProgress.entries[key] = {
      type: "movie", id: String(movie.id), media: "movie", source: "archive",
      season: 1, episode: 1,
      title: clamp(String(movie.title || "Movie"), 90),
      poster: moviePosterUrl(movie.id),
      backdrop: "", year: movie.year ? String(movie.year) : "",
      rating: "", genres: [],
      overview: movie.description ? clamp(String(movie.description), 300) : "",
      time: Math.round(time), duration: Math.round(duration), updatedAt: Date.now()
    };
    const keys = Object.keys(state.movieProgress.entries);
    if (keys.length > MOVIE_PROGRESS_MAX) {
      keys.sort((a, b) => Number(state.movieProgress.entries[a].updatedAt || 0) - Number(state.movieProgress.entries[b].updatedAt || 0));
      for (const stale of keys.slice(0, keys.length - MOVIE_PROGRESS_MAX)) delete state.movieProgress.entries[stale];
    }
    saveMovieProgress();
  }
  function formatMovieClock(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  function movieProgressCardHtml(entry) {
    const pct = Math.max(2, Math.min(100, Math.round((Number(entry.time) / Number(entry.duration)) * 100)));
    const sub = entry.media === "tv"
      ? `S${entry.season || 1} E${entry.episode || 1} · ${formatMovieClock(entry.time)}`
      : `${formatMovieClock(entry.time)} of ${formatMovieClock(entry.duration)}`;
    return `<div class="movie-progress-card">
      <button type="button" class="achroma-movie-card movie-progress-open" data-movie-resume="${attr(entry.key)}" aria-label="Resume ${attr(entry.title)}">
        <span class="achroma-movie-poster"><img src="${attr(entry.poster || "")}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.classList.add('is-broken');this.nextElementSibling.classList.add('is-shown')"><span class="achroma-movie-fallback" aria-hidden="true">${icon(entry.media === "tv" ? "tv" : "film")}</span>
          <span class="movie-progress-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
        </span>
        <span class="achroma-movie-title">${esc(clamp(entry.title || "Movie", 70))}</span>
        <span class="achroma-movie-meta">${esc(sub)}</span>
      </button>
      <button type="button" class="movie-progress-remove" data-movie-progress-remove="${attr(entry.key)}" aria-label="Remove ${attr(entry.title)} from Continue watching" title="Remove from Continue watching">${icon("x", "icon icon-sm")}</button>
    </div>`;
  }
  function movieProgressRowHtml() {
    const list = movieProgressList(6);
    if (!list.length) return "";
    return `<div class="movie-progress-row" aria-label="Continue watching">
      <div class="achroma-row-head"><h3 class="achroma-row-title">${icon("play-circle", "icon icon-sm")} Continue watching <span class="achroma-row-note">saved on this device — pick up where you left off</span></h3></div>
      <div class="achroma-movie-grid mt-2">${list.map(movieProgressCardHtml).join("")}</div>
    </div>`;
  }
  function resumeMovieFromProgress(key) {
    const entry = state.movieProgress.entries[key];
    if (!movieProgressValid(entry)) {
      toast("That saved spot is gone.", "warn");
      if (currentRoute() === "movies") renderRoute({ preserveScroll: true });
      return;
    }
    const isArchive = entry.source === "archive" || !/^\d+$/.test(String(entry.id || ""));
    if (isArchive) {
      state.movies.resumeAt = Math.round(Number(entry.time) || 0);
      state.movies.resumeKey = key;
      playMovie(entry.id);
      return;
    }
    const item = {
      id: entry.id,
      media: entry.media === "tv" ? "tv" : "movie",
      title: entry.title || "Movie",
      poster: entry.poster || "",
      backdrop: entry.backdrop || "",
      year: entry.year || "",
      rating: entry.rating || "",
      genres: Array.isArray(entry.genres) ? entry.genres : [],
      overview: entry.overview || ""
    };
    state.achromaMovies.current = item;
    openAchromaMoviePlayer(item, {
      season: entry.season || 1,
      episode: entry.episode || 1,
      resumeAt: Number(entry.time) || 0
    });
  }
  let movieStreamSeq = 0;
  let movieLoadedMetaHandler = null;
  let movieStreamWatch = null;
  let movieHls = null;
  let hlsLibPromise = null;
  function destroyMovieHls() {
    if (movieHls) { try { movieHls.destroy(); } catch {} movieHls = null; }
  }
  function stopMovieStreamWatch() {
    if (movieStreamWatch) { clearInterval(movieStreamWatch); movieStreamWatch = null; }
  }
  function ensureHlsLib() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (hlsLibPromise) return hlsLibPromise;
    hlsLibPromise = new Promise((resolve, reject) => {
      const loadFrom = (src, onFail) => {
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = () => resolve(window.Hls || null);
        script.onerror = () => { if (onFail) onFail(); else { hlsLibPromise = null; reject(new Error("hls.js did not load")); } };
        document.head.appendChild(script);
      };
      loadFrom("vendor/hls.min.js", () => loadFrom("https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js"));
    });
    return hlsLibPromise;
  }
  function movieStreamIsHls(url) {
    let probe = String(url || "").toLowerCase();
    try { probe = decodeURIComponent(url).toLowerCase(); } catch {}
    return probe.includes(".m3u8");
  }
  function updateMoviePlayNote(html) {
    const note = document.getElementById("moviePlayNote");
    if (note && html) note.innerHTML = `${icon("shield", "icon icon-sm")}<span>${html}</span>`;
  }
  function showMoviePlayEmpty(html) {
    const box = document.getElementById("moviePlayEmpty");
    if (!box) return;
    box.innerHTML = html;
    box.hidden = false;
  }
  function hideMoviePlayEmpty() {
    const box = document.getElementById("moviePlayEmpty");
    if (!box) return;
    box.hidden = true;
    box.innerHTML = "";
  }
  function setMoviePlayMutedUi(muted) {
    const btn = document.getElementById("moviePlayUnmute");
    if (btn) btn.hidden = !muted;
  }
  function setMoviePlayRestartUi(show) {
    const btn = document.getElementById("moviePlayRestart");
    if (btn) btn.hidden = !show;
  }
  function moviePlayPlayingNote() {
    const mp = state.moviePlay;
    return `Playing <strong>${esc(mp.title || "your movie")}</strong> inside Nexus from the free Internet Archive library — no third-party pages, scripts, ads or pop-ups. Use the player's controls; Reload checks the library again.`;
  }
  function retryMoviePlayStream() {
    const mp = state.moviePlay;
    if (!mp.open) return;
    const tried = Array.isArray(mp.tried) ? mp.tried : [];
    if (tried.length && tried.length < 7) { loadMoviePlayStream(); return; }
    if (mp.lastUrl && (mp.reuseCount || 0) < 2) {
      mp.reuseCount = (mp.reuseCount || 0) + 1;
      updateMoviePlayNote(`The last file stalled — reconnecting to it…`);
      loadMoviePlayStream({ url: mp.lastUrl, source: mp.lastSource || "" });
      return;
    }
    updateMoviePlayNote(`The movie file stalled. Tap <strong>Reload</strong> to check the library again.`);
  }
  function startMovieStreamMonitor(seq) {
    stopMovieStreamWatch();
    let startedAt = Date.now();
    let hiddenSkippedAt = 0;
    let lastTime = -1;
    let lastMoveAt = Date.now();
    movieStreamWatch = setInterval(() => {
      if (seq !== movieStreamSeq || !state.moviePlay.open) { stopMovieStreamWatch(); return; }
      const v = document.getElementById("moviePlayVideo");
      if (!v) { stopMovieStreamWatch(); return; }
      const now = Date.now();
      if (document.hidden) { hiddenSkippedAt = now; return; }
      if (hiddenSkippedAt) { startedAt += now - hiddenSkippedAt; lastMoveAt = now; hiddenSkippedAt = 0; }
      if (!movieAudioFxTick(v)) return;
      const time = Number(v.currentTime) || 0;
      let bufEnd = 0;
      try { if (v.buffered && v.buffered.length) bufEnd = v.buffered.end(v.buffered.length - 1); } catch {}
      const loaded = v.readyState >= 2 || bufEnd > 0.5 || time > 0.05;
      if (loaded) {
        if (time > lastTime + 0.02) lastMoveAt = now;
        if (time > lastTime) lastTime = time;
        if (!v.paused && !v.ended && now - lastMoveAt > 14000) {
          stopMovieStreamWatch();
          retryMoviePlayStream();
        }
        return;
      }
      if (now - startedAt > 14000) {
        stopMovieStreamWatch();
        retryMoviePlayStream();
      }
    }, 2000);
  }
  /* ---------- Movie audio isolation (dialogue clean-up) and picture boost ---------- */
  let movieAudioFx = null;
  let movieAudioCtxSeed = null;
  function movieCleanAudioOn() { return !state.settings || state.settings.movieCleanAudio !== false; }
  function moviePictureBoostOn() { return !state.settings || state.settings.moviePictureBoost !== false; }
  function movieStreamSameOrigin(url) {
    try { return new URL(url, window.location.href).origin === window.location.origin; } catch { return false; }
  }
  function seedMovieAudioContext() {
    if (movieAudioCtxSeed || movieAudioFx) return;
    if (!movieCleanAudioOn()) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      const ctx = new Ctor();
      movieAudioCtxSeed = ctx;
      try { const p = ctx.resume(); if (p && typeof p.catch === "function") p.catch(() => {}); } catch {}
    } catch { movieAudioCtxSeed = null; }
  }
  function destroyMovieAudioFx() {
    const fx = movieAudioFx;
    movieAudioFx = null;
    if (fx) { try { if (fx.ctx && fx.ctx.state !== "closed") fx.ctx.close(); } catch {} }
    const seed = movieAudioCtxSeed;
    movieAudioCtxSeed = null;
    if (seed) { try { if (seed.state !== "closed") seed.close(); } catch {} }
  }
  function movieAudioFxResume() {
    const fx = movieAudioFx;
    if (!fx || !fx.ctx) return;
    if (fx.ctx.state === "suspended") {
      try { const p = fx.ctx.resume(); if (p && typeof p.catch === "function") p.catch(() => {}); } catch {}
    }
  }
  function setMovieAudioFxRoute(throughFilter) {
    const fx = movieAudioFx;
    if (!fx) return;
    try { fx.source.disconnect(); } catch {}
    if (throughFilter) {
      try { fx.source.connect(fx.splitter); } catch {}
      fx.active = true;
    } else {
      // Bypass: straight to the analyser (which feeds the speakers), no filtering.
      try { fx.source.connect(fx.analyser); } catch {}
      fx.active = false;
    }
    fx.silentTicks = 0;
  }
  let movieGateUrl = "";
  function movieGateModuleUrl() {
    if (movieGateUrl) return movieGateUrl;
    // Speech gate: sounds well below the dialogue level (room noise, audience murmurs, hum) are
    // pushed down further, while voices pass untouched. The threshold follows the film's own level.
    const src = `
class MovieGateProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.env = 0;
    this.level = 0;
    this.gain = 1;
  }
  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !input.length || !output || !output.length) return true;
    const frames = output[0].length;
    const outCh = output.length;
    const inCh = input.length;
    const envAttack = 1 - Math.exp(-1 / (0.004 * sampleRate));
    const envRelease = 1 - Math.exp(-1 / (0.12 * sampleRate));
    const levelRelease = 1 - Math.exp(-1 / (1.2 * sampleRate));
    const gainAttack = 1 - Math.exp(-1 / (0.005 * sampleRate));
    const gainRelease = 1 - Math.exp(-1 / (0.16 * sampleRate));
    for (let i = 0; i < frames; i++) {
      let peak = 0;
      for (let c = 0; c < inCh; c++) {
        const a = Math.abs(input[c][i] || 0);
        if (a > peak) peak = a;
      }
      this.env += (peak - this.env) * (peak > this.env ? envAttack : envRelease);
      this.level += (peak - this.level) * (peak > this.level ? 0.0008 : levelRelease);
      const thresh = Math.max(0.006, this.level * 0.18);
      let target = 1;
      if (this.env < thresh) {
        const ratio = this.env / thresh;
        target = 0.08 + 0.92 * Math.pow(ratio, 1.4);
      }
      this.gain += (target - this.gain) * (target > this.gain ? gainAttack : gainRelease);
      for (let c = 0; c < outCh; c++) {
        const x = input[c] ? input[c][i] || 0 : 0;
        output[c][i] = x * this.gain;
      }
    }
    return true;
  }
}
registerProcessor("movie-gate", MovieGateProcessor);
`;
    try {
      movieGateUrl = URL.createObjectURL(new Blob([src], { type: "application/javascript" }));
    } catch { movieGateUrl = ""; }
    return movieGateUrl;
  }
  function attachMovieGate(fx) {
    if (!fx || !fx.ctx || !fx.ctx.audioWorklet || typeof window.AudioWorkletNode !== "function") return;
    const url = movieGateModuleUrl();
    if (!url) return;
    fx.ctx.audioWorklet.addModule(url).then(() => {
      if (movieAudioFx !== fx || fx.ctx.state === "closed" || fx.gate) return;
      const gate = new AudioWorkletNode(fx.ctx, "movie-gate", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      try { fx.limiter.disconnect(fx.analyser); } catch {}
      fx.limiter.connect(gate);
      gate.connect(fx.analyser);
      fx.gate = gate;
    }).catch(() => {});
  }
  function ensureMovieAudioFx(video) {
    if (!video) return;
    const mp = state.moviePlay;
    const want = movieCleanAudioOn() && mp.audioFxCapable === true && !mp.audioFxOff;
    if (movieAudioFx && movieAudioFx.video === video) {
      setMovieAudioFxRoute(want);
      if (want) movieAudioFxResume();
      return;
    }
    if (!want) return;
    destroyMovieAudioFx();
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { mp.audioFxOff = true; return; }
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      const ctx = movieAudioCtxSeed || new Ctor();
      movieAudioCtxSeed = null;
      const source = ctx.createMediaElementSource(video);
      // Dialogue sits in the centre of a stereo film mix: keep the centre, pull the wide
      // ambience (audience noise, room tone, score) down to a fraction of its level.
      const splitter = ctx.createChannelSplitter(2);
      const merger = ctx.createChannelMerger(2);
      const side = 0.08;
      const gLL = ctx.createGain(); gLL.gain.value = 0.5 * (1 + side);
      const gLR = ctx.createGain(); gLR.gain.value = 0.5 * (1 - side);
      const gRL = ctx.createGain(); gRL.gain.value = 0.5 * (1 - side);
      const gRR = ctx.createGain(); gRR.gain.value = 0.5 * (1 + side);
      splitter.connect(gLL, 0, 0); splitter.connect(gLR, 0, 0);
      splitter.connect(gRL, 1, 0); splitter.connect(gRR, 1, 0);
      gLL.connect(merger, 0, 0); gRL.connect(merger, 0, 0);
      gLR.connect(merger, 0, 1); gRR.connect(merger, 0, 1);
      // Speech band: drop the rumble below the voice and the hiss above it, lift the consonants.
      const highpass = ctx.createBiquadFilter(); highpass.type = "highpass"; highpass.frequency.value = 170; highpass.Q.value = 0.7;
      const lowpass = ctx.createBiquadFilter(); lowpass.type = "lowpass"; lowpass.frequency.value = 5600; lowpass.Q.value = 0.7;
      const voice = ctx.createBiquadFilter(); voice.type = "peaking"; voice.frequency.value = 2400; voice.Q.value = 1; voice.gain.value = 5;
      // Level the dialogue up and hold the loud bursts (laughs, bangs) down.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -32; comp.knee.value = 18; comp.ratio.value = 8; comp.attack.value = 0.005; comp.release.value = 0.25;
      const makeup = ctx.createGain(); makeup.gain.value = 2.6;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.12;
      const analyser = ctx.createAnalyser(); analyser.fftSize = 512;
      merger.connect(highpass); highpass.connect(lowpass); lowpass.connect(voice);
      voice.connect(comp); comp.connect(makeup); makeup.connect(limiter);
      limiter.connect(analyser); analyser.connect(ctx.destination);
      movieAudioFx = { ctx, video, source, splitter, analyser, limiter, active: false, bypassed: false, silentTicks: 0, suspendTicks: 0 };
      attachMovieGate(movieAudioFx);
      setMovieAudioFxRoute(true);
      movieAudioFxResume();
    } catch (err) {
      destroyMovieAudioFx();
      state.moviePlay.audioFxOff = true;
    }
  }
  function failMovieAudioFx(video) {
    const mp = state.moviePlay;
    mp.audioFxOff = true;
    const at = video ? Number(video.currentTime) || 0 : 0;
    if (at > 3) { mp.resumeAt = at; mp.resumeApplied = false; }
    destroyMovieAudioFx();
    const fresh = rebuildMovieVideoElement();
    if (fresh && mp.lastUrl) {
      updateMoviePlayNote(moviePlayPlayingNote());
      playMovieStreamUrl(movieStreamSeq, mp.lastUrl, mp.lastSource || "");
    }
  }
  function movieAudioFxTick(video) {
    const fx = movieAudioFx;
    const mp = state.moviePlay;
    if (!fx || !video || fx.video !== video || mp.audioFxOff) return true;
    if (video.paused || video.ended || video.muted || video.volume < 0.02 || video.readyState < 2) {
      fx.silentTicks = 0;
      return true;
    }
    if (fx.ctx.state !== "running") {
      movieAudioFxResume();
      fx.suspendTicks = (fx.suspendTicks || 0) + 1;
      if (fx.suspendTicks >= 15) { failMovieAudioFx(video); return false; }
      return true;
    }
    if (fx.suspendTicks) { fx.suspendTicks = 0; fx.silentTicks = 0; return true; }
    let peak = 0;
    try {
      const analyser = fx.analyser;
      if (typeof analyser.getFloatTimeDomainData === "function") {
        const buf = fx.samples || (fx.samples = new Float32Array(analyser.fftSize));
        analyser.getFloatTimeDomainData(buf);
        for (let i = 0; i < buf.length; i += 1) { const a = Math.abs(buf[i]); if (a > peak) peak = a; }
      } else {
        const buf = fx.bytes || (fx.bytes = new Uint8Array(analyser.fftSize));
        analyser.getByteTimeDomainData(buf);
        for (let i = 0; i < buf.length; i += 1) { const a = Math.abs(buf[i] - 128) / 128; if (a > peak) peak = a; }
      }
    } catch { return true; }
    if (peak > 0.0009) { fx.silentTicks = 0; return true; }
    fx.silentTicks = (fx.silentTicks || 0) + 1;
    if (fx.silentTicks === 6 && fx.active) {
      // Digital silence while the film plays: hand the audio straight through and check again.
      setMovieAudioFxRoute(false);
      fx.bypassed = true;
    } else if (fx.silentTicks >= (fx.bypassed ? 4 : 10)) {
      failMovieAudioFx(video);
      return false;
    }
    return true;
  }
  function applyMoviePictureBoost(video) {
    const v = video || document.getElementById("moviePlayVideo");
    if (!v) return;
    v.classList.toggle("is-picture-boost", moviePictureBoostOn());
  }
  function rebuildMovieVideoElement() {
    const old = document.getElementById("moviePlayVideo");
    if (!old || !old.parentNode) return null;
    const fresh = document.createElement("video");
    fresh.id = "moviePlayVideo";
    fresh.className = old.className;
    fresh.setAttribute("controls", "");
    fresh.setAttribute("playsinline", "");
    fresh.setAttribute("preload", "metadata");
    fresh.title = old.title || "Movie player";
    try { old.pause(); } catch {}
    old.removeAttribute("src");
    try { old.load(); } catch {}
    old.parentNode.replaceChild(fresh, old);
    bindMovieVideoHandlers(fresh);
    applyMoviePictureBoost(fresh);
    return fresh;
  }
  function bindMovieVideoHandlers(video) {
    if (!video) return;
    let lastProgressAt = 0;
    const saveSpot = () => {
      const mp = state.moviePlay;
      if (!mp.open || !mp.progressKey) return;
      movieProgressSave(mp.progressKey, mp, video);
    };
    video.addEventListener("error", () => {
      if (!state.moviePlay.open || !movieStreamWatch || !video.currentSrc) return;
      if (video.dataset.nativeHls === "1") return;
      stopMovieStreamWatch();
      destroyMovieHls();
      retryMoviePlayStream();
    });
    video.addEventListener("timeupdate", () => {
      const now = Date.now();
      if (now - lastProgressAt < 5000) return;
      lastProgressAt = now;
      saveSpot();
    });
    video.addEventListener("pause", saveSpot);
    video.addEventListener("ended", () => {
      const mp = state.moviePlay;
      if (mp.open && mp.progressKey) movieProgressRemove(mp.progressKey);
    });
    video.addEventListener("play", movieAudioFxResume);
    video.addEventListener("playing", movieAudioFxResume);
    // Film copies often ship subtitle tracks; turn them off so nothing is drawn over the movie.
    const dropTextTracks = () => disableMovieTextTracks(video);
    video.addEventListener("loadedmetadata", dropTextTracks);
    video.addEventListener("playing", dropTextTracks);
    video.addEventListener("loadeddata", dropTextTracks);
    try {
      if (video.textTracks && typeof video.textTracks.addEventListener === "function") video.textTracks.addEventListener("addtrack", dropTextTracks);
    } catch {}
  }
  function disableMovieTextTracks(video) {
    try {
      const tracks = video && video.textTracks;
      if (!tracks) return;
      for (let i = 0; i < tracks.length; i += 1) {
        const track = tracks[i];
        if (track && track.mode !== "disabled") track.mode = "disabled";
      }
    } catch {}
  }
  function syncMovieEnhanceButtons() {
    const clean = document.getElementById("moviePlayCleanAudio");
    if (clean) clean.setAttribute("aria-pressed", movieCleanAudioOn() ? "true" : "false");
    const boost = document.getElementById("moviePlayBoost");
    if (boost) boost.setAttribute("aria-pressed", moviePictureBoostOn() ? "true" : "false");
  }
  function movieEnhanceToolsHtml() {
    return `<span class="movie-play-enhance">
        <button type="button" class="btn btn-sm" id="moviePlayCleanAudio" data-movie-play-action="clean-audio" aria-pressed="${movieCleanAudioOn() ? "true" : "false"}" title="Keep the dialogue, turn the background noise down">${icon("volume-2", "icon icon-sm")} Clean audio</button>
        <button type="button" class="btn btn-sm" id="moviePlayBoost" data-movie-play-action="picture-boost" aria-pressed="${moviePictureBoostOn() ? "true" : "false"}" title="Sharper, richer picture">${icon("sparkles", "icon icon-sm")} Enhance picture</button>
        <button type="button" class="btn btn-sm" id="moviePlayFullscreen" data-movie-play-action="fullscreen">${icon("maximize", "icon icon-sm")} Full screen</button>
      </span>`;
  }
  function playMovieStreamUrl(seq, url, source) {
    const mp = state.moviePlay;
    if (seq !== movieStreamSeq || !mp.open || !url) return;
    mp.lastUrl = url;
    if (source) mp.lastSource = source;
    const v = document.getElementById("moviePlayVideo");
    if (!v) return;
    hideMoviePlayEmpty();
    v.dataset.nativeHls = "";
    const applyResume = () => {
      const cur = state.moviePlay;
      if (!cur.open || seq !== movieStreamSeq || cur.resumeApplied) return;
      const wanted = Number(cur.resumeAt) || 0;
      if (wanted < 5) return;
      cur.resumeApplied = true;
      let target = wanted;
      const total = Number(v.duration);
      if (Number.isFinite(total) && total > 40) {
        if (wanted > total - 10) target = 0;
        else target = Math.min(wanted, total - 20);
      }
      if (target <= 5) return;
      try { v.currentTime = target; } catch {}
      setMoviePlayRestartUi(true);
      updateMoviePlayNote(`Resuming <strong>${esc(cur.title || "your movie")}</strong> at <strong>${formatMovieClock(target)}</strong> — tap <strong>Start over</strong> in the bar to watch from the beginning.`);
    };
    if (movieLoadedMetaHandler) { try { v.removeEventListener("loadedmetadata", movieLoadedMetaHandler); } catch {} }
    movieLoadedMetaHandler = applyResume;
    v.addEventListener("loadedmetadata", movieLoadedMetaHandler);
    const startPlaying = () => {
      if (seq !== movieStreamSeq || !state.moviePlay.open) return;
      let started = null;
      try { started = v.play(); } catch {}
      if (started && typeof started.catch === "function") {
        started.catch(err => {
          if (seq !== movieStreamSeq || !state.moviePlay.open) return;
          if (err && err.name === "NotAllowedError" && !v.muted) {
            v.muted = true;
            setMoviePlayMutedUi(true);
            try { const again = v.play(); if (again && typeof again.catch === "function") again.catch(() => {}); } catch {}
            updateMoviePlayNote(`Started muted so the film plays right away — tap <strong>Unmute</strong> in the bar to hear it.`);
          }
        });
      }
    };
    updateMoviePlayNote(moviePlayPlayingNote());
    startMovieStreamMonitor(seq);
    if (movieStreamIsHls(url)) {
      const nativeHls = typeof v.canPlayType === "function" && Boolean(v.canPlayType("application/vnd.apple.mpegurl"));
      const forceHls = Boolean(state.moviePlay.forceHls);
      if (nativeHls && !forceHls) {
        // Safari, iOS and other browsers with a native HLS player: let the system player decode the stream
        // (proper MPEG-TS / AAC audio), and fall back to hls.js below only if it errors.
        const onNativeError = () => {
          if (seq !== movieStreamSeq || !state.moviePlay.open) return;
          try { v.removeEventListener("error", onNativeError); } catch {}
          state.moviePlay.forceHls = true;
          v.dataset.nativeHls = "";
          try { v.pause(); } catch {}
          playMovieStreamUrl(seq, url, source);
        };
        v.addEventListener("error", onNativeError);
        v.dataset.nativeHls = "1";
        // The relay answers with Access-Control-Allow-Origin, so this cross-origin stream can still be
        // piped through the clean-audio filter.
        v.crossOrigin = "anonymous";
        v.src = apiUrl(`/api/movies/hls?url=${encodeURIComponent(url)}`);
        state.moviePlay.audioFxCapable = true;
        ensureMovieAudioFx(v);
        v.load();
        startPlaying();
        return;
      }
      v.dataset.nativeHls = "";
      v.removeAttribute("crossorigin");
      ensureHlsLib().then(HlsLib => {
        if (seq !== movieStreamSeq || !state.moviePlay.open) return;
        if (HlsLib && typeof HlsLib === "function" && HlsLib.isSupported && HlsLib.isSupported()) {
          destroyMovieHls();
          state.moviePlay.audioFxCapable = true;
          ensureMovieAudioFx(v);
          const hls = new HlsLib({ enableWorker: true });
          movieHls = hls;
          hls.on(HlsLib.Events.MANIFEST_PARSED, () => {
            if (seq !== movieStreamSeq) return;
            const cur = state.moviePlay;
            if (cur.resumeAt >= 5 && !cur.resumeApplied) { try { hls.startLoad(cur.resumeAt); } catch {} }
            startPlaying();
          });
          hls.on(HlsLib.Events.ERROR, (_, data) => {
            if (seq !== movieStreamSeq || !state.moviePlay.open) return;
            if (!data || !data.fatal) return;
            stopMovieStreamWatch();
            destroyMovieHls();
            retryMoviePlayStream();
          });
          hls.attachMedia(v);
          hls.loadSource(apiUrl(`/api/movies/hls?url=${encodeURIComponent(url)}`));
        } else {
          state.moviePlay.audioFxCapable = movieStreamSameOrigin(url);
          ensureMovieAudioFx(v);
          v.src = url;
          v.load();
          startPlaying();
        }
      }).catch(() => {
        if (seq !== movieStreamSeq || !state.moviePlay.open) return;
        state.moviePlay.audioFxCapable = movieStreamSameOrigin(url);
        ensureMovieAudioFx(v);
        v.src = url;
        v.load();
        startPlaying();
      });
    } else {
      // Direct MP4 file from the Internet Archive library. The Worker's stream relay answers with
      // CORS, so clean audio can still run on it; a plain archive.org file plays as it is.
      const viaRelay = url.includes("/api/music/stream?");
      if (viaRelay) {
        v.crossOrigin = "anonymous";
        state.moviePlay.audioFxCapable = true;
      } else {
        v.removeAttribute("crossorigin");
        state.moviePlay.audioFxCapable = movieStreamSameOrigin(url);
      }
      ensureMovieAudioFx(v);
      v.src = url;
      v.load();
      startPlaying();
    }
  }
  function loadMoviePlayStream(reuse) {
    const mp = state.moviePlay;
    if (!mp.open || !mp.item) return;
    const seq = ++movieStreamSeq;
    const video = document.getElementById("moviePlayVideo");
    stopMovieStreamWatch();
    destroyMovieHls();
    hideMoviePlayEmpty();
    if (video) {
      try { video.pause(); } catch {}
      video.removeAttribute("src");
      while (video.firstChild) video.removeChild(video.firstChild);
      try { video.load(); } catch {}
    }
    setMoviePlayMutedUi(false);
    setMoviePlayRestartUi(Boolean(mp.resumeApplied && Number(mp.resumeAt) >= 5));
    if (reuse && reuse.url) {
      updateMoviePlayNote(`Reconnecting to the last working file for <strong>${esc(mp.title || "your movie")}</strong>…`);
      playMovieStreamUrl(seq, reuse.url, reuse.source || "");
      return;
    }
    updateMoviePlayNote(`Finding <strong>${esc(mp.title || "your movie")}</strong> in the free Internet Archive library…`);
    const isTv = mp.item.media === "tv";
    const libraryQuery = `any=1&title=${encodeURIComponent(mp.item.title || mp.title || "")}&year=${encodeURIComponent(isTv ? "" : (mp.item.year || ""))}${isTv ? `&type=tv&s=${mp.season}&e=${mp.episode}` : ""}`;
    apiFetch(`/api/movies/play?${libraryQuery}`, { timeoutMs: 22000, quiet: true, skipAuthHandling: true }).then(res => {
      if (seq !== movieStreamSeq || !state.moviePlay.open) return;
      const data = res && res.ok ? res.data : null;
      const movie = data && data.ok && data.movie && typeof data.movie.file === "string" ? data.movie : null;
      const cur = state.moviePlay;
      if (!movie) {
        const code = data && data.code;
        if (cur.lastUrl && (cur.reuseCount || 0) < 2) {
          cur.reuseCount = (cur.reuseCount || 0) + 1;
          updateMoviePlayNote(`Reconnecting to the last working file…`);
          playMovieStreamUrl(seq, cur.lastUrl, cur.lastSource || "");
          return;
        }
        if (code !== "MOVIE_NO_FREE_COPY" && (cur.lookupRetries || 0) < 1) {
          cur.lookupRetries = (cur.lookupRetries || 0) + 1;
          updateMoviePlayNote(`The library did not answer — trying <strong>${esc(mp.title || "your movie")}</strong> again…`);
          setTimeout(() => { if (seq === movieStreamSeq && state.moviePlay.open) loadMoviePlayStream(); }, 2500);
          return;
        }
        updateMoviePlayNote(`No free licensed copy of <strong>${esc(mp.title || "your movie")}</strong> is in the Internet Archive library yet — pick a licensed service above, or tap <strong>Reload</strong> to check again.`);
        showMoviePlayEmpty(`<h3>Not in the free library yet</h3>
          <p>No free licensed copy of <strong>${esc(mp.title || "this title")}</strong> is on the Internet Archive right now. Tap <strong>Reload</strong> to check again, or open one of these licensed services inside Nexus.</p>
          ${moviePlayServiceButtonsHtml(mp.title || "")}`);
        return;
      }
      cur.lookupRetries = 0;
      cur.reuseCount = 0;
      const url = movieStreamUrl(movie);
      cur.lastUrl = url;
      cur.lastSource = "archive";
      playMovieStreamUrl(seq, url, "archive");
    }).catch(() => {
      if (seq === movieStreamSeq && state.moviePlay.open) updateMoviePlayNote(`The free movie library could not be reached right now. Tap <strong>Reload</strong> to try again.`);
    });
  }
  function moviePlayServiceButtonsHtml(title) {
    const q = encodeURIComponent(String(title || "").trim());
    if (!q) return "";
    const links = [
      ["Tubi", `https://tubitv.com/search/${q}`],
      ["Pluto TV", `https://pluto.tv/en/search/${q}`],
      ["Plex", `https://watch.plex.tv/search?q=${q}`],
      ["YouTube Movies", `https://www.youtube.com/results?search_query=${q}+full+movie`],
      ["JustWatch", `https://www.justwatch.com/us/search?q=${q}`]
    ];
    return `<div class="cluster mt-2">${links.map(([label, url]) => `<button type="button" class="btn btn-sm" data-open-url="${attr(url)}">${icon("external-link", "icon icon-sm")} ${esc(label)}</button>`).join("")}</div>`;
  }
  function updateMoviePlayOverlay() {
    const mp = state.moviePlay;
    if (!mp.open || !mp.item) return;
    const item = mp.item;
    const isTv = item.media === "tv";
    const title = document.getElementById("moviePlayTitle");
    if (title) title.textContent = item.title || "Movie";
    const tools = document.getElementById("moviePlayTools");
    if (tools) {
      tools.innerHTML = (isTv
        ? `<span class="movie-play-tv"><label for="moviePlaySeason">Season</label><input class="field" id="moviePlaySeason" type="number" min="1" max="99" inputmode="numeric" value="${attr(Math.max(1, mp.season || 1))}" aria-label="Season"><label for="moviePlayEpisode">Episode</label><input class="field" id="moviePlayEpisode" type="number" min="1" max="999" inputmode="numeric" value="${attr(Math.max(1, mp.episode || 1))}" aria-label="Episode"><button type="button" class="btn btn-sm" data-movie-play-action="load-episode">${icon("play", "icon icon-sm")} Load</button></span>`
        : "") + movieEnhanceToolsHtml();
    }
    loadMoviePlayStream();
  }
  function openAchromaMoviePlayer(itemOverride, resumeOpts) {
    const item = itemOverride || state.achromaMovies.current || null;
    if (!item) { toast("Open a movie or show first.", "warn"); return; }
    const opts = resumeOpts && typeof resumeOpts === "object" ? resumeOpts : {};
    const seasonEl = $("#achromaTvSeason");
    const episodeEl = $("#achromaTvEpisode");
    const season = Math.max(1, Math.min(99, Math.floor(Number(opts.season != null ? opts.season : (seasonEl ? seasonEl.value : state.moviePlay.season)) || 1)));
    const episode = Math.max(1, Math.min(999, Math.floor(Number(opts.episode != null ? opts.episode : (episodeEl ? episodeEl.value : state.moviePlay.episode)) || 1)));
    const mediaType = item.media === "tv" ? "tv" : "movie";
    const progressKey = movieProgressKey(mediaType, item.id, season, episode);
    let resumeAt = 0;
    if (!opts.startOver) {
      if (Number.isFinite(Number(opts.resumeAt))) resumeAt = Math.max(0, Number(opts.resumeAt));
      else { const saved = movieProgressGet(progressKey); if (saved) resumeAt = Number(saved.time) || 0; }
    }
    if (dom.modalRoot && !dom.modalRoot.hidden) closeModal();
    closeMoviePlayOverlay(true);
    seedMovieAudioContext();
    state.moviePlay = { open: true, itemId: String(item.id), title: clamp(String(item.title || "Movie"), 90), providerId: "", season, episode, item, tried: [], lastUrl: "", lastSource: "", reuseCount: 0, progressKey, resumeAt, resumeApplied: false, forceHls: false, audioFxCapable: false, audioFxOff: false };
    const overlay = document.createElement("div");
    overlay.id = "moviePlayOverlay";
    overlay.className = "cloud-game-overlay movie-play-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", state.moviePlay.title);
    overlay.innerHTML = `<div class="cloud-game-shell">
      <div class="cloud-game-bar movie-play-bar">
        <button type="button" class="btn btn-sm" data-movie-play-action="close">${icon("arrow-left")} Close</button>
        <span class="cloud-game-title">${icon("film", "icon icon-sm")} <span id="moviePlayTitle"></span></span>
        <span class="cloud-game-tools">
          <button type="button" class="btn btn-sm" id="moviePlayUnmute" data-movie-play-action="unmute" hidden>${icon("volume-2", "icon icon-sm")} Unmute</button>
          <button type="button" class="btn btn-sm" id="moviePlayRestart" data-movie-play-action="restart" hidden>${icon("rotate-ccw", "icon icon-sm")} Start over</button>
          <button type="button" class="btn btn-sm" data-movie-play-action="skip-intro">${icon("fast-forward", "icon icon-sm")} Skip intro</button>
          <button type="button" class="btn btn-sm" data-movie-play-action="reload">${icon("refresh-cw", "icon icon-sm")} Reload</button>
        </span>
      </div>
      <div class="movie-play-tools" id="moviePlayTools"></div>
      <div class="cloud-game-frame-wrap">
        <video id="moviePlayVideo" class="cloud-game-frame movie-play-video" controls playsinline preload="metadata" title="Movie player"></video>
        <div class="movie-play-empty" id="moviePlayEmpty" hidden></div>
      </div>
      <div class="cloud-game-note" id="moviePlayNote"></div>
    </div>`;
    document.body.appendChild(overlay);
    document.body.classList.add("no-scroll");
    const video = document.getElementById("moviePlayVideo");
    if (video) {
      bindMovieVideoHandlers(video);
      applyMoviePictureBoost(video);
    }
    updateMoviePlayOverlay();
    overlay.addEventListener("click", event => { if (event.target === overlay) closeMoviePlayOverlay(); });
  }
  function setMoviePlayProvider(providerId) {
    if (!state.moviePlay.open) return;
    updateMoviePlayOverlay();
  }
  function handleMoviePlayAction(action) {
    if (action === "close") { closeMoviePlayOverlay(); return; }
    if (action === "clean-audio") {
      const on = !movieCleanAudioOn();
      state.settings.movieCleanAudio = on;
      saveSettings();
      const v = document.getElementById("moviePlayVideo");
      const mp = state.moviePlay;
      if (on && mp.audioFxOff) mp.audioFxOff = false;
      if (v) {
        ensureMovieAudioFx(v);
        movieAudioFxResume();
      }
      syncMovieEnhanceButtons();
      if (on && mp.audioFxCapable !== true) {
        updateMoviePlayNote(`Clean audio is on — it starts filtering as soon as the movie's player file loads.`);
      } else if (on) {
        updateMoviePlayNote(`<strong>Clean audio on:</strong> dialogue stays up front while background noise, rumble and wide off-centre sound are pulled down, and quiet sounds between lines (coughs, murmurs, hiss) are pushed right back by the speech gate. Tap <strong>Clean audio</strong> again for the original mix.`);
      } else {
        updateMoviePlayNote(moviePlayPlayingNote());
      }
      return;
    }
    if (action === "picture-boost") {
      const on = !moviePictureBoostOn();
      state.settings.moviePictureBoost = on;
      saveSettings();
      applyMoviePictureBoost();
      syncMovieEnhanceButtons();
      return;
    }
    if (action === "fullscreen") {
      const overlay = document.getElementById("moviePlayOverlay");
      const v = document.getElementById("moviePlayVideo");
      const full = document.fullscreenElement || document.webkitFullscreenElement;
      if (full) {
        try { (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document); } catch {}
        return;
      }
      const el = overlay || v;
      if (!el) return;
      try {
        if (el.requestFullscreen) { const p = el.requestFullscreen(); if (p && typeof p.catch === "function") p.catch(() => { if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }); return; }
        if (el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); return; }
        if (v && v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); return; }
      } catch {}
      return;
    }
    if (action === "unmute") {
      const v = document.getElementById("moviePlayVideo");
      if (v) {
        v.muted = false;
        try { const started = v.play(); if (started && typeof started.catch === "function") started.catch(() => {}); } catch {}
      }
      movieAudioFxResume();
      setMoviePlayMutedUi(false);
      updateMoviePlayNote(moviePlayPlayingNote());
      return;
    }
    if (action === "restart") {
      const v = document.getElementById("moviePlayVideo");
      const mp = state.moviePlay;
      if (mp.open) { mp.resumeAt = 0; mp.resumeApplied = true; }
      if (v) {
        try { v.currentTime = 0; } catch {}
        const started = v.play();
        if (started && typeof started.catch === "function") started.catch(() => {});
      }
      setMoviePlayRestartUi(false);
      updateMoviePlayNote(moviePlayPlayingNote());
      return;
    }
    if (action === "skip-intro") {
      const v = document.getElementById("moviePlayVideo");
      if (v) {
        const target = 85;
        const dur = Number.isFinite(v.duration) && v.duration > 20 ? v.duration - 5 : target + 30;
        try { v.currentTime = Math.min(dur, Math.max(Number(v.currentTime) || 0, target)); } catch {}
        const started = v.play();
        if (started && typeof started.catch === "function") started.catch(() => {});
      }
      return;
    }
    if (action === "reload") {
      const mp = state.moviePlay;
      if (mp.open) { mp.tried = []; mp.reuseCount = 0; mp.lookupRetries = 0; }
      loadMoviePlayStream();
      return;
    }
    if (action === "load-episode") {
      const seasonEl = document.getElementById("moviePlaySeason");
      const episodeEl = document.getElementById("moviePlayEpisode");
      const mp = state.moviePlay;
      mp.season = Math.max(1, Math.min(99, Math.floor(Number(seasonEl ? seasonEl.value : 1) || 1)));
      mp.episode = Math.max(1, Math.min(999, Math.floor(Number(episodeEl ? episodeEl.value : 1) || 1)));
      mp.progressKey = movieProgressKey(mp.item && mp.item.media === "tv" ? "tv" : "movie", mp.itemId, mp.season, mp.episode);
      const savedEp = movieProgressGet(mp.progressKey);
      mp.resumeAt = savedEp ? Number(savedEp.time) || 0 : 0;
      mp.resumeApplied = false;
      mp.lookupRetries = 0;
      mp.tried = [];
      setMoviePlayRestartUi(false);
      updateMoviePlayOverlay();
    }
  }
  function closeMoviePlayOverlay(silent) {
    const mp = state.moviePlay;
    const closingVideo = document.getElementById("moviePlayVideo");
    if (mp.open && mp.progressKey && closingVideo && !closingVideo.ended) {
      movieProgressSave(mp.progressKey, mp, closingVideo);
    }
    movieStreamSeq++;
    if (movieLoadedMetaHandler && closingVideo) { try { closingVideo.removeEventListener("loadedmetadata", movieLoadedMetaHandler); } catch {} }
    movieLoadedMetaHandler = null;
    stopMovieStreamWatch();
    destroyMovieHls();
    destroyMovieAudioFx();
    const video = closingVideo;
    if (video) { try { video.pause(); } catch {} video.removeAttribute("src"); }
    const existing = document.getElementById("moviePlayOverlay");
    if (existing) existing.remove();
    const wasOpen = mp.open;
    state.moviePlay = { open: false, itemId: "", title: "", providerId: "", season: 1, episode: 1, item: null, tried: [], lastUrl: "", lastSource: "", reuseCount: 0, progressKey: "", resumeAt: 0, resumeApplied: false, audioFxCapable: false, audioFxOff: false };
    if (!silent && wasOpen && (!dom.modalRoot || dom.modalRoot.hidden)) document.body.classList.remove("no-scroll");
    if (!silent && currentRoute() === "movies") { try { renderRoute({ preserveScroll: true }); } catch {} }
  }

  /* ---------- Bootstrap ---------- */

  function cacheDom() {
    const ids = [
      "authGate", "app", "loginForm", "loginEmail", "loginDevHint", "loginCode", "loginCodeWrap", "loginError", "loginSubmit", "toggleCodeVisibility",
      "gateHint", "gatePreviewBtn", "gateSettingsBtn", "workspaceBtn", "workspaceMenu", "workspaceEmail", "workspaceTier",
      "workspaceAvatar", "workspaceMenuEmail", "workspaceMenuTier", "quickSearchBtn", "sidebarNav", "sidebarBottom",
      "sidebar", "sidebarScrim", "menuBtn", "topbar", "topbarTitle", "statusBadge", "statusText", "stopSoundsTop",
      "openBlankTop", "openAiBtn", "fullscreenTop", "broadcastSlot", "guestPreviewSlot", "miniPlayerSlot", "main", "view", "aiDrawer", "aiBackdrop", "paletteRoot", "modalRoot",
      "toastRegion", "appFavicon"
    ];
    ids.forEach(id => { dom[id] = document.getElementById(id); });
    dom.gate = dom.authGate;
  }

  function initIconsAndPlaceholders() {
    $$("symbol[id^='i-']").forEach(symbol => state.knownIcons.add(symbol.id.slice(2)));
    $$("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon || "layout-grid"); });
    state.defaultFavicon = dom.appFavicon ? dom.appFavicon.href : "";
  }

  function workerOrigin() {
    try { return new URL(apiUrl("/api/health"), window.location.href).origin; }
    catch { return window.location.origin; }
  }

  function handleFrameMessage(event) {
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "nexus-proxy-scroll") {
      if (event.origin !== workerOrigin()) return;
      const dy = Number(data.dy) || 0;
      if (!dy) return;
      const frames = document.querySelectorAll("iframe");
      for (const frame of frames) {
        if (frame.contentWindow === event.source) { window.scrollBy(0, dy); break; }
      }
      return;
    }
    if (data.type === "nexus-proxy-state") {
      if (event.origin !== workerOrigin()) return;
      if (currentRoute() === "tiktok" && state.tiktok.mode === "proxy") {
        const frame = document.querySelector(".tiktok-proxy-frame");
        if (frame && event.source === frame.contentWindow) {
          const nextState = data.state === "loaded" ? "loaded" : (data.state === "error" ? "error" : "loading");
          state.tiktok.proxyState = nextState;
          if (nextState === "loaded") {
            if (state.tiktok.proxyTimer) { clearTimeout(state.tiktok.proxyTimer); state.tiktok.proxyTimer = null; }
            const notice = document.getElementById("ttGlitchNotice");
            if (notice) notice.hidden = true;
          } else if (nextState === "error") {
            showTikTokProxyNotice("TikTok reported a problem loading in Proxy mode. Try reloading, or use Embed or Mirror.");
          }
        }
      }
      updateWebTabProxyState(event.origin, event.source, data.state);
      return;
    }
    if (event.origin === "https://www.tiktok.com") {
      state.tiktok.embedAlive = true;
      const hint = document.getElementById("ttEmbedHint");
      if (hint) hint.hidden = true;
    }
  }

  function setupSimBridge() {
    if (window.parent === window) return;
    window.addEventListener("message", (event) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.type === "nexus-sim-open-url" && typeof data.url === "string") {
        openInNexusBrowser(data.url);
        return;
      }
      if (data.type === "nexus-sim-volume") {
        const value = Math.max(0, Math.min(1, Number(data.value) || 0));
        state.player.volume = value;
        state.player.muted = Boolean(data.muted) || value === 0;
        if (musicAudio) { musicAudio.volume = value; musicAudio.muted = state.player.muted; }
        try { updateMusicPlayerUI(); } catch {}
        try { scheduleMusicSave(); } catch {}
        return;
      }
      if (data.type === "nexus-sim-settings") {
        openSettingsModal();
      }
    });
  }

  function bindStaticEvents() {
    if (dom.loginForm) dom.loginForm.addEventListener("submit", handleLoginSubmit);
    setupSimBridge();
    window.addEventListener("message", handleFrameMessage);
    bindMusicAudio();
    if (dom.toggleCodeVisibility) {
      dom.toggleCodeVisibility.addEventListener("click", () => {
        if (!dom.loginCode) return;
        const showing = dom.loginCode.type === "text";
        dom.loginCode.type = showing ? "password" : "text";
        dom.toggleCodeVisibility.textContent = showing ? "Show" : "Hide";
        dom.toggleCodeVisibility.setAttribute("aria-label", showing ? "Show access code" : "Hide access code");
      });
    }
    const guestBtn = document.getElementById("guestSessionBtn");
    if (guestBtn) guestBtn.addEventListener("click", startGuestSession);
    if (dom.gateSettingsBtn) dom.gateSettingsBtn.addEventListener("click", () => openSettingsModal({ fromGate: true }));
    if (dom.gatePreviewBtn) dom.gatePreviewBtn.addEventListener("click", enterLocalPreview);
    const gateCloakLink = $('.gate-footer a[href="/cloak"]');
    if (gateCloakLink) gateCloakLink.addEventListener("click", (event) => {
      if (!state.apiBase) return;
      event.preventDefault();
      window.location.href = apiUrl("/cloak");
    });
    if (dom.menuBtn) dom.menuBtn.addEventListener("click", () => toggleSidebar());
    if (dom.sidebarScrim) dom.sidebarScrim.addEventListener("click", closeSidebar);
    if (dom.quickSearchBtn) dom.quickSearchBtn.addEventListener("click", () => openPalette());
    if (dom.workspaceBtn) {
      dom.workspaceBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        const open = dom.workspaceMenu.hidden;
        dom.workspaceMenu.hidden = !open;
        dom.workspaceBtn.setAttribute("aria-expanded", String(open));
      });
    }
    if (dom.openBlankTop) dom.openBlankTop.addEventListener("click", () => openPortalInAboutBlank({ redirectOriginal: true }));
    if (dom.fullscreenTop) dom.fullscreenTop.addEventListener("click", () => { togglePageFullscreen(dom.view); });
    if (dom.openAiBtn) dom.openAiBtn.addEventListener("click", toggleAIDrawerFromHeader);
    if (dom.stopSoundsTop) dom.stopSoundsTop.addEventListener("click", () => stopAllSounds());
    if (dom.statusBadge) dom.statusBadge.addEventListener("click", () => { navigate("proxies"); });
    if (dom.modalRoot) dom.modalRoot.addEventListener("click", (event) => { if (event.target === dom.modalRoot) closeModal(); });
    if (dom.paletteRoot) dom.paletteRoot.addEventListener("click", (event) => { if (event.target === dom.paletteRoot) closePalette(); });
    document.addEventListener("click", handleGlobalClick);
    document.addEventListener("input", handleGlobalInput);
    document.addEventListener("change", handleGlobalChange);
    document.addEventListener("submit", handleGlobalSubmit);
    document.addEventListener("keydown", handlePanicKeydown, true);
    document.addEventListener("keydown", handleGlobalKeydown);
    const onNativeFullscreenChange = () => {
      if (!nativeFullscreenElement()) $$("[data-fs-active]").forEach(exitFullscreenElement);
      if (currentRoute() === "chromebook") setTimeout(fitSimulation, 60);
    };
    document.addEventListener("fullscreenchange", onNativeFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onNativeFullscreenChange);
    document.addEventListener("paste", handleGlobalPaste);
    document.addEventListener("dragover", handleGlobalDragOver);
    document.addEventListener("drop", handleGlobalDrop);
    window.addEventListener("hashchange", handleRouteChange);
    window.addEventListener("scroll", updateTopbarScroll, { passive: true });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 980 && dom.sidebar && dom.sidebar.classList.contains("is-open")) closeSidebar();
      if (currentRoute() === "chromebook") fitSimulation();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.user && state.token && !state.user.localPreview) startHeartbeat();
      if (!document.hidden) focusTick();
      if (document.hidden) stopLobbyPolling();
      else if (state.user && state.token && currentRoute() === "messages" && state.lobby.tab === "lobby") {
        refreshLobbyMessages({ silent: true });
        startLobbyPolling();
      }
    });
    const callBackgroundResume = () => {
      if (document.hidden) {
        if (state.call.phase !== "idle" || state.call.incoming) callAudioSessionApply();
        return;
      }
      resumeCallAudio();
    };
    document.addEventListener("visibilitychange", callBackgroundResume);
    window.addEventListener("focus", callBackgroundResume);
    window.addEventListener("pageshow", callBackgroundResume);
    window.addEventListener("online", () => {
      if (state.call.phase === "idle" && !state.call.incoming) return;
      resumeCallAudio();
      if (state.call.transport === "worker") callStatusTick();
    });
  }

  /* ---------- Performance mode (Lite / Full) ---------- */

  function perfDetectLite() {
    try {
      if (/CrOS/i.test(navigator.userAgent || "")) return true;
      if (navigator.deviceMemory && Number(navigator.deviceMemory) <= 4) return true;
      if (navigator.hardwareConcurrency && Number(navigator.hardwareConcurrency) <= 4) return true;
    } catch {}
    return false;
  }
  function perfSaved() {
    try { const v = localStorage.getItem(LS.perf); return v === "lite" || v === "full" ? v : ""; } catch { return ""; }
  }
  function perfMode() {
    try {
      const q = new URLSearchParams(location.search).get("perf");
      if (q === "lite" || q === "full") return q;
    } catch {}
    return perfSaved() || (perfDetectLite() ? "lite" : "full");
  }
  function applyPerfMode() {
    const lite = perfMode() === "lite";
    document.documentElement.classList.toggle("lite", lite);
    document.documentElement.classList.toggle("perf-full", !lite);
    return lite;
  }

  function init() {
    applyAccentTheme(accentKey());
    applyPerfMode();
    applyThemeMode(themeKey());
    applyLayoutMode(layoutKey());
    document.documentElement.classList.toggle("is-hidden", document.hidden);
    document.addEventListener("visibilitychange", () => {
      document.documentElement.classList.toggle("is-hidden", document.hidden);
    });
    loadLocalState();
    try {
      const cached = lsGet(LS.catalogCache, null);
      const normalized = cached ? normalizeCatalog(cached) : null;
      if (normalized) { state.catalog = normalized; state.catalogSource = "cache"; }
    } catch {}
    cacheDom();
    initIconsAndPlaceholders();
    bindStaticEvents();
    initOffline();
    aiFileInput();
    updateTopbarScroll();
    setInterval(() => { if (document.hidden) return; if (currentRoute() === "chromebook") updateSimClocks(); }, 60000);
    setInterval(focusTick, 500);
    setInterval(pollMessages, 15000);
    // Hidden-tab exception: one slow incoming-call check so calls can still ring in a background tab.
    setInterval(() => {
      if (!document.hidden || !state.user || !state.token || state.user.localPreview) return;
      if (aiReadySafe()) { try { state.aiDc.socket.emit("directory:request"); } catch {} return; }
      callIncomingTick();
    }, 9000);
    if (state.settings.cloakMethod === "tab") {
      try { applyTabDisguise(); } catch {}
    }
    bootAuth();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
