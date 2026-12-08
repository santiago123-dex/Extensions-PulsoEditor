export function activate(ctx) {
  const badge = ctx.statusBar?.createItem({
    id: "todo-highlighter.badge",
    alignment: "left",
    text: "0 TODOs",
  });

  const scan = () => {
    const text = ctx.editor.getText() || "";
    const lines = text.split("\n");
    const matches = [];
    lines.forEach((line, index) => {
      if (/\b(TODO|FIXME)\b/i.test(line)) {
        matches.push({ line: index + 1, text: line.trim() });
      }
    });
    badge?.setText(`${matches.length} TODOs`);
    return matches;
  };

  ctx.editor.onDidChangeText(scan);

  ctx.commands.register("todo-highlighter.scan", () => {
    const matches = scan();
    if (matches.length === 0) {
      ctx.ui.showNotification("No TODO or FIXME comments found in this file.");
    } else {
      const summary = matches.map((m) => `L${m.line}: ${m.text}`).join(" | ");
      ctx.ui.showNotification(`Found ${matches.length} items — ${summary}`);
    }
  });

  scan();
}

export function deactivate() {}
