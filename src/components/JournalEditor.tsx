import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";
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
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onChangeRef.current = onChange;
    onSaveRef.current = onSave;
  }, [onChange, onSave]);

  // The editor owns its document after creation, so it must not be rebuilt when
  // the parent re-renders with a newer initialValue.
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
  const [, getEditor] = useInstance();

  const save = useCallback(() => {
    const editor = getEditor();
    if (editor) onSaveRef.current(editor.action(getMarkdown()));
  }, [getEditor]);

  useImperativeHandle(ref, () => ({ save }), [save]);

  return (
    <div className="journal-editor" onBlur={save}>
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
