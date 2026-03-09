  // DOM Elements
    const form = document.getElementById("shorten-form");
    const longUrlInput = document.getElementById("long-url");
    const urlPreview = document.getElementById("url-preview");
    const previewText = document.getElementById("preview-text");
    const resultBox = document.getElementById("result");
    const shortUrlAnchor = document.getElementById("short-url");
    const copyBtn = document.getElementById("copy-btn");
    const message = document.getElementById("message");
    const loader = document.getElementById("loading");
    const qrContainer = document.getElementById("qr-container");
    const downloadQR = document.getElementById("download-qr");
    const shareBtn = document.getElementById("share-btn");
    const emailBtn = document.getElementById("email-btn");
    const historyBox = document.getElementById("history");
    const historyList = document.getElementById("history-list");
    const historyCount = document.getElementById("history-count");
    const clearBtn = document.getElementById("clear-history");
    const toast = document.getElementById("toast");
    const totalLinks = document.getElementById("total-links");
    const sessionLinks = document.getElementById("session-links");
    const createdDate = document.getElementById("created-date");

    // Session stats
    let sessionCount = 0;

    // Load initial data
    loadHistory();
    updateStats();

    // URL input preview
    longUrlInput.addEventListener("input", (e) => {
      const url = e.target.value.trim();
      if (url.length > 10) {
        previewText.textContent = url.length > 50 ? url.substring(0, 50) + "..." : url;
        urlPreview.classList.remove("hidden");
      } else {
        urlPreview.classList.add("hidden");
      }
    });

    // Main form submission
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const longUrl = longUrlInput.value.trim();
      if (!longUrl) return;

      hideElements([message, resultBox, urlPreview]);
      showElement(loader);

      // Enhanced URL validation
      try {
        const parsed = new URL(longUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("Only HTTP/HTTPS links are supported.");
        }
        
        // Check for suspicious patterns
        if (longUrl.includes("localhost") || longUrl.includes("127.0.0.1")) {
          if (!confirm("This appears to be a local URL. Are you sure you want to shorten it?")) {
            hideElement(loader);
            return;
          }
        }
      } catch {
        hideElement(loader);
        showError("❌ Invalid URL. Please enter a valid HTTP or HTTPS URL");
        return;
      }

      try {
        const response = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`);
        const shortUrl = await response.text();

        if (!shortUrl.startsWith("http")) {
          throw new Error("Service temporarily unavailable. Please try again.");
        }

        // Update UI
        shortUrlAnchor.href = shortUrl;
        shortUrlAnchor.textContent = shortUrl;
        createdDate.textContent = new Date().toLocaleDateString();

        // Generate QR code
        generateQRCode(shortUrl);

        hideElement(loader);
        showElement(resultBox);
        showToast("✅ Link shortened successfully!");

        // Save and update stats
        saveToHistory(shortUrl, longUrl);
        sessionCount++;
        updateStats();
        
        // Reset form
        longUrlInput.value = "";
        urlPreview.classList.add("hidden");
        longUrlInput.focus();

      } catch (error) {
        hideElement(loader);
        showError("❌ " + error.message);
      }
    });

    // Enhanced QR Code generation
    function generateQRCode(text) {
      qrContainer.innerHTML = "";
      
      try {
        const qr = new QRCode(qrContainer, {
          text: text,
          width: 180,
          height: 180,
          colorDark: "#1e40af",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.H
        });

        setTimeout(() => {
          const img = qrContainer.querySelector("img");
          if (img) {
            img.classList.add("rounded-lg", "shadow-md");
            img.style.border = "3px solid #e5e7eb";
            downloadQR.href = img.src;
            downloadQR.setAttribute("download", `qr-${Date.now()}.png`);
          }
        }, 300);
      } catch (error) {
        qrContainer.innerHTML = '<p class="text-red-500 text-sm">QR generation failed</p>';
      }
    }

    // Copy functionality
    copyBtn.addEventListener("click", async () => {
      const text = shortUrlAnchor.textContent;
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.innerHTML = "✅ Copied!";
        copyBtn.classList.add("bg-green-100", "text-green-700");
        setTimeout(() => {
          copyBtn.innerHTML = "📋 Copy";
          copyBtn.classList.remove("bg-green-100", "text-green-700");
        }, 2000);
        showToast("📋 Short link copied to clipboard!");
      } catch {
        // Fallback for older browsers
        const textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
        showToast("📋 Short link copied!");
      }
    });

    // Email sharing
    emailBtn.addEventListener("click", () => {
      const shortUrl = shortUrlAnchor.textContent;
      const subject = "Check out this link";
      const body = `I wanted to share this link with you: ${shortUrl}`;
      window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    });

    // Share functionality
    shareBtn.addEventListener("click", async () => {
      const img = qrContainer.querySelector("img");
      const shortUrl = shortUrlAnchor.textContent;
      
      if (navigator.share) {
        try {
          if (img) {
            const response = await fetch(img.src);
            const blob = await response.blob();
            const file = new File([blob], "qr-code.png", { type: "image/png" });
            
            await navigator.share({
              title: "Short Link QR Code",
              text: `Here's a short link: ${shortUrl}`,
              files: [file],
            });
          } else {
            await navigator.share({
              title: "Short Link",
              text: shortUrl,
              url: shortUrl
            });
          }
        } catch (err) {
          if (err.name !== 'AbortError') {
            showError("❌ Failed to share");
          }
        }
      } else {
        // Fallback - copy to clipboard
        await navigator.clipboard.writeText(shortUrl);
        showToast("📋 Link copied to clipboard (sharing not supported)");
      }
    });

    // History management
    clearBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to clear all history?")) {
        const allData = ['shortener_history', 'shortener_total_count'];
        allData.forEach(key => sessionStorage.removeItem(key));
        
        historyList.innerHTML = "";
        historyBox.classList.add("hidden");
        updateStats();
        showToast("🗑️ History cleared successfully");
      }
    });

    // Utility functions
    function showError(msg) {
      message.textContent = msg;
      message.classList.remove("hidden");
      setTimeout(() => message.classList.add("hidden"), 5000);
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.remove("hidden", "translate-y-16");
      setTimeout(() => {
        toast.classList.add("translate-y-16");
        setTimeout(() => toast.classList.add("hidden"), 300);
      }, 3000);
    }

    function showElement(el) {
      el.classList.remove("hidden");
    }

    function hideElement(el) {
      el.classList.add("hidden");
    }

    function hideElements(elements) {
      elements.forEach(el => el.classList.add("hidden"));
    }

    function saveToHistory(shortUrl, originalUrl) {
      let history = JSON.parse(sessionStorage.getItem("shortener_history")) || [];
      const entry = {
        short: shortUrl,
        original: originalUrl,
        date: new Date().toISOString(),
        clicks: 0
      };
      
      // Check if URL already exists
      if (!history.find(item => item.short === shortUrl)) {
        history.unshift(entry);
        if (history.length > 10) history.pop(); // Keep last 10
        sessionStorage.setItem("shortener_history", JSON.stringify(history));
        
        // Update total count
        let totalCount = parseInt(sessionStorage.getItem("shortener_total_count")) || 0;
        totalCount++;
        sessionStorage.setItem("shortener_total_count", totalCount.toString());
        
        updateHistory(history);
      }
    }

    function loadHistory() {
      const history = JSON.parse(sessionStorage.getItem("shortener_history")) || [];
      if (history.length) updateHistory(history);
    }

    function updateHistory(history) {
      historyList.innerHTML = "";
      history.forEach((entry, index) => {
        const li = document.createElement("li");
        li.className = "p-3 bg-white/80 rounded-lg border border-gray-200 hover:bg-white/90 transition-colors";
        
        const date = new Date(entry.date).toLocaleDateString();
        const shortDomain = entry.original.replace(/^https?:\/\//, '').split('/')[0];
        
        li.innerHTML = `
          <div class="flex items-center justify-between">
            <div class="flex-1 min-w-0">
              <a href="${entry.short}" target="_blank" class="text-blue-600 hover:text-blue-800 underline text-sm font-medium break-all">
                ${entry.short}
              </a>
              <p class="text-xs text-gray-500 mt-1">from: ${shortDomain} • ${date}</p>
            </div>
            <button onclick="copyHistoryLink('${entry.short}', ${index})" class="ml-2 text-blue-500 hover:text-blue-700 text-xs">
              📋
            </button>
          </div>
        `;
        historyList.appendChild(li);
      });
      
      historyCount.textContent = history.length;
      historyBox.classList.remove("hidden");
    }

    function updateStats() {
      const totalCount = parseInt(sessionStorage.getItem("shortener_total_count")) || 0;
      totalLinks.textContent = totalCount;
      sessionLinks.textContent = sessionCount;
    }

    // Global function for history copy
    window.copyHistoryLink = async (url, index) => {
      try {
        await navigator.clipboard.writeText(url);
        showToast("📋 Link copied!");
      } catch {
        showToast("❌ Copy failed");
      }
    };

    // Focus input on load
    window.addEventListener('load', () => {
      longUrlInput.focus();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
          case 'k':
            e.preventDefault();
            longUrlInput.focus();
            break;
          case 'Enter':
            if (document.activeElement === longUrlInput) {
              form.dispatchEvent(new Event('submit'));
            }
            break;
        }
      }
    });
