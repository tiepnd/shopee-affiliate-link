(() => {
  const form = document.getElementById("affiliate-form");
  const productUrlInput = document.getElementById("product-url");
  const subIdInput = document.getElementById("sub-id");
  const submitBtn = document.getElementById("submit-btn");
  const btnText = submitBtn.querySelector(".btn-text");

  const resultBox = document.getElementById("result");
  const resultLinkInput = document.getElementById("result-link");
  const copyBtn = document.getElementById("copy-btn");
  const resolvedUrlEl = document.getElementById("resolved-url");

  const errorBox = document.getElementById("error");
  const errorMessage = document.getElementById("error-message");

  const toast = document.getElementById("toast");

  function setLoading(loading) {
    submitBtn.disabled = loading;
    btnText.hidden = loading;
  }

  function showResult(affiliateLink, resolvedUrl) {
    resultLinkInput.value = affiliateLink;
    resolvedUrlEl.href = resolvedUrl;
    resolvedUrlEl.textContent = resolvedUrl;
    resultBox.hidden = false;
    errorBox.hidden = true;
    resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showError(msg) {
    errorMessage.textContent = msg;
    errorBox.hidden = false;
    resultBox.hidden = true;
  }

  function hideAll() {
    resultBox.hidden = true;
    errorBox.hidden = true;
  }

  function showToast() {
    toast.hidden = false;
    toast.classList.add("show");
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => {
        toast.hidden = true;
      }, 300);
    }, 1800);
  }

  function isValidUrl(str) {
    try {
      const url = new URL(str);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAll();

    const url = productUrlInput.value.trim();
    const subId = subIdInput.value.trim();

    if (!url) {
      showError("Vui lòng nhập link sản phẩm Shopee.");
      return;
    }

    if (!isValidUrl(url)) {
      showError("Link không hợp lệ. Vui lòng kiểm tra lại.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/.netlify/functions/create-affiliate-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, sub_id: subId || "" }),
      });

      const data = await res.json();

      if (data.success) {
        showResult(data.affiliate_link, data.resolved_url);
      } else {
        showError(data.error || "Có lỗi xảy ra. Vui lòng thử lại.");
      }
    } catch (err) {
      showError("Không thể kết nối server. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  });

  copyBtn.addEventListener("click", async () => {
    const link = resultLinkInput.value;
    if (!link) return;

    try {
      await navigator.clipboard.writeText(link);
      showToast();
    } catch {
      resultLinkInput.select();
      document.execCommand("copy");
      showToast();
    }
  });

  resultLinkInput.addEventListener("click", () => {
    resultLinkInput.select();
  });
})();
