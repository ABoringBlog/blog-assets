document.addEventListener("DOMContentLoaded", () => {
  const input = document.getElementById("blog-rss-url");
  const button = document.getElementById("blog-rss-copy");
  const status = document.getElementById("blog-rss-copy-status");
  if (!input || !button) return;
  button.addEventListener("click", async () => {
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(input.value);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      input.focus();
      input.select();
      try { copied = document.execCommand("copy"); } catch (_) {}
    }
    if (status) status.textContent = copied ? "已复制" : "请选中文本并手动复制";
    if (copied) button.textContent = "已复制";
  });
});
