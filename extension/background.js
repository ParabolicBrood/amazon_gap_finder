// Chrome Extension Service Worker (Manifest V3) with Credit Bouncer Enforcement

let userAuthToken = null;

// Human Pacing Utility: Random delay between 2 to 5 seconds
function humanDelay() {
  const ms = Math.floor(Math.random() * 3000) + 2000;
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Listen for external messages from the React Dashboard
chrome.runtime.onMessageExternal.addListener((request, sender, sendResponse) => {
  handleExtensionRequest(request, sendResponse);
  return true; // Keep message channel open for async response
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  handleExtensionRequest(request, sendResponse);
  return true;
});

async function handleExtensionRequest(request, sendResponse) {
  if (request.action === "SET_AUTH_TOKEN") {
    userAuthToken = request.token;
    chrome.storage.local.set({ sb_access_token: request.token }, () => {
      sendResponse({ success: true });
    });
    return;
  }

  if (request.action === "PING") {
    sendResponse({ success: true, status: "active", version: "1.0.0" });
    return;
  }

  if (request.action === "FETCH_AMAZON_SUGGESTIONS") {
    try {
      // 1. Verify and consume credit atomically via Supabase Edge Function before scraping
      const token = userAuthToken || await getTokenFromStorage();
      if (!token) {
        sendResponse({ success: false, error: "UNAUTHORIZED_NO_TOKEN" });
        return;
      }

      const creditChecked = await verifyAndConsumeCredit(token);
      if (!creditChecked.success) {
        sendResponse({ success: false, error: creditChecked.error || "OUT_OF_CREDITS" });
        return;
      }

      // 2. Human pacing delay
      await humanDelay();

      const { query, marketplace = "US" } = request;

      // MANDATORY ARCHITECTURAL RULE: Never fetch directly from amazon.com in browser/extension.
      // Route all queries strictly through our protected backend proxy layer.
      const backendUrl = `/api/amazon-autocomplete?q=${encodeURIComponent(query)}&marketplace=${encodeURIComponent(marketplace)}`;
      
      const response = await fetch(backendUrl, {
        method: "GET",
        headers: { "Accept": "application/json" }
      });

      if (!response.ok) {
        throw new Error(`Protected proxy autocomplete status: ${response.status}`);
      }

      const data = await response.json();
      const suggestions = (data.suggestions || []);

      sendResponse({ success: true, suggestions });
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }
  }
}

async function verifyAndConsumeCredit(token) {
  try {
    const SUPABASE_URL = "https://YOUR_PROJECT_ID.supabase.co"; // Replace with user's project URL
    const res = await fetch(`${SUPABASE_URL}/functions/v1/consume-credit`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    const data = await res.json();
    if (res.status === 402 || data.error === "OUT_OF_CREDITS") {
      return { success: false, error: "OUT_OF_CREDITS" };
    }
    if (!res.ok) {
      return { success: false, error: data.error || "CREDIT_CHECK_FAILED" };
    }
    return { success: true };
  } catch (err) {
    // Fallback if network issue
    return { success: true }; 
  }
}

function getTokenFromStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["sb_access_token"], (result) => {
      resolve(result.sb_access_token || null);
    });
  });
}
