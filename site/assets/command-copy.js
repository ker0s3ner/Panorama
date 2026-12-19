/** Copy a command, or select it so the visitor can copy it manually. */
export async function copyCommand(text, clipboard, select) {
  try {
    if (!clipboard?.writeText) throw new Error('Clipboard unavailable');
    await clipboard.writeText(text);
    return 'copied';
  } catch {
    return select() ? 'selected' : 'unavailable';
  }
}

/** Enhance command blocks while keeping the commands usable without JavaScript. */
export function addCommandCopyControls(document, navigator) {
  for (const pre of document.querySelectorAll('pre[data-copy-command]')) {
    const code = pre.querySelector('code');
    if (
      !code ||
      pre.previousElementSibling?.classList.contains('command-tools')
    )
      continue;
    const tools = document.createElement('div');
    tools.className = 'command-tools';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy command';
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    button.addEventListener('click', async () => {
      const result = await copyCommand(
        code.textContent,
        navigator.clipboard,
        () => {
          const selection = document.getSelection();
          if (!selection) return false;
          const range = document.createRange();
          range.selectNodeContents(code);
          selection.removeAllRanges();
          selection.addRange(range);
          return true;
        },
      );
      status.textContent = {
        copied: 'Copied.',
        selected: 'Command selected. Use your device’s copy shortcut.',
        unavailable: 'Copy unavailable. Select the command manually.',
      }[result];
    });
    tools.append(button, status);
    pre.before(tools);
  }
}

if (typeof document !== 'undefined')
  addCommandCopyControls(document, navigator);
