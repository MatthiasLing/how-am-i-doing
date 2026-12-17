import { useEffect, useRef } from "react";
import { Editor, defaultValueCtx, rootCtx } from "@milkdown/core";
import { commonmark } from "@milkdown/preset-commonmark";
import { listener, listenerConfigCtx, listenerCtx } from "@milkdown/plugin-listener";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";
import { nord } from "@milkdown/theme-nord";
import "@milkdown/theme-nord/style.css";

type JournalEditorProps = {
  initialValue: string;
  onChange: (markdown: string) => void;
  onBlur: () => void;
};

function JournalEditorContent({ initialValue, onChange, onBlur }: JournalEditorProps) {
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // The editor owns its document after mount, so callbacks must not rebuild it.
  useEditor((root) => Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, initialValue);
    })
    .config(nord)
    .use(commonmark)
    .use(listener)
    .config((ctx) => {
      ctx.set(listenerConfigCtx, { debounce: 0 });
      ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => onChangeRef.current(markdown));
    }), []);

  return (
    <div className="journal-editor" onBlur={onBlur}>
      <Milkdown />
    </div>
  );
}

export default function JournalEditor(props: JournalEditorProps) {
  return (
    <MilkdownProvider>
      <JournalEditorContent {...props} />
    </MilkdownProvider>
  );
}
