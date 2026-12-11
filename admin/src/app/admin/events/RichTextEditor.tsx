"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import styles from "./staff.module.css";

export default function RichTextEditor({ html, onChange, label }: {
  html: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({
      heading: { levels: [3, 4] },
      link: { openOnClick: false, defaultProtocol: "https" },
    })],
    content: html,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { role: "textbox", "aria-label": label, "aria-multiline": "true" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  function link() {
    if (!editor) return;
    const value = window.prompt("Link address", editor.getAttributes("link").href ?? "https://")?.trim();
    if (value === undefined) return;
    if (!value) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else if (/^(https?:\/\/|mailto:)/i.test(value)) editor.chain().focus().extendMarkRange("link").setLink({ href: value }).run();
  }

  return (
    <div className={styles.richEditor}>
      {editor && <div className={styles.toolbar} role="group" aria-label="Description formatting">
        <button type="button" title="Bold" aria-pressed={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><b>B</b></button>
        <button type="button" title="Italic" aria-pressed={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></button>
        <button type="button" title="Underline" aria-pressed={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>U</u></button>
        <button type="button" aria-pressed={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>Heading</button>
        <button type="button" aria-pressed={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>Bullets</button>
        <button type="button" aria-pressed={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>Numbered list</button>
        <button type="button" aria-pressed={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}>Quote</button>
        <button type="button" aria-pressed={editor.isActive("link")} onClick={link}>Link</button>
        <button type="button" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>Undo</button>
        <button type="button" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>Redo</button>
      </div>}
      <EditorContent editor={editor} />
    </div>
  );
}
