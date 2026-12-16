import { forwardRef, useImperativeHandle } from "react";
import { Editor, defaultValueCtx, rootCtx } from "@milkdown/core";
import { commonmark } from "@milkdown/preset-commonmark";
import { listener, listenerConfigCtx, listenerCtx } from "@milkdown/plugin-listener";
import { Milkdown, MilkdownProvider, useEditor, useInstance } from "@milkdown/react";
import { getMarkdown } from "@milkdown/utils";
import { nord } from "@milkdown/theme-nord";
import "@milkdown/theme-nord/style.css";

export type JournalEditorHandle = {
  save: () => void;
};

type JournalEditorProps = {
  initialValue: string;
  onChange: (markdown: string) => void;
  onSave: (markdown: string) => void;
};

const JournalEditorContent = forwardRef<JournalEditorHandle, JournalEditorProps>(function JournalEditorContent(
  { initialValue, onChange, onSave },
  ref,
) {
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
      ctx.get(listenerCtx).markdownUpdated((_ctx, markdown) => onChange(markdown));
    }), [initialValue, onChange]);
  const [loading, getEditor] = useInstance();

  useImperativeHandle(ref, () => ({
    save: () => {
      if (!loading) onSave(getEditor().action(getMarkdown()));
    },
  }), [getEditor, loading, onSave]);

  return (
    <div
      className="journal-editor"
      onBlur={() => {
        if (!loading) onSave(getEditor().action(getMarkdown()));
      }}
    >
      <Milkdown />
    </div>
  );
});

const JournalEditor = forwardRef<JournalEditorHandle, JournalEditorProps>(function JournalEditor(props, ref) {
  return (
    <MilkdownProvider>
      <JournalEditorContent {...props} ref={ref} />
    </MilkdownProvider>
  );
});

export default JournalEditor;
