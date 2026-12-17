import { useEffect, useRef } from "react";
import { Editor, defaultValueCtx, nodeViewCtx, rootCtx } from "@milkdown/core";
import { commonmark } from "@milkdown/preset-commonmark";
import { listener, listenerConfigCtx, listenerCtx } from "@milkdown/plugin-listener";
import { Milkdown, MilkdownProvider, useEditor } from "@milkdown/react";
import { nord } from "@milkdown/theme-nord";
import { $prose } from "@milkdown/utils";
import { Plugin } from "@milkdown/prose/state";
import type { EditorView, NodeViewConstructor } from "@milkdown/prose/view";
import { invoke } from "@tauri-apps/api/core";
import "@milkdown/theme-nord/style.css";

type JournalEditorProps = {
  initialValue: string;
  vaultPath: string;
  date: string;
  onChange: (markdown: string) => void;
  onBlur: () => void;
  onError: (error: unknown) => void;
};

function assetNameFromSource(source: string) {
  const match = source.match(/^\.\.\/\.\.\/assets\/([^/?#]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function imageNodeView(vaultPath: string): NodeViewConstructor {
  return (node) => {
    const image = document.createElement("img");
    image.alt = node.attrs.alt;
    image.title = node.attrs.title;
    let objectUrl: string | undefined;

    const loadSource = async (source: string) => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = undefined;
      }
      const name = assetNameFromSource(source);
      if (!name) {
        image.src = source;
        return;
      }

      try {
        const bytes = await invoke<number[]>("load_asset", { name, vaultPath });
        objectUrl = URL.createObjectURL(new Blob([Uint8Array.from(bytes)]));
        image.src = objectUrl;
      } catch {
        image.removeAttribute("src");
      }
    };

    void loadSource(node.attrs.src);
    return {
      dom: image,
      update(nextNode) {
        if (nextNode.type !== node.type) return false;
        image.alt = nextNode.attrs.alt;
        image.title = nextNode.attrs.title;
        if (nextNode.attrs.src !== node.attrs.src) void loadSource(nextNode.attrs.src);
        node = nextNode;
        return true;
      },
      destroy() {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      },
    };
  };
}

function imageUploadPlugin(vaultPath: string, date: string, onError: (error: unknown) => void) {
  return $prose(() => new Plugin({
    props: {
      handleDrop(view, event) {
        const file = Array.from(event.dataTransfer?.files ?? []).find((item) => item.type.startsWith("image/"));
        if (!file) return false;
        void uploadImage(view, file, vaultPath, date, onError, view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        })?.pos);
        return true;
      },
      handlePaste(view, event) {
        const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith("image/"));
        if (!file) return false;
        void uploadImage(view, file, vaultPath, date, onError);
        return true;
      },
    },
  }));
}

async function uploadImage(
  view: EditorView,
  file: File,
  vaultPath: string,
  date: string,
  onError: (error: unknown) => void,
  position?: number,
) {
  try {
    const contents = Array.from(new Uint8Array(await file.arrayBuffer()));
    const name = await invoke<string>("save_asset", { contents, date, name: file.name, vaultPath });
    const src = `../../assets/${encodeURIComponent(name)}`;
    const image = view.state.schema.nodes.image.create({ src, alt: file.name, title: "" });
    const transaction = position === undefined
      ? view.state.tr.replaceSelectionWith(image)
      : view.state.tr.insert(position, image);
    view.dispatch(transaction.scrollIntoView());
  } catch (error) {
    onError(error);
  }
}

function JournalEditorContent({ initialValue, vaultPath, date, onChange, onBlur, onError }: JournalEditorProps) {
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
    .use(imageUploadPlugin(vaultPath, date, onError))
    .config((ctx) => {
      ctx.update(nodeViewCtx, (nodeViews) => [
        ...nodeViews,
        ["image", imageNodeView(vaultPath)] as [string, NodeViewConstructor],
      ]);
    })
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
