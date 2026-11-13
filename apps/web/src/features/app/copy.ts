export const siteCopy = {
  brand: "Screencast2",
  footer: "Screencast2 runs on Windows. Recordings need FFmpeg on your PATH.",
  heroHeading: "Screenshots and recordings, linked in one keystroke.",
  heroIntro:
    "Screencast2 waits in the Windows tray. One shortcut captures a screen, a window or a region, uploads it, puts the link on your clipboard and opens it in your browser.",
  localGroup: "Keep on this PC",
  menuLabel: "Sections",
  navLabel: "Page sections",
  shortcutsHeading: "Shortcuts",
  shortcutsIntro:
    "Uploads open in the browser with the editor ready. Local shortcuts save to your Pictures or Videos folder and skip the upload.",
  skipToContent: "Skip to content",
  tableHeading: "Action",
  tableShortcut: "Shortcut",
  uploadGroup: "Upload and share",
} as const;

export type Shortcut = Readonly<{
  action: string;
  keys: string;
  uploaded: boolean;
}>;

export const shortcuts: readonly Shortcut[] = [
  {
    action: "Screenshot: full screen",
    keys: "Ctrl+Alt+S",
    uploaded: true,
  },
  { action: "Screenshot: active window", keys: "Ctrl+Alt+W", uploaded: true },
  { action: "Screenshot: region", keys: "Ctrl+Alt+A", uploaded: true },
  { action: "Record: full screen", keys: "Ctrl+Alt+R", uploaded: true },
  { action: "Record: active window", keys: "Ctrl+Alt+T", uploaded: true },
  {
    action: "Save screenshot: full screen",
    keys: "Ctrl+Shift+Alt+S",
    uploaded: false,
  },
  {
    action: "Save screenshot: active window",
    keys: "Ctrl+Shift+Alt+W",
    uploaded: false,
  },
  {
    action: "Save screenshot: region",
    keys: "Ctrl+Shift+Alt+A",
    uploaded: false,
  },
  {
    action: "Save recording: full screen",
    keys: "Ctrl+Shift+Alt+R",
    uploaded: false,
  },
  {
    action: "Save recording: active window",
    keys: "Ctrl+Shift+Alt+T",
    uploaded: false,
  },
];
