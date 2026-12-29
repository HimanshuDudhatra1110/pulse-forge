import { Jodit } from "jodit";
import "jodit/esm/plugins/all.js";
import "jodit/es2021/jodit.min.css";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";

export interface RichEditorHandle {
  insert: (text: string) => void;
}

const BUTTONS = [
  "paragraph",
  "fontsize",
  "|",
  "bold",
  "italic",
  "underline",
  "strikethrough",
  "eraser",
  "brush",
  "|",
  "ul",
  "ol",
  "align",
  "lineHeight",
  "|",
  "table",
  "link",
  "image",
  "hr",
  "symbols",
  "|",
  "undo",
  "redo",
  "|",
  "source",
  "fullsize",
];

const CONFIG = {
  buttons: BUTTONS,
  toolbarAdaptive: false,
  minHeight: 360,
  hidePoweredByJodit: true,
  showCharsCounter: false,
  showWordsCounter: false,
  showXPathInStatusbar: false,
  // The server strips video and embedded files from emails.
  disablePlugins:
    "about,add-new-line,ai-assistant,file,media,powered-by-jodit,print,speech-recognize,video",
  // Jodit's other code editor and formatter are downloaded from a public CDN.
  sourceEditor: "area" as const,
  beautifyHTML: false,
  // Images are linked by address; emails here cannot carry uploads.
  enableDragAndDropFileToEditor: false,
  uploader: { insertImageAsBase64URI: false },
};

// For a whole HTML page: edited in a frame, so its own styles apply only there.
// No scripts may run in it.
const PAGE_CONFIG = {
  ...CONFIG,
  iframe: true,
  editHTMLDocumentMode: true,
  iframeSandbox: "allow-same-origin",
  minHeight: 480,
};

export function RichEditor({
  value,
  wholePage = false,
  onChange,
  onFocus,
  ref,
}: {
  wholePage?: boolean;
  value: string;
  onChange: (html: string) => void;
  onFocus: () => void;
  ref?: Ref<RichEditorHandle>;
}) {
  const host = useRef<HTMLTextAreaElement>(null);
  const editor = useRef<Jodit | null>(null);
  // `value` is read once: this component is remounted to load new text.
  const initial = useRef(value);
  const changed = useRef(onChange);
  changed.current = onChange;
  const focused = useRef(onFocus);
  focused.current = onFocus;

  useEffect(() => {
    if (!host.current) return;
    const jodit = Jodit.make(host.current, wholePage ? PAGE_CONFIG : CONFIG);
    jodit.value = initial.current;
    // Listened to only now, so opening a template is not counted as a change.
    jodit.events.on("change", () => {
      initial.current = jodit.value;
      changed.current(jodit.value);
    });
    // Focus inside the page frame does not reach React, so it is reported here.
    jodit.events.on("focus", () => focused.current());
    editor.current = jodit;

    return () => {
      editor.current = null;
      jodit.destruct();
    };
  }, [wholePage]);

  useImperativeHandle(
    ref,
    () => ({
      // Variable names are letters and underscores, so this is never markup.
      insert: (text) => editor.current?.s.insertHTML(text),
    }),
    [],
  );

  // White like an inbox, whatever the app's theme.
  return (
    <div className="rich-email text-neutral-800">
      <textarea ref={host} aria-label="Email text" />
    </div>
  );
}
