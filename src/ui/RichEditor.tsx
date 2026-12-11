import { Button, Space } from "antd";
import { useEffect, useRef } from "react";

export function RichEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (!ref.current || focused.current) return;
    if (ref.current.innerHTML !== value) ref.current.innerHTML = value || "";
  }, [value]);

  const exec = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    onChange(ref.current?.innerHTML || "");
  };

  return (
    <div className="rich-editor">
      <div className="rich-toolbar">
        <Space size={4} wrap>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("formatBlock", "h3")}>小标题</Button>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("bold")}>加粗</Button>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("italic")}>斜体</Button>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("insertUnorderedList")}>列表</Button>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("formatBlock", "blockquote")}>引用</Button>
          <Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = "image/jpeg,image/png,image/webp,image/gif";
            input.onchange = () => {
              const file = input.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                exec("insertImage", String(reader.result || ""));
              };
              reader.readAsDataURL(file);
            };
            input.click();
          }}>插入图片</Button>
        </Space>
      </div>
      <div
        ref={ref}
        className="rich-area"
        contentEditable
        onFocus={() => { focused.current = true; }}
        onBlur={() => {
          focused.current = false;
          onChange(ref.current?.innerHTML || "");
        }}
        onInput={() => onChange(ref.current?.innerHTML || "")}
      />
    </div>
  );
}
